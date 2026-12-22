//! Evidence for a required ancestor outside a component's own JSX tree.
//! Only a directly returned root and direct JSX uses of its binding count.
//! The visible JSX path says nothing about the eventual platform tree.
use std::collections::HashMap;

use oxc_allocator::Allocator;
use oxc_ast::{ast::*, AstKind};
use oxc_parser::Parser;
use oxc_semantic::{AstNodes, Scoping, SemanticBuilder};
use oxc_syntax::{
    module_record::{ExportExportName, ModuleRecord},
    symbol::SymbolId,
};

use crate::{
    aria, aria_check, import_bindings, primitive_aliases_from_imports, source_type_for_file,
};

pub struct ContextRoot {
    pub start: u32,
    pub exported: Option<String>,
    pub role: &'static str,
    pub message: String,
}

fn component<'a>(mut path: impl Iterator<Item = AstKind<'a>>) -> Option<SymbolId> {
    let mut next = || path.find(|kind| !matches!(kind, AstKind::ParenthesizedExpression(_)));
    let function = match next()? {
        AstKind::ReturnStatement(_) if matches!(next()?, AstKind::FunctionBody(_)) => next()?,
        arrow @ AstKind::ArrowFunctionExpression(_) => arrow,
        _ => return None,
    };
    match function {
        AstKind::Function(f) if f.is_declaration() => f.id.as_ref()?.symbol_id.get(),
        AstKind::ArrowFunctionExpression(_) => {
            let AstKind::VariableDeclarator(var) = next()? else {
                return None;
            };
            let BindingPattern::BindingIdentifier(id) = &var.id else {
                return None;
            };
            id.symbol_id.get()
        }
        _ => None,
    }
}

// A spread or a second spelling could change which role actually wins.
fn literal_role<'a>(el: &'a JSXElement<'_>) -> Result<Option<&'a str>, ()> {
    let mut role = None;
    for item in &el.opening_element.attributes {
        let JSXAttributeItem::Attribute(attr) = item else {
            return Err(());
        };
        if matches!(&attr.name, JSXAttributeName::Identifier(id) if matches!(id.name.as_str(), "accessibilityRole" | "role"))
        {
            let Some(JSXAttributeValue::StringLiteral(value)) = &attr.value else {
                return Err(());
            };
            if role.replace(value.value.as_str()).is_some() {
                return Err(());
            }
        }
    }
    Ok(role)
}

struct Uses<'s, 'a> {
    nodes: &'s AstNodes<'a>,
    scoping: &'s Scoping,
    primitives: &'s HashMap<String, String>,
}

impl<'a> Uses<'_, 'a> {
    fn stable(&self, symbol: SymbolId) -> bool {
        self.scoping.symbol_scope_id(symbol) == self.scoping.root_scope_id()
            && !self.scoping.symbol_is_mutated(symbol)
            && self.scoping.symbol_redeclarations(symbol).is_empty()
    }

    fn supplied(
        &self,
        mut path: impl Iterator<Item = AstKind<'a>>,
        required: &[&str],
    ) -> Option<()> {
        // Skip the invocation itself. A role on <Tab/> isn't its ancestor.
        if !matches!(path.next()?, AstKind::JSXElement(_)) {
            return None;
        }
        while let Some(kind) = path.next() {
            match kind {
                AstKind::JSXElement(el) => {
                    let Some(role) = literal_role(el).ok()? else {
                        continue;
                    };
                    let JSXElementName::IdentifierReference(tag) = &el.opening_element.name else {
                        return None;
                    };
                    let binding = self
                        .scoping
                        .get_reference(tag.reference_id.get()?)
                        .symbol_id()?;
                    return (required.contains(&role)
                        && self.stable(binding)
                        && self.primitives.contains_key(tag.name.as_str()))
                    .then_some(());
                }
                AstKind::JSXFragment(_)
                | AstKind::JSXExpressionContainer(_)
                | AstKind::ParenthesizedExpression(_) => {}
                // Only a direct concise map result, never a render prop,
                // portal, arbitrary callback or argument to another call.
                AstKind::ArrowFunctionExpression(_) => {
                    let AstKind::CallExpression(call) = path.next()? else {
                        return None;
                    };
                    if call.arguments.len() != 1
                        || !matches!(&call.callee, Expression::StaticMemberExpression(m) if m.property.name == "map")
                    {
                        return None;
                    }
                }
                _ => return None,
            }
        }
        None
    }

    // None is a counterexample or opaque use. Some(false) is no local use.
    fn all(&self, symbol: SymbolId, required: &[&str], exported: bool) -> Option<bool> {
        if !self.stable(symbol) {
            return None;
        }
        let mut seen = false;
        for reference in self.scoping.get_resolved_references(symbol) {
            let mut path = self.nodes.ancestor_kinds(reference.node_id());
            match path.next()? {
                AstKind::JSXClosingElement(_) => continue,
                AstKind::ExportDefaultDeclaration(_) | AstKind::ExportSpecifier(_) if exported => {
                    continue
                }
                AstKind::JSXOpeningElement(_) => {
                    self.supplied(path, required)?;
                    seen = true;
                }
                _ => return None,
            }
        }
        Some(seen)
    }
}

