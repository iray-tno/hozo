//! Experimental `hozo_ir` -> `@expo/ui@58.2.0` lowering spike (#2529).
//!
//! Unlike React Native (`StyleSheet`) or NitroUI (3 Yoga/paint channels),
//! `@expo/ui` exposes two platform-native declarative trees backed by SwiftUI
//! (`@expo/ui/swift-ui` + `@expo/ui/swift-ui/modifiers`) on iOS and Jetpack
//! Compose (`@expo/ui/jetpack-compose` + `@expo/ui/jetpack-compose/modifiers`)
//! on Android.
//!
//! Key architectural invariants enforced by this spike:
//! 1. **Single-`<Host>` coalescing**: a contiguous Hozo primitive tree lowers
//!    into ONE `<Host>` boundary (`host_count == 1`), never one `<Host>` per
//!    primitive.
//! 2. **Foreign RN coexistence (`<RNHostView>`)**: a foreign React Native JSX
//!    child inside a Hozo tree is wrapped in `<RNHostView matchContents>`, and
//!    any nested Hozo primitive inside that foreign subtree opens its own
//!    `<Host matchContents>`. Plain JS expressions (`{count}`, `{title}`) and
//!    Redux/React state hooks stay untouched at the JS layer.
//! 3. **Zero silent drops**: every `StyleProperty`, `Condition`, primitive, and
//!    accessibility feature is either lowered faithfully against the published
//!    `@expo/ui@58.2.0` TypeScript surface or diagnosed explicitly.

use std::collections::BTreeSet;

use hozo_ir::{
    Color, Condition, Diagnostic, DiagnosticCode, Dimension, Display, ExprRef, FlexShorthand,
    Length, NestedNode, Node, Primitive, Radius, Severity, SourceSpan, StyleProperty, Theme,
};

use crate::expr::{render_condition_expr, source_text};
use crate::style::split_shadow_layers;

mod jetpack_compose;
mod swift_ui;

/// Which `@expo/ui@58.2.0` native target to emit.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ExpoUiTarget {
    /// iOS SwiftUI (`@expo/ui/swift-ui` + `@expo/ui/swift-ui/modifiers`).
    #[default]
    SwiftUi,
    /// Android Jetpack Compose (`@expo/ui/jetpack-compose` + `@expo/ui/jetpack-compose/modifiers`).
    JetpackCompose,
}

/// Options controlling `lower_expo_ui`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ExpoUiOptions {
    pub target: ExpoUiTarget,
    /// Wrap a lowered Hozo root tree in a single `<Host>`. Set `false` for
    /// single-element catalog probes that inspect the emitted element directly.
    pub wrap_host: bool,
}

impl Default for ExpoUiOptions {
    fn default() -> Self {
        Self {
            target: ExpoUiTarget::SwiftUi,
            wrap_host: true,
        }
    }
}

/// Output of lowering one parsed Hozo component root to `@expo/ui@58.2.0`.
#[derive(Debug, Clone)]
pub struct ExpoUiLowerOutput {
    pub jsx: String,
    /// Hook statements to splice at `hook_slot` (e.g. `useColorScheme`, `useNativeState`).
    pub prelude: Vec<String>,
    /// Named imports required from `@expo/ui/swift-ui` or `@expo/ui/jetpack-compose`.
    pub ui_imports: Vec<&'static str>,
    /// Named imports required from `@expo/ui/swift-ui/modifiers` or `@expo/ui/jetpack-compose/modifiers`.
    pub modifier_imports: Vec<&'static str>,
    /// Named imports required from `react-native` (e.g. `useColorScheme`).
    pub react_native_imports: Vec<&'static str>,
    /// Named imports required from `react` (e.g. `useRef` for deferred `useNativeState` init).
    pub react_imports: Vec<&'static str>,
    /// Number of `<Host>` wrappers emitted for this component root.
    pub host_count: u32,
    /// Number of `<RNHostView>` wrappers emitted for foreign JSX children.
    pub rn_host_view_count: u32,
    /// Explicit diagnostics for every unsupported property, variant, primitive, or a11y gap.
    pub diagnostics: Vec<Diagnostic>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum HostKind {
    View,
    Text,
    Button,
    Pressable,
    Link,
    TextInput,
    Image,
    ScrollView,
    Separator,
    Progress,
}

pub(super) struct LowerState {
    pub target: ExpoUiTarget,
    pub prelude: Vec<String>,
    pub ui_imports: BTreeSet<&'static str>,
    pub modifier_imports: BTreeSet<&'static str>,
    pub react_native_imports: BTreeSet<&'static str>,
    pub react_imports: BTreeSet<&'static str>,
    pub host_count: u32,
    pub rn_host_view_count: u32,
    pub diagnostics: Vec<Diagnostic>,
    needs_color_scheme: bool,
    native_state_counter: usize,
}

impl LowerState {
    fn new(target: ExpoUiTarget) -> Self {
        Self {
            target,
            prelude: Vec::new(),
            ui_imports: BTreeSet::new(),
            modifier_imports: BTreeSet::new(),
            react_native_imports: BTreeSet::new(),
            react_imports: BTreeSet::new(),
            host_count: 0,
            rn_host_view_count: 0,
            diagnostics: Vec::new(),
            needs_color_scheme: false,
            native_state_counter: 0,
        }
    }

    pub(super) fn require_ui(&mut self, name: &'static str) {
        self.ui_imports.insert(name);
    }

