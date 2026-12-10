//! A `TextInput`'s React Native props in the DOM's spelling: `onChangeText`
//! through the fallback's wrapper, `editable`/`readOnly`, `secureTextEntry`,
//! `autoCorrect`, the input mode, and a textarea's rows.

use hozo_ir::{ExprRef, Node, PassthroughProp, SourceSpan};

use crate::*;

fn is_color(prop: &PassthroughProp) -> bool {
    matches!(prop.name.as_deref(), Some("cursorColor" | "selectionColor"))
}

/// Select the props that must resolve together. With a spread, its style and
/// colors can win independently: translate the merged RN props, not each JSX
/// attribute into a separate DOM style. Without a spread, leave unrelated
/// named props (including React's key) in JSX.
pub(super) fn caret_prop_group(node: &Node, tag: &str, fallback: bool) -> Option<bool> {
    (node.primitive == Primitive::TextInput
        && !fallback
        && matches!(tag, "input" | "textarea")
        && node.props.passthrough.iter().any(is_color))
    .then(|| node.props.passthrough.iter().any(|prop| prop.is_spread))
}

pub(super) fn in_caret_group(prop: &PassthroughProp, with_spreads: bool) -> bool {
    with_spreads || is_color(prop) || prop.name.as_deref() == Some("style")
}

pub(super) fn emit_caret_group(
    node: &Node,
    tag: &str,
    with_spreads: bool,
    attrs: &mut String,
    copies: &mut Option<Vec<SourceCopy>>,
    cx: &mut WebRenderContext<'_>,
) {
    // Keep an explicit React key as a JSX attribute, not a key inside a
    // generated spread (which React's development runtime warns about).
    let is_key = |prop: &PassthroughProp| prop.name.as_deref() == Some("key");
    if with_spreads {
        for prop in node.props.passthrough.iter().filter(|prop| is_key(prop)) {
            attrs.push(' ');
            source_evidence::append(attrs, copies, render_verbatim(prop.span, &prop.nested, cx));
        }
    }
    attrs.push_str(" {...hozoTextInputDomProps({");
    for prop in &node.props.passthrough {
        if !in_caret_group(prop, with_spreads) || is_key(prop) {
            continue;
        }
        let raw = authored_text(cx.source, prop.span);
        if prop.is_spread {
            let inner = raw[1..raw.len() - 1].trim_start();
            let argument = inner.strip_prefix("...").unwrap_or(inner).trim_start();
            let omitted =
                omit_moved_later_names(prop, &node.props.passthrough, |name| name == "key");
            let (open, close) = match omitted {
                Some(pattern) => (format!("...(({pattern}) => _hozoRest)(("), ") ?? {}), "),
                None => ("...(".to_owned(), "), "),
            };
            // The spread may be captured by a dynamic class evaluation plan.
            let value = hozo_ir::attribute_capture::slice(cx.source, argument);
            spread_argument(prop, &value, &open, close, attrs, copies, cx);
            continue;
        }

        let (name, value) = raw
            .split_once('=')
            .map_or((raw, None), |(name, value)| (name, Some(value.trim())));
        let name = prop.name.as_deref().unwrap_or(name.trim());
        if passthrough::NATIVE_ONLY_PROPS.contains(&name) {
            continue;
        }
        // Use a computed key so even "__proto__" is an ordinary prop.
        attrs.push_str(&format!("[{name:?}]: "));
        match value {
            None => attrs.push_str("true"),
            Some(value) if value.starts_with(['\'', '"']) => {
                let value = hozo_parser::jsx_attribute_string(&value[1..value.len() - 1]);
                attrs.push_str(&format!("{value:?}"));
            }
            Some(value) => {
                let value = value
                    .strip_prefix('{')
                    .and_then(|value| value.strip_suffix('}'))
                    .unwrap_or(value)
                    .trim_start();
                let start = value.as_ptr() as usize - cx.source.as_ptr() as usize;
                attrs.push('(');
                source_evidence::append(
                    attrs,
                    copies,
                    render_verbatim(
                        ExprRef(SourceSpan {
                            start: start as u32,
                            end: (start + value.len()) as u32,
                        }),
                        &prop.nested,
                        cx,
                    ),
                );
                attrs.push(')');
            }
        }
        attrs.push_str(", ");
    }
    attrs.push_str(if tag == "textarea" {
        "}, true)}"
    } else {
        "})}"
    });
}

pub(crate) fn text_input_attrs(node: &Node, source: &str, attrs: &mut String) {
    // Every one of these was passed through before, which is the right
    // default for a prop only React Native has and the wrong one for a
    // prop the DOM has and spells differently. `onChangeText` reached
    // `<input onChangeText={…}>`: the field rendered, React warned, and
    // typing in it did nothing.
    if !node.props.text_input.is_empty() {
        let text_input = &node.props.text_input;
        if let Some(handler) = text_input.on_change_text {
            // The wrapper the fallback `TextInput` in `@hozo/core` has
            // always written, generated here instead. Parenthesised
            // because the handler is an arbitrary expression and
            // `a || b` beside a call would bind the wrong way. Optional,
            // because a wrapper passing its own optional prop on hands
            // over `undefined`, and typing must not throw (#1118).
            attrs.push_str(&format!(
                " onChange={{(event) => ({})?.(event.target.value)}}",
                source_text(source, handler),
            ));
        }
        // Two spellings of one attribute. React Native 0.87 has both, so
        // an author may write either, and `editable` is the negative of
        // the two -- `editable={false}` is `readOnly`.
        if let Some(editable) = text_input.editable.as_ref() {
            attrs.push_str(&match editable {
                hozo_ir::ConditionExpr::Static(true) => String::new(),
                hozo_ir::ConditionExpr::Static(false) => " readOnly".to_string(),
                other => format!(" readOnly={{!({})}}", render_condition_expr(source, other)),
            });
        }
        if let Some(read_only) = text_input.read_only.as_ref() {
            attrs.push_str(&boolean_attribute("readOnly", read_only, source));
        }
        if let Some(required) = text_input.required.as_ref() {
            attrs.push_str(&boolean_attribute("required", required, source));
        }
        if let Some(auto_correct) = text_input.auto_correct.as_ref() {
            attrs.push_str(&match auto_correct {
                hozo_ir::ConditionExpr::Static(true) => " autoCorrect=\"on\"".to_string(),
                hozo_ir::ConditionExpr::Static(false) => " autoCorrect=\"off\"".to_string(),
                other => format!(
                    // Evaluate an arbitrary author expression once, preserving
                    // `undefined` (the platform default) rather than disabling it.
                    " autoCorrect={{((value) => value === undefined ? undefined : value ? 'on' : 'off')({})}}",
                    render_condition_expr(source, other),
                ),
            });
        }
        if let Some(secure) = text_input.secure_text_entry.as_ref() {
            attrs.push_str(&match secure {
                hozo_ir::ConditionExpr::Static(true) => " type=\"password\"".to_string(),
                hozo_ir::ConditionExpr::Static(false) => String::new(),
                other => format!(
                    " type={{({}) ? 'password' : 'text'}}",
                    render_condition_expr(source, other),
                ),
            });
        }
        if let Some(mode) = text_input.dom_input_mode() {
            attrs.push_str(&format!(" inputMode=\"{mode}\""));
        }
        // `numberOfLines` is only `rows` on the element `multiline`
        // produces. On an `<input>` there are no rows to set.
        if let Some(rows) = text_input.number_of_lines.filter(|_| is_textarea(node)) {
            attrs.push_str(&format!(" rows={{{}}}", source_text(source, rows)));
        }
    }
}
