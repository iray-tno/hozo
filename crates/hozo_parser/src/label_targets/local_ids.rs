//! Match the binding reads to the JSX tree the compiler actually owns.
//! A read in a callback, a child component, a second return branch or
//! any other opaque expression leaves the count short. In that case
//! neither a missing target nor a collision is proven in this tree.

use std::collections::{BTreeMap, HashMap};

use hozo_ir::{Child, Diagnostic, DiagnosticCode, Node, Severity, SourceSpan};
use oxc_ast::ast::{BindingPattern, Expression, ImportOrExportKind, VariableDeclarator};
use oxc_ast::AstKind;
use oxc_semantic::{AstNodes, Scoping};
use oxc_span::GetSpan;

use super::attribute_name;
use crate::aria::{attribute_type, AttributeType};

pub(super) fn is_reference(name: &str) -> bool {
    name == "accessibilityLabelledBy"
        || matches!(attribute_type(name), Some(AttributeType::IdReference))
}

/// Both named imports (including aliases) and React.useId. A function
/// with the same spelling, including a shadowing local, proves nothing.
fn react_use_id(init: &Expression, scoping: &Scoping, nodes: &AstNodes<'_>) -> bool {
    let Expression::CallExpression(call) = init.without_parentheses() else {
        return false;
    };
    let (ident, member) = match call.callee.without_parentheses() {
        Expression::Identifier(id) => (id, false),
        Expression::StaticMemberExpression(access) if access.property.name == "useId" => {
            let Expression::Identifier(id) = access.object.without_parentheses() else {
                return false;
            };
            (id, true)
        }
        _ => return false,
    };
    let Some(symbol) = ident
        .reference_id
        .get()
        .and_then(|id| scoping.get_reference(id).symbol_id())
    else {
        return false;
    };
    let declaration = scoping.symbol_declaration(symbol);
    let imported = match nodes.kind(declaration) {
        AstKind::ImportSpecifier(spec) => {
            !member
                && spec.import_kind != ImportOrExportKind::Type
                && spec.imported.name() == "useId"
        }
        AstKind::ImportDefaultSpecifier(_) | AstKind::ImportNamespaceSpecifier(_) => member,
        _ => false,
    };
    imported
        && nodes.ancestor_kinds(declaration).any(|kind| {
            let AstKind::ImportDeclaration(import) = kind else {
                return false;
            };
            import.source.value == "react" && import.import_kind != ImportOrExportKind::Type
        })
}

#[derive(Clone, Copy)]
struct Binding {
    declaration: u32,
    reads: usize,
}

#[derive(Default)]
pub struct LocalIds {
    by_offset: HashMap<u32, Binding>,
}

impl LocalIds {
    pub(super) fn index(
        &mut self,
        decl: &VariableDeclarator,
        scoping: &Scoping,
        nodes: &AstNodes<'_>,
    ) {
        let (BindingPattern::BindingIdentifier(id), Some(init)) = (&decl.id, &decl.init) else {
            return;
        };
        let Some(symbol) = id.symbol_id.get() else {
            return;
        };
        let redeclared = !scoping.symbol_redeclarations(symbol).is_empty();
        if redeclared || !react_use_id(init, scoping, nodes) {
            return;
        }
        let binding = Binding {
            declaration: id.span.start,
            reads: scoping.get_resolved_references(symbol).count(),
        };
        for reference in scoping.get_resolved_references(symbol) {
            if !reference.is_read() || reference.is_write() {
                continue;
            }
            let mut ancestors = nodes.ancestor_kinds(reference.node_id());
            let Some(AstKind::JSXExpressionContainer(container)) = ancestors.next() else {
                continue;
            };
            let Some(AstKind::JSXAttribute(attr)) = ancestors.next() else {
                continue;
            };
            // nativeID is captured by expression span. A passthrough prop
            // retains the span of the entire JSX attribute instead.
            let offset = match attribute_name(attr) {
                Some("nativeID") => container.expression.span().start,
                Some(name) if is_reference(name) => attr.span.start,
                _ => continue,
            };
            self.by_offset.insert(offset, binding);
        }
    }

