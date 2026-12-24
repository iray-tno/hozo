//! Purely declarative `hozo_ir` -> native SwiftUI (WidgetKit / Live Activities)
//! and Jetpack Glance (Android AppWidget) code generation spike (#2529 Track B).
//!
//! Unlike the React Native and `@expo/ui` backends (which rewrite JSX inside a
//! JS runtime), this backend emits standalone `.swift` and `.kt` source files
//! targeting OS widget surfaces where no JavaScript runtime exists:
//!
//! 1. **Typed data contract**: TypeScript prop interfaces/types compile to
//!    `public struct <Name>Data: Codable, Hashable, Sendable` (SwiftUI) and
//!    `data class <Name>Data(...)` (Jetpack Glance).
//! 2. **Strict declarative subset**: React hooks, imperative statements,
//!    JS event handlers (`onPress`, `onClick`), foreign JSX components, and
//!    arbitrary JS helper calls are refused with explicit diagnostics.
//! 3. **Zero silent drops**: Every `StyleProperty`, `Condition`, primitive,
//!    and accessibility attribute is either emitted faithfully against native
//!    SwiftUI / Jetpack Glance 1.1 APIs or diagnosed explicitly.

use std::collections::{BTreeMap, BTreeSet};

use hozo_ir::{
    Color, Condition, ConditionExpr, Diagnostic, DiagnosticCode, ExprRef, NestedNode, Node,
    PassthroughProp, Primitive, Severity, SourceSpan, StyleProperty, Theme,
};
use hozo_parser::widget::{
    analyze_widget_components, parse_widget_expression, WidgetBinOp, WidgetComponentInfo,
    WidgetExpr, WidgetField, WidgetLogicalOp, WidgetParamBinding, WidgetType,
};

use crate::expo_ui::resolve_color_rgba;
use crate::expr::source_text;

mod glance;
mod swiftui;

/// Which standalone native widget target to generate.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum WidgetTarget {
    /// Apple SwiftUI (`import SwiftUI`, WidgetKit / Live Activities compatible).
    #[default]
    SwiftUi,
    /// Android Jetpack Glance 1.1 (`androidx.glance.*`, AppWidget compatible).
    Glance,
}

/// Host wrapper kind appended when `scaffold` is enabled.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum WidgetScaffoldKind {
    /// Standard static widget host: SwiftUI `StaticConfiguration` (`TimelineProvider` / `Widget`)
    /// or Jetpack Glance `GlanceAppWidget` + `GlanceAppWidgetReceiver`.
    #[default]
    Widget,
    /// iOS 17+ / macOS 14+ configurable WidgetKit host using `AppIntents`
    /// (`WidgetConfigurationIntent`, `AppIntentTimelineProvider`, `AppIntentConfiguration`).
    AppIntent,
    /// iOS 16.1+ Live Activities host (`ActivityKit` `ActivityAttributes` +
    /// `ActivityConfiguration` + `DynamicIsland`).
    LiveActivity,
}

/// Supported OS widget size family requested for the generated host wrapper.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum WidgetFamily {
    Small,
    Medium,
    Large,
    ExtraLarge,
    AccessoryCircular,
    AccessoryRectangular,
    AccessoryInline,
}

impl WidgetFamily {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Small => "small",
            Self::Medium => "medium",
            Self::Large => "large",
            Self::ExtraLarge => "extraLarge",
            Self::AccessoryCircular => "accessoryCircular",
            Self::AccessoryRectangular => "accessoryRectangular",
            Self::AccessoryInline => "accessoryInline",
        }
    }

    pub fn is_accessory(self) -> bool {
        matches!(
            self,
            Self::AccessoryCircular | Self::AccessoryRectangular | Self::AccessoryInline
        )
    }

    pub fn swift_case(self) -> &'static str {
        match self {
            Self::Small => ".systemSmall",
            Self::Medium => ".systemMedium",
            Self::Large => ".systemLarge",
            Self::ExtraLarge => ".systemExtraLarge",
            Self::AccessoryCircular => ".accessoryCircular",
            Self::AccessoryRectangular => ".accessoryRectangular",
            Self::AccessoryInline => ".accessoryInline",
        }
    }
}

/// Options controlling `lower_widget` / `compile_widgets`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct WidgetOptions {
    pub target: WidgetTarget,
    /// Kotlin package header for Glance output (defaults to `"com.hozo.widgets"`).
    pub package_name: Option<String>,
    /// When `true`, appends thin opt-in host wrappers alongside the pure view:
    /// SwiftUI `WidgetKit` / `AppIntents` / `ActivityKit` or Android Jetpack Glance.
    pub scaffold: bool,
    /// Which host wrapper shape to emit when `scaffold` is `true` (default: `Widget`).
    pub scaffold_kind: WidgetScaffoldKind,
    /// Supported widget size families for the generated host wrapper (`.supportedFamilies`
    /// on SwiftUI WidgetKit, `SizeMode.Responsive` on Jetpack Glance).
    pub families: Vec<WidgetFamily>,
}