    pub(super) fn require_modifier(&mut self, name: &'static str) {
        self.modifier_imports.insert(name);
    }

    pub(super) fn require_rn(&mut self, name: &'static str) {
        self.react_native_imports.insert(name);
    }

    pub(super) fn require_react(&mut self, name: &'static str) {
        self.react_imports.insert(name);
    }

    pub(super) fn require_color_scheme(&mut self) {
        if !self.needs_color_scheme {
            self.needs_color_scheme = true;
            self.require_rn("useColorScheme");
            self.prelude
                .push("const __hozoColorScheme = useColorScheme()".to_string());
        }
    }

    /// Allocates an `@expo/ui` `useNativeState` handle in the component prelude
    /// for uncontrolled `TextInput` `defaultValue` props.
    ///
    /// String literals initialize directly inside `useNativeState("...")`.
    /// Arbitrary JS expressions (which may reference local `const` bindings
    /// declared after `hook_slot`, e.g. Redux selectors) initialize lazily on the
    /// first render via a `useRef(false)` guard at the JSX site to avoid TDZ errors.
    pub(super) fn alloc_native_state(&mut self, literal_js: Option<&str>, expr: &str) -> String {
        let idx = self.native_state_counter;
        self.native_state_counter += 1;
        let state_var = format!("__hozoTextState{idx}");
        self.require_ui("useNativeState");
        if let Some(lit) = literal_js {
            self.prelude
                .push(format!("const {state_var} = useNativeState({lit})"));
            state_var
        } else {
            let init_var = format!("__hozoTextInit{idx}");
            self.require_react("useRef");
            self.prelude
                .push(format!("const {state_var} = useNativeState('')"));
            self.prelude
                .push(format!("const {init_var} = useRef(false)"));
            format!(
                "({init_var}.current ? undefined : (({init_var}.current = true), {state_var}.set({expr})), {state_var})"
            )
        }
    }

    pub(super) fn push_unsupported(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::WebOnlyPropertyOnNative,
            severity: Severity::Error,
            message: message.into(),
            span,
        });
    }

    pub(super) fn push_unwired_variant(&mut self, span: SourceSpan, message: impl Into<String>) {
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
}

/// Lowers one `hozo_ir::Node` tree to `@expo/ui@58.2.0` JSX for the requested target.
pub fn lower_expo_ui(
    node: &Node,
    source: &str,
    theme: &Theme,
    options: ExpoUiOptions,
) -> ExpoUiLowerOutput {
    let mut state = LowerState::new(options.target);
    let (inner_jsx, lowered_host) = lower_dispatch(node, source, theme, &mut state);
    let jsx = if options.wrap_host && lowered_host {
        wrap_in_host(node, &inner_jsx, &mut state)
    } else {
        inner_jsx
    };
    ExpoUiLowerOutput {
        jsx,
        prelude: state.prelude,
        ui_imports: state.ui_imports.into_iter().collect(),
        modifier_imports: state.modifier_imports.into_iter().collect(),
        react_native_imports: state.react_native_imports.into_iter().collect(),
        react_imports: state.react_imports.into_iter().collect(),
        host_count: state.host_count,
        rn_host_view_count: state.rn_host_view_count,
        diagnostics: state.diagnostics,
    }
}

pub(super) fn host_kind(primitive: Primitive) -> Option<HostKind> {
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
        | Primitive::Skeleton => Some(HostKind::View),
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
        | Primitive::NoBreak => Some(HostKind::Text),
        Primitive::Button => Some(HostKind::Button),
        Primitive::Link => Some(HostKind::Link),
        Primitive::Pressable
        | Primitive::Summary
        | Primitive::TouchableOpacity
        | Primitive::TouchableWithoutFeedback => Some(HostKind::Pressable),
        Primitive::TextInput => Some(HostKind::TextInput),
        Primitive::Image => Some(HostKind::Image),
        Primitive::ScrollView => Some(HostKind::ScrollView),
        Primitive::Separator => Some(HostKind::Separator),
        Primitive::Progress => Some(HostKind::Progress),
        _ => None,
    }
}

pub(super) fn lower_dispatch(
    node: &Node,
    source: &str,
    theme: &Theme,
    state: &mut LowerState,
) -> (String, bool) {
    match state.target {
        ExpoUiTarget::SwiftUi => swift_ui::lower_node(node, source, theme, state),
        ExpoUiTarget::JetpackCompose => jetpack_compose::lower_node(node, source, theme, state),
    }
}

fn root_fills_viewport(node: &Node) -> bool {
    if node.primitive == Primitive::ScrollView {
        return true;
    }
    node.style.iter().any(|decl| {
        decl.condition == Condition::Always
            && matches!(
                decl.property,
                StyleProperty::Flex(FlexShorthand::Grow(n)) if n > 0.0
            )
    })
}

fn wrap_in_host(node: &Node, inner_jsx: &str, state: &mut LowerState) -> String {
    state.require_ui("Host");
    state.host_count += 1;
    if root_fills_viewport(node) {
        format!("<Host style={{{{ flex: 1 }}}}>{inner_jsx}</Host>")
    } else {
        format!("<Host matchContents>{inner_jsx}</Host>")
    }
}

