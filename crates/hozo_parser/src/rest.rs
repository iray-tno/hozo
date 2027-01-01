//! Facts about bindings that let a lowering decide more, read from syntax
//! and scopes, never from types.
//!
//! **What a `{...rest}` cannot carry: the keys its object pattern took
//! out.** A wrapper is written `function Button({ href, ...rest })`, and
//! `rest` is every prop the caller passed *except* `href` -- that is the
//! language, not a guess about types. So a spread of `rest` cannot be what
//! supplies `href`, and a lowering that only waited for a spread to rule out
//! `href` can decide (#656). Only a binding used for nothing but JSX spreads
//! counts: one that is reassigned, mutated (`rest.href = …`), passed to a
//! function or read any other way could have gained the key back.
//!
//! **What a module-level string constant holds.** `const ACCENT = 'bg-…'`
//! read in a `className` is the literal, as long as the reference really
//! is that constant and not a local of the same name -- which is what the
//! scope analysis answers. So a class list kept in a constant compiles as
//! it would written in place.

use std::collections::{HashMap, HashSet};

use oxc_ast::ast::{
    BindingPattern, Declaration, Expression, Function, Program, Statement, VariableDeclaration,
    VariableDeclarationKind,
};
use oxc_ast::AstKind;
use oxc_ast_visit::Visit;
use oxc_semantic::SemanticBuilder;
use oxc_span::{GetSpan, Span};
use oxc_syntax::scope::ScopeFlags;

/// Identifier-reference start offset -> the keys its rest binding excludes.
pub type RestExclusions = HashMap<u32, Vec<String>>;

/// Identifier-reference start offset -> the string a module-level constant
/// holds, and the span of that literal in its declaration.
pub type ConstantStrings = HashMap<u32, (String, Span)>;

/// Reference offset -> import binding offset, for imports a reader can use.
pub(crate) type ImportReferences = HashMap<u32, u32>;

/// Identifier-reference start offsets resolved to a local immutable `const` or
/// `function` binding whose body only calls `stopPropagation()` on its event (#2993).
pub(crate) type StopPropagationClicks = HashSet<u32>;

#[derive(Default)]
pub struct Bindings {
    pub rest: RestExclusions,
    pub constants: ConstantStrings,
    pub(crate) imports: ImportReferences,
    pub(crate) stop_propagation_clicks: StopPropagationClicks,
}

/// A module-level `const` declarator whose value is a string with no
/// interpolation, by its binding.
fn string_constants<'p, 'a>(
    program: &'p Program<'a>,
) -> Vec<(&'p oxc_ast::ast::BindingIdentifier<'a>, String, Span)> {
    let declarations = program.body.iter().filter_map(|statement| match statement {
        Statement::VariableDeclaration(declaration) => Some(&**declaration),
        Statement::ExportDeclaration(export) => match &export.declaration {
            Declaration::VariableDeclaration(declaration) => Some(&**declaration),
            _ => None,
        },
        _ => None,
    });
    let mut out = Vec::new();
    for declaration in declarations {
        let VariableDeclaration {
            kind: VariableDeclarationKind::Const,
            declarations,
            ..
        } = declaration
        else {
            continue;
        };
        for declarator in declarations {
            let (BindingPattern::BindingIdentifier(id), Some(init)) =
                (&declarator.id, &declarator.init)
            else {
                continue;
            };
            let value = match init.without_parentheses() {
                Expression::StringLiteral(literal) => (literal.value.to_string(), literal.span),
                Expression::TemplateLiteral(template) if template.expressions.is_empty() => {
                    let Some(cooked) = &template.quasis[0].value.cooked else {
                        continue;
                    };
                    (cooked.to_string(), template.span)
                }
                _ => continue,
            };
            out.push((&**id, value.0, value.1));
        }
    }
    out
}

pub fn analyze(program: &Program<'_>) -> Bindings {
    analyze_with_imports(program, &[])
}

