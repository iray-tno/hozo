//! N-API binding for standalone SwiftUI (WidgetKit) and Android
//! Jetpack Glance declarative widget code generation (#2529 Track B).

use hozo_ir::{Theme, Utf16Offsets};
use hozo_native::widget::{WidgetOptions, WidgetTarget};
use napi_derive::napi;

use super::diagnostics::{to_js_diagnostic, CompileDiagnostic};

#[napi(object)]
pub struct CompiledWidgetComponent {
    pub code: String,
    pub component_name: String,
    pub data_type_name: String,
    pub imports: Vec<String>,
    pub prop_count: u32,
    pub diagnostics: Vec<CompileDiagnostic>,
    pub span_start: u32,
    pub span_end: u32,
}

#[napi(object)]
#[derive(Default)]
pub struct WidgetCompileOptions {
    /// `'swiftui'` (default) or `'glance'`.
    pub target: Option<String>,
    /// Kotlin package header for `'glance'` output (default `'com.hozo.widgets'`).
    pub package_name: Option<String>,
    /// When `true`, appends opt-in WidgetKit (`TimelineEntry`, `TimelineProvider`, `Widget`)
    /// or Jetpack Glance (`GlanceAppWidget`, `GlanceAppWidgetReceiver`) host wrappers.
    pub scaffold: Option<bool>,
}

pub(super) fn lower_widget_components(
    source: &str,
    theme: &Theme,
    sources: Option<&[String]>,
    options: Option<WidgetCompileOptions>,
) -> napi::Result<Vec<CompiledWidgetComponent>> {
    let opts = options.unwrap_or_default();
    let target = match opts.target.as_deref() {
        None | Some("swiftui") => WidgetTarget::SwiftUi,
        Some("glance") => WidgetTarget::Glance,
        Some(other) => {
            return Err(napi::Error::from_reason(format!(
                "target must be 'swiftui' or 'glance', not '{other}'"
            )))
        }
    };
    let lower_opts = WidgetOptions {
        target,
        package_name: opts.package_name,
        scaffold: opts.scaffold.unwrap_or(false),
    };
    let offsets = Utf16Offsets::new(source);
    let results =
        hozo_native::widget::compile_widgets_with_sources(source, theme, sources, &lower_opts);
    Ok(results
        .into_iter()
        .map(|(output, span)| CompiledWidgetComponent {
            code: output.code,
            component_name: output.component_name,
            data_type_name: output.data_type_name,
            imports: output.imports,
            prop_count: output.prop_count,
            diagnostics: output
                .diagnostics
                .into_iter()
                .map(|d| to_js_diagnostic(d, &offsets))
                .collect(),
            span_start: offsets.at(span.start),
            span_end: offsets.at(span.end),
        })
        .collect())
}

/// Purely declarative `hozo_ir` -> SwiftUI / Jetpack Glance codegen (default Tailwind theme).
#[napi]
pub fn compile_widget(
    source: String,
    options: Option<WidgetCompileOptions>,
) -> napi::Result<Vec<CompiledWidgetComponent>> {
    lower_widget_components(&source, &Theme::default(), None, options)
}
