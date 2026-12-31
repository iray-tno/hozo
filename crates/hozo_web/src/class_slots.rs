//! A runtime component's other class lists (`ClassSlot`), compiled the way
//! the root `className` is and handed to it under the prop the author wrote.

use hozo_ir::Node;

use crate::*;

/// Writes each non-root class slot as its own attribute.
pub(crate) fn class_slot_attrs(node: &Node, attrs: &mut String, cx: &mut WebRenderContext<'_>) {
    let source = cx.source;
    let theme = cx.theme;
    // A component's other class lists, compiled the same way and handed to
    // it under the prop the author wrote (`removeClassName`).
    for slot in node
        .props
        .class_slots
        .iter()
        .filter(|slot| slot.slot != hozo_ir::ClassSlot::ROOT)
    {
        let slot_class = cx.allocator.alloc();
        // A state class list (e.g. `disabledItemClassName` over `itemClassName`)
        // sits in the state tier at (0,2,0), matching a variant like `:disabled`
        // (decision 009, #3125).
        let rule_class = if slot.slot.state {
            format!("{slot_class}.{slot_class}")
        } else {
            slot_class.clone()
        };
        let before = cx.rules.len();
        push_rules_using(
            &rule_class,
            &slot.style,
            slot.span,
            theme,
            cx.rules,
            cx.diagnostics,
            css::render_slot_rule,
        );
        let produced = (cx.rules.len() != before).then_some(slot_class);
        let mut classes: Vec<String> = produced
            .into_iter()
            .chain(slot.carried.iter().cloned())
            .collect();
        let theme_classes = &node.props.theme_classes;
        let missing = missing_theme_classes(&slot.style, theme_classes, theme);
        let missing = ClassGuard::for_missing(
            missing
                .iter()
                .map(|(index, guard)| (theme_classes[*index].class.as_str(), guard.as_ref())),
            &mut classes,
            source,
        );
        if !slot.fallback.is_empty() || slot.evaluation.is_some() {
            for expr in &slot.fallback {
                let code = hozo_parser::class_fallback_code(
                    authored_text(source, *expr),
                    slot.slot.class_prop,
                );
                cx.diagnostics.push(hozo_ir::Diagnostic {
                    code,
                    severity: hozo_parser::class_fallback_severity(code),
                    message: format!("`{}` retains an opaque class expression; its CSS comes from the project-wide candidate stylesheet. Use a static string for build-time validation.{}", slot.slot.class_prop, hozo_parser::class_fallback_note(code)),
                    span: slot.span,
                });
            }
            let value = runtime_list(
                KnownClasses {
                    fixed: &classes.join(" "),
                    missing,
                },
                &slot.style,
                &slot.fallback,
                slot.evaluation.as_deref(),
                "hozo-candidate-owner hozo-candidate-slot-owner",
                slot.slot.state,
                source,
            );
            attrs.push_str(&format!(" {}={{{value}}}", slot.slot.class_prop));
        } else if !classes.is_empty() {
            attrs.push_str(&format!(
                r#" {}="{}""#,
                slot.slot.class_prop,
                classes.join(" ")
            ));
        }
    }
}

/// The class names of a list that are known here, without its style's guards.
pub(crate) struct KnownClasses<'a> {
    pub fixed: &'a str,
    /// Asked of a theme that lacks them, under a guard of the author's.
    pub missing: Vec<ClassGuard>,
}

/// The value of a class list only the program completes: the compiled classes
/// with their branches' guards, then the parts carried as written. `marks` are
/// what the candidate stylesheet knows the element by, for those parts.
pub(crate) fn runtime_list(
    KnownClasses {
        fixed: classes,
        missing,
    }: KnownClasses<'_>,
    style: &[hozo_ir::StyleDeclaration],
    fallback: &[hozo_ir::ExprRef],
    evaluation: Option<&hozo_ir::ClassEvaluation>,
    marks: &str,
    state_slot: bool,
    source: &str,
) -> String {
    // The fallback remains an authored value, not a condition
    // emitted onto the widget root instead of the slot owner.
    let compiled = std::iter::once(format!("{classes:?}"))
        .chain(
            class_guards(style, source)
                .into_iter()
                .map(ClassGuard::list_item),
        )
        .collect::<Vec<_>>()
        .join(", ");
    // With no unconditional text, an inactive branch is an empty
    // class list. A guard/base marker must not turn it truthy and
    // suppress the component's empty-class defaults.
    let compiled = if evaluation.is_some()
        && style
            .iter()
            .all(|d| matches!(d.condition, hozo_ir::Condition::Expr(_)))
    {
        let active = style
            .iter()
            .filter_map(|d| match &d.condition {
                hozo_ir::Condition::Expr(expression) => {
                    Some(render_condition_expr(source, expression))
                }
                _ => None,
            })
            .collect::<std::collections::BTreeSet<_>>()
            .into_iter()
            .map(|expr| format!("({expr})"))
            .collect::<Vec<_>>()
            .join(" || ");
        format!("...(({active}) ? [{compiled}] : [])")
    } else {
        compiled
    };
    let compiled = std::iter::once(compiled)
        .chain(missing.into_iter().map(ClassGuard::list_item))
        .collect::<Vec<_>>()
        .join(", ");
    let fallback_exprs: Vec<String> = fallback
        .iter()
        .map(|expr| {
            evaluation.map_or_else(
                || source_text(source, *expr).to_string(),
                |evaluation| evaluation.value(source, *expr),
            )
        })
        .collect();
    let parts = if state_slot && !fallback_exprs.is_empty() {
        // Each caller token in a state class list also gets a `hozo-s:` copy
        // so it sits at (0,2,1) -- above the component's state list (0,2,0)
        // and the caller's base list (0,1,1) -- without promoting base tokens.
        let marked = format!(
            "...[{}].filter(Boolean).map((c) => String(c).replace(/\\S+/g, (t) => t.startsWith('hozo-') ? t : t + ' hozo-s:' + t))",
            fallback_exprs.join(", ")
        );
        format!("{compiled}, {marked}")
    } else {
        std::iter::once(compiled)
            .chain(fallback_exprs)
            .collect::<Vec<_>>()
            .join(", ")
    };
    let mut value = format!("[{parts}].filter(Boolean).join(' ')");
    if !fallback.is_empty() {
        value.push_str(&format!(".replace(/\\S/, '{marks} $&')"));
    }
    match evaluation {
        Some(evaluation) => evaluation.wrap(source, &value),
        None => value,
    }
}
