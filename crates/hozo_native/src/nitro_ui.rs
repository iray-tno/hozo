//! Experimental `hozo_ir` -> NitroUI (`nitro-ui-renderer@0.8.0`) lowering spike (#2532).
//!
//! NitroUI splits styling across three separate channels rather than React Native's
//! single `style` object:
//! 1. `layout?: LayoutStyleProps` (43 Flexbox/box properties, including `borderWidth`)
//! 2. `style?: StyleProps` (paint & transforms: packed `0xRRGGBBAA` `background` or
//!    native `LinearGradientBackground`, `opacity`, `borderColor`, `cornerRadius` +
//!    `maskedCorners`, native `boxShadow[]`, flat `translateX/Y/Z`, `scale/X/Y/Z`,
//!    numeric `rotate` degrees)
//! 3. `Text` (`Label`) top-level props (`color`, `fontSize`, `fontWeight`, `lineHeight`,
//!    `textAlign`, `numberOfLines`, `ellipsizeMode`).
//!
//! Every `StyleProperty` and `Condition` variant is matched explicitly so nothing drops
//! silently (`silent: 0`). Unsupported `nitro-ui-renderer@0.8.0` features emit actionable
//! diagnostics. Accessibility props, which 0.8.0 does not have, are lowered to the API
//! proposed upstream; see `accessibility`.

use std::collections::BTreeSet;

use hozo_ir::{
    Align, AlignSelf, BorderStyle, Child, Color, Condition, Diagnostic, DiagnosticCode, Dimension,
    Display, ExprRef, FlexDirection, FlexShorthand, GradientKind, GradientStop, HeadingLevel,
    Justify, Length, LineHeight, NestedNode, Node, Overflow, Position, Primitive, Radius, Severity,
    SourceSpan, StyleProperty, TextAlign, TextOverflow, Theme, TransformFunction, WhiteSpace,
};

use crate::expr::{escape_jsx_text, render_condition_expr, source_text};
use crate::style::{js_string, split_shadow_layers};
use accessibility::{lower_accessibility, report_dropped_accessibility};

mod accessibility;

/// Output of lowering one parsed Hozo component root to `nitro-ui-renderer@0.8.0`.
#[derive(Debug, Clone)]
pub struct NitroUiLowerOutput {
    pub jsx: String,
    /// Hook and gesture-recognizer setup statements to splice at `hook_slot`.
    pub prelude: Vec<String>,
    /// Named imports required from `nitro-ui-renderer`.
    pub nitro_imports: Vec<&'static str>,
    /// Named imports required from `react` (e.g. `useMemo` for gesture recognizers).
    pub react_imports: Vec<&'static str>,
    /// Explicit diagnostics for every unsupported property, variant, or missing a11y host prop.
    pub diagnostics: Vec<Diagnostic>,
}

/// What to do with accessibility props, which `nitro-ui-renderer@0.8.0` does not have.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum NitroAccessibility {
    /// Emit none, and report each element whose accessibility is lost. What a
    /// released NitroUI accepts today.
    #[default]
    Off,
    /// Emit the API proposed upstream (margelo/nitro-ui#838), which 0.8.0
    /// does not accept. For trying the proposal before it is released.
    Proposed,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct NitroUiOptions {
    pub accessibility: NitroAccessibility,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum HostKind {
    View,
    Text,
    TextInput,
    Image,
    ScrollView,
    PressableView,
}

#[derive(Default)]
struct LowerState {
    prelude: Vec<String>,
    nitro_imports: BTreeSet<&'static str>,
    react_imports: BTreeSet<&'static str>,
    diagnostics: Vec<Diagnostic>,
    needs_color_scheme: bool,
    needs_safe_area: bool,
    tap_counter: usize,
    accessibility: NitroAccessibility,
}

impl LowerState {
    fn require_nitro(&mut self, name: &'static str) {
        self.nitro_imports.insert(name);
    }

    fn require_react(&mut self, name: &'static str) {
        self.react_imports.insert(name);
    }

    fn require_color_scheme(&mut self) {
        if !self.needs_color_scheme {
            self.needs_color_scheme = true;
            self.require_nitro("useColorScheme");
            self.prelude
                .push("const __hozoColorScheme = useColorScheme()".to_string());
        }
    }

    fn require_safe_area(&mut self) {
        if !self.needs_safe_area {
            self.needs_safe_area = true;
            self.require_nitro("useSafeAreaInsets");
            self.prelude
                .push("const __hozoSafeArea = useSafeAreaInsets()".to_string());
        }
    }

    fn alloc_tap_recognizer(&mut self, handler_expr: &str) -> String {
        let name = format!("__hozoTap{}", self.tap_counter);
        self.tap_counter += 1;
        self.require_nitro("TapGestureRecognizer");
        self.require_react("useMemo");
        self.prelude.push(format!(
            "const {name} = useMemo(() => new TapGestureRecognizer(), [])"
        ));
        self.prelude
            .push(format!("{name}.onTap = () => {{ ({handler_expr})() }}"));
        name
    }

    fn push_unsupported(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::WebOnlyPropertyOnNative,
            severity: Severity::Error,
            message: message.into(),
            span,
        });
    }

    fn push_unwired_variant(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::NotWiredOnNative,
            severity: Severity::Error,
            message: message.into(),
            span,
        });
    }

    fn push_a11y_gap(&mut self, span: SourceSpan, message: impl Into<String>) {
        self.diagnostics.push(Diagnostic {
            code: DiagnosticCode::A11yNameNotForwarded,
            severity: Severity::Warning,
            message: message.into(),
            span,
        });
    }
}

/// Lowers one `hozo_ir::Node` tree to `nitro-ui-renderer@0.8.0` JSX.
pub fn lower_nitro_ui(
    node: &Node,
    source: &str,
    theme: &Theme,
    options: NitroUiOptions,
) -> NitroUiLowerOutput {
    let mut state = LowerState {
        accessibility: options.accessibility,
        ..LowerState::default()
    };
    let jsx = lower_node(node, source, theme, &mut state);
    NitroUiLowerOutput {
        jsx,
        prelude: state.prelude,
        nitro_imports: state.nitro_imports.into_iter().collect(),
        react_imports: state.react_imports.into_iter().collect(),
        diagnostics: state.diagnostics,
    }
}

fn host_kind(primitive: Primitive) -> Option<HostKind> {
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
        | Primitive::Separator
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
        Primitive::Pressable
        | Primitive::Button
        | Primitive::Link
        | Primitive::Summary
        | Primitive::TouchableOpacity
        | Primitive::TouchableWithoutFeedback => Some(HostKind::PressableView),
        Primitive::TextInput => Some(HostKind::TextInput),
        Primitive::Image => Some(HostKind::Image),
        Primitive::ScrollView => Some(HostKind::ScrollView),
        _ => None,
    }
}

fn lower_node(node: &Node, source: &str, theme: &Theme, state: &mut LowerState) -> String {
    let Some(host) = host_kind(node.primitive) else {
        state.push_unsupported(
            node.span,
            format!(
                "Primitive `{:?}` has no NitroUI v0.8.0 host equivalent (nitro-ui-renderer exports only View, Text, TextInput, Image, ScrollView, List, MaskedView).",
                node.primitive
            ),
        );
        return source_text(source, ExprRef(node.span)).to_string();
    };

    let tag = match host {
        HostKind::View | HostKind::PressableView => {
            state.require_nitro("View");
            "View"
        }
        HostKind::Text => {
            state.require_nitro("Text");
            "Text"
        }
        HostKind::TextInput => {
            state.require_nitro("TextInput");
            "TextInput"
        }
        HostKind::Image => {
            state.require_nitro("Image");
            "Image"
        }
        HostKind::ScrollView => {
            state.require_nitro("ScrollView");
            "ScrollView"
        }
    };

    let mut attrs: Vec<String> = Vec::new();
    lower_styles_for_node(node, host, source, theme, state, &mut attrs);
    lower_host_props(node, host, source, state, &mut attrs);
    let mut a11y = Vec::new();
    lower_accessibility(node, host, source, state, &mut a11y);
    match state.accessibility {
        NitroAccessibility::Proposed => attrs.extend(a11y),
        NitroAccessibility::Off => report_dropped_accessibility(node, &a11y, state),
    }

    if host == HostKind::Text {
        lower_text_children(node, source, state, tag, &attrs)
    } else if host == HostKind::TextInput || host == HostKind::Image || node.children.is_empty() {
        format_element(tag, &attrs, None)
    } else {
        let mut inner = String::new();
        for child in &node.children {
            match child {
                Child::Node(child_node) => {
                    inner.push_str(&lower_node(child_node, source, theme, state))
                }
                Child::Text(text) => inner.push_str(&escape_jsx_text(text)),
                Child::Verbatim {
                    source: expr,
                    nested,
                    ..
                } => inner.push_str(&lower_verbatim(*expr, nested, source, theme, state)),
            }
        }
        if host == HostKind::ScrollView {
            // NitroUI's ScrollView is only the viewport: Android throws
            // ("ScrollView only accepts ScrollViewContent") on any other child.
            state.require_nitro("ScrollViewContent");
            inner = format_element("ScrollViewContent", &[], Some(&inner));
        }
        format_element(tag, &attrs, Some(&inner))
    }
}

fn format_element(tag: &str, attrs: &[String], children: Option<&str>) -> String {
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

fn lower_text_children(
    node: &Node,
    source: &str,
    state: &mut LowerState,
    tag: &str,
    attrs: &[String],
) -> String {
    if node.children.is_empty() {
        return format_element(tag, attrs, None);
    }
    let mut inner = String::new();
    for child in &node.children {
        match child {
            Child::Text(text) => inner.push_str(&escape_jsx_text(text)),
            Child::Node(nested) => {
                state.push_unsupported(
                    nested.span,
                    "nitro-ui-renderer@0.8.0 `<Text>` only accepts `string | string[]` children; nested elements inside `<Text>` are not supported.",
                );
                // Extract literal text if present so output still type-checks as string children.
                for grandchild in &nested.children {
                    if let Child::Text(text) = grandchild {
                        inner.push_str(&escape_jsx_text(text));
                    }
                }
            }
            Child::Verbatim {
                source: expr,
                nested,
                ..
            } => {
                if !nested.is_empty() {
                    state.push_unsupported(
                        expr.0,
                        "nitro-ui-renderer@0.8.0 `<Text>` only accepts `string | string[]` children; nested JSX elements inside `<Text>` are not supported.",
                    );
                }
                inner.push_str(&source_text(source, *expr));
            }
        }
    }
    format_element(tag, attrs, Some(&inner))
}

fn lower_verbatim(
    expr: hozo_ir::ExprRef,
    nested: &[NestedNode],
    source: &str,
    theme: &Theme,
    state: &mut LowerState,
) -> String {
    let base = expr.0.start as usize;
    let raw = source_text(source, expr);
    if nested.is_empty() {
        return raw.to_string();
    }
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
        out.push_str(&lower_node(&item.node, source, theme, state));
        cursor = end;
    }
    out.push_str(&raw[cursor..]);
    out
}

