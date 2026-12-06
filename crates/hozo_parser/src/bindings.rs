//! The names a module binds at its top level, as values.
//!
//! Lowering prepends imports of runtime components -- `HozoDialog`,
//! `HozoView`, ... -- to the module it compiled. A module that already binds
//! one of those names then declares it twice, and the bundler rejects the
//! *generated* line with a parse error about code the author never wrote
//! (#670). Asking the parser, rather than searching the text, is what keeps a
//! comment or a string that mentions `function HozoDialog` from counting.

use oxc_allocator::Allocator;
use oxc_ast::ast::{
    Declaration, ExportDefaultDeclarationKind, ImportDeclarationSpecifier, ImportOrExportKind,
    Statement,
};
use oxc_parser::Parser;
use oxc_span::{SourceType, Span};

/// A single top-level runtime value binding, paired with whether it came from
/// an `import` or a local declaration.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TopLevelBinding {
    pub name: String,
    /// `"import"` or `"declaration"`.
    pub kind: &'static str,
    /// Module specifier when `kind == "import"`.
    pub source: Option<String>,
    /// Exported name before `as` (`"default"` / `"*"` for default/namespace) when `kind == "import"`.
    pub imported: Option<String>,
}

/// One specifier inside a top-level value `import` declaration, including
/// inline `type` specifiers so splitting a declaration preserves them.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TopLevelImportSpecifier {
    pub imported: String,
    pub local: String,
    pub kind: &'static str,
    pub type_only: bool,
    pub span: Span,
}

/// A top-level value `import` declaration with byte spans for AST-exact edits.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TopLevelImportDeclaration {
    pub source: String,
    pub span: Span,
    pub source_span: Span,
    pub has_attributes: bool,
    pub specifiers: Vec<TopLevelImportSpecifier>,
    /// Trivia inside the declaration but outside individual specifiers.
    pub comments: Vec<Span>,
}

/// Every top-level runtime binding together with the module's value `import`
/// declarations so lowering can reconcile or report collisions with AST spans.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TopLevelBindingsReport {
    pub bindings: Vec<TopLevelBinding>,
    pub imports: Vec<TopLevelImportDeclaration>,
}

/// Every name the module binds at its top level as a runtime value, in
/// source order.
///
/// Counted: imports (default, namespace and named, unless type-only),
/// function, class and enum declarations, and every name a `var`, `let` or
/// `const` pattern binds -- exported or not, including a named
/// `export default function` or `class`.
///
/// Not counted, because none of them is a runtime binding a second import
/// would collide with: type aliases, interfaces, `declare` forms, and export
/// aliases (`export { A as HozoDialog }` binds nothing called `HozoDialog`,
/// which is why it is the workaround).
pub fn top_level_bindings(source_text: &str) -> Vec<String> {
    top_level_binding_details(source_text)
        .bindings
        .into_iter()
        .map(|binding| binding.name)
        .collect()
}

/// Detailed top-level runtime value bindings and value `import` declarations.
pub fn top_level_binding_details(source_text: &str) -> TopLevelBindingsReport {
    let allocator = Allocator::default();
    let source_type = SourceType::from_extension("tsx").expect("\"tsx\" is a known extension");
    let ret = Parser::new(&allocator, source_text, source_type).parse();
    let mut bindings = Vec::new();
    let mut imports = Vec::new();
    for statement in &ret.program.body {
        match statement {
            Statement::ImportDeclaration(import) => {
                if import.import_kind == ImportOrExportKind::Type {
                    continue;
                }
                let source = import.source.value.to_string();
                let mut specifiers = Vec::new();
                for specifier in import.specifiers.iter().flatten() {
                    match specifier {
                        ImportDeclarationSpecifier::ImportSpecifier(named) => {
                            let imported = named.imported.name().to_string();
                            let local = named.local.name.to_string();
                            let type_only = named.import_kind == ImportOrExportKind::Type;
                            if !type_only {
                                bindings.push(TopLevelBinding {
                                    name: local.clone(),
                                    kind: "import",
                                    source: Some(source.clone()),
                                    imported: Some(imported.clone()),
                                });
                            }
                            specifiers.push(TopLevelImportSpecifier {
                                imported,
                                local,
                                kind: "named",
                                type_only,
                                span: named.span,
                            });
                        }
                        ImportDeclarationSpecifier::ImportDefaultSpecifier(default) => {
                            let local = default.local.name.to_string();
                            bindings.push(TopLevelBinding {
                                name: local.clone(),
                                kind: "import",
                                source: Some(source.clone()),
                                imported: Some("default".into()),
                            });
                            specifiers.push(TopLevelImportSpecifier {
                                imported: "default".into(),
                                local,
                                kind: "default",
                                type_only: false,
                                span: default.span,
                            });
                        }
                        ImportDeclarationSpecifier::ImportNamespaceSpecifier(namespace) => {
                            let local = namespace.local.name.to_string();
                            bindings.push(TopLevelBinding {
                                name: local.clone(),
                                kind: "import",
                                source: Some(source.clone()),
                                imported: Some("*".into()),
                            });
                            specifiers.push(TopLevelImportSpecifier {
                                imported: "*".into(),
                                local,
                                kind: "namespace",
                                type_only: false,
                                span: namespace.span,
                            });
                        }
                    }
                }
                let comments = ret
                    .program
                    .comments
                    .iter()
                    .filter_map(|comment| {
                        let span = comment.span;
                        (span.start >= import.span.start
                            && span.end <= import.span.end
                            && !specifiers.iter().any(|specifier| {
                                span.start >= specifier.span.start && span.end <= specifier.span.end
                            }))
                        .then_some(span)
                    })
                    .collect();
                imports.push(TopLevelImportDeclaration {
                    source,
                    span: import.span,
                    source_span: import.source.span,
                    has_attributes: import.with_clause.is_some(),
                    specifiers,
                    comments,
                });
            }
            Statement::ExportDeclaration(export) => {
                declaration_bindings(&export.declaration, &mut bindings);
            }
            Statement::ExportDefaultDeclaration(export) => match &export.declaration {
                ExportDefaultDeclarationKind::FunctionDeclaration(function) => {
                    if let Some(id) = &function.id {
                        bindings.push(TopLevelBinding {
                            name: id.name.to_string(),
                            kind: "declaration",
                            source: None,
                            imported: None,
                        });
                    }
                }
                ExportDefaultDeclarationKind::ClassDeclaration(class) => {
                    if let Some(id) = &class.id {
                        bindings.push(TopLevelBinding {
                            name: id.name.to_string(),
                            kind: "declaration",
                            source: None,
                            imported: None,
                        });
                    }
                }
                _ => {}
            },
            other => {
                if let Some(declaration) = other.as_declaration() {
                    declaration_bindings(declaration, &mut bindings);
                }
            }
        }
    }
    TopLevelBindingsReport { bindings, imports }
}

