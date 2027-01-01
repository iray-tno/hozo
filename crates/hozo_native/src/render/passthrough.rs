//! The props Hozo does not model, rendered verbatim for re-emission last,
//! less the ones an earlier step already lowered or that mean nothing on
//! React Native. A Button's spread goes through `hozoButtonProps`.

use super::*;

/// The pattern that takes out of `spread` what the author wrote after it and
/// the element has already been given before it (#3304).
///
/// Styles and classes stay in: `hozoSpreadStyles` composes those with the
/// compiled ones, in the order they were written.
fn omitted_later(node: &Node, spread: &hozo_ir::PassthroughProp) -> Option<String> {
    let composed = |name: &str| {
        matches!(name, "className" | "style")
            || node
                .primitive
                .class_slots()
                .iter()
                .any(|slot| slot.class_prop == name || slot.style_prop == Some(name))
    };
    let mut names = spread.overridden_later(&node.props.passthrough, |_| false);
    names.retain(|name| !composed(name));
    // Two are emitted under another name, which React Native ranks below the
    // one the author wrote. The spread's copy of it has to go as well.
    for (authored, emitted) in [("aria-label", "accessibilityLabel"), ("src", "source")] {
        if names.contains(&authored)
            && !names.contains(&emitted)
            && !spread.spread_excludes.iter().any(|key| key == emitted)
        {
            names.push(emitted);
        }
    }
    hozo_ir::omission_pattern(&names)
}

/// `argument` without the props `pattern` takes out of it. A spread of
/// nothing (`{...undefined}`) is allowed, and destructuring it is not.
fn without(argument: Rendered, pattern: &str) -> Rendered {
    let close = ") ?? {})";
    let text = format!("(({pattern}) => _hozoRest)(({}{close}", argument.text);
    argument.wrap(text, close.len())
}

/// Each passthrough prop that survives, in source order, with its rendering.
pub(super) fn render_passthrough<'n>(
    node: &'n Node,
    descend: &[StyleDeclaration],
    child_interaction_context: bool,
    group_ancestor: Option<GroupAncestor<'_>>,
    subtree_report: SubtreeReport,
    cx: &mut NativeRenderContext<'_>,
) -> Vec<(&'n hozo_ir::PassthroughProp, Rendered)> {
    let source = cx.source;
    let mut rendered: Vec<(&hozo_ir::PassthroughProp, Rendered)> = Vec::new();
    for prop in &node.props.passthrough {
        if node.primitive == Primitive::Button {
            if prop
                .name
                .as_deref()
                .is_some_and(|name| name.starts_with("data-"))
            {
                cx.diagnostics.push(Diagnostic {
                    code: DiagnosticCode::WebOnlyPropertyOnNative,
                    severity: Severity::Warning,
                    message: "Button `data-*` metadata requires a Web DOM dataset; React Native does not consume it. Use nativeID for a shared host identifier; metadata is not mapped to accessibility props.".to_string(),
                    span: prop.span.0,
                });
            }
            if prop.is_spread {
                let raw = &source[prop.span.0.start as usize..prop.span.0.end as usize];
                if let Some(expression) = raw
                    .trim()
                    .strip_prefix('{')
                    .and_then(|text| text.strip_suffix('}'))
                    .and_then(|text| text.trim().strip_prefix("..."))
                {
                    // Read off the source, so that the primitives written
                    // inside it lower and a captured argument reads its slot.
                    let expression = expression.trim();
                    let start = expression.as_ptr() as usize - source.as_ptr() as usize;
                    let argument = ExprRef(hozo_ir::SourceSpan {
                        start: start as u32,
                        end: (start + expression.len()) as u32,
                    });
                    let argument = render_verbatim(
                        argument,
                        &prop.nested,
                        descend,
                        child_interaction_context,
                        group_ancestor,
                        subtree_report,
                        &[],
                        None,
                        cx,
                    );
                    let argument = match omitted_later(node, prop) {
                        Some(pattern) => without(argument, &pattern),
                        None => argument,
                    };
                    cx.runtime.need_component("hozoButtonProps");
                    rendered.push((
                        prop,
                        Rendered {
                            text: format!("{{...hozoButtonProps({})}}", argument.text),
                            copies: None,
                        },
                    ));
                    continue;
                }
            }
        }
        // Already in the style array above.
        if prop.name.as_deref() == Some("style") {
            continue;
        }
        // Already lowered into a style prop just above.
        if node.primitive.class_slots().iter().any(|slot| {
            slot.style_prop.is_some()
                && (prop.name.as_deref() == Some(slot.class_prop)
                    || prop.name.as_deref() == slot.style_prop)
        }) {
            continue;
        }
        // Already translated into `accessibilityValue` above, and a View
        // does nothing with either.
        if node.primitive == Primitive::Progress
            && matches!(prop.name.as_deref(), Some("value") | Some("max"))
        {
            continue;
        }

        // A link's browser-only props. React Native's Pressable ignores
        // them, so they were harmless -- but still claimed behavior the
        // platform does not have. `external` is deliberately retained:
        // HozoLink uses it to bypass an installed application router.
        // `download` is diagnosed where the component is chosen.
        if matches!(node.primitive, Primitive::Button | Primitive::Pressable)
            && matches!(
                prop.name.as_deref(),
                Some("target") | Some("rel") | Some("download")
            )
        {
            continue;
        }
        // A rule's own two props, which are Hozo's words rather than React
        // Native's. `decorative` picks the role in `markup.rs` and
        // `orientation` picks which side gets the one pixel; a `View` does
        // nothing with either, and passing them on was two props claiming
        // something the platform does not read.
        if node.primitive == Primitive::Separator
            && matches!(
                prop.name.as_deref(),
                Some("decorative") | Some("orientation")
            )
        {
            continue;
        }
        // Keep capture slots, nested JSX and copy evidence for the value
        // when only the name of a Touchable's role has to change.
        let alias = node.props.touchable_role_alias && prop.name.as_deref() == Some("role");
        let mut span = prop.span;
        if alias {
            span.0.start += "role".len() as u32;
        }
        let mut text = render_verbatim(
            span,
            &prop.nested,
            descend,
            child_interaction_context,
            group_ancestor,
            subtree_report,
            &[],
            None,
            cx,
        );
        if alias {
            let renamed = format!("accessibilityRole{}", text.text);
            text = text.wrap(renamed, 0);
        }
        if prop.is_spread {
            if let Some(pattern) = omitted_later(node, prop) {
                if let Some(argument) = crate::spread_style::spread_argument(&text) {
                    let argument = without(argument, &pattern);
                    let spread = format!("{{...{}}}", argument.text);
                    text = argument.wrap(spread, 1);
                }
            }
        }
        rendered.push((prop, text));
    }
    rendered
}