fn lower_host_props(
    node: &Node,
    host: HostKind,
    source: &str,
    state: &mut LowerState,
    attrs: &mut Vec<String>,
) {
    let props = &node.props;
    match host {
        HostKind::PressableView => {
            if let Some(on_press) = props.on_press {
                let handler = source_text(source, on_press);
                let tap_var = state.alloc_tap_recognizer(&handler);
                attrs.push(format!("gestureRecognizers={{[{tap_var}]}}"));
            }
            if let Some(disabled) = props.effective_disabled() {
                let expr = render_condition_expr(source, &disabled);
                attrs.push(format!("isUserInteractionEnabled={{!({expr})}}"));
            }
        }
        HostKind::TextInput => {
            if let Some(multiline) = &props.text_input.multiline {
                let expr = render_condition_expr(source, multiline);
                attrs.push(format!("multiline={{{expr}}}"));
            }
            if let Some(on_change) = props.text_input.on_change_text {
                let handler = source_text(source, on_change);
                attrs.push(format!("onTextChanged={{(c) => ({handler})(c.text)}}"));
            }
            for pass in &props.passthrough {
                if let Some(name) = pass.name.as_deref() {
                    if matches!(name, "placeholder" | "defaultValue") {
                        attrs.push(source_text(source, pass.span).to_string());
                    } else if matches!(name, "value") {
                        state.push_unsupported(
                            pass.span.0,
                            "nitro-ui-renderer@0.8.0 `<TextInput>` is uncontrolled (`defaultValue` + `onBeforeTextChange`), not controlled `value`.",
                        );
                    }
                }
            }
            if props.text_input.secure_text_entry.is_some() {
                state.push_unsupported(
                    node.span,
                    "nitro-ui-renderer@0.8.0 `<TextInput>` does not expose `secureTextEntry`.",
                );
            }
            if props.text_input.keyboard_type.is_some() || props.text_input.input_mode.is_some() {
                state.push_unsupported(
                    node.span,
                    "nitro-ui-renderer@0.8.0 `<TextInput>` does not expose `keyboardType`/`inputMode`.",
                );
            }
        }
        HostKind::Image => {
            if let Some(src) = props.image_src {
                if props.image_src_is_scalar_literal {
                    state.push_unsupported(
                        src.0,
                        "NitroUI `<Image>` cannot use a URL string or other scalar literal as `src`. Pass a bundled asset, ImageLoader, native image or symbol instead.",
                    );
                } else {
                    let expr = source_text(source, src);
                    attrs.push(format!("image={{{expr}}}"));
                }
            }
        }
        HostKind::ScrollView => {
            if let Some(show_v) = &props.shows_vertical_scroll_indicator {
                let expr = render_condition_expr(source, show_v);
                attrs.push(format!("showsVerticalScrollIndicator={{{expr}}}"));
            }
            if let Some(show_h) = &props.shows_horizontal_scroll_indicator {
                let expr = render_condition_expr(source, show_h);
                attrs.push(format!("showsHorizontalScrollIndicator={{{expr}}}"));
            }
            if props.scroll_horizontal.is_some() {
                state.push_unsupported(
                    node.span,
                    "nitro-ui-renderer@0.8.0 `<ScrollView>` does not expose a `horizontal` axis prop.",
                );
            }
        }
        HostKind::View | HostKind::Text => {
            if let Some(on_press) = props.on_press {
                let handler = source_text(source, on_press);
                let tap_var = state.alloc_tap_recognizer(&handler);
                attrs.push(format!("gestureRecognizers={{[{tap_var}]}}"));
            }
        }
    }

    if !node.class_name_fallback.is_empty() {
        state.push_unsupported(
            node.span,
            "Dynamic `className` expressions cannot be resolved at runtime on NitroUI (no CSS or StyleSheet fallback runtime).",
        );
    }
    if !node.carried_classes.is_empty() {
        state.push_unsupported(
            node.span,
            format!(
                "Uncompiled class name(s) `{}` cannot be resolved on NitroUI (no CSS stylesheet fallback).",
                node.carried_classes.join(" ")
            ),
        );
    }
}

#[derive(Default)]
struct ChannelProps {
    layout: Vec<(String, String)>,
    style: Vec<(String, String)>,
    text_props: Vec<(String, String)>,
    image_resize_mode: Option<&'static str>,
}

impl ChannelProps {
    fn set(list: &mut Vec<(String, String)>, key: &str, value: String) {
        if let Some(existing) = list.iter_mut().find(|(k, _)| k == key) {
            existing.1 = value;
        } else {
            list.push((key.to_string(), value));
        }
    }

    fn is_empty(&self) -> bool {
        self.layout.is_empty()
            && self.style.is_empty()
            && self.text_props.is_empty()
            && self.image_resize_mode.is_none()
    }
}

fn lower_styles_for_node(
    node: &Node,
    host: HostKind,
    source: &str,
    theme: &Theme,
    state: &mut LowerState,
    attrs: &mut Vec<String>,
) {
    // Group declarations by condition guard while preserving written order.
    let mut base_props: Vec<StyleProperty> = Vec::new();
    let mut guarded_groups: Vec<(String, Vec<StyleProperty>)> = Vec::new();

    // Semantic heading/strong defaults when authored without explicit overrides.
    if node.primitive == Primitive::Heading {
        let size = match node.props.heading_level {
            Some(HeadingLevel::Static(1)) => 32.0,
            Some(HeadingLevel::Static(2)) => 24.0,
            Some(HeadingLevel::Static(3)) => 20.0,
            Some(HeadingLevel::Static(4)) => 18.0,
            Some(HeadingLevel::Static(5)) => 16.0,
            _ => 14.0,
        };
        base_props.push(StyleProperty::FontSize(Length::Px(size)));
        base_props.push(StyleProperty::FontWeight(hozo_ir::FontWeight::Absolute(
            700,
        )));
    } else if node.primitive == Primitive::Strong {
        base_props.push(StyleProperty::FontWeight(hozo_ir::FontWeight::Absolute(
            700,
        )));
    }

    for decl in &node.style {
        match resolve_nitro_condition(&decl.condition, node, source, state) {
            ConditionOutcome::Always => base_props.push(decl.property.clone()),
            ConditionOutcome::Guarded(guard) => {
                if let Some((_, list)) = guarded_groups.iter_mut().find(|(g, _)| g == &guard) {
                    list.push(decl.property.clone());
                } else {
                    guarded_groups.push((guard, vec![decl.property.clone()]));
                }
            }
            ConditionOutcome::Unsupported(reason) => {
                state.push_unwired_variant(node.span, reason);
            }
        }
    }

    let mut base = compile_property_group(&base_props, host, node.span, theme, state);
    // An `<img>` and a React Native `Image` both crop to their own box; a
    // NitroUI `Image` draws a `cover` image past it, over its siblings.
    if host == HostKind::Image && base.layout.iter().all(|(k, _)| k != "overflow") {
        base.layout
            .push(("overflow".to_string(), "'hidden'".to_string()));
    }
    let mut guarded_channels: Vec<(String, ChannelProps)> = Vec::new();
    for (guard, props) in guarded_groups {
        let ch = compile_property_group(&props, host, node.span, theme, state);
        if !ch.is_empty() {
            guarded_channels.push((guard, ch));
        }
    }

    // Emit `layout={{ ... }}`
    emit_object_prop(
        "layout",
        &base.layout,
        &guarded_channels,
        |c| &c.layout,
        attrs,
    );
    // Emit `style={{ ... }}`
    emit_object_prop("style", &base.style, &guarded_channels, |c| &c.style, attrs);

    // Emit `Text` top-level props (`color`, `fontSize`, `fontWeight`, `lineHeight`, `textAlign`, `numberOfLines`, `ellipsizeMode`)
    let mut text_keys: Vec<String> = base.text_props.iter().map(|(k, _)| k.clone()).collect();
    for (_, ch) in &guarded_channels {
        for (k, _) in &ch.text_props {
            if !text_keys.contains(k) {
                text_keys.push(k.clone());
            }
        }
    }
    // A `Text` that is always one line can use iOS's cheaper `core-text`
    // renderer (0.4.0). Only when nothing can change the line limit: the
    // renderer is fixed when the view mounts, and asks for exactly one line.
    let one_line_always = base
        .text_props
        .iter()
        .any(|(k, v)| k == "numberOfLines" && v == "1")
        && guarded_channels
            .iter()
            .all(|(_, ch)| ch.text_props.iter().all(|(k, _)| k != "numberOfLines"));
    if host == HostKind::Text && one_line_always {
        attrs.push("iosRenderer=\"core-text\"".to_string());
    }
    for key in text_keys {
        let base_val = base
            .text_props
            .iter()
            .find(|(k, _)| k == &key)
            .map(|(_, v)| v.clone());
        let overrides: Vec<(&str, &str)> = guarded_channels
            .iter()
            .filter_map(|(guard, ch)| {
                ch.text_props
                    .iter()
                    .find(|(k, _)| k == &key)
                    .map(|(_, v)| (guard.as_str(), v.as_str()))
            })
            .collect();
        if overrides.is_empty() {
            if let Some(val) = base_val {
                attrs.push(format!("{key}={{{val}}}"));
            }
        } else {
            let mut expr = base_val.unwrap_or_else(|| "undefined".to_string());
            for (guard, val) in overrides {
                expr = format!("({guard} ? {val} : {expr})");
            }
            attrs.push(format!("{key}={{{expr}}}"));
        }
    }

    // Emit `<Image resizeMode={...} />`
    let resize_overrides: Vec<(&str, &str)> = guarded_channels
        .iter()
        .filter_map(|(guard, ch)| ch.image_resize_mode.map(|mode| (guard.as_str(), mode)))
        .collect();
    if resize_overrides.is_empty() {
        if let Some(mode) = base.image_resize_mode {
            attrs.push(format!("resizeMode={{{}}}", js_string(mode)));
        }
    } else {
        let mut expr = base
            .image_resize_mode
            .map_or_else(|| "undefined".to_string(), js_string);
        for (guard, mode) in resize_overrides {
            expr = format!("({guard} ? {} : {expr})", js_string(mode));
        }
        attrs.push(format!("resizeMode={{{expr}}}"));
    }
}

fn emit_object_prop<F>(
    prop_name: &str,
    base: &[(String, String)],
    guarded: &[(String, ChannelProps)],
    pick: F,
    attrs: &mut Vec<String>,
) where
    F: Fn(&ChannelProps) -> &[(String, String)],
{
    let guarded_parts: Vec<(&str, &[(String, String)])> = guarded
        .iter()
        .filter_map(|(g, ch)| {
            let slice = pick(ch);
            (!slice.is_empty()).then_some((g.as_str(), slice))
        })
        .collect();
    if base.is_empty() && guarded_parts.is_empty() {
        return;
    }
    let mut entries: Vec<String> = base.iter().map(|(k, v)| format!("{k}: {v}")).collect();
    for (guard, slice) in guarded_parts {
        let inner = slice
            .iter()
            .map(|(k, v)| format!("{k}: {v}"))
            .collect::<Vec<_>>()
            .join(", ");
        entries.push(format!("...({guard} ? {{ {inner} }} : undefined)"));
    }
    attrs.push(format!("{prop_name}={{{{ {} }}}}", entries.join(", ")));
}

enum ConditionOutcome {
    Always,
    Guarded(String),
    Unsupported(String),
}

fn resolve_nitro_condition(
    condition: &Condition,
    node: &Node,
    source: &str,
    state: &mut LowerState,
) -> ConditionOutcome {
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
            None => ConditionOutcome::Unsupported(
                "`disabled:` requires a `disabled` prop on the element for NitroUI lowering."
                    .to_string(),
            ),
        },
        Condition::Enabled => match node.props.effective_disabled() {
            Some(expr) => {
                ConditionOutcome::Guarded(format!("!({})", render_condition_expr(source, &expr)))
            }
            None => ConditionOutcome::Unsupported(
                "`enabled:` requires a `disabled` prop on the element for NitroUI lowering."
                    .to_string(),
            ),
        },
        Condition::Expr(expr) => {
            ConditionOutcome::Guarded(format!("Boolean({})", render_condition_expr(source, expr)))
        }
        Condition::All(parts) => {
            let mut guards = Vec::new();
            for part in parts {
                match resolve_nitro_condition(part, node, source, state) {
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
            "Variant `{other:?}` is not wired for NitroUI v0.8.0 lowering."
        )),
    }
}