pub(crate) fn analyze_with_imports(program: &Program<'_>, imports: &[u32]) -> Bindings {
    let mut probe = Probe::default();
    probe.visit_program(program);
    let constants = string_constants(program);
    // Most files have none of these; they pay for no binding pass.
    if !probe.rest_found && !probe.stop_click_found && constants.is_empty() && imports.is_empty() {
        return Bindings::default();
    }
    let built = SemanticBuilder::new().with_build_nodes(true).build(program);
    if !built.diagnostics.is_empty() {
        return Bindings::default();
    }
    let semantic = built.semantic;
    let nodes = semantic.nodes();
    let scoping = semantic.scoping();
    let mut out = Bindings::default();

    if probe.stop_click_found {
        let mut record_immutable_reads = |id: &oxc_ast::ast::BindingIdentifier<'_>| {
            let Some(symbol) = id.symbol_id.get() else {
                return;
            };
            if !scoping.symbol_redeclarations(symbol).is_empty()
                || scoping
                    .get_resolved_references(symbol)
                    .any(|r| r.is_write())
            {
                return;
            }
            for reference in scoping
                .get_resolved_references(symbol)
                .filter(|r| r.is_read())
            {
                out.stop_propagation_clicks
                    .insert(nodes.get_node(reference.node_id()).span().start);
            }
        };

        for node in nodes.iter() {
            match node.kind() {
                AstKind::VariableDeclaration(decl)
                    if decl.kind == VariableDeclarationKind::Const =>
                {
                    for declarator in &decl.declarations {
                        let (BindingPattern::BindingIdentifier(id), Some(init)) =
                            (&declarator.id, &declarator.init)
                        else {
                            continue;
                        };
                        if crate::click::only_stops_propagation(init) {
                            record_immutable_reads(id);
                        }
                    }
                }
                AstKind::Function(function) if function.is_declaration() => {
                    if let Some(id) = &function.id {
                        if crate::click::function_stops_propagation(function) {
                            record_immutable_reads(id);
                        }
                    }
                }
                _ => {}
            }
        }
    }

    if !imports.is_empty() {
        for node in nodes.iter() {
            let local = match node.kind() {
                AstKind::ImportSpecifier(specifier) => &specifier.local,
                AstKind::ImportDefaultSpecifier(specifier) => &specifier.local,
                _ => continue,
            };
            if !imports.contains(&local.span.start) {
                continue;
            }
            let Some(symbol) = local.symbol_id.get() else {
                continue;
            };
            if !scoping.symbol_redeclarations(symbol).is_empty()
                || scoping
                    .get_resolved_references(symbol)
                    .any(|r| r.is_write())
            {
                continue;
            }
            for reference in scoping
                .get_resolved_references(symbol)
                .filter(|r| r.is_read())
            {
                out.imports.insert(
                    nodes.get_node(reference.node_id()).span().start,
                    local.span.start,
                );
            }
        }
    }

    for (id, value, span) in constants {
        let Some(symbol) = id.symbol_id.get() else {
            continue;
        };
        if !scoping.symbol_redeclarations(symbol).is_empty() {
            continue;
        }
        for reference in scoping.get_resolved_references(symbol) {
            if reference.is_read() && !reference.is_write() {
                let start = nodes.get_node(reference.node_id()).kind().span().start;
                out.constants.insert(start, (value.clone(), span));
            }
        }
    }

    if !probe.rest_found {
        return out;
    }
    for node in nodes.iter() {
        let AstKind::ObjectPattern(pattern) = node.kind() else {
            continue;
        };
        let Some(rest) = &pattern.rest else { continue };
        let BindingPattern::BindingIdentifier(id) = &rest.argument else {
            continue;
        };
        // A computed key could be anything; then nothing is known excluded.
        let Some(keys) = pattern
            .properties
            .iter()
            .map(|property| {
                (!property.computed)
                    .then(|| property.key.static_name())
                    .flatten()
            })
            .map(|name| name.map(|name| name.to_string()))
            .collect::<Option<Vec<_>>>()
        else {
            continue;
        };
        let Some(symbol) = id.symbol_id.get() else {
            continue;
        };
        if !scoping.symbol_redeclarations(symbol).is_empty() {
            continue;
        }
        let mut starts = Vec::new();
        let only_spread = scoping.get_resolved_references(symbol).all(|reference| {
            let at = reference.node_id();
            let spread = matches!(nodes.parent_kind(at), AstKind::JSXSpreadAttribute(_));
            if spread && reference.is_read() && !reference.is_write() {
                starts.push(nodes.get_node(at).kind().span().start);
                true
            } else {
                false
            }
        });
        if only_spread {
            for start in starts {
                out.rest.insert(start, keys.clone());
            }
        }
    }
    out
}