    pub fn check(&self, root: &Node, diagnostics: &mut Vec<Diagnostic>) {
        if self.by_offset.is_empty() {
            return;
        }
        let mut groups = BTreeMap::new();
        self.collect(root, &mut groups);
        for uses in groups.into_values() {
            if uses.targets.len() + uses.references.len() != uses.expected {
                continue;
            }
            for &span in uses.targets.iter().skip(1) {
                diagnostics.push(Diagnostic {
                    code: DiagnosticCode::A11yDuplicateId,
                    severity: Severity::Warning,
                    message: "This `nativeID` reuses a React `useId()` value already assigned \
                              in this tree. Give each target its own ID."
                        .to_string(),
                    span,
                });
            }
            if uses.targets.is_empty() {
                for (name, span) in uses.references {
                    diagnostics.push(Diagnostic {
                        code: DiagnosticCode::A11yUnresolvedId,
                        severity: Severity::Warning,
                        message: format!(
                            "`{name}` refers to a local `useId()` value with no target. \
                             Assign it to the intended element's `nativeID`."
                        ),
                        span,
                    });
                }
            }
        }
    }

    fn collect<'a>(&self, node: &'a Node, groups: &mut BTreeMap<u32, Uses<'a>>) {
        let props = &node.props;
        if !props.takes_unseen_props() {
            if let Some(id) = props.native_id {
                if let Some(binding) = self.by_offset.get(&id.0.start) {
                    let uses = groups.entry(binding.declaration).or_default();
                    uses.expected = binding.reads;
                    uses.targets.push(id.0);
                }
            }
            for (index, prop) in props.passthrough.iter().enumerate() {
                let Some(binding) = self.by_offset.get(&prop.span.0.start) else {
                    continue;
                };
                let Some(name) = prop.name.as_deref() else {
                    continue;
                };
                if props.passthrough[index + 1..]
                    .iter()
                    .any(|later| later.name == prop.name)
                {
                    continue;
                }
                let uses = groups.entry(binding.declaration).or_default();
                uses.expected = binding.reads;
                uses.references.push((name, prop.span.0));
            }
        }
        for child in &node.children {
            if let Child::Node(child) = child {
                self.collect(child, groups);
            }
        }
    }
}

#[derive(Default)]
struct Uses<'a> {
    expected: usize,
    targets: Vec<SourceSpan>,
    references: Vec<(&'a str, SourceSpan)>,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn findings(source: &str) -> Vec<Diagnostic> {
        crate::parse_tsx(source)
            .diagnostics
            .into_iter()
            .filter(|d| {
                matches!(
                    d.code,
                    DiagnosticCode::A11yUnresolvedId | DiagnosticCode::A11yDuplicateId
                )
            })
            .collect()
    }

    #[test]
    fn identifies_the_reference_and_the_second_target_by_binding() {
        let source = r#"import { useId as makeId } from 'react'
            import { View } from '@hozo/core'
            function C() {
                const label = makeId()
                const shared = makeId()
                return <View aria-describedby={label}>
                    <View nativeID={shared} />
                    <View nativeID={shared} />
                </View>
            }"#;
        let found = findings(source);
        assert_eq!(found.len(), 2, "{found:?}");
        let reference = found[0].span;
        assert_eq!(found[0].code, DiagnosticCode::A11yUnresolvedId);
        assert_eq!(
            &source[reference.start as usize..reference.end as usize],
            "aria-describedby={label}"
        );
        assert_eq!(found[1].code, DiagnosticCode::A11yDuplicateId);
        assert_eq!(found[1].span.start as usize, source.rfind("shared").unwrap());
    }

    #[test]
    fn requires_a_react_binding_and_all_uses_in_one_tree() {
        for body in [
            "function C(useId) { const id = useId(); return <View aria-controls={id} /> }",
            "function C({id}) { return <View aria-controls={id} /> }",
            "const id = useId(); send(id); const el = <View aria-controls={id} />",
            "const id = useId(); const el = <View aria-controls={id} {...rest} />",
            "const id = useId(); const el = <View aria-controls={id} aria-controls={other} />",
            "const id = useId(); const el = <View aria-controls={id}><Other id={id} /></View>",
            "const id = useId(); const el = <View aria-controls={id}><View id={id} /></View>",
            "const id = useId(); const el = open ? <View nativeID={id} /> : <View nativeID={id} />",
            "const id = useId(); const el = <View><View nativeID={id} />\
             {ok && <View nativeID={id} />}</View>",
        ] {
            let source = format!("import {{ useId }} from 'react'; {body}");
            assert!(findings(&source).is_empty(), "{body}");
        }
        let source = "import { useId } from './other'; const id = useId();\
                      const el = <View aria-controls={id} />";
        assert!(findings(source).is_empty());
    }
}
