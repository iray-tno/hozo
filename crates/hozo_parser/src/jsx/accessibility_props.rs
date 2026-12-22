//! React Native's identity, accessibility and layout props -- IDs, pointer
//! events, state, value, live region, focusable, onLayout, a heading's level
//! and a list's order -- captured for each backend to write in its own
//! spelling instead of passed through.

use hozo_ir::{ConditionExpr, Diagnostic, HeadingLevel, Primitive, PropSet, SourceSpan};
use oxc_ast::ast::{Expression, JSXAttribute, JSXAttributeValue, JSXExpression};
use oxc_span::GetSpan;

use super::props::{attribute_literal, capture_prop_expr, object_literal_keys, passthrough_prop};
use super::scope::Scope;
use super::{to_expr_ref, to_span};
use crate::aria_check::{check_mixed, Range};

/// Keep literals only until the rest of this element is known. A later
/// prop may change the role or introduce a competing ARIA spelling.
#[derive(Default)]
pub(super) struct Literals {
    range: Range,
    mixed: Option<SourceSpan>,
}

impl Literals {
    pub(super) fn check(self, props: &PropSet, diagnostics: &mut Vec<Diagnostic>) {
        if props.accessibility_value_keys.is_none() && self.mixed.is_none() {
            return;
        }
        if props.takes_unseen_props() {
            return;
        }
        // A spread or computed key inside either object invalidates the
        // whole set of keys, including the literals visited before it.
        if props.accessibility_value_keys.is_some()
            && !props.passthrough.iter().any(|prop| {
                matches!(
                    prop.name.as_deref(),
                    Some("aria-valuemin" | "aria-valuemax" | "aria-valuenow")
                )
            })
        {
            self.range.check(
                [
                    "accessibilityValue.min",
                    "accessibilityValue.max",
                    "accessibilityValue.now",
                ],
                diagnostics,
            );
        }
        if let Some(span) = self.mixed {
            let direct = props
                .passthrough
                .iter()
                .any(|prop| prop.name.as_deref() == Some("aria-checked"));
            if props.accessibility_state_keys.is_some() && !direct {
                check_mixed(props, "accessibilityState.checked", span, diagnostics);
            }
        }
    }

    fn record_value(&mut self, key: &str, value: &Expression) {
        let slot = match key {
            "min" => &mut self.range.min,
            "max" => &mut self.range.max,
            "now" => &mut self.range.now,
            _ => return,
        };
        // A later dynamic member also replaces an earlier literal.
        *slot = number(value).map(|n| (n, to_span(value.span())));
    }
}

fn number(value: &Expression) -> Option<f64> {
    let n = match value {
        Expression::NumericLiteral(n) => n.value,
        Expression::UnaryExpression(unary)
            if unary.operator == oxc_syntax::operator::UnaryOperator::UnaryNegation =>
        {
            let Expression::NumericLiteral(n) = &unary.argument else {
                return None;
            };
            -n.value
        }
        _ => return None,
    };
    n.is_finite().then_some(n)
}

/// Whether `name` is one of these props on this primitive.
pub(super) fn reads(primitive: Primitive, name: &str) -> bool {
    match name {
        "testID"
        | "nativeID"
        | "pointerEvents"
        | "accessibilityState"
        | "aria-invalid"
        | "accessibilityValue"
        | "accessibilityLiveRegion"
        | "focusable"
        | "onLayout" => true,
        "level" => primitive == Primitive::Heading,
        "ordered" => primitive == Primitive::List,
        _ => false,
    }
}