pub(super) fn format_element(tag: &str, attrs: &[String], children: Option<&str>) -> String {
    let attr_str = if attrs.is_empty() {
        String::new()
    } else {
        format!(" {}", attrs.join(" "))
    };
    match children {
        Some(inner) => format!("<{tag}{attr_str}>{inner}</{tag}>"),
        None => format!("<{tag}{attr_str} />"),
    }
}

/// Returns true when a `Child::Verbatim` fragment is a foreign JSX element
/// (e.g. `<ForeignBadge count={n} />`) rather than a JS expression container
/// (`{count}`, `{flag && <Text>...</Text>}`).
pub(super) fn is_foreign_jsx_element(raw: &str) -> bool {
    let trimmed = raw.trim();
    trimmed.starts_with('<')
        && !trimmed.starts_with("<>")
        && !trimmed.starts_with("</")
        && trimmed.ends_with('>')
}

/// Lowers a `Child::Verbatim` inside a SwiftUI/Compose container.
///
/// - A foreign React Native JSX element is bridged through `<RNHostView matchContents>`
///   so it coexists safely inside the enclosing `<Host>`. Any nested Hozo primitive
///   inside that foreign element opens its own `<Host matchContents>`.
/// - A plain JS expression (`{title}`, `{items.map(...)}`) passes through directly,
///   and any nested Hozo primitives inside it remain inside the current `<Host>`.
pub(super) fn lower_verbatim(
    expr: ExprRef,
    nested: &[NestedNode],
    source: &str,
    theme: &Theme,
    state: &mut LowerState,
) -> String {
    let base = expr.0.start as usize;
    let raw = source_text(source, expr);
    let foreign_jsx = is_foreign_jsx_element(&raw);

    let rewritten = if nested.is_empty() {
        raw.to_string()
    } else {
        let mut out = String::with_capacity(raw.len());
        let mut cursor = 0usize;
        let mut sorted: Vec<&NestedNode> = nested.iter().collect();
        sorted.sort_by_key(|item| item.span.start);
        for item in sorted {
            let start = (item.span.start as usize).saturating_sub(base);
            let end = (item.span.end as usize).saturating_sub(base);
            if start < cursor || end > raw.len() {
                continue;
            }
            out.push_str(&raw[cursor..start]);
            let (child_jsx, lowered_host) = lower_dispatch(&item.node, source, theme, state);
            if foreign_jsx && lowered_host {
                out.push_str(&wrap_in_host(&item.node, &child_jsx, state));
            } else {
                out.push_str(&child_jsx);
            }
            cursor = end;
        }
        out.push_str(&raw[cursor..]);
        out
    };

    if foreign_jsx {
        state.require_ui("RNHostView");
        state.rn_host_view_count += 1;
        format!("<RNHostView matchContents>{rewritten}</RNHostView>")
    } else {
        rewritten
    }
}

pub(super) enum ConditionOutcome {
    Always,
    Guarded(String),
    Unsupported(String),
}

pub(super) fn resolve_expo_condition(
    condition: &Condition,
    node: &Node,
    source: &str,
    state: &mut LowerState,
) -> ConditionOutcome {
    let target_label = match state.target {
        ExpoUiTarget::SwiftUi => "@expo/ui/swift-ui",
        ExpoUiTarget::JetpackCompose => "@expo/ui/jetpack-compose",
    };
    match condition {
        Condition::Always => ConditionOutcome::Always,
        // The caller has taken out what is not for React Native.
        Condition::Environment(hozo_ir::Environment::Native) => ConditionOutcome::Always,
        Condition::Dark => {
            state.require_color_scheme();
            ConditionOutcome::Guarded("__hozoColorScheme === 'dark'".to_string())
        }
        Condition::Disabled => match node.props.effective_disabled() {
            Some(expr) => ConditionOutcome::Guarded(format!(
                "Boolean({})",
                render_condition_expr(source, &expr)
            )),
            None => ConditionOutcome::Unsupported(format!(
                "`disabled:` requires a `disabled` prop on the element for {target_label} lowering."
            )),
        },
        Condition::Enabled => match node.props.effective_disabled() {
            Some(expr) => {
                ConditionOutcome::Guarded(format!("!({})", render_condition_expr(source, &expr)))
            }
            None => ConditionOutcome::Unsupported(format!(
                "`enabled:` requires a `disabled` prop on the element for {target_label} lowering."
            )),
        },
        Condition::Expr(expr) => {
            ConditionOutcome::Guarded(format!("Boolean({})", render_condition_expr(source, expr)))
        }
        Condition::All(parts) => {
            let mut guards = Vec::new();
            for part in parts {
                match resolve_expo_condition(part, node, source, state) {
                    ConditionOutcome::Always => {}
                    ConditionOutcome::Guarded(g) => guards.push(g),
                    ConditionOutcome::Unsupported(reason) => {
                        return ConditionOutcome::Unsupported(reason);
                    }
                }
            }
            if guards.is_empty() {
                ConditionOutcome::Always
            } else {
                ConditionOutcome::Guarded(guards.join(" && "))
            }
        }
        other => ConditionOutcome::Unsupported(format!(
            "Variant `{other:?}` is not wired for {target_label} lowering."
        )),
    }
}