/// Standalone native source code emitted for one declarative Hozo component.
#[derive(Debug, Clone)]
pub struct WidgetLowerOutput {
    pub code: String,
    pub component_name: String,
    pub data_type_name: String,
    pub imports: Vec<String>,
    pub prop_count: u32,
    pub diagnostics: Vec<Diagnostic>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum WidgetHostKind {
    Container,
    Text,
    Image,
    Separator,
    Link,
    Button,
    Progress,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum WidgetActionParamType {
    String,
    Double,
    Bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct WidgetActionParamSpec {
    pub name: String,
    pub ty: WidgetActionParamType,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct WidgetActionSpec {
    pub name: String,
    pub params: Vec<WidgetActionParamSpec>,
}

pub(super) struct ParsedWidgetActionCall {
    pub action_name: String,
    pub args: Vec<(WidgetActionParamSpec, WidgetExpr, SourceSpan)>,
}

/// Declarative condition resolved from `hozo_ir::Condition`.
#[derive(Debug, Clone, PartialEq)]
pub(super) enum WidgetCond {
    Always,
    Dark,
    Expr(WidgetExpr),
    DarkAndExpr(WidgetExpr),
}

/// Result of resolving a `hozo_ir::Condition` for a specific standalone widget target.
pub(super) enum ResolvedWidgetCond {
    /// Statically false on this target (`web:`, `android:` on SwiftUI, `ios:` on Glance, etc.).
    Pruned,
    /// Statically active (or runtime-evaluated on widget props/colorScheme).
    /// `has_platform` is `true` when the authored class carried a platform variant,
    /// which outranks unqualified classes regardless of authored order.
    Active {
        cond: WidgetCond,
        has_platform: bool,
    },
    /// Unsupported variant that must be diagnosed explicitly on this target.
    Unsupported(String),
}

/// Resolved expression scope (props, pure local consts, `.map` loop variables,
/// and optional unwraps).
#[derive(Debug, Clone)]
pub(super) struct WidgetScope {
    pub param_binding: WidgetParamBinding,
    pub fields: BTreeMap<String, WidgetType>,
    pub local_consts: BTreeMap<String, WidgetExpr>,
    pub loop_vars: BTreeMap<String, WidgetType>,
    pub unwrapped: BTreeMap<String, WidgetType>,
}

impl WidgetScope {
    pub(super) fn from_component(comp: Option<&WidgetComponentInfo>) -> Self {
        let Some(comp) = comp else {
            return Self {
                param_binding: WidgetParamBinding::None,
                fields: BTreeMap::new(),
                local_consts: BTreeMap::new(),
                loop_vars: BTreeMap::new(),
                unwrapped: BTreeMap::new(),
            };
        };
        let fields = comp
            .fields
            .iter()
            .map(|f| (f.name.clone(), f.ty.clone()))
            .collect();
        Self {
            param_binding: comp.param_binding.clone(),
            fields,
            local_consts: comp.local_consts.clone(),
            loop_vars: BTreeMap::new(),
            unwrapped: BTreeMap::new(),
        }
    }

    pub(super) fn with_loop_var(&self, name: String, ty: WidgetType) -> Self {
        let mut next = self.clone();
        next.loop_vars.insert(name, ty);
        next
    }

    pub(super) fn with_unwrapped(&self, name: String, ty: WidgetType) -> Self {
        let mut next = self.clone();
        next.unwrapped.insert(name, ty);
        next
    }

    /// Resolves a JS identifier/member path (`title`, `props.gate`, `item.code`)
    /// into its generated native path (`data.title`, `data.gate`, `item.code`)
    /// and static `WidgetType`, or returns an expanded local `const` expression.
    pub(super) fn resolve_path(&self, segments: &[String]) -> Result<ResolvedPath, String> {
        let Some(head) = segments.first() else {
            return Err("empty identifier path".to_string());
        };
        let tail = &segments[1..];

        if let Some(ty) = self.unwrapped.get(head) {
            let final_ty = walk_field_type(ty, tail)?;
            let mut out = vec![head.clone()];
            out.extend_from_slice(tail);
            return Ok(ResolvedPath::Access {
                segments: out,
                ty: final_ty,
            });
        }

        if let Some(ty) = self.loop_vars.get(head) {
            let final_ty = walk_field_type(ty, tail)?;
            let mut out = vec![head.clone()];
            out.extend_from_slice(tail);
            return Ok(ResolvedPath::Access {
                segments: out,
                ty: final_ty,
            });
        }

        if tail.is_empty() {
            if let Some(const_expr) = self.local_consts.get(head) {
                return Ok(ResolvedPath::InlineExpr(const_expr.clone()));
            }
        }

        match &self.param_binding {
            WidgetParamBinding::Whole(param_name) if head == param_name => {
                if tail.is_empty() {
                    return Err(format!(
                        "whole props object `{param_name}` cannot be interpolated directly"
                    ));
                }
                let field_ty = self.fields.get(&tail[0]).ok_or_else(|| {
                    format!(
                        "prop `{}` is not declared on the widget props type",
                        tail[0]
                    )
                })?;
                let final_ty = walk_field_type(field_ty, &tail[1..])?;
                let mut out = vec!["data".to_string()];
                out.extend_from_slice(tail);
                Ok(ResolvedPath::Access {
                    segments: out,
                    ty: final_ty,
                })
            }
            WidgetParamBinding::Destructured(pairs) => {
                if let Some((_, prop_key)) = pairs.iter().find(|(local, _)| local == head) {
                    let field_ty = self.fields.get(prop_key).ok_or_else(|| {
                        format!(
                            "destructured prop `{prop_key}` is not declared on the widget props type"
                        )
                    })?;
                    let final_ty = walk_field_type(field_ty, tail)?;
                    let mut out = vec!["data".to_string(), prop_key.clone()];
                    out.extend_from_slice(tail);
                    return Ok(ResolvedPath::Access {
                        segments: out,
                        ty: final_ty,
                    });
                }
                Err(format!(
                    "unbound identifier `{head}` is not a declared widget prop or loop variable"
                ))
            }
            _ => Err(format!(
                "unbound identifier `{head}` is not a declared widget prop or loop variable"
            )),
        }
    }

    /// Infers the static type of a `WidgetExpr`, returning `None` for JSX nodes
    /// or expressions that cannot be typed.
    pub(super) fn infer_type(&self, expr: &WidgetExpr) -> Option<WidgetType> {
        match expr {
            WidgetExpr::StringLit(_) | WidgetExpr::Template { .. } => Some(WidgetType::String),
            WidgetExpr::NumberLit(_) | WidgetExpr::UnaryNeg(_) => Some(WidgetType::Double),
            WidgetExpr::BoolLit(_) | WidgetExpr::UnaryNot(_) => Some(WidgetType::Bool),
            WidgetExpr::NullLit | WidgetExpr::JsxNode(_) | WidgetExpr::MapLoop { .. } => None,
            WidgetExpr::Path(segments) => match self.resolve_path(segments).ok()? {
                ResolvedPath::Access { ty, .. } => Some(ty),
                ResolvedPath::InlineExpr(inner) => self.infer_type(&inner),
            },
            WidgetExpr::Binary { op, left, right } => match op {
                WidgetBinOp::Eq
                | WidgetBinOp::Neq
                | WidgetBinOp::Lt
                | WidgetBinOp::Lte
                | WidgetBinOp::Gt
                | WidgetBinOp::Gte => Some(WidgetType::Bool),
                WidgetBinOp::Add => {
                    if matches!(self.infer_type(left), Some(WidgetType::String))
                        || matches!(self.infer_type(right), Some(WidgetType::String))
                    {
                        Some(WidgetType::String)
                    } else {
                        Some(WidgetType::Double)
                    }
                }
                WidgetBinOp::Sub | WidgetBinOp::Mul | WidgetBinOp::Div => Some(WidgetType::Double),
            },
            WidgetExpr::Logical { op, left, right } => match op {
                WidgetLogicalOp::And | WidgetLogicalOp::Or => Some(WidgetType::Bool),
                WidgetLogicalOp::NullishCoalesce => match self.infer_type(left) {
                    Some(WidgetType::Optional(inner)) => Some(*inner),
                    other => other.or_else(|| self.infer_type(right)),
                },
            },
            WidgetExpr::Conditional {
                consequent,
                alternate,
                ..
            } => self
                .infer_type(consequent)
                .or_else(|| self.infer_type(alternate)),
        }
    }
}

pub(super) type WidgetRgba = (u8, u8, u8, u8);

pub(super) fn resolve_color_pair(
    color: &Color,
    cond: &WidgetCond,
    theme: &Theme,
    dark_theme: Option<&Theme>,
) -> Option<(WidgetRgba, Option<WidgetRgba>)> {
    if matches!(cond, WidgetCond::Dark | WidgetCond::DarkAndExpr(_)) {
        let active = dark_theme.unwrap_or(theme);
        return resolve_color_rgba(color, active).map(|rgba| (rgba, None));
    }
    let light = resolve_color_rgba(color, theme)?;
    let dark = dark_theme
        .and_then(|dt| resolve_color_rgba(color, dt))
        .filter(|d| *d != light);
    Some((light, dark))
}

pub(super) enum ResolvedPath {
    Access {
        segments: Vec<String>,
        ty: WidgetType,
    },
    InlineExpr(WidgetExpr),
}

fn walk_field_type(ty: &WidgetType, tail: &[String]) -> Result<WidgetType, String> {
    let mut current = ty.clone();
    for seg in tail {
        if seg == "length" && matches!(current, WidgetType::Array(_) | WidgetType::String) {
            return Ok(WidgetType::Double);
        }
        let inner = match current {
            WidgetType::Optional(boxed) => *boxed,
            other => other,
        };
        match inner {
            WidgetType::Record { fields, name } => {
                let found = fields
                    .iter()
                    .find(|f| &f.name == seg)
                    .ok_or_else(|| format!("field `{seg}` does not exist on `{name}`"))?;
                current = found.ty.clone();
            }
            _ => {
                return Err(format!(
                    "cannot access property `.{seg}` on non-object widget type"
                ));
            }
        }
    }
    Ok(current)
}

pub(super) struct WidgetState {
    pub imports: BTreeSet<String>,
    pub diagnostics: Vec<Diagnostic>,
    pub uses_color_scheme: bool,
    pub actions: BTreeMap<String, WidgetActionSpec>,
}

impl WidgetState {
    pub(super) fn new() -> Self {
        Self {
            imports: BTreeSet::new(),
            diagnostics: Vec::new(),
            uses_color_scheme: false,
            actions: BTreeMap::new(),
        }
    }

    pub(super) fn require_import(&mut self, import: impl Into<String>) {
        self.imports.insert(import.into());
    }

    pub(super) fn push_unsupported(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::WebOnlyPropertyOnNative,
            severity: Severity::Error,
            message: message.into(),
            span,
        });
    }

    pub(super) fn push_unwired(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::NotWiredOnNative,
            severity: Severity::Error,
            message: message.into(),
            span,
        });
    }

    pub(super) fn push_a11y_gap(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::A11yNameNotForwarded,
            severity: Severity::Warning,
            message: message.into(),
            span,
        });
    }

    pub(super) fn push_scaffold_warning(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::NotWiredOnNative,
            severity: Severity::Warning,
            message: message.into(),
            span,
        });
    }
}

pub(super) fn dedup_families(families: &[WidgetFamily]) -> Vec<WidgetFamily> {
    let mut seen = BTreeSet::new();
    let mut out = Vec::with_capacity(families.len());
    for &family in families {
        if seen.insert(family) {
            out.push(family);
        }
    }
    out
}

/// Compiles every top-level Hozo component in `source` into standalone SwiftUI
/// or Jetpack Glance widget source files.
pub fn compile_widgets(
    source: &str,
    theme: &Theme,
    options: &WidgetOptions,
) -> Vec<(WidgetLowerOutput, SourceSpan)> {
    compile_widgets_with_sources(source, theme, None, options)
}

/// Like [`compile_widgets`], honouring the project's trusted primitive import
/// `sources` list (the same list held by `Compiler`).
pub fn compile_widgets_with_sources(
    source: &str,
    theme: &Theme,
    sources: Option<&[String]>,
    options: &WidgetOptions,
) -> Vec<(WidgetLowerOutput, SourceSpan)> {
    let parsed = hozo_parser::parse_tsx_with(source, sources);
    let components = analyze_widget_components(source);

    parsed
        .roots
        .iter()
        .enumerate()
        .map(|(index, root)| {
            let matched = components
                .iter()
                .find(|c| c.root_span == Some(root.node.span))
                .or_else(|| components.get(index));
            let mut output = lower_widget(&root.node, matched, source, theme, options);
            // Attach parser diagnostics scoped to this root.
            for diag in &parsed.diagnostics {
                if diag.span.start >= root.node.span.start && diag.span.end <= root.node.span.end {
                    output.diagnostics.push(diag.clone());
                }
            }
            (output, root.node.span)
        })
        .collect()
}