fn declaration_bindings(declaration: &Declaration<'_>, bindings: &mut Vec<TopLevelBinding>) {
    let mut push = |name: String| {
        bindings.push(TopLevelBinding {
            name,
            kind: "declaration",
            source: None,
            imported: None,
        });
    };
    match declaration {
        Declaration::VariableDeclaration(variables) if !variables.declare => {
            for declarator in &variables.declarations {
                for id in declarator.id.get_binding_identifiers() {
                    push(id.name.to_string());
                }
            }
        }
        Declaration::FunctionDeclaration(function) if !function.declare => {
            if let Some(id) = &function.id {
                push(id.name.to_string());
            }
        }
        Declaration::ClassDeclaration(class) if !class.declare => {
            if let Some(id) = &class.id {
                push(id.name.to_string());
            }
        }
        Declaration::TSEnumDeclaration(enumeration) if !enumeration.declare => {
            push(enumeration.id.name.to_string());
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::{top_level_binding_details, top_level_bindings};

    #[test]
    fn the_issue_repro_binds_the_name_lowering_injects() {
        let source = "import { Dialog } from '@hozo/patterns'\n\
            export function HozoDialog({ children }) {\n\
              return <Dialog open>{children}</Dialog>\n\
            }\n";
        assert_eq!(top_level_bindings(source), ["Dialog", "HozoDialog"]);
    }

    #[test]
    fn every_value_declaration_counts_exported_or_not() {
        let source = "import Def, * as Ns from 'a'\n\
            import { a, b as c } from 'b'\n\
            function f() {}\n\
            class K {}\n\
            const { d, e: [g] } = x, h = 1\n\
            let i\n\
            var j\n\
            enum E { A }\n\
            export const k = 1\n\
            export class L {}\n\
            export default function M() {}\n";
        assert_eq!(
            top_level_bindings(source),
            ["Def", "Ns", "a", "c", "f", "K", "d", "g", "h", "i", "j", "E", "k", "L", "M"]
        );
    }

    #[test]
    fn types_ambient_forms_aliases_and_text_do_not_count() {
        let source = "import type { HozoView } from 'a'\n\
            import { type HozoText } from 'b'\n\
            type HozoDialog = {}\n\
            interface HozoScrollView {}\n\
            declare const HozoFlatList: unknown\n\
            // function HozoActivityIndicator() {}\n\
            const note = 'class HozoTouchableOpacity {}'\n\
            function Styled() {}\n\
            export { Styled as HozoRefreshControl }\n\
            export default function () {}\n\
            function outer() { const HozoImage = 1 }\n";
        assert_eq!(top_level_bindings(source), ["note", "Styled", "outer"]);
    }

    #[test]
    fn binding_details_distinguish_imports_from_declarations_and_preserve_type_specifiers() {
        let source = "import { CommandPalette as HozoCommandPalette, type CommandPaletteProps } from '@hozo/core';\n\
            export function CommandPalette() {}\n";
        let report = top_level_binding_details(source);
        assert_eq!(report.bindings.len(), 2);
        assert_eq!(report.bindings[0].name, "HozoCommandPalette");
        assert_eq!(report.bindings[0].kind, "import");
        assert_eq!(report.bindings[0].source.as_deref(), Some("@hozo/core"));
        assert_eq!(
            report.bindings[0].imported.as_deref(),
            Some("CommandPalette")
        );
        assert_eq!(report.bindings[1].name, "CommandPalette");
        assert_eq!(report.bindings[1].kind, "declaration");
        assert_eq!(report.imports.len(), 1);
        assert_eq!(report.imports[0].specifiers.len(), 2);
        assert!(!report.imports[0].specifiers[0].type_only);
        assert!(report.imports[0].specifiers[1].type_only);
    }
}
