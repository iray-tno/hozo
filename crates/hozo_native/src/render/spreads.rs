//! Held styles composed through the element's spreads (#1054): the props
//! from the first spread to the last become one helper call, so a style a
//! spread carries composes after the compiled one instead of replacing it.

use super::*;

/// What the children a spread brings are called where they are drawn.
pub(super) const GIVEN: &str = "hozoGiven";

/// An element's spreads in what it writes, and as the one object they make.
pub(super) struct SpreadProps {
    written: std::ops::Range<usize>,
    object: Rendered,
    /// A `key` between the spreads. React takes it from an attribute, and
    /// warns about one that arrives in an object.
    key: Option<Rendered>,
}

impl SpreadProps {
    /// Passes the spreads through `hozoSpreadChildren`, which gives `body`
    /// the children they bring and puts what it makes in their place. Each is
    /// still evaluated once, in its place among the props, so this holds for
    /// a call (`{...make()}`) as for a name.
    pub(super) fn draw_children(
        self,
        body: &str,
        props_text: &mut String,
        copies: &mut Option<Vec<hozo_ir::SourceCopy>>,
        cx: &mut NativeRenderContext<'_>,
    ) {
        cx.runtime.need_component("hozoSpreadChildren");
        let close = format!(", ({GIVEN}) => {body})}}");
        let text = format!("{{...hozoSpreadChildren({}{close}", self.object.text);
        let mut object = self.object.wrap(text, close.len());
        if let Some(mut key) = self.key {
            key.text.push(' ');
            key.append(object);
            object = key;
        }
        let after = props_text.split_off(self.written.end);
        props_text.truncate(self.written.start);
        let moved = object.text.len() as isize - self.written.len() as isize;
        if let Some(copies) = copies {
            copies.retain_mut(|copy| {
                if copy.emitted_start >= self.written.end {
                    copy.emitted_start = copy.emitted_start.wrapping_add_signed(moved);
                    copy.emitted_end = copy.emitted_end.wrapping_add_signed(moved);
                    return true;
                }
                copy.emitted_end <= self.written.start
            });
        }
        object.append_into(props_text, copies);
        props_text.push_str(&after);
    }
}

fn is_key(prop: &hozo_ir::PassthroughProp) -> bool {
    !prop.is_spread && prop.name.as_deref() == Some("key")
}

/// An attribute whose value is not JavaScript as it is written: a string with
/// JSX's entities, or an element.
fn rewritten_attribute(raw: &Rendered, evidence: bool) -> Option<Rendered> {
    let (name, value) = raw.text.trim().split_once('=')?;
    let value = value.trim();
    let value = match value.chars().next()? {
        quote @ ('"' | '\'') => crate::style::js_string(&hozo_parser::jsx_attribute_string(
            value.strip_prefix(quote)?.strip_suffix(quote)?,
        )),
        '<' => format!("({value})"),
        _ => return None,
    };
    let mut object = Rendered::new(evidence);
    object.text = format!("{{ \"{}\": {value} }}", name.trim());
    Some(object)
}

/// The spreads and what is between them as one object, in source order.
fn merged(rendered: &[(&hozo_ir::PassthroughProp, Rendered)], evidence: bool) -> Option<Rendered> {
    if let [(_, only)] = rendered {
        return crate::spread_style::spread_argument(only);
    }
    let mut object = Rendered::new(evidence);
    object.text.push_str("{ ");
    for (index, (prop, text)) in rendered
        .iter()
        .filter(|(prop, _)| !is_key(prop))
        .enumerate()
    {
        object
            .text
            .push_str(if index == 0 { "..." } else { ", ..." });
        object.append(if prop.is_spread {
            crate::spread_style::spread_argument(text)?
        } else {
            crate::spread_style::attribute_object(text)
                .or_else(|| rewritten_attribute(text, evidence))?
        });
    }
    object.text.push_str(" }");
    Some(object)
}