/// Lowers one `hozo_ir::Node` tree and its extracted declarative contract to
/// standalone SwiftUI or Jetpack Glance code.
pub fn lower_widget(
    node: &Node,
    component: Option<&WidgetComponentInfo>,
    source: &str,
    theme: &Theme,
    options: &WidgetOptions,
) -> WidgetLowerOutput {
    let mut state = WidgetState::new();
    if let Some(comp) = component {
        state.diagnostics.extend(comp.diagnostics.clone());
    }
    let scope = WidgetScope::from_component(component);
    let comp_name = component
        .map(|c| c.name.clone())
        .unwrap_or_else(|| "HozoWidget".to_string());
    let data_type_name = component
        .map(|c| c.data_type_name.clone())
        .unwrap_or_else(|| format!("{comp_name}Data"));
    let fields: Vec<WidgetField> = component.map(|c| c.fields.clone()).unwrap_or_default();
    let aux_records: Vec<(String, Vec<WidgetField>)> = component
        .map(|c| c.auxiliary_records.clone())
        .unwrap_or_default();
    let prop_count = fields.len() as u32;

    let families = dedup_families(&options.families);
    if !options.scaffold && !families.is_empty() {
        state.push_scaffold_warning(
            node.span,
            "`families` only affects generated host wrappers; enable `scaffold: true` (or `scaffoldKind`) to emit `.supportedFamilies(...)` / `SizeMode.Responsive`.",
        );
    }

    let code = match options.target {
        WidgetTarget::SwiftUi => swiftui::emit_widget_file(
            &comp_name,
            &data_type_name,
            &fields,
            &aux_records,
            node,
            &scope,
            source,
            theme,
            options.scaffold,
            options.scaffold_kind,
            &families,
            &mut state,
        ),
        WidgetTarget::Glance => {
            let pkg = options
                .package_name
                .as_deref()
                .unwrap_or("com.hozo.widgets");
            glance::emit_widget_file(
                pkg,
                &comp_name,
                &data_type_name,
                &fields,
                &aux_records,
                node,
                &scope,
                source,
                theme,
                options.scaffold,
                options.scaffold_kind,
                &families,
                &mut state,
            )
        }
    };

    WidgetLowerOutput {
        code,
        component_name: comp_name,
        data_type_name,
        imports: state.imports.into_iter().collect(),
        prop_count,
        diagnostics: state.diagnostics,
    }
}

pub(super) fn widget_host_kind(primitive: Primitive) -> Option<WidgetHostKind> {
    match primitive {
        Primitive::View
        | Primitive::Section
        | Primitive::Article
        | Primitive::Nav
        | Primitive::Main
        | Primitive::Header
        | Primitive::Footer
        | Primitive::Aside
        | Primitive::Search
        | Primitive::Figure
        | Primitive::Fieldset
        | Primitive::Details
        | Primitive::TermList
        | Primitive::Description
        | Primitive::List
        | Primitive::ListItem
        | Primitive::Address
        | Primitive::Skeleton => Some(WidgetHostKind::Container),
        Primitive::Text
        | Primitive::Paragraph
        | Primitive::Heading
        | Primitive::Figcaption
        | Primitive::Time
        | Primitive::Legend
        | Primitive::Term
        | Primitive::Strong
        | Primitive::Emphasis
        | Primitive::Underline
        | Primitive::Strikethrough
        | Primitive::Sub
        | Primitive::Sup
        | Primitive::Code
        | Primitive::Preformatted
        | Primitive::Small
        | Primitive::Mark
        | Primitive::NoBreak => Some(WidgetHostKind::Text),
        Primitive::Image => Some(WidgetHostKind::Image),
        Primitive::Separator => Some(WidgetHostKind::Separator),
        Primitive::Link => Some(WidgetHostKind::Link),
        Primitive::Button => Some(WidgetHostKind::Button),
        Primitive::Progress => Some(WidgetHostKind::Progress),
        _ => None,
    }
}

pub(super) fn diagnose_common_node_constraints(
    node: &Node,
    target_label: &str,
    state: &mut WidgetState,
) {
    if !node.class_name_fallback.is_empty() {
        state.push_unsupported(
            node.span,
            format!(
                "Dynamic `className` expressions cannot run on standalone {target_label} widgets (no runtime CSS/StyleSheet resolver)."
            ),
        );
    }
    if !node.carried_classes.is_empty() {
        state.push_unsupported(
            node.span,
            format!(
                "Uncompiled class name(s) `{}` cannot be lowered to {target_label}.",
                node.carried_classes.join(" ")
            ),
        );
    }
    if node.props.has_handler() {
        state.push_unwired(
            node.span,
            format!(
                "JavaScript event handlers (`onPress`/`onClick`/responders) cannot run in standalone {target_label} widgets; use `<Link href=\"...\">` for deep links."
            ),
        );
    }
    if node.props.has_spread() {
        state.push_unwired(
            node.span,
            format!(
                "JSX prop spreads (`{{...rest}}`) cannot be lowered statically to {target_label}."
            ),
        );
    }
}

fn eval_widget_platform(env: hozo_ir::Environment, target: WidgetTarget) -> Option<bool> {
    match env {
        hozo_ir::Environment::Web => Some(false),
        hozo_ir::Environment::Native => Some(true),
        hozo_ir::Environment::Ios => Some(target == WidgetTarget::SwiftUi),
        hozo_ir::Environment::Android => Some(target == WidgetTarget::Glance),
        _ => None,
    }
}

pub(super) fn resolve_widget_condition(
    condition: &Condition,
    target: WidgetTarget,
    source: &str,
    span: SourceSpan,
) -> ResolvedWidgetCond {
    let target_label = match target {
        WidgetTarget::SwiftUi => "SwiftUI",
        WidgetTarget::Glance => "Jetpack Glance",
    };
    match condition {
        Condition::Always => ResolvedWidgetCond::Active {
            cond: WidgetCond::Always,
            has_platform: false,
        },
        Condition::Environment(env) => {
            if let Some(holds) = eval_widget_platform(*env, target) {
                if holds {
                    ResolvedWidgetCond::Active {
                        cond: WidgetCond::Always,
                        has_platform: true,
                    }
                } else {
                    ResolvedWidgetCond::Pruned
                }
            } else {
                ResolvedWidgetCond::Unsupported(format!(
                    "Variant `{condition:?}` cannot be lowered to purely declarative {target_label} widgets."
                ))
            }
        }
        Condition::Not(inner) if inner.is_platform() => {
            match resolve_widget_condition(inner, target, source, span) {
                ResolvedWidgetCond::Pruned => ResolvedWidgetCond::Active {
                    cond: WidgetCond::Always,
                    has_platform: true,
                },
                ResolvedWidgetCond::Active {
                    cond: WidgetCond::Always,
                    ..
                } => ResolvedWidgetCond::Pruned,
                ResolvedWidgetCond::Unsupported(reason) => ResolvedWidgetCond::Unsupported(reason),
                _ => ResolvedWidgetCond::Unsupported(format!(
                    "Variant `{condition:?}` cannot be lowered to purely declarative {target_label} widgets."
                )),
            }
        }
        Condition::Dark => ResolvedWidgetCond::Active {
            cond: WidgetCond::Dark,
            has_platform: false,
        },
        Condition::Expr(expr) => match lower_condition_expr(expr, source, span) {
            Ok(wexpr) => ResolvedWidgetCond::Active {
                cond: WidgetCond::Expr(wexpr),
                has_platform: false,
            },
            Err(diag) => ResolvedWidgetCond::Unsupported(diag.message),
        },
        Condition::All(parts) => {
            let mut has_dark = false;
            let mut has_platform = false;
            let mut exprs: Vec<WidgetExpr> = Vec::new();
            let mut first_unsupported: Option<String> = None;
            for part in parts {
                match resolve_widget_condition(part, target, source, span) {
                    // A false platform guard (`web:hover:...`, `ios:shadow-md` on Glance)
                    // prunes the entire declaration even if sibling variants are unsupported.
                    ResolvedWidgetCond::Pruned => return ResolvedWidgetCond::Pruned,
                    ResolvedWidgetCond::Unsupported(reason) => {
                        if first_unsupported.is_none() {
                            first_unsupported = Some(reason);
                        }
                    }
                    ResolvedWidgetCond::Active {
                        cond,
                        has_platform: part_platform,
                    } => {
                        has_platform |= part_platform;
                        match cond {
                            WidgetCond::Always => {}
                            WidgetCond::Dark => has_dark = true,
                            WidgetCond::Expr(e) => exprs.push(e),
                            WidgetCond::DarkAndExpr(e) => {
                                has_dark = true;
                                exprs.push(e);
                            }
                        }
                    }
                }
            }
            if let Some(reason) = first_unsupported {
                return ResolvedWidgetCond::Unsupported(reason);
            }
            let combined = exprs.into_iter().reduce(|acc, next| WidgetExpr::Logical {
                op: WidgetLogicalOp::And,
                left: Box::new(acc),
                right: Box::new(next),
            });
            let cond = match (has_dark, combined) {
                (false, None) => WidgetCond::Always,
                (true, None) => WidgetCond::Dark,
                (false, Some(e)) => WidgetCond::Expr(e),
                (true, Some(e)) => WidgetCond::DarkAndExpr(e),
            };
            ResolvedWidgetCond::Active { cond, has_platform }
        }
        Condition::Responsive(bp) => ResolvedWidgetCond::Unsupported(format!(
            "Responsive breakpoint `{bp:?}:` has no viewport width model in {target_label} widgets (use widget family / size classes instead)."
        )),
        other => ResolvedWidgetCond::Unsupported(format!(
            "Variant `{other:?}` cannot be lowered to purely declarative {target_label} widgets."
        )),
    }
}

