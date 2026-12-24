//! The row a browser gives `flex` on a `<button>` or an `<a>`.
//!
//! Hozo's boxes are columns on both platforms, and the Web gives them a base
//! rule that says so. A `Button` and a `Link` have no such rule: they are
//! the browser's own elements, where `display: flex` with no direction is a
//! row. React Native draws both with a `Pressable`, whose direction is
//! column, so `inline-flex gap-2` put an icon above its label there.

use std::borrow::Cow;

use hozo_ir::{
    Condition, Display, FlexDirection, Node, Primitive, StyleDeclaration, StyleProperty,
};

fn is_browser_element(primitive: Primitive) -> bool {
    matches!(primitive, Primitive::Button | Primitive::Link)
}

/// The node with a row beside each `flex` that says no direction.
///
/// Under the condition the `flex` has, and before everything the author
/// wrote, so any direction of theirs wins. One written without a condition is
/// the answer already, whatever condition turns the `flex` on.
pub(super) fn with_browser_row(node: Cow<'_, Node>) -> Cow<'_, Node> {
    if !is_browser_element(node.primitive) {
        return node;
    }
    let said = |condition: &Condition| {
        node.style.iter().any(|declaration| {
            matches!(declaration.property, StyleProperty::FlexDirection(..))
                && (declaration.condition == Condition::Always
                    || declaration.condition == *condition)
        })
    };
    let row = |display: &StyleDeclaration| {
        (matches!(
            display.property,
            StyleProperty::Display(Display::Flex | Display::InlineFlex)
        ) && !said(&display.condition))
        .then(|| StyleDeclaration {
            property: StyleProperty::FlexDirection(FlexDirection::Row),
            ..display.clone()
        })
    };
    if !node
        .style
        .iter()
        .any(|declaration| row(declaration).is_some())
    {
        return node;
    }
    let authored = node
        .style
        .iter()
        .position(|declaration| matches!(declaration.property, StyleProperty::FlexDirection(..)));
    let mut style = Vec::with_capacity(node.style.len() + 1);
    for (index, declaration) in node.style.iter().enumerate() {
        if let Some(row) = row(declaration) {
            // Beside its `flex`, so the two stay one style object.
            match authored {
                Some(first) if first < index => style.insert(0, row),
                _ => style.push(row),
            }
        }
        style.push(declaration.clone());
    }
    let mut node = node.into_owned();
    node.style = style;
    Cow::Owned(node)
}

/// Whether classes read on the device should do the same: their `flex` is a
/// row unless a class the build could read already says otherwise.
pub(super) fn runtime_row(node: &Node) -> bool {
    is_browser_element(node.primitive)
        && !node.style.iter().any(|declaration| {
            matches!(
                declaration.property,
                StyleProperty::FlexDirection(
                    FlexDirection::Column
                        | FlexDirection::ColumnReverse
                        | FlexDirection::RowReverse
                )
            )
        })
}
