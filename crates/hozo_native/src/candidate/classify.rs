//! Every candidate class sorted into the tables the generated module is
//! written from: plain styles, element states, transitions and refusals,
//! with the effect and text-metric metadata the resolver composes.

use super::*;

/// The tables `render_candidate_module_impl` writes the module from.
pub(super) struct Classified<'n> {
    pub(super) supported: Vec<(&'n String, Vec<(String, String)>)>,
    pub(super) unsupported: Vec<(&'n String, String)>,
    pub(super) states: Vec<(&'n String, Vec<StateGroup>)>,
    pub(super) transforms: Vec<(&'n String, String)>,
    pub(super) filters: Vec<(&'n String, crate::filters::Metadata)>,
    pub(super) gradients: Vec<(&'n String, crate::gradients::Metadata)>,
    pub(super) shadows: Vec<(&'n String, crate::shadows::Metadata)>,
    pub(super) transitions: Vec<(&'n String, Option<&'static str>, String)>,
    pub(super) font_defaults: Vec<&'n String>,
    pub(super) leading_registers: Vec<(&'n String, f64)>,
    pub(super) relative_text_metrics: Vec<(&'n String, &'static str, f64)>,
    pub(super) explicit_leading: bool,
}

/// Resolves each class and files it in one table, telling `plan` (when
/// building one) what became of it.
pub(super) fn classify_candidates<'n>(
    class_names: &'n [String],
    theme: &Theme,
    plan: &mut Option<&mut CandidatePlanBuilder<'_>>,
) -> Classified<'n> {
    let mut supported: Vec<(&String, Vec<(String, String)>)> = Vec::new();
    let mut unsupported: Vec<(&String, String)> = Vec::new();
    let mut states: Vec<(&String, Vec<StateGroup>)> = Vec::new();
    let mut transforms = Vec::new();
    let mut filters = Vec::new();
    let mut gradients = Vec::new();
    let mut shadows = Vec::new();
    let mut transitions: Vec<(&String, Option<&'static str>, String)> = Vec::new();
    let mut font_defaults = Vec::new();
    let mut leading_registers = Vec::new();
    let mut relative_text_metrics = Vec::new();
    let mut explicit_leading = false;
    for name in class_names {
        let Some(mut utility) = hozo_parser::resolve_class_name(name) else {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "unrecognized");
            }
            continue;
        };
        // For the Web alone: nothing to draw here, and nothing to report.
        hozo_ir::retain_target_groups(&mut utility.groups, hozo_ir::CompileTarget::Native);
        if utility.groups.is_empty() {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "no-native-output");
            }
            continue;
        }
        for (_, props) in &mut utility.groups {
            *props = theme.resolve_shadow_tokens(std::mem::take(props));
        }
        if utility.important {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "important-not-lowered");
            }
            unsupported.push((name, hozo_parser::IMPORTANT_NOT_LOWERED.into()));
            continue;
        }
        // Neither is a style of the element's own. The spacing would be read
        // as its margin and border, and the animation as nothing at all.
        if let Some(reason) = needs_the_build(name, &utility.groups) {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "unsupported-property");
            }
            unsupported.push((name, reason));
            continue;
        }
        // A transition utility draws nothing; it says how a change in what
        // is drawn should arrive. React Native cannot be told that through
        // a style object, so these go in a table of their own that the
        // engine reads into `HozoAnimated`'s spec (#1450), including under
        // `motion-reduce:` / `motion-safe:`, which the reader decides.
        if let Some((condition, spec)) = transition_part(&utility.groups) {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "transition");
            }
            transitions.push((name, condition, spec));
            continue;
        }
        // Any conditional group disqualifies the class, which is what
        // makes `container` land here: its max-widths are per-breakpoint.
        if utility
            .groups
            .iter()
            .any(|(condition, _)| *condition != Condition::Always)
        {
            // A state of the element itself is the exception (#886): the
            // pressable rendering it already tracks that state and hands it
            // to the resolver, so nothing here has to.
            if let Some(groups) = state_groups(&utility.groups, theme) {
                if let Some(token) = groups
                    .iter()
                    .find_map(|group| unresolved_colour(&group.pairs))
                {
                    if let Some(plan) = plan.as_deref_mut() {
                        plan.refused(name, "unresolved-theme-color");
                    }
                    unsupported.push((name, unresolved_reason(name, token)));
                    continue;
                }
                explicit_leading |= groups.iter().any(|group| {
                    !group.font_default && group.pairs.iter().any(|(key, _)| key == "lineHeight")
                });
                if let Some(plan) = plan.as_deref_mut() {
                    plan.states(name, &utility.groups, &groups);
                }
                states.push((name, groups));
                continue;
            }
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "unsupported-condition-or-property");
            }
            unsupported.push((name, format!("`{name}` is conditional, and a runtime-resolved class can only carry unconditional styles on React Native. Write it as a static className so it compiles to a real style variant.")));
            continue;
        }
        let properties: Vec<StyleProperty> = utility
            .groups
            .iter()
            .flat_map(|(_, properties)| properties.clone())
            .collect();
        // This is a side-table write for a Text, not a bare RN style.
        let relative_metric = match properties.as_slice() {
            [property] => crate::text::relative_metric(property),
            _ => None,
        };
        // The number comes from a hook, and nothing calls one for a class
        // found while the app runs.
        if properties
            .iter()
            .any(|property| property.safe_area().is_some())
        {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "unsupported-property");
            }
            unsupported.push((name, format!("`{name}` reads the device's safe area, which a runtime-resolved class cannot do on React Native. Write it as a static className so it compiles.")));
            continue;
        }
        if let Some(reason) = properties
            .iter()
            .filter(|_| relative_metric.is_none())
            .find_map(|property| crate::style::refusal(property, theme))
        {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "unsupported-property");
            }
            unsupported.push((name, format!("{reason} -- this utility is Web-only.")));
            continue;
        }
        // Owned, because the properties are a local that ends with this
        // iteration -- a style key can now borrow from the property it
        // came from (an arbitrary property's name is the author's text,
        // not a literal in this binary).
        let pairs: Vec<(String, String)> = if relative_metric.is_some() {
            Vec::new()
        } else {
            style_pairs(&properties, theme)
                .into_iter()
                .map(|(key, value)| (key.to_string(), value))
                .collect()
        };
        if let Some(token) = unresolved_colour(&pairs) {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "unresolved-theme-color");
            }
            unsupported.push((name, unresolved_reason(name, token)));
            continue;
        }
        let gradient = crate::gradients::metadata(&properties, theme);
        let shadow = crate::shadows::metadata(&properties, theme);
        if pairs.is_empty() && gradient.is_none() && shadow.is_none() && relative_metric.is_none() {
            if let Some(plan) = plan.as_deref_mut() {
                plan.refused(name, "no-native-output");
            }
            continue;
        }
        explicit_leading |= relative_metric.is_none()
            && properties.iter().any(|property| {
                matches!(
                    property,
                    StyleProperty::LineHeight(hozo_ir::LineHeight::Length(_))
                )
            });
        if let Some(plan) = plan.as_deref_mut() {
            plan.style(
                name,
                &properties,
                &pairs,
                gradient.as_ref(),
                shadow.as_ref(),
                relative_metric.map(|(key, _)| key),
            );
        }
        if let Some((key, scale)) = relative_metric {
            relative_text_metrics.push((name, key, scale));
        }
        if let Some(metadata) = crate::transforms::metadata(&properties, theme) {
            transforms.push((name, metadata));
        }
        if let Some(metadata) = crate::filters::metadata(&properties) {
            filters.push((name, metadata));
        }
        if let Some(metadata) = gradient {
            gradients.push((name, metadata));
        }
        if let Some(metadata) = shadow {
            shadows.push((name, metadata));
        }
        if has_font_default(&properties) {
            font_defaults.push(name);
        }
        if matches!(properties.as_slice(), [StyleProperty::TextColor(_)]) {
            if let Some(px) = theme.utility_leading_register(name) {
                leading_registers.push((name, px));
            }
        }
        supported.push((name, pairs));
    }
    Classified {
        supported,
        unsupported,
        states,
        transforms,
        filters,
        gradients,
        shadows,
        transitions,
        font_defaults,
        leading_registers,
        relative_text_metrics,
        explicit_leading,
    }
}