/// Collects and orders style declarations for a widget node on `target`:
/// 1. Semantic text defaults (`Heading`, `Strong`, etc.)
/// 2. Unqualified declarations (authored order)
/// 3. Matching platform-variant declarations (`ios:`, `android:`, `native:`, `not-*`),
///    placed after unqualified declarations so they win regardless of authored order.
///
/// Declarations for other platforms (`web:`, `android:` on SwiftUI, `ios:` on Glance)
/// are pruned statically with zero diagnostics.
pub(super) fn collect_widget_style_decls(
    node: &Node,
    target: WidgetTarget,
    source: &str,
    state: &mut WidgetState,
) -> Vec<(WidgetCond, StyleProperty)> {
    let mut base: Vec<(WidgetCond, StyleProperty)> = Vec::new();
    let mut defaults = Vec::new();
    push_semantic_text_defaults(node, &mut defaults);
    for prop in defaults {
        base.push((WidgetCond::Always, prop));
    }
    let mut platform_overrides: Vec<(WidgetCond, StyleProperty)> = Vec::new();
    for decl in &node.style {
        match resolve_widget_condition(&decl.condition, target, source, node.span) {
            ResolvedWidgetCond::Pruned => {}
            ResolvedWidgetCond::Active { cond, has_platform } => {
                if has_platform {
                    platform_overrides.push((cond, decl.property.clone()));
                } else {
                    base.push((cond, decl.property.clone()));
                }
            }
            ResolvedWidgetCond::Unsupported(reason) => state.push_unwired(node.span, reason),
        }
    }
    let mut decls = hoist_complementary_decls(base);
    decls.extend(hoist_complementary_decls(platform_overrides));
    decls
}

fn lower_condition_expr(
    cond: &ConditionExpr,
    source: &str,
    span: SourceSpan,
) -> Result<WidgetExpr, Diagnostic> {
    match cond {
        ConditionExpr::Static(b) => Ok(WidgetExpr::BoolLit(*b)),
        ConditionExpr::Ref(expr_ref) => {
            let raw = source_text(source, *expr_ref);
            parse_widget_expression(&raw, expr_ref.0.start, expr_ref.0)
        }
        ConditionExpr::Captured(capture) => {
            let raw = source_text(source, capture.reference);
            parse_widget_expression(&raw, capture.reference.0.start, capture.reference.0)
        }
        ConditionExpr::Not(inner) => Ok(WidgetExpr::UnaryNot(Box::new(lower_condition_expr(
            inner, source, span,
        )?))),
        ConditionExpr::And(left, right) => Ok(WidgetExpr::Logical {
            op: WidgetLogicalOp::And,
            left: Box::new(lower_condition_expr(left, source, span)?),
            right: Box::new(lower_condition_expr(right, source, span)?),
        }),
        ConditionExpr::Or(left, right) => Ok(WidgetExpr::Logical {
            op: WidgetLogicalOp::Or,
            left: Box::new(lower_condition_expr(left, source, span)?),
            right: Box::new(lower_condition_expr(right, source, span)?),
        }),
        _ => Err(Diagnostic {
            code: DiagnosticCode::NotWiredOnNative,
            severity: Severity::Error,
            message:
                "Dynamic runtime state guard cannot lower to declarative SwiftUI/Glance widgets."
                    .to_string(),
            span,
        }),
    }
}

pub(super) fn find_passthrough_attr<'a>(node: &'a Node, name: &str) -> Option<&'a PassthroughProp> {
    node.props
        .passthrough
        .iter()
        .find(|prop| prop.name.as_deref() == Some(name))
}

fn normalize_widget_action_name(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let mut chars = trimmed.chars();
    let first = chars.next()?;
    if !first.is_ascii_alphabetic() {
        return None;
    }
    if !trimmed
        .chars()
        .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
    {
        return None;
    }
    let mut out = String::with_capacity(trimmed.len());
    for part in trimmed.split(['-', '_']) {
        if part.is_empty() {
            continue;
        }
        let mut pchars = part.chars();
        if let Some(c) = pchars.next() {
            out.push(c.to_ascii_uppercase());
            out.extend(pchars);
        }
    }
    if out.is_empty() {
        None
    } else {
        Some(out)
    }
}

fn normalize_widget_action_param_name(suffix: &str) -> Option<String> {
    let trimmed = suffix.trim();
    if trimmed.is_empty() {
        return None;
    }
    if !trimmed
        .chars()
        .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
    {
        return None;
    }
    let mut out = String::with_capacity(trimmed.len());
    for (idx, part) in trimmed
        .split(['-', '_'])
        .filter(|s| !s.is_empty())
        .enumerate()
    {
        let mut pchars = part.chars();
        let Some(first) = pchars.next() else {
            continue;
        };
        if idx == 0 {
            if !first.is_ascii_alphabetic() {
                return None;
            }
            out.push(first.to_ascii_lowercase());
            out.extend(pchars);
        } else {
            out.push(first.to_ascii_uppercase());
            out.extend(pchars);
        }
    }
    if out.is_empty() {
        None
    } else {
        Some(out)
    }
}

pub(super) fn extract_widget_disabled_expr(
    node: &Node,
    source: &str,
    state: &mut WidgetState,
) -> Option<WidgetExpr> {
    let cond = node.props.disabled.as_ref()?;
    match lower_condition_expr(cond, source, node.span) {
        Ok(expr) => Some(expr),
        Err(diag) => {
            state.diagnostics.push(diag);
            None
        }
    }
}

/// Parses declarative `data-widget-action="..."` and `data-widget-*` scalar
/// payload attributes on a widget `<Button>` and registers its typed action
/// contract on `state.actions`.
pub(super) fn extract_widget_button_action(
    node: &Node,
    scope: &WidgetScope,
    source: &str,
    state: &mut WidgetState,
) -> Option<ParsedWidgetActionCall> {
    let action_prop = find_passthrough_attr(node, "data-widget-action");
    let param_props: Vec<(&str, &PassthroughProp)> = node
        .props
        .passthrough
        .iter()
        .filter_map(|prop| {
            let name = prop.name.as_deref()?;
            let suffix = name.strip_prefix("data-widget-")?;
            if suffix == "action" {
                None
            } else {
                Some((suffix, prop))
            }
        })
        .collect();

    let Some(action_prop) = action_prop else {
        if !param_props.is_empty() {
            state.push_unwired(
                node.span,
                "Widget `<Button>` declares `data-widget-*` parameters without `data-widget-action=\"ActionName\"`.",
            );
        }
        return None;
    };

    let raw_action = match parse_attr_widget_expr(action_prop, source) {
        Ok(WidgetExpr::StringLit(value)) => value,
        Ok(_) => {
            state.push_unwired(
                action_prop.span.0,
                "Widget `data-widget-action` must be a static string literal so Hozo can generate a typed AppIntent / ActionCallback.",
            );
            return None;
        }
        Err(diag) => {
            state.diagnostics.push(diag);
            return None;
        }
    };

    let Some(action_name) = normalize_widget_action_name(&raw_action) else {
        state.push_unwired(
            action_prop.span.0,
            format!(
                "Widget `data-widget-action` value `{raw_action}` must be a valid identifier (letters, digits, `-`, `_`, starting with a letter)."
            ),
        );
        return None;
    };

    let mut args: Vec<(WidgetActionParamSpec, WidgetExpr, SourceSpan)> = Vec::new();
    let mut seen_names: BTreeSet<String> = BTreeSet::new();
    for (suffix, prop) in param_props {
        let Some(param_name) = normalize_widget_action_param_name(suffix) else {
            state.push_unwired(
                prop.span.0,
                format!(
                    "Widget action parameter `data-widget-{suffix}` is not a valid identifier."
                ),
            );
            continue;
        };
        if !seen_names.insert(param_name.clone()) {
            state.push_unwired(
                prop.span.0,
                format!(
                    "Duplicate widget action parameter `{param_name}` on action `{action_name}`."
                ),
            );
            continue;
        }
        let expr = match parse_attr_widget_expr(prop, source) {
            Ok(e) => e,
            Err(diag) => {
                state.diagnostics.push(diag);
                continue;
            }
        };
        let param_ty = match scope.infer_type(&expr) {
            Some(WidgetType::String) => WidgetActionParamType::String,
            Some(WidgetType::Double) => WidgetActionParamType::Double,
            Some(WidgetType::Bool) => WidgetActionParamType::Bool,
            Some(WidgetType::Optional(_)) => {
                state.push_unwired(
                    prop.span.0,
                    format!(
                        "Widget action parameter `{param_name}` is optional; provide a non-null fallback (such as `?? \"\"`, `?? 0`, or `?? false`) so it can cross SwiftUI AppIntent and Glance ActionParameters."
                    ),
                );
                continue;
            }
            _ => {
                state.push_unwired(
                    prop.span.0,
                    format!(
                        "Widget action parameter `{param_name}` must be a scalar string, number, or boolean expression."
                    ),
                );
                continue;
            }
        };
        args.push((
            WidgetActionParamSpec {
                name: param_name,
                ty: param_ty,
            },
            expr,
            prop.span.0,
        ));
    }

    args.sort_by(|a, b| a.0.name.cmp(&b.0.name));
    let param_specs: Vec<WidgetActionParamSpec> =
        args.iter().map(|(spec, _, _)| spec.clone()).collect();
    if let Some(existing) = state.actions.get(&action_name) {
        if existing.params != param_specs {
            state.push_unwired(
                node.span,
                format!(
                    "Conflicting parameters for widget action `{action_name}`: every `<Button data-widget-action=\"{action_name}\">` in the same component must pass the same parameter names and scalar types."
                ),
            );
        }
    } else {
        state.actions.insert(
            action_name.clone(),
            WidgetActionSpec {
                name: action_name.clone(),
                params: param_specs,
            },
        );
    }

    Some(ParsedWidgetActionCall { action_name, args })
}

