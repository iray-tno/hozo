//! The element's declarations that are neither a React Native style nor
//! lowered elsewhere: each is reported, as Web-only or as not yet wired.

use super::*;

/// Reports what a secondary class slot drops, the way `report_refused` does for
/// `className` (#2794).
///
/// The slot's element is drawn by the pattern, which has no grid, measuring or
/// backdrop host to hand these to, so nothing is lowered elsewhere. A warning
/// where `className` has an error: the class list is often one written for both
/// platforms, and the rest of it applies.
pub(super) fn report_slot_dropped(
    slot: &str,
    style: &[StyleDeclaration],
    span: hozo_ir::SourceSpan,
    node: &Node,
    theme: &Theme,
    diagnostics: &mut Vec<Diagnostic>,
) {
    let mut found = Vec::new();
    // What a lowered value would need at run time; none is.
    let mut unused = RuntimeNeeds::default();
    let backdrop = report_refused(
        style,
        Lowered::default(),
        node,
        theme,
        &mut unused,
        &mut found,
    );
    if matches!(backdrop, Some(NativeBackdropFilter::Blur(_))) {
        found.push(unwired_variant(
            node,
            "`backdropFilter` needs a `View` of your own on Native; a pattern's part has no layer to draw it",
            Severity::Warning,
        ));
    }
    let mut said: Vec<String> = Vec::new();
    for diagnostic in found {
        // One utility can be several declarations, all refused alike.
        if said.contains(&diagnostic.message) {
            continue;
        }
        said.push(diagnostic.message.clone());
        diagnostics.push(Diagnostic {
            severity: Severity::Warning,
            message: format!("{slot}: {}", diagnostic.message),
            span,
            ..diagnostic
        });
    }
}

/// `3xl:p-4`, `max-w-page` or `@page:p-4`, where the name is a breakpoint or
/// a container size the project added.
///
/// The parser has no theme, so to it these are names it does not know, and
/// it carries the class for the project's own stylesheet. There is none on
/// React Native, so the style is lost, and only here is that known.
pub(super) fn report_added_names(node: &Node, theme: &Theme, diagnostics: &mut Vec<Diagnostic>) {
    for class in &node.carried_classes {
        let Some((what, instead)) = added_name(class, theme) else {
            continue;
        };
        diagnostics.push(Diagnostic {
            code: DiagnosticCode::TailwindVariantNotSupported,
            severity: Severity::Warning,
            message: format!(
                "{what} this project adds, and Hozo compiles only Tailwind's own names, so `{class}` produces no style on React Native. An arbitrary width (`{instead}`) is compiled."
            ),
            span: node.span,
        });
    }
}

/// What the added name in `class` is, and the same width written out.
fn added_name(class: &str, theme: &Theme) -> Option<(String, String)> {
    let mut parts = class.rsplit(':');
    let utility = parts.next()?.trim_matches('!');
    for variant in parts {
        if let Some(px) = theme.added_breakpoint_px(variant) {
            return Some((
                format!("`{variant}:` is a breakpoint"),
                format!("min-[{px}px]:"),
            ));
        }
        if let Some(query) = variant.strip_prefix('@') {
            let (side, name) = match query.strip_prefix("max-") {
                Some(name) => ("max", name),
                None => ("min", query.strip_prefix("min-").unwrap_or(query)),
            };
            let (name, label) = name.split_at(name.find('/').unwrap_or(name.len()));
            if let Some(px) = theme.added_container_px(name) {
                return Some((
                    format!("`{variant}:` names a container size"),
                    format!("@{side}-[{px}px]{label}:"),
                ));
            }
        }
    }
    // The families that read the container scale, as `parse_inline_size_suffix`
    // is asked for them.
    [
        "w-",
        "min-w-",
        "max-w-",
        "basis-",
        "inline-",
        "min-inline-",
        "max-inline-",
        "columns-",
    ]
    .into_iter()
    .find_map(|family| {
        let name = utility.strip_prefix(family)?;
        let px = theme.added_container_px(name)?;
        Some((
            format!("`{name}` is a container size"),
            format!("{family}[{px}px]"),
        ))
    })
}

/// What earlier steps of `render_node` already lowered into props or
/// another channel, so their declarations are neither styles nor refusals.
#[derive(Clone, Copy, Default)]
pub(super) struct Lowered {
    pub(super) svg_paint: bool,
    pub(super) grid: bool,
    pub(super) grid_item: bool,
    pub(super) transition: bool,
    pub(super) truncation: bool,
    pub(super) text_break: bool,
    pub(super) ios_line_break: bool,
    pub(super) line_break: bool,
    pub(super) keyframes: bool,
    pub(super) self_measured: bool,
    pub(super) parent_measured: bool,
    pub(super) parent_measured_space: bool,
}