/// Why a class works only where the build can read it, for one that is drawn
/// by something the build writes: `HozoSpaced` around the children, or
/// `HozoAnimated` or the measuring container in place of the element.
fn needs_the_build(name: &str, groups: &[(Condition, Vec<StyleProperty>)]) -> Option<String> {
    let has = |test: fn(&StyleProperty) -> bool| {
        groups
            .iter()
            .any(|(_, properties)| properties.iter().any(test))
    };
    if has(style::is_child_scoped) {
        return Some(format!(
            "`{name}` styles the children, which a runtime-resolved class cannot reach on React \
             Native. Write it in the className of the element itself, or pass `gap-*`, which is a \
             style of the element."
        ));
    }
    if has(
        |property| matches!(property, StyleProperty::Keyword("container-type", kind) if *kind != "normal"),
    ) {
        return Some(format!(
            "`{name}` makes the element measure itself, which a runtime-resolved class cannot \
             start on React Native. Write it in the className of the element itself."
        ));
    }
    has(|property| match property {
        StyleProperty::Animation(animation) => !matches!(animation, hozo_ir::Animation::None),
        StyleProperty::AnimationName(..) | StyleProperty::ThemeAnimation(..) => true,
        _ => false,
    })
    .then(|| {
        format!(
            "`{name}` is an animation, which a runtime-resolved class cannot start on React \
             Native. Write it in the className of the element itself."
        )
    })
}
