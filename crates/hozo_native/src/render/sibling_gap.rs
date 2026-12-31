//! `space-*` written as the parent's own `gap`.
//!
//! `HozoSpaced` hands each child a margin in its `style`. A component that
//! does not pass `style` on -- `const Row = () => <View className="p-2" />`
//! -- drops it, so its siblings touched on React Native and nowhere else. A
//! gap belongs to the parent, so no child can lose it.
//!
//! The two are not the same in general: a child's own margin replaces a
//! `space-*` margin and adds to a gap, and a gap follows the direction of the
//! layout where a margin does not. So this is used only for children the
//! compiler cannot see to the end of, in a layout it can, and `HozoSpaced`
//! keeps the rest.

use hozo_ir::{Child, Dimension, FlexDirection};

use super::*;

#[derive(Clone, Copy, PartialEq)]
enum Axis {
    X,
    Y,
}

fn axis_of(property: &StyleProperty) -> Option<Axis> {
    match property {
        StyleProperty::SpaceX(_) => Some(Axis::X),
        StyleProperty::SpaceY(_) => Some(Axis::Y),
        _ => None,
    }
}

/// Rewrites the `space-*` along this element's direction as a gap, where the
/// layout is the one the margins would have made.
pub(super) fn space_as_gap(
    declarations: &mut [StyleDeclaration],
    node: &Node,
    component: &str,
    source: &str,
) {
    if !matches!(component, "View" | "Pressable")
        || !declarations.iter().any(|d| axis_of(&d.property).is_some())
        || class_fallback::has_runtime_classes(node)
        || !has_unseen_children(node, source)
    {
        return;
    }
    let Some(axis) = single_direction(declarations) else {
        return;
    };
    let convertible = declarations
        .iter()
        .filter(|d| axis_of(&d.property) == Some(axis))
        .all(|d| fixed_length(&d.property) && holds_for_the_window(&d.condition));
    if !convertible || children_may_differ(node, axis, source) {
        return;
    }
    for declaration in declarations {
        declaration.property = match &declaration.property {
            StyleProperty::SpaceY(length) if axis == Axis::Y => {
                StyleProperty::RowGap(length.clone())
            }
            StyleProperty::SpaceX(length) if axis == Axis::X => {
                StyleProperty::ColumnGap(length.clone())
            }
            _ => continue,
        };
    }
}

/// Whether some child is an expression or a component, or comes in a prop.
/// Hosts written here take the margin, so they keep it.
fn has_unseen_children(node: &Node, source: &str) -> bool {
    node.children.iter().any(
        |child| matches!(child, Child::Verbatim { source: span, .. } if !is_comment(source, span)),
    ) || (node.children.is_empty()
        && node
            .props
            .passthrough
            .iter()
            .any(|prop| prop.is_spread || prop.name.as_deref() == Some("children")))
}

/// `{/* a note */}` is a child to the parser and nothing to the layout.
fn is_comment(source: &str, span: &ExprRef) -> bool {
    source
        .get(span.0.start as usize..span.0.end as usize)
        .and_then(|text| text.trim().strip_prefix('{')?.strip_suffix('}'))
        .and_then(|text| text.trim().strip_prefix("/*"))
        .is_some_and(|text| text.find("*/") == text.len().checked_sub(2))
}

/// The one axis the children are laid out along, when no class can change it
/// and no other class reads or replaces a gap.
fn single_direction(declarations: &[StyleDeclaration]) -> Option<Axis> {
    let mut axis = Axis::Y;
    for declaration in declarations {
        match &declaration.property {
            StyleProperty::FlexDirection(direction) => {
                if declaration.condition != Condition::Always {
                    return None;
                }
                axis = match direction {
                    FlexDirection::Row => Axis::X,
                    FlexDirection::Column => Axis::Y,
                    FlexDirection::RowReverse | FlexDirection::ColumnReverse => return None,
                };
            }
            StyleProperty::Gap(_)
            | StyleProperty::RowGap(_)
            | StyleProperty::ColumnGap(_)
            | StyleProperty::SpaceReverse(_)
            | StyleProperty::Display(Display::Contents | Display::Grid) => return None,
            StyleProperty::Keyword("flex-wrap", value) if *value != "nowrap" => return None,
            _ => {}
        }
    }
    Some(axis)
}

/// A margin can be negative, and a percentage of one is of another size.
fn fixed_length(property: &StyleProperty) -> bool {
    matches!(
        property,
        StyleProperty::SpaceX(Dimension::Length(Length::Px(n) | Length::Spacing(n)))
            | StyleProperty::SpaceY(Dimension::Length(Length::Px(n) | Length::Spacing(n)))
            if *n >= 0.0
    )
}

/// Conditions about the window or the device, which mean the same on the
/// element as on its children's style.
fn holds_for_the_window(condition: &Condition) -> bool {
    match condition {
        Condition::Always
        | Condition::Responsive(_)
        | Condition::BelowBreakpoint(_)
        | Condition::Width { .. }
        | Condition::Dark
        | Condition::Environment(_) => true,
        Condition::All(all) => all.iter().all(holds_for_the_window),
        Condition::Not(inner) => holds_for_the_window(inner),
        _ => false,
    }
}

/// Whether a child is seen to have its own margin where the spacing goes, or
/// to be out of the flow.
fn children_may_differ(node: &Node, axis: Axis, source: &str) -> bool {
    node.children.iter().any(|child| {
        let span = match child {
            Child::Text(_) => return false,
            Child::Node(child) => child.span,
            Child::Verbatim { source, .. } => source.0,
        };
        // The text and not the declarations: a class handed to a component
        // (`<Row className="mb-8" />`) is only there. One found deeper than
        // the child itself keeps the margins, which is what was there before.
        source
            .get(span.start as usize..span.end as usize)
            .is_none_or(|text| names_margin(text, axis))
    })
}

fn names_margin(text: &str, axis: Axis) -> bool {
    let trailing: &[&str] = match axis {
        Axis::Y => &["m-", "my-", "mb-", "mbe-"],
        Axis::X => &["m-", "mx-", "me-", "mr-", "ml-"],
    };
    text.contains("margin")
        || text
            .split(|c: char| !(c.is_ascii_alphanumeric() || c == '-'))
            .map(|word| word.trim_start_matches('-'))
            .any(|word| {
                word == "absolute" || trailing.iter().any(|prefix| word.starts_with(prefix))
            })
}