pub(super) fn diagnose_dynamic_classes(node: &Node, state: &mut LowerState) {
    let label = match state.target {
        ExpoUiTarget::SwiftUi => "@expo/ui/swift-ui",
        ExpoUiTarget::JetpackCompose => "@expo/ui/jetpack-compose",
    };
    if !node.class_name_fallback.is_empty() {
        state.push_unsupported(
            node.span,
            format!(
                "Dynamic `className` expressions cannot be resolved at runtime on {label} (no CSS or StyleSheet fallback runtime)."
            ),
        );
    }
    if !node.carried_classes.is_empty() {
        state.push_unsupported(
            node.span,
            format!(
                "Uncompiled class name(s) `{}` cannot be resolved on {label}.",
                node.carried_classes.join(" ")
            ),
        );
    }
}

pub(crate) fn resolve_color_rgba(color: &Color, theme: &Theme) -> Option<(u8, u8, u8, u8)> {
    match color {
        Color::Keyword("transparent") => Some((0, 0, 0, 0)),
        Color::Keyword(_) => None,
        Color::Css(text) => parse_css_color_rgba(text),
        Color::CssAlpha(text, scaled) => {
            let (r, g, b, _) = parse_css_color_rgba(text)?;
            let a = (Color::alpha_fraction(*scaled).clamp(0.0, 1.0) * 255.0).round() as u8;
            Some((r, g, b, a))
        }
        Color::Token(token) => {
            let (base, alpha) = hozo_ir::split_color_alpha(token);
            if base == "transparent" {
                return Some((0, 0, 0, 0));
            }
            if matches!(base, "current" | "inherit") {
                return None;
            }
            let resolved = theme.color(base)?;
            let (r, g, b, own) = hozo_ir::hex_rgba_channels(&resolved.hex)?;
            let a = (own * alpha.unwrap_or(1.0).clamp(0.0, 1.0) * 255.0).round() as u8;
            Some((r, g, b, a))
        }
    }
}

/// Formats an RGBA tuple as a SwiftUI hex string (`'#RRGGBB'` or `'#AARRGGBB'`).
pub(super) fn format_swift_color((r, g, b, a): (u8, u8, u8, u8)) -> String {
    if a == 0xff {
        format!("'#{r:02x}{g:02x}{b:02x}'")
    } else {
        format!("'#{a:02x}{r:02x}{g:02x}{b:02x}'")
    }
}

/// Formats an RGBA tuple as a React Native / Compose `ColorValue` string
/// (`'#RRGGBB'`, `'transparent'`, or `'rgba(r, g, b, a)'`).
pub(super) fn format_compose_color((r, g, b, a): (u8, u8, u8, u8)) -> String {
    if a == 0xff {
        format!("'#{r:02x}{g:02x}{b:02x}'")
    } else if a == 0 {
        "'transparent'".to_string()
    } else {
        let alpha = format_num(f64::from(a) / 255.0);
        format!("'rgba({r}, {g}, {b}, {alpha})'")
    }
}

pub(crate) fn parse_css_color_rgba(raw: &str) -> Option<(u8, u8, u8, u8)> {
    let trimmed = raw.trim();
    if trimmed.eq_ignore_ascii_case("transparent") {
        return Some((0, 0, 0, 0));
    }
    if trimmed.eq_ignore_ascii_case("black") {
        return Some((0, 0, 0, 0xff));
    }
    if trimmed.eq_ignore_ascii_case("white") {
        return Some((0xff, 0xff, 0xff, 0xff));
    }
    if let Some(hex) = trimmed.strip_prefix('#') {
        return match hex.len() {
            3 => {
                let (r, g, b) = hozo_ir::hex_rgb_channels(trimmed)?;
                Some((r, g, b, 0xff))
            }
            4 => {
                let r = u8::from_str_radix(&hex[0..1], 16).ok()? * 17;
                let g = u8::from_str_radix(&hex[1..2], 16).ok()? * 17;
                let b = u8::from_str_radix(&hex[2..3], 16).ok()? * 17;
                let a = u8::from_str_radix(&hex[3..4], 16).ok()? * 17;
                Some((r, g, b, a))
            }
            6 => {
                let (r, g, b) = hozo_ir::hex_rgb_channels(trimmed)?;
                Some((r, g, b, 0xff))
            }
            8 => {
                let r = u8::from_str_radix(&hex[0..2], 16).ok()?;
                let g = u8::from_str_radix(&hex[2..4], 16).ok()?;
                let b = u8::from_str_radix(&hex[4..6], 16).ok()?;
                let a = u8::from_str_radix(&hex[6..8], 16).ok()?;
                Some((r, g, b, a))
            }
            _ => None,
        };
    }
    if let Some(inner) = trimmed
        .strip_prefix("rgba(")
        .or_else(|| trimmed.strip_prefix("rgb("))
        .and_then(|s| s.strip_suffix(')'))
    {
        return parse_rgb_args(inner);
    }
    None
}

fn parse_rgb_args(inner: &str) -> Option<(u8, u8, u8, u8)> {
    let trimmed = inner.trim();
    if trimmed.contains(',') {
        let parts: Vec<&str> = trimmed.split(',').map(str::trim).collect();
        return match parts.as_slice() {
            [r, g, b] => Some((parse_byte(r)?, parse_byte(g)?, parse_byte(b)?, 0xff)),
            [r, g, b, a] => Some((
                parse_byte(r)?,
                parse_byte(g)?,
                parse_byte(b)?,
                parse_alpha_byte(a)?,
            )),
            _ => None,
        };
    }
    let (rgb_part, alpha_part) = match trimmed.split_once('/') {
        Some((l, r)) => (l.trim(), Some(r.trim())),
        None => (trimmed, None),
    };
    let parts: Vec<&str> = rgb_part.split_whitespace().collect();
    if parts.len() != 3 {
        return None;
    }
    let a = match alpha_part {
        Some(alpha) => parse_alpha_byte(alpha)?,
        None => 0xff,
    };
    Some((
        parse_byte(parts[0])?,
        parse_byte(parts[1])?,
        parse_byte(parts[2])?,
        a,
    ))
}

