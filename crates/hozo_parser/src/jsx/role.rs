//! Accessibility roles from `role` and `accessibilityRole` values.

use hozo_ir::{AccessibilityRole, RN_ROLE_RENAMES, SHARED_RN_ROLES};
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
    every_literal(expression, &|name| {
        if aria {
            crate::aria::is_role(name) && !matches!(name, "none" | "presentation" | "generic")
        } else {
            SHARED_RN_ROLES.contains(&name)
        }
    })
}

pub(super) fn shared_touchable_role(value: &Option<JSXAttributeValue>) -> bool {
    let Some(JSXAttributeValue::ExpressionContainer(container)) = value else {
        return false;
    };
    container.expression.as_expression().is_some_and(|expr| {
        every_literal(expr, &|name| {
            SHARED_RN_ROLES.contains(&name) && !RN_ROLE_RENAMES.iter().any(|(rn, _)| *rn == name)
        })
    })
}

fn every_literal(expression: &Expression<'_>, accepts: &impl Fn(&str) -> bool) -> bool {
    match expression.get_inner_expression() {
        Expression::ConditionalExpression(choice) => {
            every_literal(&choice.consequent, accepts) && every_literal(&choice.alternate, accepts)
        }
        Expression::StringLiteral(literal) => accepts(literal.value.as_str()),
        _ => false,
    }
}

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