/// Appends the passthrough props to `props_text`, grouping the spreads with
/// the held styles when they can be taken apart. Returns the source copies
/// recorded for them, when the context collects source evidence, and where the
/// spreads are.
pub(super) fn append_passthrough(
    node: &Node,
    rendered: Vec<(&hozo_ir::PassthroughProp, Rendered)>,
    held: &crate::spread_style::HeldStyles<'_>,
    project_spread_gap: bool,
    props_text: &mut String,
    cx: &mut NativeRenderContext<'_>,
) -> (Option<Vec<hozo_ir::SourceCopy>>, Option<SpreadProps>) {
    // Held styles go through the spreads, with whatever sits between them,
    // in source order. A shape between the spreads that cannot be taken
    // apart keeps the old emission rather than a guessed one -- and says
    // so, because that emission lets a spread's style replace the compiled
    // one, which is the bug composing exists to fix (#1054).
    let spreads: Vec<usize> = (0..rendered.len())
        .filter(|&index| rendered[index].0.is_spread)
        .collect();
    let group = match (held.held.is_empty(), spreads.first(), spreads.last()) {
        (false, Some(&first), Some(&last)) => {
            let mut args = Vec::new();
            let mut refused = None;
            for (prop, text) in &rendered[first..=last] {
                let arg = if prop.is_spread {
                    crate::spread_style::spread_argument(text)
                } else {
                    crate::spread_style::attribute_object(text)
                };
                match arg {
                    Some(arg) => args.push(arg),
                    None => {
                        refused = Some(*prop);
                        break;
                    }
                }
            }
            if let Some(prop) = refused {
                let names = held
                    .held
                    .iter()
                    .map(|(name, _)| format!("`{name}`"))
                    .collect::<Vec<_>>()
                    .join(", ");
                cx.diagnostics.push(Diagnostic {
                    code: DiagnosticCode::UnsafePropSpreadAfterStyle,
                    severity: Severity::Warning,
                    message: format!(
                        "A prop between this element's spreads is written in a form Hozo does not \
                         take apart (an entity in a string, or an element as the value), so on \
                         Native a {names} the spreads carry replaces the compiled one instead of \
                         composing after it. Write the value in braces, or move the prop outside \
                         the spreads."
                    ),
                    span: prop.span.0,
                });
                None
            } else {
                Some((first, last, args))
            }
        }
        _ => None,
    };
    let mut prop_copies = cx.source_evidence.then(Vec::new);
    let mut spread_props = None;
    match group {
        Some((first, last, args)) => {
            let after = rendered[last].0.span.0.start;
            let written_last: Vec<String> = held
                .held
                .iter()
                .map(|(name, _)| name.clone())
                .filter(|name| {
                    node.props.passthrough.iter().any(|prop| {
                        !prop.is_spread
                            && prop.name.as_deref() == Some(name.as_str())
                            && prop.span.0.start > after
                    })
                })
                .collect();
            // A caller's style through a spread loses its inline edges to a
            // class's start/end exactly as a named `style` would (#2050), so
            // the same elements compose it through the edge-aware boundary.
            let edges = crate::render::class_fallback::has_runtime_classes(node)
                || crate::edge_projection::writes_logical_inline(&node.style);
            let helper_text;
            let helper = if edges {
                cx.runtime.need_component("hozoEdgeSpreadStyles");
                cx.runtime.need_native("I18nManager");
                helper_text = format!(
                    "hozoEdgeSpreadStyles(I18nManager.isRTL, I18nManager.doLeftAndRightSwapInRTL, {project_spread_gap})"
                );
                helper_text.as_str()
            } else if project_spread_gap {
                cx.runtime.need_component("hozoGapSpreadStyles");
                "hozoGapSpreadStyles"
            } else {
                cx.runtime.need_component("hozoSpreadStyles");
                "hozoSpreadStyles"
            };
            let mut group = Some(crate::spread_style::helper_call(
                &held.held,
                &written_last,
                args,
                helper,
                cx.source_evidence,
            ));
            for (index, (_, text)) in rendered.into_iter().enumerate() {
                if index == first {
                    let group = group.take().expect("one first spread");
                    let object = crate::spread_style::spread_argument(&group);
                    let start = props_text.len() + 1;
                    group.append_into(props_text, &mut prop_copies);
                    spread_props = object.map(|object| SpreadProps {
                        written: start..props_text.len(),
                        object,
                        key: None,
                    });
                }
                if index < first || index > last {
                    props_text.push(' ');
                    text.append_into(props_text, &mut prop_copies);
                }
                // Grouped props retain only their actual surviving argument
                // fragments, never the generated keys/braces/helper prefix.
            }
        }
        None => {
            for (name, value) in &held.held {
                props_text.push_str(&format!(" {name}={{{value}}}"));
            }
            // What cannot be taken apart between two spreads stays as it is
            // written, and the last of them is asked alone.
            let object = match (spreads.first(), spreads.last()) {
                (Some(&first), Some(&last)) => merged(&rendered[first..=last], cx.source_evidence)
                    .map(|object| (first, last, object))
                    .or_else(|| {
                        let object = merged(&rendered[last..=last], cx.source_evidence)?;
                        Some((last, last, object))
                    }),
                _ => None,
            };
            let key = object.as_ref().and_then(|(first, last, _)| {
                let (_, key) = rendered[*first..=*last]
                    .iter()
                    .find(|(prop, _)| is_key(prop))?;
                Some(key.project(key.text.clone(), 0..key.text.len(), 0))
            });
            let mut start = 0;
            let mut end = 0;
            for (index, (_, text)) in rendered.into_iter().enumerate() {
                props_text.push(' ');
                if object.as_ref().is_some_and(|(first, ..)| *first == index) {
                    start = props_text.len();
                }
                text.append_into(props_text, &mut prop_copies);
                if object.as_ref().is_some_and(|(_, last, _)| *last == index) {
                    end = props_text.len();
                }
            }
            spread_props = object.map(|(_, _, object)| SpreadProps {
                written: start..end,
                object,
                key,
            });
        }
    }
    (prop_copies, spread_props)
}