fn parse_byte(s: &str) -> Option<u8> {
    let v = s.trim().parse::<f64>().ok()?;
    v.is_finite().then_some(v.clamp(0.0, 255.0).round() as u8)
}

fn parse_alpha_byte(s: &str) -> Option<u8> {
    let t = s.trim();
    let frac = if let Some(pct) = t.strip_suffix('%') {
        pct.trim().parse::<f64>().ok()? / 100.0
    } else {
        t.parse::<f64>().ok()?
    };
    frac.is_finite()
        .then_some((frac.clamp(0.0, 1.0) * 255.0).round() as u8)
}

pub(crate) struct ParsedShadow {
    pub offset_x: f64,
    pub offset_y: f64,
    pub blur: f64,
    pub spread: f64,
    pub color: (u8, u8, u8, u8),
    pub inset: bool,
}

pub(crate) fn parse_shadow_layers(
    css: &str,
    override_color: Option<(u8, u8, u8, u8)>,
    force_inset: bool,
) -> Option<Vec<ParsedShadow>> {
    let mut layers = Vec::new();
    for layer in split_shadow_layers(css) {
        let trimmed = layer.trim();
        if trimmed.is_empty() {
            continue;
        }
        let tokens = split_ws_balanced(trimmed);
        let mut inset = force_inset;
        let mut nums = Vec::new();
        let mut color = None;
        for tok in tokens {
            if tok.eq_ignore_ascii_case("inset") {
                inset = true;
            } else if let Some(px) = parse_css_px_token(tok) {
                nums.push(px);
            } else {
                color = Some(parse_css_color_rgba(tok)?);
            }
        }
        let (offset_x, offset_y, blur, spread) = match nums.as_slice() {
            [x, y] => (*x, *y, 0.0, 0.0),
            [x, y, b] => (*x, *y, *b, 0.0),
            [x, y, b, s] => (*x, *y, *b, *s),
            _ => return None,
        };
        layers.push(ParsedShadow {
            offset_x,
            offset_y,
            blur,
            spread,
            color: override_color.or(color).unwrap_or((0, 0, 0, 0xff)),
            inset,
        });
    }
    Some(layers)
}

fn split_ws_balanced(s: &str) -> Vec<&str> {
    let mut out = Vec::new();
    let mut depth = 0usize;
    let mut start: Option<usize> = None;
    for (idx, ch) in s.char_indices() {
        match ch {
            '(' => {
                if start.is_none() {
                    start = Some(idx);
                }
                depth += 1;
            }
            ')' => depth = depth.saturating_sub(1),
            c if c.is_ascii_whitespace() && depth == 0 => {
                if let Some(st) = start.take() {
                    out.push(&s[st..idx]);
                }
            }
            _ => {
                if start.is_none() {
                    start = Some(idx);
                }
            }
        }
    }
    if let Some(st) = start {
        out.push(&s[st..]);
    }
    out
}

pub(crate) fn parse_css_px_token(tok: &str) -> Option<f64> {
    let t = tok.trim();
    if t == "0" {
        return Some(0.0);
    }
    if let Some(n) = t.strip_suffix("px") {
        return n.parse::<f64>().ok().filter(|v| v.is_finite());
    }
    if let Some(n) = t.strip_suffix("rem") {
        return n
            .parse::<f64>()
            .ok()
            .filter(|v| v.is_finite())
            .map(|v| v * 16.0);
    }
    None
}

/// Extracts the single argument inside a CSS filter function such as `blur(8px)`.
pub(crate) fn filter_fn_arg<'a>(raw: &'a str, name: &str) -> Option<&'a str> {
    raw.trim()
        .strip_prefix(name)?
        .strip_prefix('(')?
        .strip_suffix(')')
        .map(str::trim)
}

/// Parses a CSS percentage or ratio token (`150%` -> `1.5`, `0.5` -> `0.5`).
pub(crate) fn parse_css_ratio_or_percent(tok: &str) -> Option<f64> {
    let t = tok.trim();
    if let Some(pct) = t.strip_suffix('%') {
        pct.trim()
            .parse::<f64>()
            .ok()
            .filter(|v| v.is_finite())
            .map(|v| v / 100.0)
    } else {
        t.parse::<f64>().ok().filter(|v| v.is_finite())
    }
}

/// Parses a CSS angle token in degrees (`90deg` -> `90.0`, `0.5turn` -> `180.0`).
pub(crate) fn parse_css_angle_deg(tok: &str) -> Option<f64> {
    let t = tok.trim();
    if t == "0" {
        return Some(0.0);
    }
    if let Some(d) = t.strip_suffix("deg") {
        return d.trim().parse::<f64>().ok().filter(|v| v.is_finite());
    }
    if let Some(r) = t.strip_suffix("rad") {
        return r
            .trim()
            .parse::<f64>()
            .ok()
            .filter(|v| v.is_finite())
            .map(f64::to_degrees);
    }
    if let Some(turn) = t.strip_suffix("turn") {
        return turn
            .trim()
            .parse::<f64>()
            .ok()
            .filter(|v| v.is_finite())
            .map(|v| v * 360.0);
    }
    None
}