fn compile_property_group(
    props: &[StyleProperty],
    host: HostKind,
    span: SourceSpan,
    theme: &Theme,
    state: &mut LowerState,
) -> ChannelProps {
    let mut out = ChannelProps::default();

    // Pre-pass: track resolved font size (for ratio lineHeight), border sides,
    // corner radii, linear gradients, shadows/rings, and transforms.
    let mut resolved_font_size: Option<f64> = None;
    for prop in props {
        if let StyleProperty::FontSize(len) = prop {
            if let Some(px) = length_px(len, theme) {
                resolved_font_size = Some(px);
            }
        }
    }

    let mut border_widths: [Option<f64>; 4] = [None; 4]; // top, right, bottom, left
    let mut border_colors: [Option<u32>; 4] = [None; 4];
    let mut uniform_border_color: Option<u32> = None;

    let mut uniform_radius: Option<f64> = None;
    let mut corner_radii: [Option<f64>; 4] = [None; 4]; // tl, tr, br, bl

    let mut gradient_kind: Option<(GradientKind, String)> = None;
    let mut gradient_stops: [Option<u32>; 3] = [None; 3]; // from, via, to
    let mut gradient_positions: [Option<f64>; 3] = [None; 3];
    let mut has_gradient_stop_prop = false;

    let mut outer_shadow: Option<String> = None;
    let mut outer_shadow_color: Option<u32> = None;
    let mut inset_shadow: Option<String> = None;
    let mut inset_shadow_color: Option<u32> = None;
    let mut ring_width: Option<f64> = None;
    let mut ring_color: Option<u32> = None;
    let mut ring_inset = false;
    let mut inset_ring_width: Option<f64> = None;
    let mut inset_ring_color: Option<u32> = None;
    let mut has_shadow_modifier = false;

    let mut margin_inline_pair: [Option<Dimension>; 2] = [None, None];
    let mut padding_inline_pair: [Option<Dimension>; 2] = [None, None];
    let mut inset_inline_pair: [Option<Dimension>; 2] = [None, None];

    let mut translate_x: Option<f64> = None;
    let mut translate_y: Option<f64> = None;
    let mut translate_z: Option<f64> = None;
    let mut scale_x: Option<f64> = None;
    let mut scale_y: Option<f64> = None;
    let mut scale_z: Option<f64> = None;
    let mut explicit_scale_3d = false;
    let mut rotate_deg: Option<f64> = None;

    for prop in props {
        match prop {
            StyleProperty::FirstThatWorks(candidates) => {
                if let Some(first) = candidates.first() {
                    let sub = compile_property_group(std::slice::from_ref(first), host, span, theme, state);
                    for (k, v) in sub.layout {
                        ChannelProps::set(&mut out.layout, &k, v);
                    }
                    for (k, v) in sub.style {
                        ChannelProps::set(&mut out.style, &k, v);
                    }
                    for (k, v) in sub.text_props {
                        ChannelProps::set(&mut out.text_props, &k, v);
                    }
                    if sub.image_resize_mode.is_some() {
                        out.image_resize_mode = sub.image_resize_mode;
                    }
                }
            }
            // Display: NitroUI views are flex containers by default.
            StyleProperty::Display(Display::Flex | Display::Block | Display::InlineFlex) => {}
            StyleProperty::Display(Display::None) => {
                state.push_unsupported(
                    span,
                    "`display: none` (`hidden`) has no layout prop in nitro-ui-renderer@0.8.0 (native View uses imperative `setHidden(true)`).",
                );
            }
            StyleProperty::Display(other) => {
                state.push_unsupported(
                    span,
                    format!("`display: {other:?}` is not supported by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
                );
            }
            StyleProperty::FlexDirection(dir) => {
                let val = match dir {
                    FlexDirection::Row => "'row'",
                    FlexDirection::Column => "'column'",
                    FlexDirection::RowReverse => "'row-reverse'",
                    FlexDirection::ColumnReverse => "'column-reverse'",
                };
                ChannelProps::set(&mut out.layout, "flexDirection", val.to_string());
            }
            StyleProperty::Flex(shorthand) => match shorthand {
                FlexShorthand::Grow(n) => {
                    ChannelProps::set(&mut out.layout, "flex", format_num(*n));
                }
                FlexShorthand::Auto => {
                    ChannelProps::set(&mut out.layout, "flexGrow", "1".to_string());
                    ChannelProps::set(&mut out.layout, "flexShrink", "1".to_string());
                }
                FlexShorthand::Initial => {
                    ChannelProps::set(&mut out.layout, "flexGrow", "0".to_string());
                    ChannelProps::set(&mut out.layout, "flexShrink", "1".to_string());
                }
                FlexShorthand::None => {
                    ChannelProps::set(&mut out.layout, "flexGrow", "0".to_string());
                    ChannelProps::set(&mut out.layout, "flexShrink", "0".to_string());
                }
                FlexShorthand::Fraction(..)
                | FlexShorthand::BasisPx(_)
                | FlexShorthand::BasisUnit(..)
                | FlexShorthand::BasisPercent(_) => {
                    state.push_unsupported(
                        span,
                        "`flex-basis` shorthand is not supported by nitro-ui-renderer@0.8.0 `LayoutStyleProps`.",
                    );
                }
            },
            StyleProperty::FlexGrow(n) => {
                ChannelProps::set(&mut out.layout, "flexGrow", format_num(*n));
            }
            StyleProperty::FlexShrink(n) => {
                ChannelProps::set(&mut out.layout, "flexShrink", format_num(*n));
            }
            StyleProperty::AlignItems(align) => match align {
                Align::Start => ChannelProps::set(&mut out.layout, "alignItems", "'flex-start'".into()),
                Align::Center => ChannelProps::set(&mut out.layout, "alignItems", "'center'".into()),
                Align::End => ChannelProps::set(&mut out.layout, "alignItems", "'flex-end'".into()),
                Align::Stretch => ChannelProps::set(&mut out.layout, "alignItems", "'stretch'".into()),
                Align::Baseline => ChannelProps::set(&mut out.layout, "alignItems", "'baseline'".into()),
                Align::Css(kw) => state.push_unsupported(
                    span,
                    format!("`align-items: {kw}` is not accepted by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
                ),
            },
            StyleProperty::AlignSelf(align) => match align {
                AlignSelf::Auto => ChannelProps::set(&mut out.layout, "alignSelf", "'auto'".into()),
                AlignSelf::Start => ChannelProps::set(&mut out.layout, "alignSelf", "'flex-start'".into()),
                AlignSelf::Center => ChannelProps::set(&mut out.layout, "alignSelf", "'center'".into()),
                AlignSelf::End => ChannelProps::set(&mut out.layout, "alignSelf", "'flex-end'".into()),
                AlignSelf::Stretch => ChannelProps::set(&mut out.layout, "alignSelf", "'stretch'".into()),
                AlignSelf::Baseline => ChannelProps::set(&mut out.layout, "alignSelf", "'baseline'".into()),
                AlignSelf::Css(kw) => state.push_unsupported(
                    span,
                    format!("`align-self: {kw}` is not accepted by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
                ),
            },
            StyleProperty::JustifyContent(justify) => match justify {
                Justify::Start => ChannelProps::set(&mut out.layout, "justifyContent", "'flex-start'".into()),
                Justify::Center => ChannelProps::set(&mut out.layout, "justifyContent", "'center'".into()),
                Justify::End => ChannelProps::set(&mut out.layout, "justifyContent", "'flex-end'".into()),
                Justify::Between => ChannelProps::set(&mut out.layout, "justifyContent", "'space-between'".into()),
                Justify::Around => ChannelProps::set(&mut out.layout, "justifyContent", "'space-around'".into()),
                Justify::Evenly => ChannelProps::set(&mut out.layout, "justifyContent", "'space-evenly'".into()),
                other => state.push_unsupported(
                    span,
                    format!("`justify-content: {other:?}` is not accepted by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
                ),
            },
            StyleProperty::Position(pos) => match pos {
                Position::Static => ChannelProps::set(&mut out.layout, "position", "'static'".into()),
                Position::Relative => ChannelProps::set(&mut out.layout, "position", "'relative'".into()),
                Position::Absolute => ChannelProps::set(&mut out.layout, "position", "'absolute'".into()),
                Position::Css(kw) => state.push_unsupported(
                    span,
                    format!("`position: {kw}` is not supported by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
                ),
            },
            // Box dimensions and gaps (`LayoutLength = number | `${number}%``)
            StyleProperty::Gap(dim) => set_layout_len("gap", "gap", dim, false, theme, span, state, &mut out),
            StyleProperty::RowGap(dim) => set_layout_len("rowGap", "row-gap", dim, false, theme, span, state, &mut out),
            StyleProperty::ColumnGap(dim) => set_layout_len("columnGap", "column-gap", dim, false, theme, span, state, &mut out),
            StyleProperty::Width(dim) | StyleProperty::InlineSize(dim) => {
                set_layout_len("width", "width", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::Height(dim) | StyleProperty::BlockSize(dim) => {
                set_layout_len("height", "height", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::MinWidth(dim) | StyleProperty::MinInlineSize(dim) => {
                set_layout_len(
                    "minWidth",
                    "min-width",
                    dim,
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::MaxWidth(dim) | StyleProperty::MaxInlineSize(dim) => {
                set_layout_len(
                    "maxWidth",
                    "max-width",
                    dim,
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::MinHeight(dim) | StyleProperty::MinBlockSize(dim) => {
                set_layout_len(
                    "minHeight",
                    "min-height",
                    dim,
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::MaxHeight(dim) | StyleProperty::MaxBlockSize(dim) => {
                set_layout_len(
                    "maxHeight",
                    "max-height",
                    dim,
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::AspectRatio(raw) => match parse_aspect_ratio(raw) {
                Some(ratio) => ChannelProps::set(&mut out.layout, "aspectRatio", format_num(ratio)),
                None => state.push_unsupported(
                    span,
                    format!("`aspect-ratio: {raw}` cannot be resolved to a numeric ratio for nitro-ui-renderer@0.8.0."),
                ),
            },
            // Physical margins & block-axis margins (accepts `'auto' | LayoutLength`)
            StyleProperty::MarginTop(dim) | StyleProperty::MarginBlockStart(dim) => {
                set_layout_len("marginTop", "margin-top", dim, true, theme, span, state, &mut out);
            }
            StyleProperty::MarginRight(dim) => {
                set_layout_len("marginRight", "margin-right", dim, true, theme, span, state, &mut out);
            }
            StyleProperty::MarginBottom(dim) | StyleProperty::MarginBlockEnd(dim) => {
                set_layout_len("marginBottom", "margin-bottom", dim, true, theme, span, state, &mut out);
            }
            StyleProperty::MarginLeft(dim) => {
                set_layout_len("marginLeft", "margin-left", dim, true, theme, span, state, &mut out);
            }
            StyleProperty::MarginInlineStart(dim) => {
                record_inline_pair(
                    0,
                    dim,
                    &mut margin_inline_pair,
                    ("marginLeft", "marginRight", "margin-inline"),
                    true,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::MarginInlineEnd(dim) => {
                record_inline_pair(
                    1,
                    dim,
                    &mut margin_inline_pair,
                    ("marginLeft", "marginRight", "margin-inline"),
                    true,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            // Physical paddings & block-axis paddings
            StyleProperty::PaddingTop(dim) | StyleProperty::PaddingBlockStart(dim) => {
                set_layout_len("paddingTop", "padding-top", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::PaddingRight(dim) => {
                set_layout_len("paddingRight", "padding-right", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::PaddingBottom(dim) | StyleProperty::PaddingBlockEnd(dim) => {
                set_layout_len("paddingBottom", "padding-bottom", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::PaddingLeft(dim) => {
                set_layout_len("paddingLeft", "padding-left", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::PaddingInlineStart(dim) => {
                record_inline_pair(
                    0,
                    dim,
                    &mut padding_inline_pair,
                    ("paddingLeft", "paddingRight", "padding-inline"),
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::PaddingInlineEnd(dim) => {
                record_inline_pair(
                    1,
                    dim,
                    &mut padding_inline_pair,
                    ("paddingLeft", "paddingRight", "padding-inline"),
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            // Physical insets
            StyleProperty::InsetTop(dim) | StyleProperty::InsetBlockStart(dim) => {
                set_layout_len("top", "top", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::InsetRight(dim) => {
                set_layout_len("right", "right", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::InsetBottom(dim) | StyleProperty::InsetBlockEnd(dim) => {
                set_layout_len("bottom", "bottom", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::InsetLeft(dim) => {
                set_layout_len("left", "left", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::InsetInline(dim) => {
                set_layout_len("left", "inset-inline", dim, false, theme, span, state, &mut out);
                set_layout_len("right", "inset-inline", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::InsetBlock(dim) => {
                set_layout_len("top", "inset-block", dim, false, theme, span, state, &mut out);
                set_layout_len("bottom", "inset-block", dim, false, theme, span, state, &mut out);
            }
            StyleProperty::InsetInlineStart(dim) => {
                record_inline_pair(
                    0,
                    dim,
                    &mut inset_inline_pair,
                    ("left", "right", "inset-inline"),
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::InsetInlineEnd(dim) => {
                record_inline_pair(
                    1,
                    dim,
                    &mut inset_inline_pair,
                    ("left", "right", "inset-inline"),
                    false,
                    theme,
                    span,
                    state,
                    &mut out,
                );
            }
            StyleProperty::Overflow(ov) => match ov {
                Overflow::Visible => ChannelProps::set(&mut out.layout, "overflow", "'visible'".into()),
                Overflow::Hidden => ChannelProps::set(&mut out.layout, "overflow", "'hidden'".into()),
                Overflow::Scroll => ChannelProps::set(&mut out.layout, "overflow", "'scroll'".into()),
                Overflow::Css(kw) => state.push_unsupported(
                    span,
                    format!("`overflow: {kw}` is not supported by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
                ),
            },
            // Visual paint channel (`style`)
            StyleProperty::BackgroundColor(color) => match resolve_nitro_color_u32(color, theme) {
                Some(packed) => {
                    ChannelProps::set(&mut out.style, "background", format_hex_u32(packed));
                }
                None => state.push_unsupported(
                    span,
                    format!("Background colour `{color:?}` cannot be resolved to a packed 0xRRGGBBAA colour for nitro-ui-renderer@0.8.0."),
                ),
            },
            StyleProperty::Opacity(alpha) => {
                ChannelProps::set(&mut out.style, "opacity", format_num(*alpha));
            }
            StyleProperty::BorderTopWidth(len) => record_border_width(0, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderRightWidth(len) => record_border_width(1, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderBottomWidth(len) => record_border_width(2, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderLeftWidth(len) => record_border_width(3, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderTopStyle(bs)
            | StyleProperty::BorderRightStyle(bs)
            | StyleProperty::BorderBottomStyle(bs)
            | StyleProperty::BorderLeftStyle(bs) => {
                if !matches!(bs, BorderStyle::Solid | BorderStyle::Default) {
                    state.push_unsupported(
                        span,
                        format!("`border-style: {bs:?}` is not supported by nitro-ui-renderer@0.8.0 (solid borders only)."),
                    );
                }
            }
            StyleProperty::BorderColor(color) => match resolve_nitro_color_u32(color, theme) {
                Some(packed) => {
                    uniform_border_color = Some(packed);
                    border_colors = [Some(packed); 4];
                }
                None => state.push_unsupported(
                    span,
                    format!("Border colour `{color:?}` cannot be resolved to 0xRRGGBBAA for nitro-ui-renderer@0.8.0."),
                ),
            },
            StyleProperty::BorderTopColor(color) => record_border_color(0, color, theme, span, state, &mut border_colors),
            StyleProperty::BorderRightColor(color) => record_border_color(1, color, theme, span, state, &mut border_colors),
            StyleProperty::BorderBottomColor(color) => record_border_color(2, color, theme, span, state, &mut border_colors),
            StyleProperty::BorderLeftColor(color) => record_border_color(3, color, theme, span, state, &mut border_colors),
            StyleProperty::BorderRadius(r) => match resolve_radius_px(r, theme) {
                Some(px) => {
                    uniform_radius = Some(px);
                    corner_radii = [Some(px); 4];
                }
                None => state.push_unsupported(
                    span,
                    format!("`border-radius: {r:?}` cannot be lowered to numeric `cornerRadius` in nitro-ui-renderer@0.8.0."),
                ),
            },
            StyleProperty::BorderTopLeftRadius(r) => record_corner_radius(0, r, theme, span, state, &mut corner_radii, &mut uniform_radius),
            StyleProperty::BorderTopRightRadius(r) => record_corner_radius(1, r, theme, span, state, &mut corner_radii, &mut uniform_radius),
            StyleProperty::BorderBottomRightRadius(r) => record_corner_radius(2, r, theme, span, state, &mut corner_radii, &mut uniform_radius),
            StyleProperty::BorderBottomLeftRadius(r) => record_corner_radius(3, r, theme, span, state, &mut corner_radii, &mut uniform_radius),
            // Gradients
            StyleProperty::Gradient(kind, prelude) => {
                gradient_kind = Some((*kind, prelude.clone()));
            }
            StyleProperty::GradientStopColor(stop, color) => {
                has_gradient_stop_prop = true;
                let idx = match stop {
                    GradientStop::From => 0,
                    GradientStop::Via => 1,
                    GradientStop::To => 2,
                };
                if color.is_initial() {
                    gradient_stops[idx] = None;
                } else if let Some(packed) = resolve_nitro_color_u32(color, theme) {
                    gradient_stops[idx] = Some(packed);
                } else {
                    state.push_unsupported(
                        span,
                        format!("Gradient stop colour `{color:?}` cannot be resolved to 0xRRGGBBAA for nitro-ui-renderer@0.8.0."),
                    );
                }
            }
            StyleProperty::GradientStopPosition(stop, dim) => {
                has_gradient_stop_prop = true;
                let idx = match stop {
                    GradientStop::From => 0,
                    GradientStop::Via => 1,
                    GradientStop::To => 2,
                };
                if let Dimension::Percent(pct) = dim {
                    gradient_positions[idx] = Some((pct / 100.0).clamp(0.0, 1.0));
                } else {
                    state.push_unsupported(
                        span,
                        "NitroUI `LinearGradientBackground.locations` accepts normalized percentage stops only.",
                    );
                }
            }
            StyleProperty::BackgroundImageNone => {
                gradient_kind = None;
            }
            // Shadows & rings
            StyleProperty::BoxShadow(css) => outer_shadow = Some(css.clone()),
            StyleProperty::ShadowColor(color) => {
                has_shadow_modifier = true;
                if color.is_initial() {
                    outer_shadow_color = None;
                } else if let Some(packed) = resolve_nitro_color_u32(color, theme) {
                    outer_shadow_color = Some(packed);
                } else {
                    state.push_unsupported(
                        span,
                        format!("Shadow colour `{color:?}` cannot be resolved to 0xRRGGBBAA."),
                    );
                }
            }
            StyleProperty::InsetShadow(css) => inset_shadow = Some(css.clone()),
            StyleProperty::InsetShadowColor(color) => {
                has_shadow_modifier = true;
                if color.is_initial() {
                    inset_shadow_color = None;
                } else if let Some(packed) = resolve_nitro_color_u32(color, theme) {
                    inset_shadow_color = Some(packed);
                } else {
                    state.push_unsupported(
                        span,
                        format!("Inset shadow colour `{color:?}` cannot be resolved to 0xRRGGBBAA."),
                    );
                }
            }
            StyleProperty::RingWidth(len) => match length_px(len, theme) {
                Some(px) => ring_width = Some(px),
                None => state.push_unsupported(span, "Non-pixel ring width is unsupported on NitroUI."),
            },
            StyleProperty::RingColor(color) => {
                has_shadow_modifier = true;
                if color.is_initial() {
                    ring_color = None;
                } else if let Some(packed) = resolve_nitro_color_u32(color, theme) {
                    ring_color = Some(packed);
                } else {
                    state.push_unsupported(span, format!("Ring colour `{color:?}` cannot be resolved to 0xRRGGBBAA."));
                }
            }
            StyleProperty::RingInset => {
                has_shadow_modifier = true;
                ring_inset = true;
            }
            StyleProperty::InsetRingWidth(len) => match length_px(len, theme) {
                Some(px) => inset_ring_width = Some(px),
                None => state.push_unsupported(span, "Non-pixel inset ring width is unsupported on NitroUI."),
            },
            StyleProperty::InsetRingColor(color) => {
                has_shadow_modifier = true;
                if color.is_initial() {
                    inset_ring_color = None;
                } else if let Some(packed) = resolve_nitro_color_u32(color, theme) {
                    inset_ring_color = Some(packed);
                } else {
                    state.push_unsupported(span, format!("Inset ring colour `{color:?}` cannot be resolved to 0xRRGGBBAA."));
                }
            }
            // Flat transforms
            StyleProperty::TranslateX(dim) => match dimension_px(dim, theme) {
                Some(px) => translate_x = Some(px),
                None => state.push_unsupported(span, "`translate-x` must resolve to points (no `%`) in nitro-ui-renderer@0.8.0."),
            },
            StyleProperty::TranslateY(dim) => match dimension_px(dim, theme) {
                Some(px) => translate_y = Some(px),
                None => state.push_unsupported(span, "`translate-y` must resolve to points (no `%`) in nitro-ui-renderer@0.8.0."),
            },
            StyleProperty::TranslateZ(dim) => match dimension_px(dim, theme) {
                Some(px) => translate_z = Some(px),
                None => state.push_unsupported(span, "`translate-z` must resolve to points in nitro-ui-renderer@0.8.0."),
            },
            StyleProperty::Translate(dims) => {
                if let Some(d0) = dims.first() {
                    match dimension_px(d0, theme) {
                        Some(px) => translate_x = Some(px),
                        None => state.push_unsupported(span, "`translate` X must resolve to points in nitro-ui-renderer@0.8.0."),
                    }
                }
                if let Some(d1) = dims.get(1) {
                    match dimension_px(d1, theme) {
                        Some(px) => translate_y = Some(px),
                        None => state.push_unsupported(span, "`translate` Y must resolve to points in nitro-ui-renderer@0.8.0."),
                    }
                }
            }
            StyleProperty::TranslateNone => {
                translate_x = Some(0.0);
                translate_y = Some(0.0);
                translate_z = Some(0.0);
            }
            StyleProperty::ScaleX(s) => match s.ratio() {
                Some(r) => scale_x = Some(r),
                None => state.push_unsupported(span, "`scale-x` must resolve to a numeric ratio in nitro-ui-renderer@0.8.0."),
            },
            StyleProperty::ScaleY(s) => match s.ratio() {
                Some(r) => scale_y = Some(r),
                None => state.push_unsupported(span, "`scale-y` must resolve to a numeric ratio in nitro-ui-renderer@0.8.0."),
            },
            StyleProperty::ScaleZ(s) => match s.ratio() {
                Some(r) => scale_z = Some(r),
                None => state.push_unsupported(span, "`scale-z` must resolve to a numeric ratio in nitro-ui-renderer@0.8.0."),
            },
            StyleProperty::Scale3d => explicit_scale_3d = true,
            StyleProperty::Scale(values) => {
                let ratios: Vec<Option<f64>> = values.iter().map(|s| s.ratio()).collect();
                if ratios.iter().any(Option::is_none) {
                    state.push_unsupported(span, "`scale` must resolve to numeric ratios in nitro-ui-renderer@0.8.0.");
                } else {
                    match ratios.as_slice() {
                        [Some(s)] => {
                            scale_x = Some(*s);
                            scale_y = Some(*s);
                        }
                        [Some(x), Some(y)] => {
                            scale_x = Some(*x);
                            scale_y = Some(*y);
                        }
                        [Some(x), Some(y), Some(z)] => {
                            scale_x = Some(*x);
                            scale_y = Some(*y);
                            scale_z = Some(*z);
                            explicit_scale_3d = true;
                        }
                        _ => {}
                    }
                }
            }
            StyleProperty::ScaleNone => {
                scale_x = Some(1.0);
                scale_y = Some(1.0);
                scale_z = Some(1.0);
            }
            StyleProperty::Rotate(angle) | StyleProperty::RotateZ(angle) => match angle.degrees() {
                Some(deg) => rotate_deg = Some(deg),
                None => state.push_unsupported(span, "`rotate` must resolve to numeric degrees in nitro-ui-renderer@0.8.0."),
            },
            StyleProperty::RotateNone => rotate_deg = Some(0.0),
            StyleProperty::TransformNone => {
                translate_x = Some(0.0);
                translate_y = Some(0.0);
                scale_x = Some(1.0);
                scale_y = Some(1.0);
                rotate_deg = Some(0.0);
            }
            StyleProperty::TransformEmpty | StyleProperty::TransformGpu => {}
            StyleProperty::Transform(fns) => {
                for func in fns {
                    match func {
                        TransformFunction::TranslateX(d) => match dimension_px(d, theme) {
                            Some(px) => translate_x = Some(px),
                            None => state.push_unsupported(span, "`translateX` must resolve to points in nitro-ui-renderer@0.8.0."),
                        },
                        TransformFunction::TranslateY(d) => match dimension_px(d, theme) {
                            Some(px) => translate_y = Some(px),
                            None => state.push_unsupported(span, "`translateY` must resolve to points in nitro-ui-renderer@0.8.0."),
                        },
                        TransformFunction::Scale(s) => {
                            scale_x = Some(*s);
                            scale_y = Some(*s);
                        }
                        TransformFunction::ScaleX(s) => scale_x = Some(*s),
                        TransformFunction::ScaleY(s) => scale_y = Some(*s),
                        TransformFunction::Rotate(a) | TransformFunction::RotateZ(a) => match a.degrees() {
                            Some(deg) => rotate_deg = Some(deg),
                            None => state.push_unsupported(span, "`rotate` must resolve to numeric degrees in nitro-ui-renderer@0.8.0."),
                        },
                        other => state.push_unsupported(
                            span,
                            format!("Transform function `{other:?}` is not supported by nitro-ui-renderer@0.8.0."),
                        ),
                    }
                }
            }
            // Text top-level props channel (`<Text color fontSize fontWeight lineHeight textAlign numberOfLines ellipsizeMode />`)
            StyleProperty::TextColor(color) => {
                if host != HostKind::Text {
                    state.push_unsupported(
                        span,
                        "`text-<color>` belongs on `<Text>` in nitro-ui-renderer@0.8.0 (`View` does not inherit text props).",
                    );
                } else if let Some(packed) = resolve_nitro_color_u32(color, theme) {
                    ChannelProps::set(&mut out.text_props, "color", format_hex_u32(packed));
                } else {
                    state.push_unsupported(
                        span,
                        format!("Text colour `{color:?}` cannot be resolved to 0xRRGGBBAA for nitro-ui-renderer@0.8.0."),
                    );
                }
            }
            StyleProperty::FontSize(len) => {
                if host != HostKind::Text {
                    state.push_unsupported(
                        span,
                        "`text-<size>` belongs on `<Text>` in nitro-ui-renderer@0.8.0.",
                    );
                } else if let Some(px) = length_px(len, theme) {
                    ChannelProps::set(&mut out.text_props, "fontSize", format_num(px));
                } else {
                    state.push_unsupported(span, "Non-pixel `font-size` is unsupported on nitro-ui-renderer@0.8.0.");
                }
            }
            StyleProperty::FontWeight(weight) => {
                if host != HostKind::Text {
                    state.push_unsupported(
                        span,
                        "`font-<weight>` belongs on `<Text>` in nitro-ui-renderer@0.8.0.",
                    );
                } else {
                    match weight.native(theme) {
                        Some(400) => ChannelProps::set(&mut out.text_props, "fontWeight", "'regular'".into()),
                        Some(500) => ChannelProps::set(&mut out.text_props, "fontWeight", "'medium'".into()),
                        Some(600) => ChannelProps::set(&mut out.text_props, "fontWeight", "'semibold'".into()),
                        Some(700) => ChannelProps::set(&mut out.text_props, "fontWeight", "'bold'".into()),
                        other => state.push_unsupported(
                            span,
                            format!("`font-weight: {other:?}` is not in nitro-ui-renderer@0.8.0's `FontWeight` union (`'regular' | 'medium' | 'semibold' | 'bold'`)."),
                        ),
                    }
                }
            }
            StyleProperty::LineHeight(lh) => {
                if host != HostKind::Text {
                    state.push_unsupported(
                        span,
                        "`leading-*` belongs on `<Text>` in nitro-ui-renderer@0.8.0.",
                    );
                } else {
                    match lh {
                        LineHeight::Length(len) | LineHeight::FontDefault(len) => match length_px(len, theme) {
                            Some(px) => ChannelProps::set(&mut out.text_props, "lineHeight", format_num(px)),
                            None => state.push_unsupported(span, "Non-pixel `line-height` is unsupported on nitro-ui-renderer@0.8.0."),
                        },
                        LineHeight::Ratio(ratio) => match resolved_font_size {
                            Some(fs) => ChannelProps::set(&mut out.text_props, "lineHeight", format_num(fs * ratio)),
                            None => state.push_unsupported(
                                span,
                                "Unitless `leading-*` requires an explicit `text-<size>` on the same `<Text>` in nitro-ui-renderer@0.8.0.",
                            ),
                        },
                    }
                }
            }
            StyleProperty::LeadingRegister(_) => {}
            StyleProperty::TextAlign(align) => {
                if host != HostKind::Text {
                    state.push_unsupported(
                        span,
                        "`text-left/center/right/justify` belongs on `<Text>` in nitro-ui-renderer@0.8.0.",
                    );
                } else {
                    let val = match align {
                        TextAlign::Left | TextAlign::Css("start") => Some("'start'"),
                        TextAlign::Center => Some("'center'"),
                        TextAlign::Right | TextAlign::Css("end") => Some("'end'"),
                        TextAlign::Css("justify") => Some("'justify'"),
                        TextAlign::Css(_) => None,
                    };
                    match val {
                        Some(v) => ChannelProps::set(&mut out.text_props, "textAlign", v.to_string()),
                        None => state.push_unsupported(
                            span,
                            format!("`text-align: {align:?}` is not supported by nitro-ui-renderer@0.8.0."),
                        ),
                    }
                }
            }
            StyleProperty::LineClamp(clamp) => {
                if host != HostKind::Text {
                    state.push_unsupported(
                        span,
                        "`line-clamp-*` belongs on `<Text>` in nitro-ui-renderer@0.8.0.",
                    );
                } else {
                    match clamp {
                        None => ChannelProps::set(&mut out.text_props, "numberOfLines", "0".into()),
                        Some(c) => match c.lines() {
                            Some(n) => ChannelProps::set(&mut out.text_props, "numberOfLines", n.to_string()),
                            None => state.push_unsupported(span, "Arbitrary `line-clamp` is unsupported on nitro-ui-renderer@0.8.0."),
                        },
                    }
                }
            }
            StyleProperty::TextOverflow(to) => {
                if host != HostKind::Text {
                    state.push_unsupported(
                        span,
                        "`truncate`/`text-ellipsis`/`text-clip` belongs on `<Text>` in nitro-ui-renderer@0.8.0.",
                    );
                } else {
                    let val = match to {
                        TextOverflow::Ellipsis => "'tail'",
                        TextOverflow::Clip => "'clip'",
                    };
                    ChannelProps::set(&mut out.text_props, "ellipsizeMode", val.to_string());
                }
            }
            StyleProperty::WhiteSpace(WhiteSpace::NoWrap) if host == HostKind::Text => {
                ChannelProps::set(&mut out.text_props, "numberOfLines", "1".into());
            }
            StyleProperty::WhiteSpace(WhiteSpace::Normal) if host == HostKind::Text => {
                ChannelProps::set(&mut out.text_props, "numberOfLines", "0".into());
            }
            // Image object-fit -> resizeMode
            StyleProperty::ObjectFit(mode) if host == HostKind::Image => {
                match *mode {
                    "cover" => out.image_resize_mode = Some("cover"),
                    "contain" => out.image_resize_mode = Some("contain"),
                    "none" => out.image_resize_mode = Some("center"),
                    "fill" => out.image_resize_mode = Some("stretch"),
                    other => state.push_unsupported(
                        span,
                        format!("`object-{other}` has no NitroUI `<Image resizeMode>` equivalent."),
                    ),
                }
            }
            // Keyword utilities that map directly to NitroUI `LayoutStyleProps`
            StyleProperty::Keyword("flex-wrap", val) => match *val {
                "nowrap" | "wrap" | "wrap-reverse" => {
                    ChannelProps::set(&mut out.layout, "flexWrap", js_string(val));
                }
                other => state.push_unsupported(
                    span,
                    format!("`flex-wrap: {other}` is not supported by nitro-ui-renderer@0.8.0."),
                ),
            },
            // Explicit refusals for all remaining IR properties (ZERO silent drops!)
            other => {
                state.push_unsupported(
                    span,
                    format!("`{}` is not supported by nitro-ui-renderer@0.8.0.", describe_property(other)),
                );
            }
        }
    }

    // Refuse any asymmetric/unpaired logical inline-axis spacing/insets (`ps-*`, `pe-*`, `ms-*`, `me-*`, `start-*`, `end-*`).
    refuse_unpaired_inline(&margin_inline_pair, "margin-inline-start/end", span, state);
    refuse_unpaired_inline(
        &padding_inline_pair,
        "padding-inline-start/end",
        span,
        state,
    );
    refuse_unpaired_inline(&inset_inline_pair, "inset-inline-start/end", span, state);

    // Finalize uniform borderWidth -> layout.borderWidth
    finalize_border_widths(&border_widths, span, state, &mut out);
    // Finalize uniform borderColor -> style.borderColor
    finalize_border_colors(uniform_border_color, &border_colors, span, state, &mut out);
    // Finalize cornerRadius + maskedCorners -> style
    finalize_corner_radii(uniform_radius, &corner_radii, span, state, &mut out);
    // Finalize native LinearGradientBackground -> style.background
    finalize_gradient(
        gradient_kind.as_ref(),
        &gradient_stops,
        &gradient_positions,
        has_gradient_stop_prop,
        host,
        span,
        state,
        &mut out,
    );
    // Finalize native boxShadow[] -> style.boxShadow
    finalize_shadows(
        outer_shadow.as_deref(),
        outer_shadow_color,
        inset_shadow.as_deref(),
        inset_shadow_color,
        ring_width,
        ring_color,
        ring_inset,
        inset_ring_width,
        inset_ring_color,
        has_shadow_modifier,
        host,
        span,
        state,
        &mut out,
    );
    // Finalize flat transforms -> style
    if let Some(x) = translate_x {
        ChannelProps::set(&mut out.style, "translateX", format_num(x));
    }
    if let Some(y) = translate_y {
        ChannelProps::set(&mut out.style, "translateY", format_num(y));
    }
    if let Some(z) = translate_z {
        ChannelProps::set(&mut out.style, "translateZ", format_num(z));
    }
    match (scale_x, scale_y, scale_z, explicit_scale_3d) {
        (None, None, None, true) => {
            state.push_unsupported(
                span,
                "`scale-3d` without `scale-*` axes has no standalone transform target on nitro-ui-renderer@0.8.0.",
            );
        }
        (Some(x), Some(y), None, false) if (x - y).abs() < 1e-9 => {
            ChannelProps::set(&mut out.style, "scale", format_num(x));
        }
        (Some(x), Some(y), Some(z), false) if (x - y).abs() < 1e-9 && (y - z).abs() < 1e-9 => {
            ChannelProps::set(&mut out.style, "scale", format_num(x));
        }
        _ => {
            if let Some(x) = scale_x {
                ChannelProps::set(&mut out.style, "scaleX", format_num(x));
            }
            if let Some(y) = scale_y {
                ChannelProps::set(&mut out.style, "scaleY", format_num(y));
            }
            // 0.7.0 removed `scaleZ`. A flat view shows no z scale without
            // perspective, but the author asked for one, so say it is dropped.
            if scale_z.is_some_and(|z| (z - 1.0).abs() >= 1e-9) {
                state.push_unsupported(
                    span,
                    "`scale-z` has no target on nitro-ui-renderer@0.8.0 (`scaleZ` was removed in 0.7.0).",
                );
            }
        }
    }
    if let Some(deg) = rotate_deg {
        ChannelProps::set(&mut out.style, "rotate", format_num(deg));
    }

    out
}

#[allow(clippy::too_many_arguments)]
fn record_inline_pair(
    slot: usize,
    dim: &Dimension,
    pair: &mut [Option<Dimension>; 2],
    keys: (&str, &str, &str),
    allow_auto: bool,
    theme: &Theme,
    span: SourceSpan,
    state: &mut LowerState,
    out: &mut ChannelProps,
) {
    pair[slot] = Some(dim.clone());
    if let [Some(start), Some(end)] = pair {
        if start == end {
            let resolved = start.clone();
            *pair = [None, None];
            set_layout_len(
                keys.0, keys.2, &resolved, allow_auto, theme, span, state, out,
            );
            set_layout_len(
                keys.1, keys.2, &resolved, allow_auto, theme, span, state, out,
            );
        }
    }
}

fn refuse_unpaired_inline(
    pair: &[Option<Dimension>; 2],
    css_name: &str,
    span: SourceSpan,
    state: &mut LowerState,
) {
    if pair[0].is_some() || pair[1].is_some() {
        state.push_unsupported(
            span,
            format!(
                "Directional logical `{css_name}` is not supported by nitro-ui-renderer@0.8.0 `LayoutStyleProps` (physical `left`/`right` and symmetric `px-*`/`mx-*`/`inset-x-*` only)."
            ),
        );
    }
}

#[allow(clippy::too_many_arguments)]
fn set_layout_len(
    nitro_key: &str,
    css_name: &str,
    dim: &Dimension,
    allow_auto: bool,
    theme: &Theme,
    span: SourceSpan,
    state: &mut LowerState,
    out: &mut ChannelProps,
) {
    match dim {
        Dimension::Length(len) => match length_px(len, theme) {
            Some(px) => ChannelProps::set(&mut out.layout, nitro_key, format_num(px)),
            None => state.push_unsupported(
                span,
                format!("`{css_name}` length cannot be resolved statically to points for nitro-ui-renderer@0.8.0."),
            ),
        },
        Dimension::Percent(pct) => {
            ChannelProps::set(&mut out.layout, nitro_key, format!("'{}%'", format_num(*pct)));
        }
        Dimension::Auto if allow_auto => {
            ChannelProps::set(&mut out.layout, nitro_key, "'auto'".to_string());
        }
        Dimension::Css(css) => {
            let from = hozo_ir::SafeAreaBindings {
                insets: "__hozoSafeArea",
                rtl: None,
                viewport: None,
            };
            if let Some(value) =
                hozo_ir::SafeAreaInset::parse(css).and_then(|inset| inset.js(&from, theme))
            {
                state.require_safe_area();
                ChannelProps::set(&mut out.layout, nitro_key, value);
            } else {
                state.push_unsupported(
                    span,
                    format!("`{css_name}: {css}` is not supported by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
                );
            }
        }
        other => {
            state.push_unsupported(
                span,
                format!("`{css_name}: {other:?}` is not accepted by nitro-ui-renderer@0.8.0 `LayoutStyleProps`."),
            );
        }
    }
}

fn record_border_width(
    side: usize,
    len: &Length,
    theme: &Theme,
    span: SourceSpan,
    state: &mut LowerState,
    sides: &mut [Option<f64>; 4],
) {
    match length_px(len, theme) {
        Some(px) => sides[side] = Some(px),
        None => state.push_unsupported(
            span,
            "Non-pixel border width is unsupported on nitro-ui-renderer@0.8.0.",
        ),
    }
}

fn finalize_border_widths(
    sides: &[Option<f64>; 4],
    span: SourceSpan,
    state: &mut LowerState,
    out: &mut ChannelProps,
) {
    if sides.iter().all(Option::is_none) {
        return;
    }
    if let [Some(t), Some(r), Some(b), Some(l)] = *sides {
        if (t - r).abs() < 1e-9 && (r - b).abs() < 1e-9 && (b - l).abs() < 1e-9 {
            ChannelProps::set(&mut out.layout, "borderWidth", format_num(t));
            return;
        }
    }
    state.push_unsupported(
        span,
        "Per-side border widths (`border-t-*`, `border-b-*`, etc.) are not supported by nitro-ui-renderer@0.8.0 (`layout.borderWidth` is uniform only).",
    );
}

fn record_border_color(
    side: usize,
    color: &Color,
    theme: &Theme,
    span: SourceSpan,
    state: &mut LowerState,
    sides: &mut [Option<u32>; 4],
) {
    match resolve_nitro_color_u32(color, theme) {
        Some(packed) => sides[side] = Some(packed),
        None => state.push_unsupported(
            span,
            format!("Border colour `{color:?}` cannot be resolved to 0xRRGGBBAA."),
        ),
    }
}

fn finalize_border_colors(
    uniform: Option<u32>,
    sides: &[Option<u32>; 4],
    span: SourceSpan,
    state: &mut LowerState,
    out: &mut ChannelProps,
) {
    if sides.iter().all(Option::is_none) {
        if let Some(c) = uniform {
            ChannelProps::set(&mut out.style, "borderColor", format_hex_u32(c));
        }
        return;
    }
    if let [Some(t), Some(r), Some(b), Some(l)] = *sides {
        if t == r && r == b && b == l {
            ChannelProps::set(&mut out.style, "borderColor", format_hex_u32(t));
            return;
        }
    }
    state.push_unsupported(
        span,
        "Per-side border colours are not supported by nitro-ui-renderer@0.8.0 (`style.borderColor` is uniform only).",
    );
}

fn record_corner_radius(
    corner: usize,
    radius: &Radius,
    theme: &Theme,
    span: SourceSpan,
    state: &mut LowerState,
    corners: &mut [Option<f64>; 4],
    uniform: &mut Option<f64>,
) {
    *uniform = None;
    match resolve_radius_px(radius, theme) {
        Some(px) => corners[corner] = Some(px),
        None => state.push_unsupported(
            span,
            format!("Corner radius `{radius:?}` cannot be lowered to numeric `cornerRadius` in nitro-ui-renderer@0.8.0."),
        ),
    }
}

fn finalize_corner_radii(
    uniform: Option<f64>,
    corners: &[Option<f64>; 4],
    span: SourceSpan,
    state: &mut LowerState,
    out: &mut ChannelProps,
) {
    const NAMES: [&str; 4] = ["'topLeft'", "'topRight'", "'bottomRight'", "'bottomLeft'"];
    if let Some(r) = uniform {
        ChannelProps::set(&mut out.style, "cornerRadius", format_num(r));
        return;
    }
    let active: Vec<(usize, f64)> = corners
        .iter()
        .enumerate()
        .filter_map(|(i, v)| v.map(|r| (i, r)))
        .collect();
    if active.is_empty() {
        return;
    }
    let first = active[0].1;
    let all_equal = active.iter().all(|(_, r)| (*r - first).abs() < 1e-9);
    if !all_equal {
        state.push_unsupported(
            span,
            "Distinct per-corner radii are not supported by nitro-ui-renderer@0.8.0 (`cornerRadius` is scalar with `maskedCorners`).",
        );
        return;
    }
    ChannelProps::set(&mut out.style, "cornerRadius", format_num(first));
    if active.len() < 4 {
        let mask: Vec<&str> = active.iter().map(|(i, _)| NAMES[*i]).collect();
        ChannelProps::set(
            &mut out.style,
            "maskedCorners",
            format!("[{}]", mask.join(", ")),
        );
    }
}

#[allow(clippy::too_many_arguments)]
fn finalize_gradient(
    kind: Option<&(GradientKind, String)>,
    stops: &[Option<u32>; 3],
    positions: &[Option<f64>; 3],
    has_stop_prop: bool,
    host: HostKind,
    span: SourceSpan,
    state: &mut LowerState,
    out: &mut ChannelProps,
) {
    let Some((gkind, prelude)) = kind else {
        if has_stop_prop {
            state.push_unsupported(
                span,
                "Gradient stops (`from-*`/`via-*`/`to-*`) without `bg-linear-*` cannot emit a NitroUI `LinearGradientBackground`.",
            );
        }
        return;
    };
    if !matches!(host, HostKind::View | HostKind::PressableView) {
        state.push_unsupported(
            span,
            "`LinearGradientBackground` is supported on `<View>` only in nitro-ui-renderer@0.8.0.",
        );
        return;
    }
    if *gkind != GradientKind::Linear {
        state.push_unsupported(
            span,
            format!("`{}` gradients are not supported by nitro-ui-renderer@0.8.0 (linear gradients only).", gkind.css()),
        );
        return;
    }
    let mut colors: Vec<u32> = Vec::new();
    let mut locs: Vec<Option<f64>> = Vec::new();
    if let Some(c) = stops[0] {
        colors.push(c);
        locs.push(positions[0]);
    }
    if let Some(c) = stops[1] {
        colors.push(c);
        locs.push(positions[1]);
    }
    if let Some(c) = stops[2] {
        colors.push(c);
        locs.push(positions[2]);
    } else if !colors.is_empty() {
        // Tailwind defaults missing `to` stop to transparent.
        colors.push(0x0000_0000);
        locs.push(positions[2]);
    }
    if colors.len() < 2 {
        state.push_unsupported(
            span,
            "NitroUI `LinearGradientBackground` requires at least two resolved colour stops (`from-*` / `to-*`).",
        );
        return;
    }
    let ((sx, sy), (ex, ey)) = parse_linear_gradient_points(prelude);
    let color_list = colors
        .iter()
        .map(|c| format_hex_u32(*c))
        .collect::<Vec<_>>()
        .join(", ");
    let mut fields = vec![
        "type: 'linear-gradient'".to_string(),
        format!("colors: [{color_list}]"),
    ];
    if locs.iter().any(Option::is_some) {
        let n = locs.len();
        let resolved_locs: Vec<String> = locs
            .iter()
            .enumerate()
            .map(|(i, p)| {
                let v = p.unwrap_or_else(|| {
                    if n <= 1 {
                        0.0
                    } else {
                        i as f64 / (n - 1) as f64
                    }
                });
                format_num(v)
            })
            .collect();
        fields.push(format!("locations: [{}]", resolved_locs.join(", ")));
    }
    fields.push(format!(
        "start: {{ x: {}, y: {} }}",
        format_num(sx),
        format_num(sy)
    ));
    fields.push(format!(
        "end: {{ x: {}, y: {} }}",
        format_num(ex),
        format_num(ey)
    ));
    ChannelProps::set(
        &mut out.style,
        "background",
        format!("{{ {} }}", fields.join(", ")),
    );
}

#[allow(clippy::too_many_arguments)]
fn finalize_shadows(
    outer_shadow: Option<&str>,
    outer_color: Option<u32>,
    inset_shadow: Option<&str>,
    inset_color: Option<u32>,
    ring_width: Option<f64>,
    ring_color: Option<u32>,
    ring_inset: bool,
    inset_ring_width: Option<f64>,
    inset_ring_color: Option<u32>,
    has_shadow_modifier: bool,
    host: HostKind,
    span: SourceSpan,
    state: &mut LowerState,
    out: &mut ChannelProps,
) {
    let any = outer_shadow.is_some()
        || inset_shadow.is_some()
        || ring_width.is_some()
        || inset_ring_width.is_some();
    if !any {
        if has_shadow_modifier
            || outer_color.is_some()
            || inset_color.is_some()
            || ring_color.is_some()
            || inset_ring_color.is_some()
            || ring_inset
        {
            // Colour/inset modifiers alone without a shadow or ring width paint nothing;
            // report explicitly so they are never silently dropped.
            state.push_unsupported(
                span,
                "Shadow or ring colour modifier without a matching shadow/ring width has no standalone target on nitro-ui-renderer@0.8.0.",
            );
        }
        return;
    }
    if !matches!(host, HostKind::View | HostKind::PressableView) {
        state.push_unsupported(
            span,
            "`boxShadow` is supported on `<View>` (`ContainerView`) only in nitro-ui-renderer@0.8.0.",
        );
        return;
    }
    let mut items: Vec<String> = Vec::new();
    if let Some(raw) = outer_shadow {
        if raw != "none" {
            if let Some(resolved) = hozo_ir::resolve_native_box_shadow(raw) {
                if !parse_shadow_list_to_nitro(&resolved, outer_color, false, &mut items) {
                    state.push_unsupported(
                        span,
                        format!("Box shadow `{raw}` cannot be converted to NitroUI `BoxShadow[]`."),
                    );
                    return;
                }
            } else {
                state.push_unsupported(
                    span,
                    format!("Box shadow `{raw}` cannot be resolved statically for NitroUI."),
                );
                return;
            }
        }
    }
    if let Some(raw) = inset_shadow {
        if raw != "none" {
            if let Some(resolved) = hozo_ir::resolve_native_box_shadow(raw) {
                if !parse_shadow_list_to_nitro(&resolved, inset_color, true, &mut items) {
                    state.push_unsupported(
                        span,
                        format!(
                            "Inset shadow `{raw}` cannot be converted to NitroUI `BoxShadow[]`."
                        ),
                    );
                    return;
                }
            } else {
                state.push_unsupported(
                    span,
                    format!("Inset shadow `{raw}` cannot be resolved statically for NitroUI."),
                );
                return;
            }
        }
    }
    if let Some(w) = ring_width {
        if w > 0.0 {
            let color = ring_color.unwrap_or(0x3b82_f680);
            items.push(format!(
                "{{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: {}, color: {}, inset: {ring_inset} }}",
                format_num(w),
                format_hex_u32(color)
            ));
        }
    }
    if let Some(w) = inset_ring_width {
        if w > 0.0 {
            let color = inset_ring_color.unwrap_or(0x3b82_f680);
            items.push(format!(
                "{{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: {}, color: {}, inset: true }}",
                format_num(w),
                format_hex_u32(color)
            ));
        }
    }
    ChannelProps::set(
        &mut out.style,
        "boxShadow",
        format!("[{}]", items.join(", ")),
    );
}

fn parse_shadow_list_to_nitro(
    css: &str,
    override_color: Option<u32>,
    force_inset: bool,
    out: &mut Vec<String>,
) -> bool {
    for layer in split_shadow_layers(css) {
        let trimmed = layer.trim();
        if trimmed.is_empty() {
            continue;
        }
        let tokens = split_ws_balanced(trimmed);
        let mut inset = force_inset;
        let mut nums: Vec<f64> = Vec::new();
        let mut color: Option<u32> = None;
        for tok in tokens {
            if tok.eq_ignore_ascii_case("inset") {
                inset = true;
            } else if let Some(px) = parse_css_px_token(tok) {
                nums.push(px);
            } else if let Some(packed) = parse_css_color_to_u32(tok) {
                color = Some(packed);
            } else {
                return false;
            }
        }
        let (ox, oy, blur, spread) = match nums.as_slice() {
            [x, y] => (*x, *y, 0.0, 0.0),
            [x, y, b] => (*x, *y, *b, 0.0),
            [x, y, b, s] => (*x, *y, *b, *s),
            _ => return false,
        };
        let final_color = override_color.or(color).unwrap_or(0x0000_00ff);
        out.push(format!(
            "{{ offsetX: {}, offsetY: {}, blurRadius: {}, spreadDistance: {}, color: {}, inset: {inset} }}",
            format_num(ox),
            format_num(oy),
            format_num(blur),
            format_num(spread),
            format_hex_u32(final_color)
        ));
    }
    true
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
            ')' => {
                depth = depth.saturating_sub(1);
            }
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

fn parse_css_px_token(tok: &str) -> Option<f64> {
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

fn parse_linear_gradient_points(prelude: &str) -> ((f64, f64), (f64, f64)) {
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

/// Resolves a Hozo IR `Color` directly to NitroUI's packed 32-bit `0xRRGGBBAA` integer.
pub fn resolve_nitro_color_u32(color: &Color, theme: &Theme) -> Option<u32> {
    match color {
        Color::Keyword("transparent") => Some(0x0000_0000),
        Color::Keyword(_) => None,
        Color::Css(text) => parse_css_color_to_u32(text),
        Color::CssAlpha(text, scaled) => {
            let base = parse_css_color_to_u32(text)?;
            let a = (Color::alpha_fraction(*scaled).clamp(0.0, 1.0) * 255.0).round() as u32;
            Some((base & 0xffff_ff00) | (a & 0xff))
        }
        Color::Token(token) => {
            let (base, alpha) = hozo_ir::split_color_alpha(token);
            if base == "transparent" {
                return Some(0x0000_0000);
            }
            if matches!(base, "current" | "inherit") {
                return None;
            }
            let resolved = theme.color(base)?;
            let (r, g, b, own) = hozo_ir::hex_rgba_channels(&resolved.hex)?;
            let a = (own * alpha.unwrap_or(1.0).clamp(0.0, 1.0) * 255.0).round() as u8;
            Some(pack_rgba(r, g, b, a))
        }
    }
}

fn pack_rgba(r: u8, g: u8, b: u8, a: u8) -> u32 {
    ((r as u32) << 24) | ((g as u32) << 16) | ((b as u32) << 8) | (a as u32)
}

fn parse_css_color_to_u32(raw: &str) -> Option<u32> {
    let trimmed = raw.trim();
    if trimmed.eq_ignore_ascii_case("transparent") {
        return Some(0x0000_0000);
    }
    if trimmed.eq_ignore_ascii_case("black") {
        return Some(0x0000_00ff);
    }
    if trimmed.eq_ignore_ascii_case("white") {
        return Some(0xffff_ffff);
    }
    if let Some(hex) = trimmed.strip_prefix('#') {
        return match hex.len() {
            3 => {
                let (r, g, b) = hozo_ir::hex_rgb_channels(trimmed)?;
                Some(pack_rgba(r, g, b, 0xff))
            }
            4 => {
                let r = u8::from_str_radix(&hex[0..1], 16).ok()? * 17;
                let g = u8::from_str_radix(&hex[1..2], 16).ok()? * 17;
                let b = u8::from_str_radix(&hex[2..3], 16).ok()? * 17;
                let a = u8::from_str_radix(&hex[3..4], 16).ok()? * 17;
                Some(pack_rgba(r, g, b, a))
            }
            6 => {
                let (r, g, b) = hozo_ir::hex_rgb_channels(trimmed)?;
                Some(pack_rgba(r, g, b, 0xff))
            }
            8 => u32::from_str_radix(hex, 16).ok(),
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

fn parse_rgb_args(inner: &str) -> Option<u32> {
    let trimmed = inner.trim();
    if trimmed.contains(',') {
        let parts: Vec<&str> = trimmed.split(',').map(str::trim).collect();
        let (r, g, b, a) = match parts.as_slice() {
            [r, g, b] => (parse_byte(r)?, parse_byte(g)?, parse_byte(b)?, 0xff),
            [r, g, b, a] => (
                parse_byte(r)?,
                parse_byte(g)?,
                parse_byte(b)?,
                parse_alpha_byte(a)?,
            ),
            _ => return None,
        };
        return Some(pack_rgba(r, g, b, a));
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
    Some(pack_rgba(
        parse_byte(parts[0])?,
        parse_byte(parts[1])?,
        parse_byte(parts[2])?,
        a,
    ))
}

fn parse_byte(s: &str) -> Option<u8> {
    let v = s.trim().parse::<f64>().ok()?;
    if !v.is_finite() {
        return None;
    }
    Some(v.clamp(0.0, 255.0).round() as u8)
}

fn parse_alpha_byte(s: &str) -> Option<u8> {
    let t = s.trim();
    let frac = if let Some(pct) = t.strip_suffix('%') {
        pct.trim().parse::<f64>().ok()? / 100.0
    } else {
        t.parse::<f64>().ok()?
    };
    if !frac.is_finite() {
        return None;
    }
    Some((frac.clamp(0.0, 1.0) * 255.0).round() as u8)
}

fn format_hex_u32(value: u32) -> String {
    format!("0x{value:08x}")
}

fn length_px(len: &Length, theme: &Theme) -> Option<f64> {
    if len.unresolved_unit().is_some() || len.css_expression().is_some() {
        return None;
    }
    let px = len.px(theme);
    px.is_finite().then_some(px)
}

fn dimension_px(dim: &Dimension, theme: &Theme) -> Option<f64> {
    match dim {
        Dimension::Length(len) => length_px(len, theme),
        _ => None,
    }
}

fn resolve_radius_px(radius: &Radius, theme: &Theme) -> Option<f64> {
    match radius {
        Radius::Length(len) => length_px(len, theme).filter(|px| *px >= 0.0),
        Radius::Scale { name, fallback_px } => {
            let px = theme.radius(name).unwrap_or(*fallback_px);
            (px.is_finite() && px >= 0.0).then_some(px)
        }
        Radius::Theme(name) => theme.radius(name).filter(|px| px.is_finite() && *px >= 0.0),
        Radius::Full => Some(9999.0),
        Radius::Percent(_) => None,
    }
}

fn parse_aspect_ratio(raw: &str) -> Option<f64> {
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

fn format_num(value: f64) -> String {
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

fn describe_property(prop: &StyleProperty) -> String {
    match prop {
        StyleProperty::Keyword(k, v) => format!("{k}: {v}"),
        StyleProperty::Arbitrary(k, v) | StyleProperty::WebOnly(k, v) => format!("{k}: {v}"),
        other => format!("{other:?}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Most tests read the accessibility lowering, so they ask for it.
    fn compile(src: &str) -> NitroUiLowerOutput {
        compile_with(src, NitroAccessibility::Proposed)
    }

    fn compile_with(src: &str, accessibility: NitroAccessibility) -> NitroUiLowerOutput {
        let parsed = hozo_parser::parse_tsx(src);
        assert!(
            !parsed.roots.is_empty(),
            "expected at least one lowered root for: {src}"
        );
        lower_nitro_ui(
            &parsed.roots[0].node,
            src,
            &Theme::default(),
            NitroUiOptions { accessibility },
        )
    }

    #[test]
    fn splits_layout_style_and_text_channels_with_packed_hex_colors() {
        let src = r#"
import { View, Text } from '@hozo/core'
export function Card() {
  return (
    <View className="flex-1 p-4 gap-3 bg-blue-600 rounded-xl border border-slate-300 opacity-90">
      <Text className="text-white text-lg font-bold text-center">Hello</Text>
    </View>
  )
}
"#;
        let out = compile(src);
        assert!(
            out.diagnostics.is_empty(),
            "unexpected diagnostics: {:?}",
            out.diagnostics
        );
        assert!(out.nitro_imports.contains(&"View"));
        assert!(out.nitro_imports.contains(&"Text"));
        assert!(out.jsx.contains("layout={{ flex: 1, paddingTop: 16"));
        assert!(out.jsx.contains("borderWidth: 1"));
        assert!(out.jsx.contains("background: 0x155dfcff"));
        assert!(out.jsx.contains("cornerRadius: 12"));
        assert!(out.jsx.contains("borderColor: 0xcad5e2ff"));
        assert!(out.jsx.contains("color={0xffffffff}"));
        assert!(out.jsx.contains("fontSize={18}"));
        assert!(out.jsx.contains("fontWeight={'bold'}"));
        assert!(out.jsx.contains("textAlign={'center'}"));
    }

    #[test]
    fn a_text_that_is_always_one_line_uses_the_core_text_renderer() {
        let one = |class: &str| {
            compile(&format!(
                "import {{ Text }} from '@hozo/core'\nexport function T() {{\n  return <Text className=\"{class}\">x</Text>\n}}\n"
            ))
            .jsx
        };
        for class in ["truncate", "line-clamp-1", "whitespace-nowrap"] {
            assert!(one(class).contains("iosRenderer=\"core-text\""), "{class}");
        }
        // The renderer is fixed at mount, so a line limit that can change,
        // or one above 1, keeps the default.
        for class in [
            "line-clamp-2",
            "truncate dark:line-clamp-2",
            "dark:truncate",
            "text-lg",
        ] {
            assert!(!one(class).contains("iosRenderer"), "{class}");
        }
    }

    #[test]
    fn lowers_linear_gradient_box_shadow_masked_corners_and_flat_transforms() {
        let src = r#"
import { View } from '@hozo/core'
export function Hero() {
  return (
    <View className="bg-linear-to-r from-blue-500 to-emerald-500 rounded-t-2xl shadow-md translate-x-4 rotate-12 scale-110" />
  )
}
"#;
        let out = compile(src);
        assert!(
            out.diagnostics.is_empty(),
            "unexpected diagnostics: {:?}",
            out.diagnostics
        );
        assert!(out.jsx.contains("type: 'linear-gradient'"));
        assert!(out.jsx.contains("colors: [0x2b7fffff, 0x00bc7dff]"));
        assert!(out.jsx.contains("maskedCorners: ['topLeft', 'topRight']"));
        assert!(out.jsx.contains("boxShadow: ["));
        assert!(out.jsx.contains("translateX: 16"));
        assert!(out.jsx.contains("rotate: 12"));
        assert!(out.jsx.contains("scale: 1.1"));
    }

    #[test]
    fn wires_dark_mode_safe_area_tap_recognizer_and_accessibility() {
        let src = r#"
import { Button, Text } from '@hozo/core'
export function Save({ onSave, busy }: { onSave: () => void; busy: boolean }) {
  return (
    <Button
      onPress={onSave}
      disabled={busy}
      accessibilityLabel="Save note"
      className="pt-[env(safe-area-inset-top)] bg-blue-600 dark:bg-blue-400 disabled:opacity-50"
    >
      <Text className="text-white dark:text-black">Save</Text>
    </Button>
  )
}
"#;
        let out = compile(src);
        assert!(out.prelude.iter().any(|p| p.contains("useColorScheme()")));
        assert!(out
            .prelude
            .iter()
            .any(|p| p.contains("useSafeAreaInsets()")));
        assert!(out
            .prelude
            .iter()
            .any(|p| p.contains("new TapGestureRecognizer()")));
        assert!(out.jsx.contains("gestureRecognizers={[__hozoTap0]}"));
        assert!(out.jsx.contains("isUserInteractionEnabled={!(busy)}"));
        assert!(out.jsx.contains("__hozoSafeArea.top"));
        assert!(out.jsx.contains("__hozoColorScheme === 'dark'"));
        assert!(out
            .jsx
            .contains("role=\"button\" accessible aria-label={\"Save note\"}"));
        assert!(out.jsx.contains("aria-disabled={busy}"), "{}", out.jsx);
        assert!(out.diagnostics.is_empty(), "{:?}", out.diagnostics);
    }

    #[test]
    fn puts_a_scroll_views_children_in_one_scroll_view_content() {
        let out = compile(
            r#"
import { ScrollView, Text, View } from '@hozo/core'
export function Notes() {
  return (
    <ScrollView className="flex-1">
      <View className="p-4"><Text>One</Text></View>
      <Text>Two</Text>
    </ScrollView>
  )
}
"#,
        );
        assert!(
            out.jsx
                .starts_with("<ScrollView layout={{ flex: 1 }}><ScrollViewContent><View")
                && out.jsx.ends_with("</ScrollViewContent></ScrollView>"),
            "{}",
            out.jsx
        );
        assert!(out.nitro_imports.contains(&"ScrollViewContent"));
    }

    #[test]
    fn image_rejects_only_proven_scalar_literals() {
        let image = |value: &str| {
            compile(&format!(
                "import {{ Image }} from '@hozo/core'\nexport function Cover() {{ return <Image src={value} className=\"object-cover\" /> }}"
            ))
        };
        for value in [
            r#""https://example.com/a.png""#,
            "{'a.png'}",
            "{`a.png`}",
            "{('a.png' as const)}",
            "{42}",
            "{false}",
            "{null}",
            "{1n}",
        ] {
            let out = image(value);
            assert!(!out.jsx.contains("image="), "{value}: {}", out.jsx);
            assert!(out.jsx.contains("resizeMode={'cover'}"));
            assert!(
                out.diagnostics
                    .iter()
                    .any(|d| d.severity == Severity::Error && d.message.contains("ImageLoader")),
                "{value}"
            );
        }
        for expr in [
            "asset",
            "load()",
            "ready ? first : second",
            "`x${getId()}`",
            "{ sfSymbol: 'star' }",
        ] {
            let out = image(&format!("{{{expr}}}"));
            assert!(
                out.jsx.contains(&format!("image={{{expr}}}")),
                "{}",
                out.jsx
            );
            assert!(!out
                .diagnostics
                .iter()
                .any(|d| d.message.contains("ImageLoader")));
        }
    }

    #[test]
    fn an_image_crops_to_its_own_box() {
        let src = r#"
import { Image } from '@hozo/core'
export function Cover({ src }: { src: string }) {
  return <Image src={src} className="w-full aspect-video object-cover" />
}
"#;
        let out = compile(src);
        assert!(
            out.jsx
                .contains("layout={{ width: '100%', aspectRatio: 1.7778, overflow: 'hidden' }}"),
            "{}",
            out.jsx
        );
        let shown = compile(&src.replace("object-cover", "object-cover overflow-visible"));
        assert!(!shown.jsx.contains("'hidden'"), "{}", shown.jsx);
    }

    #[test]
    fn by_default_emits_no_accessibility_and_reports_each_element_that_loses_it() {
        let src = r#"
import { Button, Text, View } from '@hozo/core'
export function Save({ onSave, busy }: { onSave: () => void; busy: boolean }) {
  return (
    <View className="p-4">
      <Button onPress={onSave} disabled={busy} accessibilityLabel="Save note">
        <Text>Save</Text>
      </Button>
    </View>
  )
}
"#;
        let out = compile_with(src, NitroAccessibility::Off);
        for prop in ["role=", "aria-", "accessible"] {
            assert!(!out.jsx.contains(prop), "{prop} in {}", out.jsx);
        }
        // The View and the Text carry nothing, so only the Button is reported.
        let gaps: Vec<_> = out
            .diagnostics
            .iter()
            .filter(|d| d.code == DiagnosticCode::A11yNameNotForwarded)
            .collect();
        assert_eq!(gaps.len(), 1, "{:?}", out.diagnostics);
        let message = &gaps[0].message;
        for name in ["`role`", "`accessible`", "`aria-label`", "`aria-disabled`"] {
            assert!(message.contains(name), "{name} missing from {message}");
        }
    }

    #[test]
    fn lowers_accessibility_to_the_proposed_upstream_props() {
        let one = |jsx: &str| {
            compile(&format!(
                "import {{ Heading, Image, Pressable, View }} from '@hozo/core'
export function A({{ on, pct }}) {{
  return {jsx}
}}
"
            ))
        };
        let out = one(r#"<Heading level={2}>Inbox</Heading>"#);
        assert!(out.jsx.contains("role=\"heading\""), "{}", out.jsx);

        let out = one(r#"<Image src={on} alt="Cover" />"#);
        assert!(
            out.jsx
                .contains("role=\"img\" accessible aria-label={\"Cover\"}"),
            "{}",
            out.jsx
        );
        // An image with no name is not announced as one.
        assert!(!one("<Image src={on} />").jsx.contains("role="));

        let out = one(
            r#"<Pressable onPress={on} accessibilityRole="switch" accessibilityHint="Turns sync on" accessibilityState={{ checked: on }}><View /></Pressable>"#,
        );
        assert!(
            out.jsx.contains("role=\"switch\" accessible"),
            "{}",
            out.jsx
        );
        assert!(
            out.jsx.contains("accessibilityHint={\"Turns sync on\"}"),
            "{}",
            out.jsx
        );
        assert!(
            out.jsx
                .contains("aria-checked={({ checked: on })?.checked}"),
            "{}",
            out.jsx
        );
        // Keys the object literal does not write are not read.
        assert!(!out.jsx.contains("aria-selected"), "{}", out.jsx);

        let out =
            one(r#"<View role="slider" accessibilityValue={{ min: 0, max: 100, now: pct }} />"#);
        assert!(out.jsx.contains("role=\"slider\""), "{}", out.jsx);
        assert!(out
            .jsx
            .contains("aria-valuenow={({ min: 0, max: 100, now: pct })?.now}"));
        assert!(!out.jsx.contains("aria-valuetext"), "{}", out.jsx);

        let out = one(r#"<View aria-hidden />"#);
        assert!(out.jsx.contains("aria-hidden"), "{}", out.jsx);
        assert!(out.diagnostics.is_empty(), "{:?}", out.diagnostics);
    }

    #[test]
    fn reports_what_the_proposed_accessibility_api_has_no_word_for() {
        for (jsx, missing) in [
            ("<Nav><View /></Nav>", "`navigation`"),
            ("<Main><View /></Main>", "`main`"),
            (r#"<View role="tabpanel" />"#, "`tabpanel`"),
            (
                r#"<View accessibilityLiveRegion="polite" />"#,
                "live region",
            ),
        ] {
            let out = compile(&format!(
                "import {{ Main, Nav, View }} from '@hozo/core'
export function A() {{
  return {jsx}
}}
"
            ));
            assert!(
                out.diagnostics
                    .iter()
                    .any(|d| d.code == DiagnosticCode::A11yNameNotForwarded
                        && d.message.contains(missing)),
                "{jsx}: {:?}",
                out.diagnostics
            );
        }
    }

    #[test]
    fn refuses_unsupported_v030_features_explicitly_without_silent_drops() {
        let src = r#"
import { View, Text } from '@hozo/core'
export function Gaps() {
  return (
    <View className="grid grid-cols-2 border-t-2 ps-4 hover:bg-red-500">
      <Text className="italic font-black tracking-wide underline">Hi</Text>
    </View>
  )
}
"#;
        let out = compile(src);
        assert!(
            out.diagnostics
                .iter()
                .filter(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative)
                .count()
                >= 6,
            "expected explicit refusals for grid, border-t, ps, italic, font-black, tracking, underline; got: {:?}",
            out.diagnostics
        );
        assert!(
            out.diagnostics
                .iter()
                .any(|d| d.code == DiagnosticCode::NotWiredOnNative),
            "expected hover: variant refusal"
        );
    }

    #[test]
    fn lowers_symmetric_inline_spacing_while_refusing_directional_rtl_and_standalone_modifiers() {
        let ok_src = r#"
import { View } from '@hozo/core'
export function Box() {
  return <View className="px-4 mx-auto inset-x-2 pl-2" />
}
"#;
        let ok = compile(ok_src);
        assert!(
            ok.diagnostics.is_empty(),
            "unexpected diagnostics: {:?}",
            ok.diagnostics
        );
        assert!(ok.jsx.contains("paddingLeft: 8"));
        assert!(ok.jsx.contains("paddingRight: 16"));
        assert!(ok.jsx.contains("marginLeft: 'auto'"));
        assert!(ok.jsx.contains("marginRight: 'auto'"));
        assert!(ok.jsx.contains("left: 8"));
        assert!(ok.jsx.contains("right: 8"));

        for class_name in [
            "ps-4",
            "ms-auto",
            "start-2",
            "shadow-initial",
            "scale-3d",
            "scale-z-95",
            "duration-initial",
        ] {
            let src = format!(
                "import {{ View }} from '@hozo/core'\nexport function X() {{ return <View className=\"{class_name}\" /> }}"
            );
            let out = compile(&src);
            assert!(
                out.diagnostics
                    .iter()
                    .any(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative),
                "expected explicit refusal for `{class_name}`, got: {:?}",
                out.diagnostics
            );
        }
    }

    #[test]
    fn scale_z_is_reported_not_emitted() {
        // nitro-ui-renderer 0.7.0 removed `scaleZ`; x and y still lower.
        let out = compile(
            "import { View } from '@hozo/core'\nexport function X() { return <View className=\"scale-x-50 scale-z-95\" /> }",
        );
        assert!(out.jsx.contains("scaleX: 0.5"), "{}", out.jsx);
        assert!(!out.jsx.contains("scaleZ"), "{}", out.jsx);
        assert_eq!(out.diagnostics.len(), 1, "{:?}", out.diagnostics);

        // A uniform scale and `scale-none` still lower to `scale`, with nothing to report.
        for class_name in ["scale-75", "scale-none"] {
            let src = format!(
                "import {{ View }} from '@hozo/core'\nexport function X() {{ return <View className=\"{class_name}\" /> }}"
            );
            let out = compile(&src);
            assert!(
                out.diagnostics.is_empty(),
                "{class_name}: {:?}",
                out.diagnostics
            );
            assert!(!out.jsx.contains("scaleZ"), "{class_name}: {}", out.jsx);
        }
    }
}