pub(super) fn find_nested_node(nested: &[NestedNode], span: SourceSpan) -> Option<&Node> {
    nested
        .iter()
        .find(|n| n.span == span || (n.span.start == span.start && n.span.end == span.end))
        .map(|n| &n.node)
}

/// Extracts a prop value expression (after `=`) from a `PassthroughProp`.
///
/// Quoted JSX attributes (`href="hozo://..."`) become `StringLit`; expression
/// containers (`max={100}`, `value={percent}`) are parsed via `oxc` so numeric
/// and boolean literals keep their exact types instead of becoming strings.
pub(super) fn parse_attr_widget_expr(
    prop: &PassthroughProp,
    source: &str,
) -> Result<WidgetExpr, Diagnostic> {
    let raw = source_text(source, prop.span);
    let Some(eq_idx) = raw.find('=') else {
        return Ok(WidgetExpr::BoolLit(true));
    };
    let value_part = &raw[eq_idx + 1..];
    let trimmed = value_part.trim();
    if let Some(lit) = prop
        .literal
        .as_ref()
        .filter(|_| trimmed.starts_with('"') || trimmed.starts_with('\''))
    {
        return Ok(WidgetExpr::StringLit(lit.clone()));
    }
    let offset = prop.span.0.start + (eq_idx + 1) as u32;
    parse_widget_expression(value_part, offset, prop.span.0)
}

pub(super) fn parse_expr_ref(expr_ref: ExprRef, source: &str) -> Result<WidgetExpr, Diagnostic> {
    let raw = source_text(source, expr_ref);
    let trimmed = raw.trim();
    if trimmed.len() >= 2
        && ((trimmed.starts_with('"') && trimmed.ends_with('"'))
            || (trimmed.starts_with('\'') && trimmed.ends_with('\'')))
    {
        return Ok(WidgetExpr::StringLit(
            trimmed[1..trimmed.len() - 1].to_string(),
        ));
    }
    parse_widget_expression(&raw, expr_ref.0.start, expr_ref.0)
}

/// Semantic typography defaults for Hozo text primitives (`Heading`, `Strong`,
/// `Emphasis`, `Code`, `Underline`, `Strikethrough`, `Small`).
pub(super) fn push_semantic_text_defaults(node: &Node, base_props: &mut Vec<StyleProperty>) {
    match node.primitive {
        Primitive::Heading => {
            let size = match node.props.heading_level {
                Some(hozo_ir::HeadingLevel::Static(1)) => 30.0,
                Some(hozo_ir::HeadingLevel::Static(2)) => 24.0,
                Some(hozo_ir::HeadingLevel::Static(3)) => 20.0,
                Some(hozo_ir::HeadingLevel::Static(4)) => 18.0,
                Some(hozo_ir::HeadingLevel::Static(5)) => 16.0,
                Some(hozo_ir::HeadingLevel::Static(6)) => 14.0,
                _ => 22.0,
            };
            base_props.push(StyleProperty::FontSize(hozo_ir::Length::Px(size)));
            base_props.push(StyleProperty::FontWeight(hozo_ir::FontWeight::Absolute(
                700,
            )));
        }
        Primitive::Strong => base_props.push(StyleProperty::FontWeight(
            hozo_ir::FontWeight::Absolute(700),
        )),
        Primitive::Emphasis => base_props.push(StyleProperty::Keyword("font-style", "italic")),
        Primitive::Underline => base_props.push(StyleProperty::TextDecorationLine("underline")),
        Primitive::Strikethrough => {
            base_props.push(StyleProperty::TextDecorationLine("line-through"))
        }
        Primitive::Code | Primitive::Preformatted => {
            base_props.push(StyleProperty::FontFamily(hozo_ir::FontFamily::Theme {
                name: "mono",
                fallback: "monospace",
            }));
        }
        Primitive::Small => {
            base_props.push(StyleProperty::FontSize(hozo_ir::Length::Px(12.0)));
        }
        _ => {}
    }
}