pub(crate) fn roots(
    program: &Program<'_>,
    module: &ModuleRecord<'_>,
    primitives: &HashMap<String, String>,
) -> Vec<ContextRoot> {
    let built = SemanticBuilder::new().with_build_nodes(true).build(program);
    if !built.diagnostics.is_empty() {
        return vec![];
    }
    let uses = Uses {
        nodes: built.semantic.nodes(),
        scoping: built.semantic.scoping(),
        primitives,
    };
    uses.nodes
        .iter()
        .filter_map(|node| {
            let AstKind::JSXElement(el) = node.kind() else {
                return None;
            };
            let spec = aria::role(literal_role(el).ok()??)?;
            if spec.required_context.is_empty() {
                return None;
            }
            let symbol = component(uses.nodes.ancestor_kinds(node.id()))?;
            let name = uses.scoping.symbol_name(symbol);
            let mut exports = module
                .local_export_entries
                .iter()
                .filter(|e| !e.is_type && e.local_name.name().is_some_and(|n| n == name));
            let exported = match exports.next().map(|e| &e.export_name) {
                Some(ExportExportName::Default(_)) => Some("default".to_owned()),
                Some(ExportExportName::Name(n)) => Some(n.name.to_string()),
                Some(_) => return None,
                None => None,
            };
            if exports.next().is_some() {
                return None;
            }
            let called = uses.all(symbol, spec.required_context, exported.is_some())?;
            (called || exported.is_some()).then(|| ContextRoot {
                start: el.span.start,
                exported,
                role: spec.name,
                message: aria_check::context_message(spec),
            })
        })
        .collect()
}

pub fn exported_context_roots(source: &str, file: &str, sources: &[String]) -> Vec<ContextRoot> {
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, source, source_type_for_file(Some(file))).parse();
    if !parsed.diagnostics.is_empty() {
        return vec![];
    }
    let primitives =
        primitive_aliases_from_imports(&import_bindings(&parsed.module_record), Some(sources));
    roots(&parsed.program, &parsed.module_record, &primitives)
        .into_iter()
        .filter(|r| r.exported.is_some())
        .collect()
}

// A resolved static importer can be unrelated (None), supporting (true)
// or inconclusive/contradictory (false). A barrel can't prove ownership.
pub fn importer_context(
    source: &str,
    file: &str,
    sources: &[String],
    specifier: &str,
    exported: &str,
    role: &str,
) -> Option<bool> {
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, source, source_type_for_file(Some(file))).parse();
    let module = &parsed.module_record;
    if !parsed.diagnostics.is_empty()
        || module
            .indirect_export_entries
            .iter()
            .chain(&module.star_export_entries)
            .any(|e| {
                !e.is_type
                    && e.module_request
                        .as_ref()
                        .is_some_and(|r| r.name == specifier)
            })
    {
        return Some(false);
    }
    let imports = import_bindings(module);
    let primitives = primitive_aliases_from_imports(&imports, Some(sources));
    let built = SemanticBuilder::new()
        .with_build_nodes(true)
        .build(&parsed.program);
    if !built.diagnostics.is_empty() {
        return Some(false);
    }
    let uses = Uses {
        nodes: built.semantic.nodes(),
        scoping: built.semantic.scoping(),
        primitives: &primitives,
    };
    let mut result = None;
    for import in imports.iter().filter(|i| i.source == specifier) {
        if import.imported == "*" {
            return Some(false);
        }
        if import.imported != exported {
            continue;
        }
        let Some(symbol) = uses.scoping.get_root_binding(import.local.as_str().into()) else {
            return Some(false);
        };
        if uses.all(symbol, aria::role(role)?.required_context, false) != Some(true) {
            return Some(false);
        }
        result = Some(true);
    }
    result
}