pub(super) fn capture(
    name: &str,
    attr: &JSXAttribute,
    props: &mut PropSet,
    literals: &mut Literals,
    scope: &Scope,
    diagnostics: &mut Vec<Diagnostic>,
    consumed: &mut Vec<SourceSpan>,
) {
    match name {
        "testID" => capture_prop_expr(
            attr,
            &mut props.test_id,
            &mut props.passthrough,
            scope,
            diagnostics,
            consumed,
        ),
        "nativeID" => {
            // Kept as text as well as as a span: two elements sharing
            // an id break every reference to either, and the check for
            // that needs the value rather than where it was written.
            props.native_id_literal = attribute_literal(&attr.value);
            props.native_id_unlabelled = scope.unlabelled_ids.contains(&attr.span.start);
            capture_prop_expr(
                attr,
                &mut props.native_id,
                &mut props.passthrough,
                scope,
                diagnostics,
                consumed,
            )
        }
        "pointerEvents" => capture_prop_expr(
            attr,
            &mut props.pointer_events,
            &mut props.passthrough,
            scope,
            diagnostics,
            consumed,
        ),
        "accessibilityState" => {
            literals.mixed = None;
            props.accessibility_state_keys = object_literal_keys(attr, |key, value| {
                if key == "checked" {
                    literals.mixed = match value {
                        Expression::StringLiteral(s) if s.value.as_str() == "mixed" => {
                            Some(to_span(s.span))
                        }
                        _ => None,
                    };
                }
            });
            capture_prop_expr(
                attr,
                &mut props.accessibility_state,
                &mut props.passthrough,
                scope,
                diagnostics,
                consumed,
            )
        }
        "aria-invalid" => {
            props.aria_invalid = match &attr.value {
                Some(JSXAttributeValue::ExpressionContainer(container)) => {
                    Some(to_expr_ref(container.expression.span()))
                }
                Some(JSXAttributeValue::StringLiteral(literal)) => Some(to_expr_ref(literal.span)),
                _ => None,
            };
            props
                .passthrough
                .push(passthrough_prop(attr, scope, diagnostics, consumed));
        }
        "accessibilityValue" => {
            literals.range = Range::default();
            props.accessibility_value_keys = object_literal_keys(attr, |key, value| {
                literals.record_value(key, value);
            });
            capture_prop_expr(
                attr,
                &mut props.accessibility_value,
                &mut props.passthrough,
                scope,
                diagnostics,
                consumed,
            )
        }
        "accessibilityLiveRegion" => capture_prop_expr(
            attr,
            &mut props.accessibility_live_region,
            &mut props.passthrough,
            scope,
            diagnostics,
            consumed,
        ),
        "focusable" => match &attr.value {
            None => props.focusable = Some(ConditionExpr::Static(true)),
            Some(JSXAttributeValue::ExpressionContainer(container)) => {
                props.focusable = Some(match &container.expression {
                    // Read as the constant it is, so `focusable={false}`
                    // becomes `tabIndex={-1}` rather than a ternary over
                    // a literal -- and so the disabled check can tell it
                    // from an expression it cannot see into.
                    JSXExpression::BooleanLiteral(literal) => ConditionExpr::Static(literal.value),
                    expression => ConditionExpr::Ref(to_expr_ref(expression.span())),
                });
            }
            _ => props
                .passthrough
                .push(passthrough_prop(attr, scope, diagnostics, consumed)),
        },
        "onLayout" => capture_prop_expr(
            attr,
            &mut props.on_layout,
            &mut props.passthrough,
            scope,
            diagnostics,
            consumed,
        ),
        "level" => match &attr.value {
            Some(JSXAttributeValue::StringLiteral(literal)) => {
                props.heading_level = literal
                    .value
                    .parse::<u8>()
                    .ok()
                    .filter(|level| (1..=6).contains(level))
                    .map(HeadingLevel::Static);
                if props.heading_level.is_none() {
                    props
                        .passthrough
                        .push(passthrough_prop(attr, scope, diagnostics, consumed));
                }
            }
            Some(JSXAttributeValue::ExpressionContainer(container)) => {
                props.heading_level = match &container.expression {
                    JSXExpression::NumericLiteral(literal)
                        if literal.value.fract() == 0.0 && (1.0..=6.0).contains(&literal.value) =>
                    {
                        Some(HeadingLevel::Static(literal.value as u8))
                    }
                    _ => Some(HeadingLevel::Dynamic(to_expr_ref(
                        container.expression.span(),
                    ))),
                };
            }
            _ => props
                .passthrough
                .push(passthrough_prop(attr, scope, diagnostics, consumed)),
        },
        "ordered" => match &attr.value {
            None => props.list_ordered = Some(ConditionExpr::Static(true)),
            Some(JSXAttributeValue::ExpressionContainer(container)) => {
                props.list_ordered =
                    Some(ConditionExpr::Ref(to_expr_ref(container.expression.span())));
            }
            _ => props
                .passthrough
                .push(passthrough_prop(attr, scope, diagnostics, consumed)),
        },
        _ => unreachable!("only names `reads` accepted"),
    }
}
