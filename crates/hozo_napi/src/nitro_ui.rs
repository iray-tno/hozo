//! Experimental N-API binding for the NitroUI (`nitro-ui-renderer@0.7.0`) spike (#2532).

use hozo_ir::{Theme, Utf16Offsets};
use hozo_native::nitro_ui::{NitroAccessibility, NitroUiOptions};
use napi_derive::napi;

use super::diagnostics::{parser_diagnostics_for, to_js_diagnostic, CompileDiagnostic};

#[napi(object)]
pub struct CompiledNitroUiComponent {
    pub jsx: String,
    pub prelude: Vec<String>,
    pub nitro_imports: Vec<String>,
    pub react_imports: Vec<String>,
    pub hook_slot: Option<u32>,
    pub diagnostics: Vec<CompileDiagnostic>,
    pub span_start: u32,
    pub span_end: u32,
}

#[napi(object)]
#[derive(Default)]
pub struct NitroUiCompileOptions {
    /// `'off'` (the default) or `'proposed'`; see `NitroAccessibility`.
    pub accessibility: Option<String>,
}

/// Experimental `hozo_ir` -> `nitro-ui-renderer@0.7.0` lowering (#2532, #2611).
#[napi(catch_unwind)]
pub fn compile_nitro_ui(
    source: String,
    options: Option<NitroUiCompileOptions>,
) -> napi::Result<Vec<CompiledNitroUiComponent>> {
    let accessibility = match options.unwrap_or_default().accessibility.as_deref() {
        None | Some("off") => NitroAccessibility::Off,
        Some("proposed") => NitroAccessibility::Proposed,
        Some(other) => {
            return Err(napi::Error::from_reason(format!(
                "accessibility must be 'off' or 'proposed', not '{other}'"
            )))
        }
    };
    let options = NitroUiOptions { accessibility };
    let theme = Theme::default();
    let mut parsed = hozo_parser::parse_tsx(&source);
    parsed.retain_target(hozo_ir::CompileTarget::Native);
    let offsets = Utf16Offsets::new(&source);
    Ok(parsed
        .roots
        .iter()
        .map(|root| {
            let output =
                hozo_native::nitro_ui::lower_nitro_ui(&root.node, &source, &theme, options);
            let mut diagnostics = parser_diagnostics_for(&parsed, &root.node, &offsets);
            diagnostics.extend(
                output
                    .diagnostics
                    .into_iter()
                    .map(|d| to_js_diagnostic(d, &offsets)),
            );
            CompiledNitroUiComponent {
                jsx: output.jsx,
                prelude: output.prelude,
                nitro_imports: output
                    .nitro_imports
                    .into_iter()
                    .map(str::to_string)
                    .collect(),
                react_imports: output
                    .react_imports
                    .into_iter()
                    .map(str::to_string)
                    .collect(),
                hook_slot: root.hook_slot.map(|slot| offsets.at(slot)),
                diagnostics,
                span_start: offsets.at(root.node.span.start),
                span_end: offsets.at(root.node.span.end),
            }
        })
        .collect())
}