pub(crate) fn parse_linear_gradient_points(prelude: &str) -> ((f64, f64), (f64, f64)) {
    let dir = prelude
        .split(" in ")
        .next()
        .unwrap_or(prelude)
        .trim()
        .to_ascii_lowercase();
    match dir.as_str() {
        "to top" => ((0.5, 1.0), (0.5, 0.0)),
        "to right" => ((0.0, 0.5), (1.0, 0.5)),
        "to left" => ((1.0, 0.5), (0.0, 0.5)),
        "to bottom right" | "to right bottom" => ((0.0, 0.0), (1.0, 1.0)),
        "to bottom left" | "to left bottom" => ((1.0, 0.0), (0.0, 1.0)),
        "to top right" | "to right top" => ((0.0, 1.0), (1.0, 0.0)),
        "to top left" | "to left top" => ((1.0, 1.0), (0.0, 0.0)),
        "" | "to bottom" => ((0.5, 0.0), (0.5, 1.0)),
        other => {
            if let Some(deg_str) = other.strip_suffix("deg") {
                if let Ok(deg) = deg_str.trim().parse::<f64>() {
                    if deg.is_finite() {
                        let rad = deg.to_radians();
                        let dx = rad.sin() * 0.5;
                        let dy = -rad.cos() * 0.5;
                        return (
                            ((0.5 - dx).clamp(0.0, 1.0), (0.5 - dy).clamp(0.0, 1.0)),
                            ((0.5 + dx).clamp(0.0, 1.0), (0.5 + dy).clamp(0.0, 1.0)),
                        );
                    }
                }
            }
            ((0.5, 0.0), (0.5, 1.0))
        }
    }
}

pub(crate) fn length_px(len: &Length, theme: &Theme) -> Option<f64> {
    if len.unresolved_unit().is_some() || len.css_expression().is_some() {
        return None;
    }
    let px = len.px(theme);
    px.is_finite().then_some(px)
}

pub(crate) fn dimension_px(dim: &Dimension, theme: &Theme) -> Option<f64> {
    match dim {
        Dimension::Length(len) => length_px(len, theme),
        _ => None,
    }
}

pub(crate) fn resolve_radius_px(radius: &Radius, theme: &Theme) -> Option<(f64, bool)> {
    match radius {
        Radius::Length(len) => length_px(len, theme)
            .filter(|px| *px >= 0.0)
            .map(|px| (px, false)),
        Radius::Scale { name, fallback_px } => {
            let px = theme.radius(name).unwrap_or(*fallback_px);
            (px.is_finite() && px >= 0.0).then_some((px, false))
        }
        Radius::Theme(name) => theme
            .radius(name)
            .filter(|px| px.is_finite() && *px >= 0.0)
            .map(|px| (px, false)),
        Radius::Full => Some((9999.0, true)),
        Radius::Percent(_) => None,
    }
}

pub(crate) fn parse_aspect_ratio(raw: &str) -> Option<f64> {
    let trimmed = raw.trim();
    if let Some((num, den)) = trimmed.split_once('/') {
        let a = num.trim().parse::<f64>().ok()?;
        let b = den.trim().parse::<f64>().ok()?;
        if a.is_finite() && b.is_finite() && b > 0.0 && a > 0.0 {
            return Some(a / b);
        }
        return None;
    }
    trimmed
        .parse::<f64>()
        .ok()
        .filter(|v| v.is_finite() && *v > 0.0)
}

pub(crate) fn format_num(value: f64) -> String {
    let clean = if value.abs() < 1e-9 {
        0.0
    } else {
        (value * 10000.0).round() / 10000.0
    };
    if (clean - clean.round()).abs() < 1e-9 {
        format!("{}", clean.round() as i64)
    } else {
        format!("{clean}")
    }
}

pub(crate) fn describe_property(prop: &StyleProperty) -> String {
    match prop {
        StyleProperty::Keyword(k, v) => format!("{k}: {v}"),
        StyleProperty::Arbitrary(k, v) | StyleProperty::WebOnly(k, v) => format!("{k}: {v}"),
        other => format!("{other:?}"),
    }
}

pub(crate) fn is_default_display(display: Display) -> bool {
    matches!(
        display,
        Display::Flex | Display::Block | Display::InlineFlex
    )
}

