//! Which `nativeID`s nothing in the file can be labelling (#2848), and
//! which direct ID uses refer to one local React hook result.
//!
//! On the Web an id is a name channel: `nativeID` becomes `id`, and a
//! `<label for>` or an `aria-labelledby` elsewhere can name the element.
//! Whether one does depends on where the id came from:
//!
//! - **Passed in** (a component prop, or the argument of a render prop such
//!   as `@hozo/form`'s `Field`): the label lives with whoever made the id,
//!   outside what this file shows. Nothing can be said, as with a spread.
//! - **Made here** (a string literal, or a `useId()` local) and never handed
//!   to anything but `nativeID`: every reference to it is in this file, so
//!   if none of them labels the field, nothing does.
//!
//! The same binding pass indexes local ids for the separate reference
//! check. Only the lowered tree can tell which uses coexist on primitives.

mod local_ids;

use std::collections::HashSet;

use oxc_ast::ast::{
    Expression, JSXAttribute, JSXAttributeName, JSXAttributeValue, JSXExpression, Program,
};
use oxc_ast::AstKind;
use oxc_ast_visit::Visit;
use oxc_semantic::{AstNodes, Scoping, SemanticBuilder};
use oxc_syntax::symbol::SymbolId;

use crate::aria::{attribute_type, AttributeType};
pub(crate) use local_ids::LocalIds;

pub(crate) fn is_reference(name: &str) -> bool {
    name == "accessibilityLabelledBy"
        || matches!(attribute_type(name), Some(AttributeType::IdReference))
}

/// Start offsets of `nativeID` attributes that nothing in the file labels.
pub type UnlabelledIds = HashSet<u32>;

#[derive(Default)]
pub struct Analysis {
    pub unlabelled: UnlabelledIds,
    pub local: LocalIds,
}

/// Attributes that point a label at an id.
const LABELLING: [&str; 4] = [
    "htmlFor",
    "for",
    "accessibilityLabelledBy",
    "aria-labelledby",
];

#[derive(Clone, Hash, PartialEq, Eq)]
enum Key {
    Text(String),
    Path(SymbolId, Vec<String>),
}

struct Probe {
    found: bool,
}

impl<'a> Visit<'a> for Probe {
    fn visit_jsx_attribute(&mut self, attr: &JSXAttribute<'a>) {
        // Literal references need only the attribute check, no binding pass.
        if attribute_name(attr).is_some_and(|name| {
            name == "nativeID"
                || (matches!(&attr.value, Some(JSXAttributeValue::ExpressionContainer(_)))
                    && is_reference(name))
        }) {
            self.found = true;
        }
    }
}

fn attribute_name<'n>(attr: &'n JSXAttribute<'_>) -> Option<&'n str> {
    match &attr.name {
        JSXAttributeName::Identifier(name) => Some(name.name.as_str()),
        JSXAttributeName::NamespacedName(_) => None,
    }
}

