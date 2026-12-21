//! WCAG 2.5.3. Compare the words a voice control user sees with the
//! explicit name while the JSX literals are available. No guesses about
//! components, conditional content or labels supplied by another element.

use hozo_ir::{AccessibilityRole, Child, Diagnostic, DiagnosticCode, Primitive, PropSet, Severity};
use oxc_ast::ast::{
    JSXAttributeItem, JSXAttributeName, JSXAttributeValue, JSXElement, JSXExpression,
};

pub(super) fn check(
    el: &JSXElement,
    primitive: Primitive,
    props: &PropSet,
    children: &[Child],
    diagnostics: &mut Vec<Diagnostic>,
) {
    let Some(label) = props.accessibility_label else {
        return;
    };
    if props.takes_unseen_props() || !is_control(primitive, props) {
        return;
    }
    let Some(text) = visible_text(children) else {
        return;
    };
    let Some(name) = explicit_name(el) else {
        return;
    };
    // An empty label may fall back to the element's text. A single
    // Latin letter can be an icon, e.g. B for bold or X for close.
    let words = normalized(text);
    let symbol = words.len() == 1 && words.as_bytes()[0].is_ascii_alphabetic();
    if name.trim().is_empty() || words.is_empty() || symbol {
        return;
    }
    if normalized(&name).contains(&words) {
        return;
    }
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::A11yLabelNotInName,
        severity: Severity::Warning,
        message: format!(
            "The accessible name `{name}` does not include `{text}`. Include the visible label \
             so people can speak it to activate the control."
        ),
        span: label.0,
    });
}

fn is_control(primitive: Primitive, props: &PropSet) -> bool {
    if props
        .passthrough
        .iter()
        .any(|prop| matches!(prop.name.as_deref(), Some("role" | "accessibilityRole")))
    {
        return false;
    }
    match &props.accessibility_role {
        None if primitive == Primitive::Link => props
            .passthrough
            .iter()
            .any(|prop| prop.name.as_deref() == Some("href")),
        None => primitive == Primitive::Button,
        Some(AccessibilityRole::Button | AccessibilityRole::Link) => matches!(
            primitive,
            Primitive::Button | Primitive::Pressable | Primitive::Link
        ),
        _ => false,
    }
}

fn visible_text(children: &[Child]) -> Option<&str> {
    match children {
        [Child::Text(text)] => Some(text),
        [Child::Node(child)]
            if child.primitive == Primitive::Text
                && child.style.is_empty()
                && child.class_name_fallback.is_empty()
                && child.carried_classes.is_empty()
                && child.props == PropSet::default() =>
        {
            match child.children.as_slice() {
                [Child::Text(text)] => Some(text),
                _ => None,
            }
        }
        _ => None,
    }
}

fn explicit_name(el: &JSXElement) -> Option<String> {
    let mut label = None;
    for item in &el.opening_element.attributes {
        let JSXAttributeItem::Attribute(attr) = item else {
            return None;
        };
        let JSXAttributeName::Identifier(key) = &attr.name else {
            continue;
        };
        match key.name.as_str() {
            "aria-labelledby" | "accessibilityLabelledBy" => return None,
            "aria-hidden" | "hidden" | "accessible" => return None,
            "accessibilityElementsHidden" | "importantForAccessibility" => return None,
            "aria-label" | "accessibilityLabel" if label.is_none() => {
                label = Some(match attr.value.as_ref()? {
                    JSXAttributeValue::StringLiteral(s) => {
                        super::decode_jsx_entities(s.value.as_str())
                    }
                    JSXAttributeValue::ExpressionContainer(c) => match &c.expression {
                        JSXExpression::StringLiteral(s) => s.value.to_string(),
                        _ => return None,
                    },
                    _ => return None,
                });
            }
            "aria-label" | "accessibilityLabel" => return None,
            _ => {}
        }
    }
    label
}

// Ignore case, whitespace and punctuation, including non-ASCII punctuation.
fn normalized(text: &str) -> String {
    text.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}