pub(super) fn build_modifiers_attr(
    base_mods: &[String],
    guarded_mods: &[(String, Vec<String>)],
) -> Option<String> {
    let mut parts: Vec<String> = base_mods.to_vec();
    for (guard, mods) in guarded_mods {
        if !mods.is_empty() {
            parts.push(format!("...({guard} ? [{}] : [])", mods.join(", ")));
        }
    }
    if parts.is_empty() {
        None
    } else {
        Some(format!("modifiers={{[{}]}}", parts.join(", ")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn compile(src: &str, target: ExpoUiTarget) -> ExpoUiLowerOutput {
        compile_with(
            src,
            ExpoUiOptions {
                target,
                wrap_host: true,
            },
        )
    }

    fn compile_with(src: &str, options: ExpoUiOptions) -> ExpoUiLowerOutput {
        let parsed = hozo_parser::parse_tsx(src);
        assert!(
            !parsed.roots.is_empty(),
            "expected at least one lowered root for: {src}"
        );
        lower_expo_ui(&parsed.roots[0].node, src, &Theme::default(), options)
    }

    #[test]
    fn swift_ui_coalesces_tree_into_single_host_and_lowers_stacks_and_modifiers() {
        let src = r#"
import { View, Heading, Text, Button } from '@hozo/core'
export function Card({ title, busy, onSave }: { title: string; busy: boolean; onSave: () => void }) {
  return (
    <View className="p-4 gap-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200">
      <Heading level={2} className="text-slate-900 dark:text-white text-xl font-bold">{title}</Heading>
      <View className="flex-row items-center gap-2">
        <Text className="text-sm text-slate-600 line-clamp-2">Subtitle</Text>
      </View>
      <Button onPress={onSave} disabled={busy} accessibilityLabel="Save" className="px-4 py-3 rounded-lg bg-blue-600 disabled:opacity-50">
        <Text className="text-white font-semibold">Save</Text>
      </Button>
    </View>
  )
}
"#;
        let out = compile(src, ExpoUiTarget::SwiftUi);
        assert_eq!(out.host_count, 1);
        assert_eq!(out.rn_host_view_count, 0);
        assert!(
            out.diagnostics.is_empty(),
            "unexpected diagnostics: {:?}",
            out.diagnostics
        );
        assert!(out.jsx.starts_with("<Host matchContents><VStack"));
        assert!(out.jsx.contains("<HStack"));
        assert!(out.jsx.contains("spacing={12}"));
        assert!(out.jsx.contains("alignment=\"center\""));
        assert!(out.jsx.contains("padding({ all: 16 })"));
        assert!(out.jsx.contains("background('#ffffff')"));
        assert!(out.jsx.contains("accessibilityAddTraits(['isHeader'])"));
        assert!(out.jsx.contains("accessibilityLabel(\"Save\")"));
        assert!(out.jsx.contains("disabled(Boolean(busy))"));
        assert!(out.jsx.contains("opacity(0.5)"));
        assert!(out.jsx.contains("buttonStyle('plain')"));
        assert!(out.react_native_imports.contains(&"useColorScheme"));
        assert!(out.ui_imports.contains(&"Host"));
        assert!(out.ui_imports.contains(&"VStack"));
        assert!(out.ui_imports.contains(&"HStack"));
        assert!(out.ui_imports.contains(&"Button"));
        assert!(out.ui_imports.contains(&"Text"));
    }

    #[test]
    fn compose_coalesces_tree_into_single_host_and_uses_outside_in_modifiers() {
        let src = r#"
import { View, Text, Button } from '@hozo/core'
export function Card({ busy, onSave }: { busy: boolean; onSave: () => void }) {
  return (
    <View className="p-4 gap-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200">
      <View className="flex-row items-center justify-between">
        <Text className="text-slate-900 text-lg font-bold tracking-wide">Hello</Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Text className="text-xs">Tag A</Text>
        <Text className="text-xs">Tag B</Text>
      </View>
      <Button onPress={onSave} disabled={busy} className="w-full py-3 px-4 rounded-xl bg-blue-600 disabled:opacity-50">
        <Text className="text-white font-semibold">Save</Text>
      </Button>
    </View>
  )
}
"#;
        let out = compile(src, ExpoUiTarget::JetpackCompose);
        assert_eq!(out.host_count, 1);
        assert!(
            out.diagnostics.is_empty(),
            "unexpected diagnostics: {:?}",
            out.diagnostics
        );
        assert!(out.jsx.starts_with("<Host matchContents><Column"));
        assert!(out.jsx.contains("verticalArrangement={{ spacedBy: 12 }}"));
        assert!(out
            .jsx
            .contains("<Row horizontalArrangement=\"spaceBetween\" verticalAlignment=\"center\">"));
        assert!(out.jsx.contains("<FlowRow horizontalArrangement={{ spacedBy: 8 }} verticalArrangement={{ spacedBy: 8 }}>"));
        assert!(out.jsx.contains("fillMaxWidth()"));
        assert!(out.jsx.contains("clip(Shapes.RoundedCorner(12))"));
        assert!(out.jsx.contains("paddingAll(16)"));
        assert!(out.jsx.contains("onClick={onSave}"));
        assert!(out.jsx.contains("enabled={!(busy)}"));
        assert!(out.jsx.contains("alpha(0.5)"));
        assert!(out.ui_imports.contains(&"Row"));
        assert!(out.ui_imports.contains(&"FlowRow"));
        assert!(out.modifier_imports.contains(&"Shapes"));
        assert!(out.modifier_imports.contains(&"clip"));
    }

    #[test]
    fn bridges_foreign_rn_component_with_rn_host_view_and_nested_host() {
        let src = r#"
import { View, Text } from '@hozo/core'
import { ForeignBadge } from './foreign'
export function Screen({ count }: { count: number }) {
  return (
    <View className="p-4 gap-2">
      <Text>{count}</Text>
      <ForeignBadge count={count}>
        <Text className="text-xs">Inside foreign</Text>
      </ForeignBadge>
    </View>
  )
}
"#;
        for target in [ExpoUiTarget::SwiftUi, ExpoUiTarget::JetpackCompose] {
            let out = compile(src, target);
            assert_eq!(out.rn_host_view_count, 1, "target={target:?}");
            assert_eq!(out.host_count, 2, "target={target:?}");
            assert!(out
                .jsx
                .contains("<RNHostView matchContents><ForeignBadge count={count}>"));
            assert!(out.jsx.contains("<Host matchContents><Text"));
            assert!(out.ui_imports.contains(&"RNHostView"));
        }
    }

    #[test]
    fn lowers_uncontrolled_text_input_with_use_native_state_and_refuses_controlled_value() {
        let lit_src = r#"
import { TextInput } from '@hozo/core'
export function LitField({ onChange }: { onChange: (s: string) => void }) {
  return <TextInput defaultValue="Tokyo" placeholder="Name" onChangeText={onChange} accessibilityLabel="Name" className="w-full p-3" />
}
"#;
        let lit_swift = compile(lit_src, ExpoUiTarget::SwiftUi);
        assert!(
            lit_swift.diagnostics.is_empty(),
            "{:?}",
            lit_swift.diagnostics
        );
        assert!(lit_swift
            .prelude
            .iter()
            .any(|s| s.contains("useNativeState('Tokyo')")));
        assert!(lit_swift.react_imports.is_empty());
        assert!(lit_swift.jsx.contains("<TextField text={__hozoTextState0}"));

        let expr_src = r#"
import { TextInput } from '@hozo/core'
export function Field({ onChange }: { onChange: (s: string) => void }) {
  const localInitial = 'Draft'
  return <TextInput defaultValue={localInitial} placeholder="Name" onChangeText={onChange} accessibilityLabel="Name" className="w-full p-3" />
}
"#;
        let swift = compile(expr_src, ExpoUiTarget::SwiftUi);
        assert!(swift.diagnostics.is_empty(), "{:?}", swift.diagnostics);
        assert!(swift
            .prelude
            .iter()
            .any(|s| s.contains("useNativeState('')")));
        assert!(swift.prelude.iter().any(|s| s.contains("useRef(false)")));
        assert!(swift.react_imports.contains(&"useRef"));
        assert!(swift.jsx.contains("__hozoTextState0.set(localInitial)"));
        assert!(swift.jsx.contains("onTextChange={onChange}"));

        let compose = compile(expr_src, ExpoUiTarget::JetpackCompose);
        assert!(compose.diagnostics.is_empty(), "{:?}", compose.diagnostics);
        assert!(compose
            .prelude
            .iter()
            .any(|s| s.contains("useNativeState('')")));
        assert!(compose.react_imports.contains(&"useRef"));
        assert!(compose.jsx.contains("__hozoTextState0.set(localInitial)"));
        assert!(compose.jsx.contains("onValueChange={onChange}"));
        assert!(compose.jsx.contains("<BasicTextField.Placeholder>"));

        let controlled_src = r#"
import { TextInput } from '@hozo/core'
export function Controlled({ value }: { value: string }) {
  return <TextInput value={value} accessibilityLabel="Name" />
}
"#;
        for target in [ExpoUiTarget::SwiftUi, ExpoUiTarget::JetpackCompose] {
            let out = compile(controlled_src, target);
            assert!(
                out.diagnostics
                    .iter()
                    .any(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative
                        && d.message.contains("useNativeState")),
                "expected controlled value refusal for {target:?}, got {:?}",
                out.diagnostics
            );
        }
    }

    #[test]
    fn diagnoses_unsupported_layout_margin_and_swift_remote_image_without_silent_drops() {
        let src = r#"
import { View, Image } from '@hozo/core'
export function Gaps() {
  return (
    <View className="m-4 absolute top-2 grid grid-cols-2 hover:bg-red-500">
      <Image src="https://example.com/hero.png" alt="Hero" className="w-full aspect-video object-cover" />
    </View>
  )
}
"#;
        let swift = compile(src, ExpoUiTarget::SwiftUi);
        let swift_errors: Vec<_> = swift
            .diagnostics
            .iter()
            .filter(|d| d.severity == Severity::Error)
            .collect();
        assert!(swift_errors.len() >= 5, "got {:?}", swift_errors);
        assert!(
            swift_errors
                .iter()
                .any(|d| d.message.contains("remote") || d.message.contains("uiImage")),
            "expected SwiftUI remote Image diagnostic, got {:?}",
            swift_errors
        );

        let compose = compile(src, ExpoUiTarget::JetpackCompose);
        assert!(compose
            .jsx
            .contains("source={{ uri: \"https://example.com/hero.png\" }}"));
        assert!(compose.jsx.contains("contentScale=\"crop\""));
        assert!(compose.jsx.contains("contentDescription={\"Hero\"}"));
    }

    #[test]
    fn compose_reports_accessibility_parity_gaps_for_heading_and_live_region() {
        let src = r#"
import { Heading, View } from '@hozo/core'
export function A11y() {
  return (
    <View accessibilityLiveRegion="polite">
      <Heading level={1}>Title</Heading>
    </View>
  )
}
"#;
        let compose = compile(src, ExpoUiTarget::JetpackCompose);
        let a11y_warnings: Vec<_> = compose
            .diagnostics
            .iter()
            .filter(|d| d.code == DiagnosticCode::A11yNameNotForwarded)
            .collect();
        assert!(
            a11y_warnings.len() >= 2,
            "expected Compose a11y warnings for liveRegion + heading, got {:?}",
            a11y_warnings
        );
    }
}