pub fn analyze(program: &Program<'_>) -> Analysis {
    let mut probe = Probe { found: false };
    probe.visit_program(program);
    if !probe.found {
        return Analysis::default();
    }
    let built = SemanticBuilder::new().with_build_nodes(true).build(program);
    if !built.diagnostics.is_empty() {
        return Analysis::default();
    }
    let semantic = built.semantic;
    let nodes = semantic.nodes();
    let scoping = semantic.scoping();

    let mut labelled: HashSet<Key> = HashSet::new();
    // Literal values of every other attribute. A string that also appears
    // as, say, `<MyLabel target="name">` may be how a component labels it.
    let mut mentioned: HashSet<String> = HashSet::new();
    let mut ids: Vec<(u32, &JSXAttribute<'_>)> = Vec::new();
    let mut local = LocalIds::default();
    for node in nodes.iter() {
        if let AstKind::VariableDeclarator(decl) = node.kind() {
            local.index(decl, scoping, nodes);
        }
        let AstKind::JSXAttribute(attr) = node.kind() else {
            continue;
        };
        let Some(name) = attribute_name(attr) else {
            continue;
        };
        if name == "nativeID" {
            ids.push((attr.span.start, attr));
            continue;
        }
        if LABELLING.contains(&name) {
            labelled.extend(keys(&attr.value, scoping).into_iter().flatten());
        } else if let Some(JSXAttributeValue::StringLiteral(literal)) = &attr.value {
            mentioned.insert(literal.value.to_string());
        }
    }

    let mut out = UnlabelledIds::default();
    for (start, attr) in ids {
        let Some(keys) = keys(&attr.value, scoping) else {
            continue;
        };
        if keys.iter().any(|key| labelled.contains(key)) {
            continue;
        }
        let made_here = keys.iter().all(|key| match key {
            Key::Text(text) => !mentioned.contains(text),
            Key::Path(symbol, path) => path.is_empty() && local_use_id(*symbol, scoping, nodes),
        });
        if made_here {
            out.insert(start);
        }
    }
    Analysis {
        unlabelled: out,
        local,
    }
}

/// What an attribute value refers to, if it can be followed.
fn keys(value: &Option<JSXAttributeValue<'_>>, scoping: &Scoping) -> Option<Vec<Key>> {
    match value {
        Some(JSXAttributeValue::StringLiteral(literal)) => Some(text_keys(&literal.value)),
        Some(JSXAttributeValue::ExpressionContainer(container)) => match &container.expression {
            JSXExpression::StringLiteral(literal) => Some(text_keys(&literal.value)),
            expression => path_key(expression.as_expression()?, scoping).map(|key| vec![key]),
        },
        _ => None,
    }
}

/// `aria-labelledby` takes a list, so a literal is split on whitespace.
fn text_keys(text: &str) -> Vec<Key> {
    text.split_whitespace()
        .map(|part| Key::Text(part.to_string()))
        .collect()
}

/// `id`, `control.id`, `props.ids.name`: a binding and the static path from it.
fn path_key(expression: &Expression<'_>, scoping: &Scoping) -> Option<Key> {
    match expression.without_parentheses() {
        Expression::Identifier(ident) => {
            let reference = ident.reference_id.get()?;
            let symbol = scoping.get_reference(reference).symbol_id()?;
            Some(Key::Path(symbol, Vec::new()))
        }
        Expression::StaticMemberExpression(member) => match path_key(&member.object, scoping)? {
            Key::Path(symbol, mut path) => {
                path.push(member.property.name.to_string());
                Some(Key::Path(symbol, path))
            }
            Key::Text(_) => None,
        },
        _ => None,
    }
}

/// `const id = useId()`, read nowhere but in `nativeID` attributes.
///
/// Handed to anything else -- a child component's prop, a function -- it
/// may reach a label this file cannot see, so it counts as passed on.
fn local_use_id(symbol: SymbolId, scoping: &Scoping, nodes: &AstNodes<'_>) -> bool {
    let AstKind::VariableDeclarator(declarator) = nodes.kind(scoping.symbol_declaration(symbol))
    else {
        return false;
    };
    let Some(Expression::CallExpression(call)) = declarator
        .init
        .as_ref()
        .map(|init| init.without_parentheses())
    else {
        return false;
    };
    let is_use_id = match call.callee.without_parentheses() {
        Expression::Identifier(ident) => ident.name == "useId",
        Expression::StaticMemberExpression(member) => member.property.name == "useId",
        _ => false,
    };
    if !is_use_id || !scoping.symbol_redeclarations(symbol).is_empty() {
        return false;
    }
    scoping.get_resolved_references(symbol).all(|reference| {
        reference.is_read()
            && !reference.is_write()
            && nodes
                .ancestor_kinds(reference.node_id())
                .find(|kind| {
                    !matches!(
                        kind,
                        AstKind::JSXExpressionContainer(_) | AstKind::ParenthesizedExpression(_)
                    )
                })
                .is_some_and(|kind| {
                    matches!(kind, AstKind::JSXAttribute(attr) if attribute_name(attr) == Some("nativeID"))
                })
    })
}
