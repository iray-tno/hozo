//! Direct caller evidence for project analysis. Coordinates refer to the
//! actual input of the diagnostic stage, including any import rewrites.
use super::*;
use hozo_parser::aria_callers as callers;

#[napi(object)]
pub struct AriaContextRoot {
    pub span_start: u32,
    pub exported: String,
    pub role: String,
    pub message: String,
}

#[napi(catch_unwind)]
pub fn aria_context_roots(
    source: String,
    file: String,
    sources: Vec<String>,
) -> Vec<AriaContextRoot> {
    let offsets = Utf16Offsets::new(&source);
    callers::exported_context_roots(&source, &file, &sources)
        .into_iter()
        .filter_map(|root| {
            Some(AriaContextRoot {
                span_start: offsets.at(root.start),
                exported: root.exported?,
                role: root.role.into(),
                message: root.message,
            })
        })
        .collect()
}

#[napi(catch_unwind)]
pub fn aria_importer_context(
    source: String,
    file: String,
    sources: Vec<String>,
    specifier: String,
    exported: String,
    role: String,
) -> Option<bool> {
    callers::importer_context(&source, &file, &sources, &specifier, &exported, &role)
}
