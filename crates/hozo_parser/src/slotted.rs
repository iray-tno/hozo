//! Elements a component around them hands props to.
//!
//! ```tsx
//! <Link href="/x" asChild>
//!   <Pressable style={styles.row}>…</Pressable>
//! </Link>
//! ```
//!
//! `asChild` is the convention, from Radix and used by Expo Router, for "draw
//! my one child instead of an element of your own, and give it my props".
//! The `Pressable` above is a link with a press handler, and nothing written
//! on it says so. To the compiler that is a spread it was not shown (#2815).

use std::collections::HashSet;

use oxc_ast::ast::{
    JSXAttributeItem, JSXAttributeName, JSXAttributeValue, JSXElement, JSXExpression, Program,
};
use oxc_ast_visit::{walk, Visit};
use oxc_span::GetSpan;

/// The offset of every element that is the child of an `asChild` one, whether
/// written directly or picked by an expression (`{on ? <A /> : <B />}`).
pub(crate) fn slotted_elements(program: &Program) -> HashSet<u32> {
    let mut finder = Finder::default();
    finder.visit_program(program);
    finder.found
}

#[derive(Default)]
struct Finder {
    found: HashSet<u32>,
    in_slot: bool,
}

impl<'a> Visit<'a> for Finder {
    fn visit_jsx_element(&mut self, element: &JSXElement<'a>) {
        if self.in_slot {
            self.found.insert(element.span().start);
        }
        let outer = std::mem::replace(&mut self.in_slot, false);
        // An element in a prop is not the child.
        walk::walk_jsx_opening_element(self, &element.opening_element);
        self.in_slot = draws_its_child(element);
        walk::walk_jsx_children(self, &element.children);
        self.in_slot = outer;
    }
}

fn draws_its_child(element: &JSXElement) -> bool {
    element.opening_element.attributes.iter().any(|item| {
        let JSXAttributeItem::Attribute(attribute) = item else {
            return false;
        };
        let JSXAttributeName::Identifier(name) = &attribute.name else {
            return false;
        };
        let off = matches!(
            &attribute.value,
            Some(JSXAttributeValue::ExpressionContainer(container))
                if matches!(
                    &container.expression,
                    JSXExpression::BooleanLiteral(literal) if !literal.value
                )
        );
        name.name == "asChild" && !off
    })
}