pub(super) fn indent_block(text: &str, spaces: usize) -> String {
    let prefix = " ".repeat(spaces);
    text.lines()
        .map(|line| {
            if line.is_empty() {
                String::new()
            } else {
                format!("{prefix}{line}")
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// Hoists identical declarations repeated in both arms of a ternary
/// (`(Expr(e), P)` + `(Expr(!e), P)` -> `(Always, P)`) so shared typography or
/// layout classes like `cond ? 'text-xs text-red-600' : 'text-xs text-green-600'`
/// emit cleanly once instead of emitting redundant conditional branches.
pub(super) fn hoist_complementary_decls(
    decls: Vec<(WidgetCond, StyleProperty)>,
) -> Vec<(WidgetCond, StyleProperty)> {
    let mut skip = vec![false; decls.len()];
    let mut out = Vec::with_capacity(decls.len());
    for i in 0..decls.len() {
        if skip[i] {
            continue;
        }
        if let (WidgetCond::Expr(e1), prop1) = &decls[i] {
            if let Some(j) = ((i + 1)..decls.len()).find(|&j| {
                !skip[j]
                    && decls[j].1 == *prop1
                    && matches!(&decls[j].0, WidgetCond::Expr(e2) if is_negation_pair(e1, e2))
            }) {
                skip[j] = true;
                out.push((WidgetCond::Always, prop1.clone()));
                continue;
            }
        }
        out.push(decls[i].clone());
    }
    out
}

pub(super) fn is_negation_pair(a: &WidgetExpr, b: &WidgetExpr) -> bool {
    matches!(a, WidgetExpr::UnaryNot(inner) if inner.as_ref() == b)
        || matches!(b, WidgetExpr::UnaryNot(inner) if inner.as_ref() == a)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn compile(src: &str, target: WidgetTarget) -> WidgetLowerOutput {
        let out = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target,
                ..Default::default()
            },
        );
        assert!(!out.is_empty(), "expected at least one compiled widget");
        out.into_iter().next().unwrap().0
    }

    #[test]
    fn swiftui_lowers_typed_flight_widget_with_dark_mode_and_loop() {
        let src = r#"
import { View, Heading, Text, Link, Separator } from '@hozo/core'

interface Leg {
  id: string
  code: string
  gate: string
}

interface FlightProps {
  flight: string
  destination: string
  delayed: boolean
  note?: string
  legs: Leg[]
}

export function FlightStatusWidget({ flight, destination, delayed, note, legs }: FlightProps) {
  const badge = delayed ? 'Delayed' : 'On Time'
  return (
    <View className="flex-col gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
      <View className="flex-row items-center justify-between">
        <Heading level={3} className="text-base font-bold text-slate-900 dark:text-slate-50">
          {flight}
        </Heading>
        <Text className={delayed ? 'text-xs font-semibold text-red-600' : 'text-xs font-semibold text-emerald-600'}>
          {badge}
        </Text>
      </View>
      <Text className="text-sm text-slate-600 dark:text-slate-300">{`To ${destination}`}</Text>
      {note && <Text className="text-xs text-amber-600">{note}</Text>}
      <Separator />
      <View className="flex-col gap-1">
        {legs.map((leg) => (
          <View key={leg.id} className="flex-row justify-between">
            <Text className="text-xs font-medium text-slate-700 dark:text-slate-200">{leg.code}</Text>
            <Text className="text-xs text-slate-500">{`Gate ${leg.gate}`}</Text>
          </View>
        ))}
      </View>
      <Link href="hozo://flight/details" className="text-xs font-semibold text-blue-600">
        Open boarding pass
      </Link>
    </View>
  )
}
"#;
        let out = compile(src, WidgetTarget::SwiftUi);
        assert!(
            out.diagnostics.is_empty(),
            "unexpected SwiftUI diagnostics: {:?}",
            out.diagnostics
        );
        assert!(out.code.contains("import SwiftUI"), "{}", out.code);
        assert!(
            out.code
                .contains("public struct Leg: Codable, Hashable, Sendable"),
            "{}",
            out.code
        );
        assert!(
            out.code
                .contains("public struct FlightData: Codable, Hashable, Sendable"),
            "{}",
            out.code
        );
        assert!(
            out.code.contains("public struct FlightStatusWidget: View"),
            "{}",
            out.code
        );
        assert!(
            out.code
                .contains("@Environment(\\.colorScheme) private var colorScheme"),
            "{}",
            out.code
        );
        assert!(
            out.code.contains(".accessibilityAddTraits(.isHeader)"),
            "{}",
            out.code
        );
        assert!(out.code.contains("ForEach(data.legs"), "{}", out.code);
        assert!(out.code.contains("if let note = data.note"), "{}", out.code);
        assert!(out.code.contains("Divider()"), "{}", out.code);
        assert!(out.code.contains("Link(destination:"), "{}", out.code);
    }

    #[test]
    fn swiftui_lowers_gradients_per_corner_radii_progress_and_sf_symbols() {
        let src = r#"
import { View, Text, Image, Progress } from '@hozo/core'

interface MeterProps {
  percent: number
}

export function MeterWidget({ percent }: MeterProps) {
  return (
    <View className="flex-col gap-2 p-4 rounded-t-2xl rounded-b-md bg-linear-to-r from-indigo-600 to-sky-500 shadow-md">
      <View className="flex-row items-center gap-2">
        <Image src="sf:bolt.fill" className="w-5 h-5 object-contain" accessibilityLabel="Battery" />
        <Text className="text-sm font-bold text-white tabular-nums">{`${percent}%`}</Text>
      </View>
      <Progress value={percent} max={100} className="w-full" />
    </View>
  )
}
"#;
        let out = compile(src, WidgetTarget::SwiftUi);
        assert!(out.diagnostics.is_empty(), "{:?}", out.diagnostics);
        assert!(out.code.contains("UnevenRoundedRectangle("), "{}", out.code);
        assert!(out.code.contains("LinearGradient("), "{}", out.code);
        assert!(
            out.code.contains("Image(systemName: \"bolt.fill\")"),
            "{}",
            out.code
        );
        assert!(out.code.contains(".monospacedDigit()"), "{}", out.code);
        assert!(
            out.code
                .contains("ProgressView(value: Double(data.percent), total: Double(100))"),
            "{}",
            out.code
        );
    }

    #[test]
    fn diagnoses_remote_http_images_and_glance_unsupported_font_weight() {
        let img_src = r#"
import { Image } from '@hozo/core'
export function RemoteImg() {
  return <Image src="https://example.com/a.png" className="w-12 h-12" />
}
"#;
        for target in [WidgetTarget::SwiftUi, WidgetTarget::Glance] {
            let out = compile(img_src, target);
            assert!(
                out.diagnostics
                    .iter()
                    .any(|d| d.message.contains("remote HTTP(S)")),
                "{target:?}: {:?}",
                out.diagnostics
            );
        }

        let fw_src = r#"
import { Text } from '@hozo/core'
export function SemiBoldCard() {
  return <Text className="font-semibold">Hello</Text>
}
"#;
        let out = compile(fw_src, WidgetTarget::Glance);
        assert!(
            out.diagnostics
                .iter()
                .any(|d| d.message.contains("FontWeight")),
            "{:?}",
            out.diagnostics
        );
    }

    #[test]
    fn glance_lowers_typed_widget_with_day_night_color_provider_and_diagnoses_gaps() {
        let src = r#"
import { View, Text, Link } from '@hozo/core'

interface StatusProps {
  title: string
  delayed: boolean
  note?: string
}

export function StatusWidget({ title, delayed, note }: StatusProps) {
  return (
    <View className="flex-col gap-2 p-4 rounded-xl bg-white dark:bg-slate-900">
      <Text className="text-base font-bold text-slate-900 dark:text-slate-50">{title}</Text>
      <Text className={delayed ? 'text-xs font-medium text-red-600' : 'text-xs font-medium text-emerald-600'}>
        {delayed ? 'Delayed' : 'On Time'}
      </Text>
      {note && <Text className="text-xs text-slate-600">{note}</Text>}
      <Link href="hozo://status" className="text-xs font-bold text-blue-600">
        Details
      </Link>
    </View>
  )
}
"#;
        let out = compile(src, WidgetTarget::Glance);
        assert!(
            out.diagnostics.is_empty(),
            "unexpected Glance diagnostics: {:?}",
            out.diagnostics
        );
        assert!(
            out.code.contains("package com.hozo.widgets"),
            "{}",
            out.code
        );
        assert!(out.code.contains("data class StatusData("), "{}", out.code);
        assert!(
            out.code
                .contains("@Composable\nfun StatusWidget(data: StatusData)"),
            "{}",
            out.code
        );
        assert!(out.code.contains("DayNightColorProvider("), "{}", out.code);
        assert!(out.code.contains(".cornerRadius(12.dp)"), "{}", out.code);
        assert!(out.code.contains("actionStartActivity("), "{}", out.code);

        // Verify Glance explicitly diagnoses unsupported RemoteViews effects (shadow / opacity / border).
        let gap_src = r#"
import { View, Text } from '@hozo/core'
export function GapCard() {
  return <View className="p-4 shadow-md opacity-80 border border-slate-200"><Text>Hi</Text></View>
}
"#;
        let gap_out = compile(gap_src, WidgetTarget::Glance);
        let msgs: Vec<&str> = gap_out
            .diagnostics
            .iter()
            .map(|d| d.message.as_str())
            .collect();
        assert!(
            msgs.iter().any(|m| m.contains("shadow")),
            "expected shadow gap: {msgs:?}"
        );
        assert!(
            msgs.iter().any(|m| m.contains("opacity")),
            "expected opacity gap: {msgs:?}"
        );
        assert!(
            msgs.iter().any(|m| m.contains("border")),
            "expected border gap: {msgs:?}"
        );
    }

    #[test]
    fn diagnoses_hooks_event_handlers_and_foreign_components_on_both_targets() {
        let src = r#"
import { useState } from 'react'
import { View, Text, Pressable } from '@hozo/core'
import { CustomBadge } from './CustomBadge'

export function InvalidWidget({ label }: { label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <View className="p-4">
      <Pressable onPress={() => setOpen(!open)}>
        <Text>{label}</Text>
      </Pressable>
      <CustomBadge />
    </View>
  )
}
"#;
        for target in [WidgetTarget::SwiftUi, WidgetTarget::Glance] {
            let out = compile(src, target);
            let msgs: Vec<&str> = out.diagnostics.iter().map(|d| d.message.as_str()).collect();
            assert!(
                msgs.iter().any(|m| m.contains("useState")),
                "{target:?}: expected useState diagnostic: {msgs:?}"
            );
            assert!(
                msgs.iter().any(|m| m.contains("CustomBadge")),
                "{target:?}: expected foreign component diagnostic: {msgs:?}"
            );
            assert!(
                msgs.iter()
                    .any(|m| m.contains("Pressable") || m.contains("event handler")),
                "{target:?}: expected Pressable/handler diagnostic: {msgs:?}"
            );
        }
    }

    #[test]
    fn lowers_paired_dark_semantic_theme_tokens_and_explicit_overrides() {
        use std::collections::HashMap;
        let mut light = HashMap::new();
        light.insert(
            "hozo-surface".to_string(),
            hozo_ir::ThemeColor {
                oklch: "oklch(1 0 0)".to_string(),
                hex: "#ffffff".to_string(),
            },
        );
        light.insert(
            "hozo-ink".to_string(),
            hozo_ir::ThemeColor {
                oklch: "oklch(0.2 0 0)".to_string(),
                hex: "#0f172a".to_string(),
            },
        );
        let mut dark = HashMap::new();
        dark.insert(
            "hozo-surface".to_string(),
            hozo_ir::ThemeColor {
                oklch: "oklch(0.18 0 0)".to_string(),
                hex: "#0f172a".to_string(),
            },
        );
        dark.insert(
            "hozo-ink".to_string(),
            hozo_ir::ThemeColor {
                oklch: "oklch(0.96 0 0)".to_string(),
                hex: "#f8fafc".to_string(),
            },
        );
        let theme = Theme::with_dark(light, dark, Some(4.0), false);

        let src = r#"
import { View, Text } from '@hozo/core'
export function ThemedCard({ label }: { label: string }) {
  return (
    <View className="p-4 rounded-xl bg-hozo-surface">
      <Text className="text-sm font-bold text-hozo-ink">{label}</Text>
      <Text className="text-xs text-hozo-ink dark:text-amber-300">Override</Text>
    </View>
  )
}
"#;
        let swift = compile_widgets(
            src,
            &theme,
            &WidgetOptions {
                target: WidgetTarget::SwiftUi,
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("swift")
        .0;
        assert!(swift.diagnostics.is_empty(), "{:?}", swift.diagnostics);
        assert!(
            swift
                .code
                .contains("@Environment(\\.colorScheme) private var colorScheme"),
            "{}",
            swift.code
        );
        assert!(
            swift.code.contains("colorScheme == .dark"),
            "{}",
            swift.code
        );
        // Explicit `dark:text-amber-300` replaces the implicit paired dark branch cleanly.
        assert_eq!(
            swift.code.matches("colorScheme == .dark").count(),
            3,
            "expected one dark check per themed node without duplicate nesting:\n{}",
            swift.code
        );

        let glance = compile_widgets(
            src,
            &theme,
            &WidgetOptions {
                target: WidgetTarget::Glance,
                package_name: Some("dev.hozo.themed".to_string()),
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("glance")
        .0;
        assert!(glance.diagnostics.is_empty(), "{:?}", glance.diagnostics);
        assert!(
            glance.code.contains(
                "DayNightColorProvider(day = Color(0xFFFFFFFF), night = Color(0xFF0F172A))"
            ),
            "{}",
            glance.code
        );
        assert!(
            glance.code.contains(
                "DayNightColorProvider(day = Color(0xFF0F172A), night = Color(0xFFF8FAFC))"
            ),
            "{}",
            glance.code
        );
        // Explicit dark override (`dark:text-amber-300`, Tailwind v4 `#FFD230`) wins over paired dark token.
        assert!(
            glance.code.contains(
                "DayNightColorProvider(day = Color(0xFF0F172A), night = Color(0xFFFFD230))"
            ),
            "{}",
            glance.code
        );
    }

    #[test]
    fn emits_opt_in_widgetkit_and_glance_host_scaffolds() {
        let src = r#"
import { View, Text } from '@hozo/core'
interface Leg { id: string; code: string }
interface FlightProps { flight: string; onTime: boolean; progress: number; note?: string; legs: Leg[] }
export function FlightStatusWidget({ flight, onTime, progress, note, legs }: FlightProps) {
  return (
    <View className="p-4 bg-white">
      <Text className="text-sm font-bold text-slate-900">{flight}</Text>
      {note && <Text className="text-xs text-slate-600">{note}</Text>}
      <Text className="text-xs text-slate-500">{onTime ? `${progress}%` : `${legs.length}`}</Text>
    </View>
  )
}
"#;
        let swift = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::SwiftUi,
                scaffold: true,
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("swift")
        .0;
        assert!(swift.diagnostics.is_empty(), "{:?}", swift.diagnostics);
        assert!(
            swift.code.contains("#if canImport(WidgetKit)"),
            "{}",
            swift.code
        );
        assert!(
            swift
                .code
                .contains("public struct FlightStatusWidgetEntry: TimelineEntry"),
            "{}",
            swift.code
        );
        assert!(
            swift
                .code
                .contains("public struct FlightStatusWidgetProvider: TimelineProvider"),
            "{}",
            swift.code
        );
        assert!(
            swift
                .code
                .contains("public struct FlightStatusWidgetHost: Widget"),
            "{}",
            swift.code
        );
        assert!(
            swift.code.contains("FlightStatusWidget(data: entry.data)"),
            "{}",
            swift.code
        );

        let glance = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::Glance,
                package_name: Some("dev.hozo.widgets".to_string()),
                scaffold: true,
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("glance")
        .0;
        assert!(glance.diagnostics.is_empty(), "{:?}", glance.diagnostics);
        assert!(
            glance
                .code
                .contains("import androidx.glance.appwidget.GlanceAppWidget"),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains("import androidx.glance.appwidget.GlanceAppWidgetReceiver"),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains("import androidx.glance.appwidget.provideContent"),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains("class FlightStatusAppWidget : GlanceAppWidget()"),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains("class FlightStatusWidgetReceiver : GlanceAppWidgetReceiver()"),
            "{}",
            glance.code
        );
        assert!(
            glance.code.contains("FlightStatusWidget(data = data)"),
            "{}",
            glance.code
        );
    }

    #[test]
    fn emits_widget_families_app_intent_and_live_activity_scaffolds() {
        let src = r#"
import { View, Text } from '@hozo/core'
interface BatteryProps { device: string; percent: number }
export function BatteryLiveWidget({ device, percent }: BatteryProps) {
  return (
    <View className="flex-col gap-1 p-4 bg-white">
      <Text className="text-sm font-bold text-slate-900">{device}</Text>
      <Text className="text-xs text-slate-600">{`${percent}%`}</Text>
    </View>
  )
}
"#;
        // 1. SwiftUI StaticConfiguration with system + accessory families.
        let static_multi = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::SwiftUi,
                scaffold: true,
                scaffold_kind: WidgetScaffoldKind::Widget,
                families: vec![
                    WidgetFamily::Small,
                    WidgetFamily::Medium,
                    WidgetFamily::AccessoryRectangular,
                ],
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("static multi")
        .0;
        assert!(
            static_multi.diagnostics.is_empty(),
            "{:?}",
            static_multi.diagnostics
        );
        assert!(
            static_multi.code.contains("#if os(iOS) || os(watchOS)"),
            "{}",
            static_multi.code
        );
        assert!(
            static_multi
                .code
                .contains(".supportedFamilies(Self.supportedWidgetFamilies)"),
            "{}",
            static_multi.code
        );
        assert!(
            static_multi.code.contains(".accessoryRectangular"),
            "{}",
            static_multi.code
        );

        // 2. SwiftUI AppIntentConfiguration (iOS 17+ / macOS 14+).
        let app_intent = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::SwiftUi,
                scaffold: true,
                scaffold_kind: WidgetScaffoldKind::AppIntent,
                families: vec![WidgetFamily::Small, WidgetFamily::Medium],
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("app intent")
        .0;
        assert!(
            app_intent.diagnostics.is_empty(),
            "{:?}",
            app_intent.diagnostics
        );
        assert!(
            app_intent
                .code
                .contains("#if canImport(WidgetKit) && canImport(AppIntents)"),
            "{}",
            app_intent.code
        );
        assert!(
            app_intent.code.contains(
                "public struct BatteryLiveConfigurationIntent: WidgetConfigurationIntent"
            ),
            "{}",
            app_intent.code
        );
        assert!(
            app_intent
                .code
                .contains("public struct BatteryLiveWidgetProvider: AppIntentTimelineProvider"),
            "{}",
            app_intent.code
        );
        assert!(
            app_intent.code.contains(
                "AppIntentConfiguration(kind: kind, intent: BatteryLiveConfigurationIntent.self"
            ),
            "{}",
            app_intent.code
        );
        assert!(
            app_intent
                .code
                .contains(".containerBackground(Color.clear, for: .widget)"),
            "{}",
            app_intent.code
        );
        assert!(
            app_intent
                .code
                .contains(".supportedFamilies([.systemSmall, .systemMedium])"),
            "{}",
            app_intent.code
        );

        // 3. SwiftUI Live Activities (ActivityKit + DynamicIsland).
        let live = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::SwiftUi,
                scaffold: true,
                scaffold_kind: WidgetScaffoldKind::LiveActivity,
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("live activity")
        .0;
        assert!(live.diagnostics.is_empty(), "{:?}", live.diagnostics);
        assert!(
            live.code
                .contains("#if canImport(ActivityKit) && canImport(WidgetKit) && os(iOS)"),
            "{}",
            live.code
        );
        assert!(
            live.code.contains(
                "public struct BatteryLiveActivityAttributes: ActivityAttributes, Sendable"
            ),
            "{}",
            live.code
        );
        assert!(
            live.code
                .contains("public struct BatteryLiveActivity: Widget"),
            "{}",
            live.code
        );
        assert!(
            live.code
                .contains("ActivityConfiguration(for: BatteryLiveActivityAttributes.self)"),
            "{}",
            live.code
        );
        assert!(
            live.code.contains("DynamicIslandExpandedRegion(.bottom)"),
            "{}",
            live.code
        );

        // Passing `families` alongside `live-activity` emits an explicit warning.
        let live_with_families = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::SwiftUi,
                scaffold: true,
                scaffold_kind: WidgetScaffoldKind::LiveActivity,
                families: vec![WidgetFamily::Small],
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("live with families")
        .0;
        assert!(
            live_with_families
                .diagnostics
                .iter()
                .any(|d| d.severity == Severity::Warning && d.message.contains("Live Activities")),
            "{:?}",
            live_with_families.diagnostics
        );

        // 4. Jetpack Glance SizeMode.Responsive + explicit accessory warning & iOS-only scaffold errors.
        let glance_responsive = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::Glance,
                package_name: Some("dev.hozo.widgets".to_string()),
                scaffold: true,
                scaffold_kind: WidgetScaffoldKind::Widget,
                families: vec![
                    WidgetFamily::Small,
                    WidgetFamily::Medium,
                    WidgetFamily::AccessoryCircular,
                ],
            },
        )
        .into_iter()
        .next()
        .expect("glance responsive")
        .0;
        assert!(
            glance_responsive
                .code
                .contains("override val sizeMode: SizeMode = SizeMode.Responsive("),
            "{}",
            glance_responsive.code
        );
        assert!(
            glance_responsive.code.contains("DpSize(110.dp, 110.dp)"),
            "{}",
            glance_responsive.code
        );
        assert!(
            glance_responsive.code.contains("DpSize(250.dp, 110.dp)"),
            "{}",
            glance_responsive.code
        );
        assert!(
            glance_responsive
                .diagnostics
                .iter()
                .any(|d| d.severity == Severity::Warning
                    && d.message.contains("accessoryCircular")),
            "{:?}",
            glance_responsive.diagnostics
        );

        for kind in [
            WidgetScaffoldKind::AppIntent,
            WidgetScaffoldKind::LiveActivity,
        ] {
            let glance_unsupported = compile_widgets(
                src,
                &Theme::default(),
                &WidgetOptions {
                    target: WidgetTarget::Glance,
                    scaffold: true,
                    scaffold_kind: kind,
                    ..Default::default()
                },
            )
            .into_iter()
            .next()
            .expect("glance unsupported")
            .0;
            assert!(
                glance_unsupported
                    .diagnostics
                    .iter()
                    .any(|d| d.severity == Severity::Error),
                "{kind:?}: {:?}",
                glance_unsupported.diagnostics
            );
        }
    }

    #[test]
    fn resolves_platform_variants_statically_with_precedence_and_zero_cross_target_noise() {
        // Shared widget using SwiftUI-only shadows, borders, gradients, per-corner radii,
        // font-semibold under `ios:`, Glance-safe fallbacks under `android:`, and web-only
        // utilities (`web:cursor-pointer`, `web:hover:underline`, `web:md:p-8`) that must
        // all prune cleanly without diagnostics on both widget targets.
        let src = r#"
import { View, Text } from '@hozo/core'
export function PlatformCard({ title }: { title: string }) {
  return (
    <View className="ios:p-6 p-4 android:p-3 web:cursor-pointer web:md:p-8 ios:rounded-t-2xl ios:rounded-b-lg android:rounded-xl ios:shadow-md ios:border ios:border-white/25 ios:bg-linear-to-r ios:from-indigo-600 ios:to-sky-500 android:bg-indigo-600 not-ios:bg-emerald-600">
      <Text className="text-sm ios:font-semibold android:font-bold text-white web:hover:underline ios:dark:text-amber-300 android:dark:text-sky-200">{title}</Text>
    </View>
  )
}
"#;
        let swift = compile(src, WidgetTarget::SwiftUi);
        assert!(
            swift.diagnostics.is_empty(),
            "unexpected SwiftUI diagnostics: {:?}",
            swift.diagnostics
        );
        // `ios:p-6` wins over later unqualified `p-4` -> 24pt padding.
        assert!(swift.code.contains(".padding(24)"), "{}", swift.code);
        assert!(!swift.code.contains(".padding(16)"), "{}", swift.code);
        assert!(
            swift.code.contains("UnevenRoundedRectangle("),
            "{}",
            swift.code
        );
        assert!(swift.code.contains("LinearGradient("), "{}", swift.code);
        assert!(swift.code.contains(".shadow("), "{}", swift.code);
        assert!(swift.code.contains("weight: .semibold"), "{}", swift.code);
        // `ios:dark:text-amber-300` activates dark colorScheme branching on SwiftUI.
        assert!(
            swift.code.contains("colorScheme == .dark"),
            "{}",
            swift.code
        );

        let glance = compile(src, WidgetTarget::Glance);
        assert!(
            glance.diagnostics.is_empty(),
            "unexpected Glance diagnostics (ios:/web: utilities must be pruned): {:?}",
            glance.diagnostics
        );
        // `android:p-3` wins over earlier unqualified `p-4` -> 12.dp padding.
        assert!(glance.code.contains(".padding(12.dp)"), "{}", glance.code);
        assert!(!glance.code.contains(".padding(16.dp)"), "{}", glance.code);
        assert!(
            glance.code.contains(".cornerRadius(12.dp)"),
            "{}",
            glance.code
        );
        assert!(glance.code.contains("FontWeight.Bold"), "{}", glance.code);
        // `not-ios:bg-emerald-600` (written after `android:bg-indigo-600`) applies on Glance.
        assert!(glance.code.contains("Color(0xFF009966)"), "{}", glance.code);
        // `android:dark:text-sky-200` lowers to DayNightColorProvider on Glance.
        assert!(
            glance.code.contains("DayNightColorProvider("),
            "{}",
            glance.code
        );

        // Verify `not-web:` and `native:` apply on both, while `not-native:` and `not-android:`
        // resolve accurately regardless of authored order (`ios:gap-2 gap-1` vs `gap-1 ios:gap-2`).
        for (classes, expect_swift, expect_glance) in [
            ("ios:p-6 p-4", ".padding(24)", ".padding(16.dp)"),
            ("p-4 ios:p-6", ".padding(24)", ".padding(16.dp)"),
            ("android:p-6 p-4", ".padding(16)", ".padding(24.dp)"),
            ("p-4 android:p-6", ".padding(16)", ".padding(24.dp)"),
            ("native:p-6 p-4", ".padding(24)", ".padding(24.dp)"),
            ("not-web:p-6 p-4", ".padding(24)", ".padding(24.dp)"),
            ("not-native:p-6 p-4", ".padding(16)", ".padding(16.dp)"),
            ("not-android:p-6 p-4", ".padding(24)", ".padding(16.dp)"),
            ("not-ios:p-6 p-4", ".padding(16)", ".padding(24.dp)"),
        ] {
            let case_src = format!(
                "import {{ View, Text }} from '@hozo/core'\nexport function Box() {{ return <View className=\"{classes}\"><Text>Hi</Text></View> }}"
            );
            let sw = compile(&case_src, WidgetTarget::SwiftUi);
            assert!(
                sw.diagnostics.is_empty(),
                "{classes} swift: {:?}",
                sw.diagnostics
            );
            assert!(
                sw.code.contains(expect_swift),
                "{classes} swift:\n{}",
                sw.code
            );
            let gl = compile(&case_src, WidgetTarget::Glance);
            assert!(
                gl.diagnostics.is_empty(),
                "{classes} glance: {:?}",
                gl.diagnostics
            );
            assert!(
                gl.code.contains(expect_glance),
                "{classes} glance:\n{}",
                gl.code
            );
        }
    }

    #[test]
    fn lowers_declarative_widget_button_actions_to_app_intent_and_glance_callback() {
        let src = r#"
import { Button, Text, View } from '@hozo/core'

interface TaskProps {
  taskId: string
  done: boolean
  priority: number
  locked: boolean
}

export function TaskWidget({ taskId, done, priority, locked }: TaskProps) {
  return (
    <View className="flex-col gap-2 p-4 rounded-xl bg-white dark:bg-slate-900">
      <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">{taskId}</Text>
      <Button
        data-widget-action="ToggleTask"
        data-widget-task-id={taskId}
        data-widget-completed={!done}
        data-widget-priority={priority}
        disabled={locked}
        className="px-3 py-1 rounded-md bg-blue-600 text-xs font-bold text-white"
      >
        {done ? 'Reopen' : 'Complete'}
      </Button>
      <Button
        data-widget-action="refresh-tasks"
        className="px-2 py-1 rounded-md bg-slate-200 text-xs font-medium text-slate-800"
      >
        Refresh
      </Button>
      <Button href="hozo://tasks" className="text-xs font-bold text-blue-600">
        Open app
      </Button>
    </View>
  )
}
"#;
        let swift = compile(src, WidgetTarget::SwiftUi);
        assert!(
            swift.diagnostics.is_empty(),
            "swift: {:?}",
            swift.diagnostics
        );
        assert!(swift.code.contains("import AppIntents"), "{}", swift.code);
        assert!(
            swift
                .code
                .contains("public struct ToggleTaskIntent: AppIntent"),
            "{}",
            swift.code
        );
        assert!(
            swift
                .code
                .contains("@Parameter(title: \"taskId\")\n    public var taskId: String"),
            "{}",
            swift.code
        );
        assert!(
            swift
                .code
                .contains("@Parameter(title: \"completed\")\n    public var completed: Bool"),
            "{}",
            swift.code
        );
        assert!(
            swift
                .code
                .contains("@Parameter(title: \"priority\")\n    public var priority: Double"),
            "{}",
            swift.code
        );
        assert!(
            swift
                .code
                .contains("public struct RefreshTasksIntent: AppIntent"),
            "{}",
            swift.code
        );
        assert!(
            swift.code.contains(
                "Button(intent: ToggleTaskIntent(completed: !(data.done), priority: Double(data.priority), taskId: data.taskId))"
            ),
            "{}",
            swift.code
        );
        assert!(
            swift.code.contains(".disabled(data.locked)"),
            "{}",
            swift.code
        );
        assert!(
            swift.code.contains("Button(intent: RefreshTasksIntent())"),
            "{}",
            swift.code
        );
        assert!(
            swift.code.contains("Link(destination: __hozoUrl)"),
            "{}",
            swift.code
        );

        // Live Activity uses LiveActivityIntent on iOS and AppIntent on macOS.
        let live = compile_widgets(
            src,
            &Theme::default(),
            &WidgetOptions {
                target: WidgetTarget::SwiftUi,
                scaffold: true,
                scaffold_kind: WidgetScaffoldKind::LiveActivity,
                ..Default::default()
            },
        )
        .into_iter()
        .next()
        .expect("live")
        .0;
        assert!(live.diagnostics.is_empty(), "live: {:?}", live.diagnostics);
        assert!(
            live.code
                .contains("public struct ToggleTaskIntent: LiveActivityIntent"),
            "{}",
            live.code
        );

        let glance = compile(src, WidgetTarget::Glance);
        assert!(
            glance.diagnostics.is_empty(),
            "glance: {:?}",
            glance.diagnostics
        );
        assert!(
            glance
                .code
                .contains("open class ToggleTaskActionCallback : ActionCallback"),
            "{}",
            glance.code
        );
        assert!(
            glance.code.contains(
                "val taskId: ActionParameters.Key<String> = ActionParameters.Key(\"taskId\")"
            ),
            "{}",
            glance.code
        );
        assert!(
            glance.code.contains(
                "val completed: ActionParameters.Key<Boolean> = ActionParameters.Key(\"completed\")"
            ),
            "{}",
            glance.code
        );
        assert!(
            glance.code.contains(
                "val priority: ActionParameters.Key<Double> = ActionParameters.Key(\"priority\")"
            ),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains("open class RefreshTasksActionCallback : ActionCallback"),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains("actionRunCallback<ToggleTaskActionCallback>(actionParametersOf("),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains("actionRunCallback<RefreshTasksActionCallback>()"),
            "{}",
            glance.code
        );
        assert!(
            glance
                .code
                .contains(".then(if (!(data.locked)) GlanceModifier.clickable("),
            "{}",
            glance.code
        );

        // Negative cases: bare Button without action/href, optional param without fallback,
        // and Button with both href and data-widget-action are diagnosed explicitly.
        let bad_src = r#"
import { Button, View } from '@hozo/core'
export function BadButtons({ note }: { note?: string }) {
  return (
    <View>
      <Button>Bare</Button>
      <Button data-widget-action="Save" data-widget-note={note}>Opt</Button>
      <Button data-widget-action="Both" href="hozo://x">Both</Button>
    </View>
  )
}
"#;
        for target in [WidgetTarget::SwiftUi, WidgetTarget::Glance] {
            let bad = compile(bad_src, target);
            let msgs: Vec<&str> = bad.diagnostics.iter().map(|d| d.message.as_str()).collect();
            assert!(
                msgs.iter()
                    .any(|m| m.contains("requires `data-widget-action")),
                "{target:?}: {msgs:?}"
            );
            assert!(
                msgs.iter().any(|m| m.contains("optional")),
                "{target:?}: {msgs:?}"
            );
            assert!(
                msgs.iter().any(|m| m.contains("cannot declare both")),
                "{target:?}: {msgs:?}"
            );
        }
    }
}
