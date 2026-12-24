//! Accessibility roles from `role` and `accessibilityRole` values.

use hozo_ir::AccessibilityRole;
use oxc_ast::ast::{
    Expression, JSXAttributeItem, JSXAttributeName, JSXAttributeValue, JSXElement, JSXExpression,
};

/// Only a statically-known `"button"`/`"link"` string literal is
/// recognized -- `accessibilityRole` drives real ARIA/native role output
/// and diagnostic suppression, so (unlike `onPress`/`disabled`, which stay
/// fully opaque) Hozo needs to actually know its value, not just its
/// span. A dynamic or unrecognized value is treated the same as absent:
/// conservative (the interactive-without-role diagnostic can still fire)
/// rather than guessing.
pub(super) fn accessibility_role_from_value(
    value: &Option<JSXAttributeValue>,
    aria: bool,
) -> Option<AccessibilityRole> {
    let literal = match value {
        Some(JSXAttributeValue::StringLiteral(lit)) => Some(lit.value.as_str()),
        Some(JSXAttributeValue::ExpressionContainer(container)) => match &container.expression {
            JSXExpression::StringLiteral(lit) => Some(lit.value.as_str()),
            _ => None,
        },
        _ => None,
    };
    role_from_literal(literal?, aria)
}

/// Whether the element's one role attribute names a role whichever way its
/// conditions go: `radio ? 'radio' : 'checkbox'`.
///
/// A second role attribute, in either spelling, is refused rather than
/// ranked: React Native prefers `role` and Web's `Pressable` prefers
/// `accessibilityRole`. The caller rules out spreads, which can carry one.
pub(super) fn every_choice_names_a_role(el: &JSXElement<'_>) -> bool {
    let mut roles = el
        .opening_element
        .attributes
        .iter()
        .filter_map(|item| match item {
            JSXAttributeItem::Attribute(attr) => match &attr.name {
                JSXAttributeName::Identifier(name)
                    if matches!(name.name.as_str(), "role" | "accessibilityRole") =>
                {
                    Some((name.name.as_str() == "role", &attr.value))
                }
                _ => None,
            },
            JSXAttributeItem::SpreadAttribute(_) => None,
        });
    let (Some((aria, value)), None) = (roles.next(), roles.next()) else {
        return false;
    };
    let Some(JSXAttributeValue::ExpressionContainer(container)) = value else {
        return false;
    };
    container
        .expression
        .as_expression()
        .is_some_and(|expression| always_names_a_role(expression, aria))
}

fn always_names_a_role(expression: &Expression<'_>, aria: bool) -> bool {
    match expression.get_inner_expression() {
        Expression::ConditionalExpression(choice) => {
            always_names_a_role(&choice.consequent, aria)
                && always_names_a_role(&choice.alternate, aria)
        }
        Expression::StringLiteral(literal) => {
            let name = literal.value.as_str();
            if aria {
                // These are real roles that say the element has none.
                crate::aria::is_role(name) && !matches!(name, "none" | "presentation" | "generic")
            } else {
                SHARED_RN_ROLES.contains(&name)
            }
        }
        _ => false,
    }
}

/// The `accessibilityRole` values with an ARIA meaning, renames included.
///
/// A dynamic value is emitted under the name it was written with, so unlike
/// a literal it cannot be moved to `role` when only ARIA has it: Android
/// announces nothing for `accessibilityRole="option"`. The names only React
/// Native has are left out because the DOM would get them as written.
const SHARED_RN_ROLES: &[&str] = &[
    "adjustable",
    "alert",
    "button",
    "checkbox",
    "combobox",
    "grid",
    "header",
    "image",
    "link",
    "list",
    "menu",
    "menubar",
    "menuitem",
    "progressbar",
    "radio",
    "radiogroup",
    "scrollbar",
    "search",
    "spinbutton",
    "switch",
    "tab",
    "tablist",
    "timer",
    "toolbar",
];

/// The ARIA roles React Native spells differently in its own vocabulary.
///
/// Only the renames. Every other React Native role name that means
/// something in ARIA *is* the ARIA name -- `checkbox`, `combobox`, `menu`,
/// `tablist` and the rest -- so membership is asked of the ARIA role list
/// rather than restated here, and a name absent from both is one this
/// platform invented.
pub(super) const RN_ROLE_RENAMES: &[(&str, &str)] = &[
    ("header", "heading"),
    ("search", "searchbox"),
    ("image", "img"),
    ("adjustable", "slider"),
];

/// Reads a role literal, in either vocabulary.
///
/// `aria` says whether the attribute was spelled `role` -- in which case
/// the value is ARIA's by definition and no rename applies. React Native's
/// `accessibilityRole` gets the renames and then the same membership test.
pub(super) fn role_from_literal(literal: &str, aria: bool) -> Option<AccessibilityRole> {
    let name = if aria {
        literal
    } else {
        RN_ROLE_RENAMES
            .iter()
            .find(|(rn, _)| *rn == literal)
            .map_or(literal, |(_, aria_name)| *aria_name)
    };
    Some(match name {
        // The two that decide an element rather than an attribute.
        "button" => AccessibilityRole::Button,
        "link" => AccessibilityRole::Link,
        _ if crate::aria::is_role(name) => AccessibilityRole::Aria(name.to_string()),
        // Not a role either vocabulary knows. Left to the backends: React
        // Native may still understand it, and the DOM will not.
        _ => AccessibilityRole::NativeOnly(literal.to_string()),
    })
}
