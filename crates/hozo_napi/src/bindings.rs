//! Names a module imports or binds at its top level.

use hozo_ir::Utf16Offsets;
use napi_derive::napi;

use super::react_native::ImportComment;

#[napi(object)]
pub struct TopLevelBinding {
    pub name: String,
    pub kind: String,
    pub source: Option<String>,
    pub imported: Option<String>,
}

#[napi(object)]
pub struct TopLevelImportSpecifier {
    pub imported: String,
    pub local: String,
    pub kind: String,
    pub type_only: bool,
    pub span_start: u32,
    pub span_end: u32,
}

#[napi(object)]
pub struct TopLevelImportDeclaration {
    pub source: String,
    pub span_start: u32,
    pub span_end: u32,
    pub source_start: u32,
    pub source_end: u32,
    pub has_attributes: bool,
    pub specifiers: Vec<TopLevelImportSpecifier>,
    pub comments: Vec<ImportComment>,
}

#[napi(object)]
pub struct TopLevelBindingsReport {
    pub bindings: Vec<TopLevelBinding>,
    pub imports: Vec<TopLevelImportDeclaration>,
}

/// Every binding a source file imports from one module, by local name.
///
/// The Native backend prepends `import { View, StyleSheet } from
/// 'react-native'`, and a React Native file already has its own -- so it
/// needs to know which names are taken before adding to them.
#[napi(catch_unwind)]
pub fn module_imports(source: String, module: String) -> Vec<String> {
    hozo_parser::module_imports(&source, &module)
}

/// Every name a module binds at its top level as a runtime value.
///
/// Lowering prepends imports of runtime components by fixed names, and a
/// module that already binds one would declare it twice -- a parse error in
/// generated code the author never wrote (#670). Parsed rather than searched,
/// so a comment or string mentioning a name does not count.
#[napi(catch_unwind)]
pub fn top_level_bindings(source: String) -> Vec<String> {
    hozo_parser::top_level_bindings(&source)
}

/// Detailed top-level runtime value bindings and value `import` declarations
/// with UTF-16 spans so lowering can strip superseded Hozo import aliases or
/// diagnose genuine import collisions accurately (#670, #2573).
#[napi(catch_unwind)]
pub fn top_level_binding_details(source: String) -> TopLevelBindingsReport {
    let report = hozo_parser::top_level_binding_details(&source);
    let offsets = Utf16Offsets::new(&source);
    TopLevelBindingsReport {
        bindings: report
            .bindings
            .into_iter()
            .map(|binding| TopLevelBinding {
                name: binding.name,
                kind: binding.kind.into(),
                source: binding.source,
                imported: binding.imported,
            })
            .collect(),
        imports: report
            .imports
            .into_iter()
            .map(|declaration| TopLevelImportDeclaration {
                source: declaration.source,
                span_start: offsets.at(declaration.span.start),
                span_end: offsets.at(declaration.span.end),
                source_start: offsets.at(declaration.source_span.start),
                source_end: offsets.at(declaration.source_span.end),
                has_attributes: declaration.has_attributes,
                specifiers: declaration
                    .specifiers
                    .into_iter()
                    .map(|specifier| TopLevelImportSpecifier {
                        imported: specifier.imported,
                        local: specifier.local,
                        kind: specifier.kind.into(),
                        type_only: specifier.type_only,
                        span_start: offsets.at(specifier.span.start),
                        span_end: offsets.at(specifier.span.end),
                    })
                    .collect(),
                comments: declaration
                    .comments
                    .into_iter()
                    .map(|span| ImportComment {
                        span_start: offsets.at(span.start),
                        span_end: offsets.at(span.end),
                    })
                    .collect(),
            })
            .collect(),
    }
}

#[napi(catch_unwind)]
pub fn foreign_primitives(source: String, sources: Vec<String>) -> Vec<String> {
    let mut names: Vec<String> = hozo_parser::foreign_primitives(&source, &sources)
        .into_iter()
        .collect();
    names.sort();
    names
}
