//! Experimental N-API binding for the `@expo/ui@58.2.0` lowering spike (#2529).

use hozo_ir::{Theme, Utf16Offsets};
use hozo_native::expo_ui::{ExpoUiOptions, ExpoUiTarget};
use napi_derive::napi;

use super::diagnostics::{parser_diagnostics_for, to_js_diagnostic, CompileDiagnostic};

#[napi(object)]
pub struct CompiledExpoUiComponent {
    pub jsx: String,
    pub prelude: Vec<String>,
    pub ui_imports: Vec<String>,
    pub modifier_imports: Vec<String>,
    pub react_native_imports: Vec<String>,
    pub react_imports: Vec<String>,
    pub host_count: u32,
    pub rn_host_view_count: u32,
    pub hook_slot: Option<u32>,
    pub diagnostics: Vec<CompileDiagnostic>,
    pub span_start: u32,
    pub span_end: u32,
}

#[napi(object)]
#[derive(Default)]
pub struct ExpoUiCompileOptions {
    /// `'swift-ui'` (default) or `'jetpack-compose'`.
    pub target: Option<String>,
    /// Wrap the root Hozo tree in a single `<Host>` (`true` by default).
    pub wrap_host: Option<bool>,
}

/// Experimental `hozo_ir` -> `@expo/ui@58.2.0` lowering (#2529).
#[napi(catch_unwind)]
pub fn compile_expo_ui(
    source: String,
    options: Option<ExpoUiCompileOptions>,
) -> napi::Result<Vec<CompiledExpoUiComponent>> {
    let opts = options.unwrap_or_default();
    let target = match opts.target.as_deref() {
        None | Some("swift-ui") => ExpoUiTarget::SwiftUi,
        Some("jetpack-compose") => ExpoUiTarget::JetpackCompose,
        Some(other) => {
            return Err(napi::Error::from_reason(format!(
                "target must be 'swift-ui' or 'jetpack-compose', not '{other}'"
            )))
        }
    };
    let lower_opts = ExpoUiOptions {
        target,
        wrap_host: opts.wrap_host.unwrap_or(true),
    };
    let theme = Theme::default();
    let mut parsed = hozo_parser::parse_tsx(&source);
    parsed.retain_target(hozo_ir::CompileTarget::Native);
    let offsets = Utf16Offsets::new(&source);
    Ok(parsed
        .roots
        .iter()
        .map(|root| {
            let output =
                hozo_native::expo_ui::lower_expo_ui(&root.node, &source, &theme, lower_opts);
            let mut diagnostics = parser_diagnostics_for(&parsed, &root.node, &offsets);
            diagnostics.extend(
                output
                    .diagnostics
                    .into_iter()
                    .map(|d| to_js_diagnostic(d, &offsets)),
            );
            CompiledExpoUiComponent {
                jsx: output.jsx,
                prelude: output.prelude,
                ui_imports: output.ui_imports.into_iter().map(str::to_string).collect(),
                modifier_imports: output
                    .modifier_imports
                    .into_iter()
                    .map(str::to_string)
                    .collect(),
                react_native_imports: output
                    .react_native_imports
                    .into_iter()
                    .map(str::to_string)
                    .collect(),
                react_imports: output
                    .react_imports
                    .into_iter()
                    .map(str::to_string)
                    .collect(),
                host_count: output.host_count,
                rn_host_view_count: output.rn_host_view_count,
                hook_slot: root.hook_slot.map(|slot| offsets.at(slot)),
                diagnostics,
                span_start: offsets.at(root.node.span.start),
                span_end: offsets.at(root.node.span.end),
            }
        })
        .collect())
}