pub(super) fn native_backdrop_filter(
    declaration: &StyleDeclaration,
    runtime: &mut RuntimeNeeds,
) -> Option<NativeBackdropFilter> {
    if declaration.condition != Condition::Always {
        return None;
    }
    match &declaration.property {
        StyleProperty::BackdropFilter(FilterFunction::None, _) => Some(NativeBackdropFilter::None),
        StyleProperty::BackdropFilter(FilterFunction::Blur, value) => {
            let inner = value.strip_prefix("blur(")?.strip_suffix(')')?;
            if let Some(px) = hozo_ir::resolve_native_length_px(inner).filter(|px| *px >= 0.0) {
                return Some(NativeBackdropFilter::Blur(px.to_string()));
            }
            let expr = crate::layout::viewport_length_str(inner, true)?;
            runtime.hooks.push(RuntimeHook::Viewport);
            Some(NativeBackdropFilter::Blur(expr))
        }
        _ => None,
    }
}

/// Reports every declaration in `style` this platform cannot hold, and
/// returns the unconditional backdrop filter, which is rendered as a host.
pub(super) fn report_refused(
    style: &[StyleDeclaration],
    elsewhere: Lowered,
    node: &Node,
    theme: &Theme,
    runtime: &mut RuntimeNeeds,
    diagnostics: &mut Vec<Diagnostic>,
) -> Option<NativeBackdropFilter> {
    let mut backdrop_filter = None;
    let mut transition_said = false;

    for declaration in style {
        if is_viewport_sized(&declaration.property)
            || crate::measured::is_container_sized(&declaration.property)
            || (elsewhere.self_measured && crate::measured::is_self_measured(&declaration.property))
            || (elsewhere.parent_measured
                && crate::measured::is_parent_measured(&declaration.property))
            || (elsewhere.parent_measured_space
                && crate::measured::is_parent_measured_space(&declaration.property))
        {
            continue;
        }
        // Parent-relative `%`-mixed `calc()` without a measurable same-component
        // parent (component root, custom component boundary, ScrollView/FlatList,
        // HozoGrid cell, or `display: contents`). See Decision 015.
        if !elsewhere.parent_measured {
            if let Some(css) = crate::measured::parent_measured_css_text(&declaration.property) {
                diagnostics.push(Diagnostic {
                    code: DiagnosticCode::WebOnlyPropertyOnNative,
                    severity: Severity::Error,
                    message: format!(
                        "`{css}` resolves `%` against a parent box Hozo cannot measure from this \
                         component (component root, custom component boundary, `ScrollView`/`FlatList`, \
                         `HozoGrid` cell, or `display: contents`). Put `@container` on the ancestor \
                         and use `cqw`/`cqh` (e.g. `calc(100cqw - 2rem)`), keep the parent `<View>` \
                         in the same component, or use flex/viewport sizing -- see \
                         docs/decisions/015-parent-calc-stays-within-the-component.md."
                    ),
                    span: node.span,
                });
                continue;
            }
        }
        // Lowered as a prop just above, so it must not also be reported as
        // a style this platform cannot hold.
        if elsewhere.svg_paint
            && match &declaration.property {
                StyleProperty::Fill(c) | StyleProperty::Stroke(c) => c.is_valid_native_color(),
                StyleProperty::StrokeWidth(width) => width.px(theme).is_some(),
                _ => false,
            }
        {
            continue;
        }
        if elsewhere.grid && grid_absorbs(&declaration.property) {
            continue;
        }
        if !elsewhere.grid
            && matches!(declaration.property, StyleProperty::GridTemplateRows(_))
            && crate::grid::grid_rows_needs_definite_height(style)
        {
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::WebOnlyPropertyOnNative,
                severity: Severity::Error,
                message: "`grid-template-rows` with `%` or `%`-mixed `calc()` requires a definite \
                          height on the grid container on React Native (e.g. `h-64`, `h-screen`, \
                          or `h-full`); on an auto-height grid, percentage row tracks are indefinite."
                    .to_string(),
                span: node.span,
            });
            continue;
        }
        if let Some(filter) = native_backdrop_filter(declaration, runtime) {
            backdrop_filter = Some(filter);
            continue;
        }
        if elsewhere.grid_item
            && matches!(
                declaration.property,
                StyleProperty::GridColumn(_)
                    | StyleProperty::GridColumnStart(_)
                    | StyleProperty::GridColumnEnd(_)
                    | StyleProperty::GridRow(_)
                    | StyleProperty::GridRowStart(_)
                    | StyleProperty::GridRowEnd(_)
            )
        {
            continue;
        }
        if elsewhere.transition
            && matches!(
                declaration.property,
                StyleProperty::TransitionProperty(_)
                    | StyleProperty::TransitionDuration(..)
                    | StyleProperty::TransitionDelay(..)
                    | StyleProperty::TransitionTimingFunction(..)
            )
        {
            continue;
        }
        if elsewhere.truncation && is_truncation_declaration(&declaration.property) {
            continue;
        }
        // How text breaks into lines. The Web has five properties for it and
        // React Native a prop for a few of their values, on one platform
        // each, so most of these have nothing to become here. That is a difference in where lines fall, not a layout
        // that is wrong, so it is a warning -- it used to be the Web-only
        // error, which stopped the Native build for a `text-balance` in a
        // component written once for both.
        if let Some((name, value)) = crate::text::line_breaking(&declaration.property) {
            {
                let lowered = elsewhere.text_break
                    && name == "text-wrap"
                    && matches!(value.as_str(), "balance" | "pretty")
                    && declaration.condition == Condition::Always;
                // The platform's own behaviour already -- for Tailwind's
                // `break-normal` and `text-wrap`, which reset rather than ask.
                // A declaration written out (StyleX, `[line-break:normal]`) is
                // still reported: someone set it on purpose, and the StyleX
                // scorecard holds its Web-only properties to saying so.
                let default = match &declaration.property {
                    StyleProperty::KeywordPair(..) => value == "normal",
                    StyleProperty::Keyword("text-wrap", "wrap") => true,
                    _ => false,
                };
                // Undone by a later declaration of the same property, so it
                // holds on no platform and there is nothing to report.
                let overridden = declaration.condition == Condition::Always
                    && style
                        .iter()
                        .skip_while(|other| !std::ptr::eq(*other, declaration))
                        .skip(1)
                        .filter(|other| other.condition == Condition::Always)
                        .filter_map(|other| crate::text::line_breaking(&other.property))
                        .any(|(other, _)| other == name);
                if !lowered && !default && !overridden {
                    let keep_all_on_text = elsewhere.ios_line_break
                        && name == "word-break"
                        && value == "keep-all"
                        && declaration.condition == Condition::Always;
                    // Lowered and still said, as `break-keep` is: only some
                    // Android devices act on it.
                    let on_android = elsewhere.line_break
                        && declaration.condition == Condition::Always
                        && (name == "line-break" || value == "auto-phrase");
                    // Values React Native has a `Text` prop for, written
                    // where that prop cannot go.
                    let has_prop = match name.as_str() {
                        "text-wrap" => matches!(value.as_str(), "balance" | "pretty"),
                        "line-break" => {
                            matches!(value.as_str(), "auto" | "loose" | "normal" | "strict")
                        }
                        "word-break" => value == "auto-phrase",
                        _ => false,
                    };
                    let reason = if keep_all_on_text {
                        "iOS keeps Korean words whole (`lineBreakStrategyIOS=\"hangul-word\"`, \
                         set here), but still breaks Chinese and Japanese between characters, \
                         and Android has no control for it"
                    } else if on_android && value == "auto-phrase" {
                        "Android breaks by phrase here (`wordBreak`) from Android 13 and React \
                         Native 0.89, and only when the device's language has phrases to break \
                         at, as Japanese does. iOS has no control for it"
                    } else if on_android {
                        "Android applies it here (`lineBreak`) from Android 13 and React Native \
                         0.89. iOS has no control for it"
                    } else if has_prop {
                        if declaration.condition == Condition::Always {
                            "React Native sets it on the `Text` that holds the words, and this \
                             element is not one"
                        } else {
                            "React Native sets it as a `Text` prop, which a variant cannot switch"
                        }
                    } else {
                        "React Native's `Text` has no prop for it, so the platform decides. Its \
                         default already keeps closing punctuation off the start of a line"
                    };
                    diagnostics.push(Diagnostic {
                        code: DiagnosticCode::WebOnlyPropertyOnNative,
                        severity: Severity::Warning,
                        // A StyleX declaration keeps the reason its
                        // property is refused everywhere else (it names
                        // StyleX's Web surface); only the weight changes.
                        message: match declaration.property.unsupported_on_native() {
                            Some(refusal)
                                if !on_android
                                    && matches!(
                                        declaration.property,
                                        StyleProperty::WebOnly(..)
                                    ) =>
                            {
                                format!(
                                    "{refusal}. Lines fall where React Native puts them here; on \
                                     Web it applies as written."
                                )
                            }
                            _ if on_android => format!(
                                "`{name}: {value}`: {reason}. Elsewhere lines fall where React \
                                 Native puts them; on Web it applies as written."
                            ),
                            _ => format!(
                                "`{name}: {value}`: {reason}. Lines fall where React Native puts \
                                 them here; on Web it applies as written."
                            ),
                        },
                        span: node.span,
                    });
                }
                continue;
            }
        }
        if elsewhere.keyframes && crate::keyframes::is_timing(&declaration.property) {
            continue;
        }
        if let StyleProperty::PlaceholderColor(color) = &declaration.property {
            if color.is_valid_native_color() {
                if let Some(reason) = placeholder_only_reason(&declaration.property) {
                    let reason = if node.primitive == Primitive::TextInput {
                        "this condition cannot drive TextInput's placeholderTextColor prop on React Native".to_string()
                    } else {
                        reason
                    };
                    diagnostics.push(unwired_variant(node, &reason, Severity::Error));
                    continue;
                }
            }
        }
        if let StyleProperty::CaretColor(color) = &declaration.property {
            if color.is_valid_native_color() {
                let reason = if node.primitive == Primitive::TextInput {
                    "this condition cannot drive TextInput's cursorColor prop on React Native"
                        .to_string()
                } else {
                    caret_only_reason()
                };
                diagnostics.push(unwired_variant(node, &reason, Severity::Error));
                continue;
            }
        }
        if let Some(reason) = truncation_only_reason(&declaration.property) {
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::WebOnlyPropertyOnNative,
                severity: Severity::Error,
                message: reason,
                span: node.span,
            });
            continue;
        }
        // Survived the fold above, so there was no font size to resolve it
        // against. Reported as unwired rather than Web-only: the platform
        // can hold the value, and writing a `text-*` on the same element is
        // all it takes.
        if let Some(reason) = font_relative_reason(&declaration.property) {
            diagnostics.push(unwired_variant(node, &reason, Severity::Error));
            continue;
        }
        // Possible on the platform, unbuilt here. Named apart from the
        // Web-only refusals so the two don't blur together -- see
        // `DiagnosticCode::NotWiredOnNative`.
        if let Some(reason) = declaration.property.not_wired_on_native() {
            diagnostics.push(unwired_variant(node, &reason, Severity::Error));
            continue;
        }
        // What changes ends up looking the same, only without the movement,
        // so it does not stop the build. One utility is three declarations
        // of it, which is one thing to say.
        if matches!(
            declaration.property,
            StyleProperty::TransitionProperty(_)
                | StyleProperty::TransitionDuration(..)
                | StyleProperty::TransitionDelay(..)
                | StyleProperty::TransitionTimingFunction(..)
        ) {
            // `transition-none` asks for what happens anyway.
            let asks_for_none = matches!(
                &declaration.property,
                StyleProperty::TransitionProperty(name) if name == "none"
            );
            if asks_for_none {
                continue;
            }
            if let Some(reason) = crate::style::refusal(&declaration.property, theme) {
                if !std::mem::replace(&mut transition_said, true) {
                    diagnostics.push(Diagnostic {
                        code: DiagnosticCode::WebOnlyPropertyOnNative,
                        severity: Severity::Warning,
                        message: format!(
                            "{reason}, and Hozo has nothing to animate on this element, so a \
                             change shows at once here; on Web it animates as written."
                        ),
                        span: node.span,
                    });
                }
            }
            continue;
        }
        // Refused rather than dropped: silently ignoring a `block`/`grid`
        // would leave a layout that looks right on Web and is wrong on
        // device with nothing pointing at the cause. When guarded by a
        // `supports-[...]:` query that statically evaluates to false on
        // Native (e.g. `supports-[display:grid]:grid`), downgrade to a
        // warning so cross-platform progressive enhancement builds cleanly.
        if let Some(reason) = crate::style::refusal(&declaration.property, theme) {
            let severity = if crate::conditions::supports::statically_false(&declaration.condition)
            {
                Severity::Warning
            } else {
                Severity::Error
            };
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::WebOnlyPropertyOnNative,
                severity,
                message: format!("{reason} -- this utility is Web-only."),
                span: node.span,
            });
        }
    }
    backdrop_filter
}