/// Names a function's props go by: its first parameter, and the rest of an
/// object pattern. By name and not by binding, because it only decides which
/// spreads are worth asking for a `className`; asking another object that has
/// the name reads what that object spreads. The same goes for `single`, which
/// decides which spreads are asked for children.
pub(crate) fn prop_bindings(program: &Program<'_>) -> PropNames {
    let mut names = PropNames::default();
    names.visit_program(program);
    names
}

#[derive(Default)]
pub(crate) struct PropNames {
    /// All of a component's props, or the rest of them.
    pub whole: HashSet<String>,
    /// One prop, taken out in the parameter.
    pub single: HashSet<String>,
}

impl<'a> Visit<'a> for PropNames {
    fn visit_formal_parameters(&mut self, params: &oxc_ast::ast::FormalParameters<'a>) {
        match params.items.first().map(|parameter| &parameter.pattern) {
            Some(BindingPattern::BindingIdentifier(id)) => {
                self.whole.insert(id.name.to_string());
            }
            Some(BindingPattern::ObjectPattern(pattern)) => {
                for property in &pattern.properties {
                    let value = match &property.value {
                        BindingPattern::AssignmentPattern(default) => &default.left,
                        value => value,
                    };
                    if let BindingPattern::BindingIdentifier(id) = value {
                        self.single.insert(id.name.to_string());
                    }
                }
            }
            _ => {}
        }
        oxc_ast_visit::walk::walk_formal_parameters(self, params);
    }

    fn visit_object_pattern(&mut self, pattern: &oxc_ast::ast::ObjectPattern<'a>) {
        if let Some(BindingPattern::BindingIdentifier(id)) =
            pattern.rest.as_ref().map(|rest| &rest.argument)
        {
            self.whole.insert(id.name.to_string());
        }
        oxc_ast_visit::walk::walk_object_pattern(self, pattern);
    }
}

#[derive(Default)]
struct Probe {
    rest_found: bool,
    stop_click_found: bool,
}

impl<'a> Visit<'a> for Probe {
    fn visit_object_pattern(&mut self, pattern: &oxc_ast::ast::ObjectPattern<'a>) {
        if pattern.rest.is_some() {
            self.rest_found = true;
        }
        oxc_ast_visit::walk::walk_object_pattern(self, pattern);
    }

    fn visit_variable_declaration(&mut self, decl: &VariableDeclaration<'a>) {
        if !self.stop_click_found && decl.kind == VariableDeclarationKind::Const {
            for declarator in &decl.declarations {
                if matches!(declarator.id, BindingPattern::BindingIdentifier(_))
                    && declarator
                        .init
                        .as_ref()
                        .is_some_and(crate::click::only_stops_propagation)
                {
                    self.stop_click_found = true;
                    break;
                }
            }
        }
        oxc_ast_visit::walk::walk_variable_declaration(self, decl);
    }

    fn visit_function(&mut self, function: &Function<'a>, flags: ScopeFlags) {
        if !self.stop_click_found
            && function.is_declaration()
            && function.id.is_some()
            && crate::click::function_stops_propagation(function)
        {
            self.stop_click_found = true;
        }
        oxc_ast_visit::walk::walk_function(self, function, flags);
    }
}
