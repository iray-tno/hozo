//! `@expo/ui/swift-ui` + `@expo/ui/swift-ui/modifiers` lowering (`@expo/ui@58.2.0`).
//!
//! SwiftUI modifiers apply **inside-out** (matching `@expo/ui`'s own
//! `transformStyle.ios.js`):
//!   text modifiers -> padding -> frame -> aspectRatio -> background -> border
//!   -> clip -> shadow -> opacity/transforms/filters -> zIndex/hidden -> events
//!   -> disabled -> accessibility

use hozo_ir::{
    AccessibilityRole, Align, BorderStyle, Child, Color, DecorationStyle, Dimension, Display,
    ExprRef, FilterFunction, FlexDirection, FlexShorthand, FontFamily, GradientKind, GradientStop,
    HeadingLevel, Length, LetterSpacing, LineHeight, Node, Overflow, Primitive, SourceSpan,
    StyleProperty, TextAlign, TextOverflow, TextTransform, Theme, TransformFunction, WhiteSpace,
};

use crate::expr::{escape_jsx_text, render_condition_expr, source_text};
use crate::style::js_string;

use super::{
    build_modifiers_attr, describe_property, diagnose_dynamic_classes, dimension_px, filter_fn_arg,
    format_element, format_num, format_swift_color, host_kind, is_default_display, length_px,
    lower_dispatch, lower_verbatim, parse_aspect_ratio, parse_css_angle_deg, parse_css_px_token,
    parse_css_ratio_or_percent, parse_linear_gradient_points, parse_shadow_layers,
    resolve_color_rgba, resolve_expo_condition, resolve_radius_px, ConditionOutcome, HostKind,
    LowerState,
};

#[derive(Default)]
struct SwiftCompiledGroup {
    direction: Option<FlexDirection>,
    align_items: Option<Align>,
    gap_px: Option<f64>,
    modifiers: Vec<String>,
    /// True when the node uses custom visual styling on a Button (triggers `buttonStyle('plain')`).
    has_custom_button_chrome: bool,
}

pub(super) fn lower_node(
    node: &Node,
    source: &str,
    theme: &Theme,
    state: &mut LowerState,
) -> (String, bool) {
    let Some(host) = host_kind(node.primitive) else {
        state.push_unsupported(
            node.span,
            format!(
                "Primitive `{:?}` has no `@expo/ui/swift-ui` host equivalent.",
                node.primitive
            ),
        );
        return (source_text(source, ExprRef(node.span)).to_string(), false);
    };

    diagnose_dynamic_classes(node, state);

    // Split declarations into unconditional base vs guarded (`dark:`, `disabled:`, etc.).
    let mut base_props: Vec<StyleProperty> = Vec::new();
    let mut guarded_groups: Vec<(String, Vec<StyleProperty>)> = Vec::new();

    push_semantic_text_defaults(node, &mut base_props);

    for decl in &node.style {
        match resolve_expo_condition(&decl.condition, node, source, state) {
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

    let base = compile_property_group(&base_props, host, node.span, theme, state);
    let mut guarded_mods: Vec<(String, Vec<String>)> = Vec::new();
    for (guard, props) in &guarded_groups {
        let compiled = compile_property_group(props, host, node.span, theme, state);
        if compiled.direction.is_some()
            || compiled.align_items.is_some()
            || compiled.gap_px.is_some()
        {
            state.push_unwired_variant(
                node.span,
                "Conditional stack direction/alignment/spacing cannot swap SwiftUI VStack/HStack props at runtime without changing view identity.",
            );
        }
        if !compiled.modifiers.is_empty() {
            guarded_mods.push((guard.clone(), compiled.modifiers));
        }
    }

    let mut attrs: Vec<String> = Vec::new();
    let mut extra_mods: Vec<String> = Vec::new();
    let mut prefix_mods: Vec<String> = Vec::new();

    if let Some(test_id) = node.props.test_id {
        attrs.push(format!("testID={{{}}}", source_text(source, test_id)));
    }

    let is_row = matches!(base.direction, Some(FlexDirection::Row));
    let tag: &'static str = match host {
        HostKind::View | HostKind::Pressable => {
            if is_row {
                state.require_ui("HStack");
                "HStack"
            } else {
                state.require_ui("VStack");
                "VStack"
            }
        }
        HostKind::Text => {
            state.require_ui("Text");
            "Text"
        }
        HostKind::Button => {
            state.require_ui("Button");
            "Button"
        }
        HostKind::Link => {
            if find_passthrough_attr(node, "href").is_some() {
                state.require_ui("Link");
                "Link"
            } else {
                state.require_ui("Button");
                "Button"
            }
        }
        HostKind::TextInput => {
            if node.props.text_input.secure_text_entry.is_some() {
                state.require_ui("SecureField");
                "SecureField"
            } else {
                state.require_ui("TextField");
                "TextField"
            }
        }
        HostKind::Image => {
            state.require_ui("Image");
            "Image"
        }
        HostKind::ScrollView => {
            state.require_ui("ScrollView");
            "ScrollView"
        }
        HostKind::Separator => {
            state.require_ui("Divider");
            "Divider"
        }
        HostKind::Progress => {
            state.require_ui("ProgressView");
            "ProgressView"
        }
    };

    // Stack props (`spacing`, `alignment`) on VStack/HStack.
    if matches!(host, HostKind::View | HostKind::Pressable) {
        if let Some(gap) = base.gap_px {
            attrs.push(format!("spacing={{{}}}", format_num(gap)));
        }
        if let Some(align) = base.align_items {
            match (is_row, align) {
                (false, Align::Start) => attrs.push("alignment=\"leading\"".to_string()),
                (false, Align::Center) => attrs.push("alignment=\"center\"".to_string()),
                (false, Align::End) => attrs.push("alignment=\"trailing\"".to_string()),
                (true, Align::Start) => attrs.push("alignment=\"top\"".to_string()),
                (true, Align::Center) => attrs.push("alignment=\"center\"".to_string()),
                (true, Align::End) => attrs.push("alignment=\"bottom\"".to_string()),
                (true, Align::Baseline) => {
                    attrs.push("alignment=\"firstTextBaseline\"".to_string())
                }
                (_, other) => {
                    state.push_unsupported(
                        node.span,
                        format!(
                            "`align-items: {other:?}` has no `@expo/ui/swift-ui` {tag} alignment equivalent."
                        ),
                    );
                }
            }
        }
    } else if base.gap_px.is_some() && !matches!(host, HostKind::Button | HostKind::ScrollView) {
        state.push_unsupported(
            node.span,
            format!("`gap` is only supported on VStack/HStack containers in `@expo/ui/swift-ui`, not `<{tag}>`."),
        );
    }

    // Host-specific props & event modifiers.
    let mut force_button_label: Option<String> = None;
    lower_host_props(
        node,
        host,
        tag,
        &base,
        source,
        state,
        &mut attrs,
        &mut prefix_mods,
        &mut extra_mods,
        &mut force_button_label,
    );

    // Accessibility modifiers.
    lower_accessibility(node, host, source, state, &mut extra_mods);

    // Assemble final modifiers array (inside-out order: prefix -> base -> guarded -> extra).
    let mut all_base_mods = prefix_mods;
    all_base_mods.extend(base.modifiers);
    if !extra_mods.is_empty() && guarded_mods.is_empty() {
        all_base_mods.extend(extra_mods);
    } else if !extra_mods.is_empty() {
        // Keep events/disabled/a11y after guarded visual overrides.
        let mut combined = all_base_mods;
        let mut parts: Vec<String> = combined.drain(..).collect();
        for (guard, mods) in &guarded_mods {
            if !mods.is_empty() {
                parts.push(format!("...({guard} ? [{}] : [])", mods.join(", ")));
            }
        }
        parts.extend(extra_mods);
        attrs.push(format!("modifiers={{[{}]}}", parts.join(", ")));
        return (
            emit_element_with_children(
                node,
                host,
                tag,
                &attrs,
                force_button_label.as_deref(),
                source,
                theme,
                state,
            ),
            true,
        );
    }

    if let Some(mod_attr) = build_modifiers_attr(&all_base_mods, &guarded_mods) {
        attrs.push(mod_attr);
    }

    (
        emit_element_with_children(
            node,
            host,
            tag,
            &attrs,
            force_button_label.as_deref(),
            source,
            theme,
            state,
        ),
        true,
    )
}

#[allow(clippy::too_many_arguments)]
fn emit_element_with_children(
    node: &Node,
    host: HostKind,
    tag: &'static str,
    attrs: &[String],
    button_label: Option<&str>,
    source: &str,
    theme: &Theme,
    state: &mut LowerState,
) -> String {
    if matches!(
        host,
        HostKind::TextInput | HostKind::Image | HostKind::Separator | HostKind::Progress
    ) {
        return format_element(tag, attrs, None);
    }

    if matches!(host, HostKind::Button | HostKind::Link) && button_label.is_some() {
        return format_element(tag, attrs, None);
    }

    if node.children.is_empty() {
        return format_element(tag, attrs, None);
    }

    if host == HostKind::Text {
        let mut inner = String::new();
        for child in &node.children {
            match child {
                Child::Text(t) => inner.push_str(&escape_jsx_text(t)),
                Child::Node(child_node) => {
                    let (child_jsx, _) = lower_dispatch(child_node, source, theme, state);
                    inner.push_str(&child_jsx);
                }
                Child::Verbatim {
                    source: expr,
                    nested,
                } => {
                    inner.push_str(&lower_verbatim(*expr, nested, source, theme, state));
                }
            }
        }
        return format_element(tag, attrs, Some(&inner));
    }

    // SwiftUI `Button` and `Link` children must be `ReactElement | ReactElement[]` (not bare strings).
    let mut inner = String::new();
    for child in &node.children {
        match child {
            Child::Node(child_node) => {
                let (child_jsx, _) = lower_dispatch(child_node, source, theme, state);
                inner.push_str(&child_jsx);
            }
            Child::Text(t) => {
                if matches!(host, HostKind::Button | HostKind::Link) && !t.trim().is_empty() {
                    state.require_ui("Text");
                    inner.push_str(&format!("<Text>{}</Text>", escape_jsx_text(t)));
                } else {
                    inner.push_str(&escape_jsx_text(t));
                }
            }
            Child::Verbatim {
                source: expr,
                nested,
            } => {
                let lowered = lower_verbatim(*expr, nested, source, theme, state);
                if matches!(host, HostKind::Button | HostKind::Link)
                    && !lowered.trim_start().starts_with('<')
                {
                    state.require_ui("Text");
                    inner.push_str(&format!("<Text>{lowered}</Text>"));
                } else {
                    inner.push_str(&lowered);
                }
            }
        }
    }
    format_element(tag, attrs, Some(&inner))
}

fn push_semantic_text_defaults(node: &Node, base_props: &mut Vec<StyleProperty>) {
    match node.primitive {
        Primitive::Heading => {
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
        }
        Primitive::Strong => {
            base_props.push(StyleProperty::FontWeight(hozo_ir::FontWeight::Absolute(
                700,
            )));
        }
        Primitive::Emphasis => {
            base_props.push(StyleProperty::Keyword("font-style", "italic"));
        }
        Primitive::Underline => {
            base_props.push(StyleProperty::TextDecorationLine("underline"));
        }
        Primitive::Strikethrough => {
            base_props.push(StyleProperty::TextDecorationLine("line-through"));
        }
        Primitive::Code | Primitive::Preformatted => {
            base_props.push(StyleProperty::FontFamily(FontFamily::Theme {
                name: "mono",
                fallback: "monospace",
            }));
        }
        _ => {}
    }
}

fn find_passthrough_attr<'a>(node: &'a Node, name: &str) -> Option<&'a hozo_ir::PassthroughProp> {
    node.props
        .passthrough
        .iter()
        .find(|p| p.name.as_deref() == Some(name))
}

#[allow(clippy::too_many_arguments)]
fn lower_host_props(
    node: &Node,
    host: HostKind,
    tag: &'static str,
    base: &SwiftCompiledGroup,
    source: &str,
    state: &mut LowerState,
    attrs: &mut Vec<String>,
    prefix_mods: &mut Vec<String>,
    extra_mods: &mut Vec<String>,
    button_label: &mut Option<String>,
) {
    let props = &node.props;
    match host {
        HostKind::Button => {
            if let Some(on_press) = props.on_press {
                attrs.push(format!("onPress={{{}}}", source_text(source, on_press)));
            }
            if base.has_custom_button_chrome {
                state.require_modifier("buttonStyle");
                extra_mods.push("buttonStyle('plain')".to_string());
            }
            if let Some(disabled) = props.effective_disabled() {
                state.require_modifier("disabled");
                extra_mods.push(format!(
                    "disabled(Boolean({}))",
                    render_condition_expr(source, &disabled)
                ));
            }
            // Plain single text child can use `label` cleanly.
            if node.children.len() == 1 {
                if let Child::Text(text) = &node.children[0] {
                    attrs.push(format!("label={{{}}}", js_string(text)));
                    *button_label = Some(text.clone());
                }
            }
        }
        HostKind::Link => {
            if tag == "Link" {
                if let Some(href) = find_passthrough_attr(node, "href") {
                    match &href.literal {
                        Some(url) => attrs.push(format!("destination={{{}}}", js_string(url))),
                        None => {
                            let raw = source_text(source, href.span);
                            attrs.push(format!("destination{}", &raw["href".len()..]));
                        }
                    }
                }
                if node.children.len() == 1 {
                    if let Child::Text(text) = &node.children[0] {
                        attrs.push(format!("label={{{}}}", js_string(text)));
                        *button_label = Some(text.clone());
                    }
                }
            } else if let Some(on_press) = props.on_press {
                attrs.push(format!("onPress={{{}}}", source_text(source, on_press)));
            }
        }
        HostKind::Pressable => {
            if let Some(on_press) = props.on_press {
                state.require_modifier("contentShape");
                state.require_modifier("shapes");
                state.require_modifier("onTapGesture");
                extra_mods.push("contentShape(shapes.rectangle())".to_string());
                extra_mods.push(format!("onTapGesture({})", source_text(source, on_press)));
            }
            if let Some(disabled) = props.effective_disabled() {
                state.require_modifier("disabled");
                extra_mods.push(format!(
                    "disabled(Boolean({}))",
                    render_condition_expr(source, &disabled)
                ));
            }
        }
        HostKind::TextInput => {
            if let Some(default_val) = find_passthrough_attr(node, "defaultValue") {
                let state_expr = match &default_val.literal {
                    Some(lit) => {
                        let lit_js = js_string(lit);
                        state.alloc_native_state(Some(&lit_js), &lit_js)
                    }
                    None => {
                        let raw = source_text(source, default_val.span);
                        let expr = extract_attr_value_expr(&raw, "defaultValue");
                        state.alloc_native_state(None, expr)
                    }
                };
                attrs.push(format!("text={{{state_expr}}}"));
            }
            if let Some(val) = find_passthrough_attr(node, "value") {
                state.push_unsupported(
                    val.span.0,
                    "`@expo/ui/swift-ui` `<TextField>` takes `ObservableState<string>` via `useNativeState()`, not a controlled React `value` string prop.",
                );
            }
            if let Some(placeholder) = find_passthrough_attr(node, "placeholder") {
                attrs.push(source_text(source, placeholder.span).to_string());
            }
            if let Some(on_change) = props.text_input.on_change_text {
                attrs.push(format!(
                    "onTextChange={{{}}}",
                    source_text(source, on_change)
                ));
            }
            if let Some(multiline) = &props.text_input.multiline {
                let expr = render_condition_expr(source, multiline);
                attrs.push(format!("axis={{({expr}) ? 'vertical' : 'horizontal'}}"));
            }
            if let Some(auto_correct) = &props.text_input.auto_correct {
                state.require_modifier("autocorrectionDisabled");
                extra_mods.push(format!(
                    "autocorrectionDisabled(!({}))",
                    render_condition_expr(source, auto_correct)
                ));
            }
            if let Some(disabled) = props.effective_disabled() {
                state.require_modifier("disabled");
                extra_mods.push(format!(
                    "disabled(Boolean({}))",
                    render_condition_expr(source, &disabled)
                ));
            }
            if let Some(kb) = props
                .text_input
                .input_mode
                .as_deref()
                .or(props.text_input.keyboard_type.as_deref())
            {
                let mapped = match kb {
                    "email" | "email-address" => Some("email-address"),
                    "numeric" | "number-pad" => Some("numeric"),
                    "decimal" | "decimal-pad" => Some("decimal-pad"),
                    "tel" | "phone-pad" => Some("phone-pad"),
                    "url" => Some("url"),
                    "search" | "web-search" => Some("web-search"),
                    "text" | "default" => Some("default"),
                    _ => None,
                };
                match mapped {
                    Some(swift_kb) => {
                        state.require_modifier("keyboardType");
                        extra_mods.push(format!("keyboardType('{swift_kb}')"));
                    }
                    None => state.push_unsupported(
                        node.span,
                        format!("Keyboard type `{kb}` has no `@expo/ui/swift-ui` `keyboardType` mapping."),
                    ),
                }
            }
        }
        HostKind::Image => {
            if let Some(src) = props.image_src {
                let src_text = source_text(source, src);
                let raw = src_text.trim();
                let unquoted = raw
                    .strip_prefix('"')
                    .and_then(|s| s.strip_suffix('"'))
                    .or_else(|| raw.strip_prefix('\'').and_then(|s| s.strip_suffix('\'')));
                if let Some(url) = unquoted {
                    if url.starts_with("file://") {
                        state.require_modifier("resizable");
                        prefix_mods.push("resizable()".to_string());
                        attrs.push(format!("uiImage={{{raw}}}"));
                    } else if let Some(sym) = url.strip_prefix("sf:") {
                        attrs.push(format!("systemName={{{}}}", js_string(sym)));
                    } else {
                        state.push_unsupported(
                            src.0,
                            "`@expo/ui/swift-ui` `<Image>` only supports SF Symbols (`systemName`), asset catalogs (`assetName`), or local `file://` `uiImage` — not remote HTTP(S) URLs. Host remote images with React Native/expo-image inside `<RNHostView>`.",
                        );
                    }
                } else {
                    state.push_unsupported(
                        src.0,
                        "`@expo/ui/swift-ui` `<Image>` cannot load dynamic remote URLs (`uiImage` performs synchronous local file reads only). Host remote images inside `<RNHostView>`.",
                    );
                }
            }
        }
        HostKind::ScrollView => {
            if let Some(horiz) = &props.scroll_horizontal {
                let expr = render_condition_expr(source, horiz);
                attrs.push(format!("axes={{({expr}) ? 'horizontal' : 'vertical'}}"));
            }
            if let Some(show_v) = &props.shows_vertical_scroll_indicator {
                let expr = render_condition_expr(source, show_v);
                state.require_modifier("scrollIndicators");
                extra_mods.push(format!(
                    "scrollIndicators(({expr}) ? 'automatic' : 'never', 'vertical')"
                ));
            }
            if let Some(show_h) = &props.shows_horizontal_scroll_indicator {
                let expr = render_condition_expr(source, show_h);
                state.require_modifier("scrollIndicators");
                extra_mods.push(format!(
                    "scrollIndicators(({expr}) ? 'automatic' : 'never', 'horizontal')"
                ));
            }
        }
        HostKind::Progress => {
            if let Some(val) = find_passthrough_attr(node, "value") {
                attrs.push(source_text(source, val.span).to_string());
            }
        }
        HostKind::View | HostKind::Text | HostKind::Separator => {
            if let Some(on_press) = props.on_press {
                state.require_modifier("onTapGesture");
                extra_mods.push(format!("onTapGesture({})", source_text(source, on_press)));
            }
        }
    }
}

fn extract_attr_value_expr<'a>(attr_source: &'a str, name: &str) -> &'a str {
    let rest = attr_source
        .strip_prefix(name)
        .unwrap_or(attr_source)
        .trim_start()
        .strip_prefix('=')
        .unwrap_or("")
        .trim();
    rest.strip_prefix('{')
        .and_then(|s| s.strip_suffix('}'))
        .unwrap_or(rest)
        .trim()
}

fn lower_accessibility(
    node: &Node,
    host: HostKind,
    source: &str,
    state: &mut LowerState,
    mods: &mut Vec<String>,
) {
    let props = &node.props;

    if let Some(label) = props.accessibility_label {
        state.require_modifier("accessibilityLabel");
        mods.push(format!(
            "accessibilityLabel({})",
            source_text(source, label)
        ));
    } else if let Some(alt) = find_passthrough_attr(node, "alt") {
        let val = match &alt.literal {
            Some(lit) => js_string(lit),
            None => extract_attr_value_expr(&source_text(source, alt.span), "alt").to_string(),
        };
        state.require_modifier("accessibilityLabel");
        mods.push(format!("accessibilityLabel({val})"));
    }

    if let Some(hint) = props.accessibility_hint {
        state.require_modifier("accessibilityHint");
        mods.push(format!("accessibilityHint({})", source_text(source, hint)));
    }

    // Traits derived from primitive or explicit role.
    let mut traits: Vec<&'static str> = Vec::new();
    match &props.accessibility_role {
        Some(AccessibilityRole::Button) => traits.push("'isButton'"),
        Some(AccessibilityRole::Link) => traits.push("'isLink'"),
        Some(AccessibilityRole::Aria(name)) => match name.as_str() {
            "heading" => traits.push("'isHeader'"),
            "button" => traits.push("'isButton'"),
            "link" => traits.push("'isLink'"),
            "img" => traits.push("'isImage'"),
            "searchbox" => traits.push("'isSearchField'"),
            "switch" | "checkbox" => traits.push("'isToggle'"),
            "tablist" => traits.push("'isTabBar'"),
            "dialog" => traits.push("'isModal'"),
            other => state.push_a11y_gap(
                node.span,
                format!(
                    "`@expo/ui/swift-ui` `AccessibilityTrait` has no equivalent for ARIA role `{other}`."
                ),
            ),
        },
        Some(AccessibilityRole::NativeOnly(name)) => state.push_a11y_gap(
            node.span,
            format!(
                "`@expo/ui/swift-ui` `AccessibilityTrait` has no equivalent for native role `{name}`."
            ),
        ),
        None => match node.primitive {
            Primitive::Heading => traits.push("'isHeader'"),
            Primitive::Pressable
            | Primitive::TouchableOpacity
            | Primitive::TouchableWithoutFeedback
            | Primitive::Summary => traits.push("'isButton'"),
            Primitive::Nav
            | Primitive::Main
            | Primitive::Header
            | Primitive::Footer
            | Primitive::Aside
            | Primitive::Article => state.push_a11y_gap(
                node.span,
                format!(
                    "`@expo/ui/swift-ui` has no landmark trait for `{:?}`.",
                    node.primitive
                ),
            ),
            _ => {}
        },
    }

    if !traits.is_empty() {
        state.require_modifier("accessibilityAddTraits");
        mods.push(format!("accessibilityAddTraits([{}])", traits.join(", ")));
    }

    if host == HostKind::Pressable && props.accessibility_label.is_none() {
        state.require_modifier("accessibilityElement");
        mods.push("accessibilityElement('combine')".to_string());
    }

    if props.accessibility_live_region.is_some() {
        state.push_a11y_gap(
            node.span,
            "`@expo/ui/swift-ui` modifiers have no live-region announcement equivalent for `accessibilityLiveRegion`.",
        );
    }
    if props.accessibility_state.is_some() {
        state.push_a11y_gap(
            node.span,
            "`@expo/ui/swift-ui` modifiers cannot dynamically express arbitrary `accessibilityState` keys (`expanded`, `busy`, `checked`).",
        );
    }
}

fn compile_property_group(
    props: &[StyleProperty],
    host: HostKind,
    span: SourceSpan,
    theme: &Theme,
    state: &mut LowerState,
) -> SwiftCompiledGroup {
    let mut out = SwiftCompiledGroup::default();

    // Text modifiers state
    let mut font_size: Option<f64> = None;
    let mut font_weight: Option<&'static str> = None;
    let mut font_design: Option<&'static str> = None;
    let mut font_family: Option<String> = None;
    let mut text_color: Option<(u8, u8, u8, u8)> = None;
    let mut is_italic = false;
    let mut monospaced_digit = false;
    let mut text_align: Option<&'static str> = None;
    let mut line_limit: Option<Option<u32>> = None;
    let mut truncation_mode: Option<&'static str> = None;
    let mut line_height_px: Option<f64> = None;
    let mut line_height_ratio: Option<f64> = None;
    let mut kerning_px: Option<f64> = None;
    let mut kerning_em: Option<f64> = None;
    let mut text_case: Option<&'static str> = None;
    let mut underline_active: Option<bool> = None;
    let mut strikethrough_active: Option<bool> = None;
    let mut decoration_pattern: &'static str = "solid";
    let mut decoration_color: Option<(u8, u8, u8, u8)> = None;
    let mut has_decoration_aux = false;

    // Padding state: [top, bottom, leading, trailing]
    let mut pad_top: Option<f64> = None;
    let mut pad_bottom: Option<f64> = None;
    let mut pad_leading: Option<f64> = None;
    let mut pad_trailing: Option<f64> = None;

    // Frame state (SwiftUI `frame` has two distinct overloads: fixed vs flexible!)
    let mut fixed_width: Option<f64> = None;
    let mut fixed_height: Option<f64> = None;
    let mut min_width: Option<f64> = None;
    let mut max_width: Option<String> = None;
    let mut min_height: Option<f64> = None;
    let mut max_height: Option<String> = None;

    // Aspect ratio & image content mode
    let mut aspect_ratio: Option<f64> = None;
    let mut content_mode: Option<&'static str> = None;

    // Background & gradients
    let mut bg_color: Option<(u8, u8, u8, u8)> = None;
    let mut gradient_kind: Option<(GradientKind, String)> = None;
    let mut gradient_stops: [Option<(u8, u8, u8, u8)>; 3] = [None; 3];
    let mut has_gradient_stop = false;

    // Borders
    let mut border_widths: [Option<f64>; 4] = [None; 4];
    let mut border_colors: [Option<(u8, u8, u8, u8)>; 4] = [None; 4];
    let mut uniform_border_color: Option<(u8, u8, u8, u8)> = None;
    let mut border_style: BorderStyle = BorderStyle::Default;

    // Radii & overflow clipping
    let mut uniform_radius: Option<(f64, bool)> = None;
    let mut per_corner_set = false;
    let mut overflow_clip = false;

    // Shadows
    let mut outer_shadow: Option<String> = None;
    let mut outer_shadow_color: Option<(u8, u8, u8, u8)> = None;
    let mut has_shadow_modifier = false;

    // Opacity, visibility, z-index
    let mut opacity_val: Option<f64> = None;
    let mut is_hidden = false;
    let mut z_index_val: Option<i32> = None;

    // Transforms
    let mut offset_x: Option<f64> = None;
    let mut offset_y: Option<f64> = None;
    let mut scale_x: Option<f64> = None;
    let mut scale_y: Option<f64> = None;
    let mut rotate_deg: Option<f64> = None;

    // Filters
    let mut filter_mods: Vec<(&'static str, String)> = Vec::new();

    // First pass for font size (needed to resolve em-based tracking / ratio leading)
    for prop in props {
        if let StyleProperty::FontSize(len) = prop {
            if let Some(px) = length_px(len, theme) {
                font_size = Some(px);
            }
        }
    }

    for prop in props {
        match prop {
            StyleProperty::FirstThatWorks(candidates) => {
                if let Some(first) = candidates.first() {
                    let sub = compile_property_group(
                        std::slice::from_ref(first),
                        host,
                        span,
                        theme,
                        state,
                    );
                    out.modifiers.extend(sub.modifiers);
                }
            }
            StyleProperty::Display(d) if is_default_display(*d) => {}
            StyleProperty::Display(Display::None) => {
                is_hidden = true;
            }
            StyleProperty::Display(other) => {
                state.push_unsupported(
                    span,
                    format!(
                        "`display: {other:?}` has no `@expo/ui/swift-ui` container equivalent."
                    ),
                );
            }
            StyleProperty::FlexDirection(dir) => match dir {
                FlexDirection::Row | FlexDirection::Column => {
                    out.direction = Some(*dir);
                }
                FlexDirection::RowReverse | FlexDirection::ColumnReverse => {
                    state.push_unsupported(
                        span,
                        format!(
                            "`flex-direction: {dir:?}` is not supported by `@expo/ui/swift-ui` HStack/VStack."
                        ),
                    );
                }
            },
            StyleProperty::Flex(shorthand) => match shorthand {
                FlexShorthand::Grow(n) if *n > 0.0 => {
                    max_width = Some("Infinity".to_string());
                    max_height = Some("Infinity".to_string());
                }
                other => state.push_unsupported(
                    span,
                    format!(
                        "`flex: {other:?}` has no direct SwiftUI frame modifier (only `flex-1` -> `maxWidth/maxHeight: Infinity`)."
                    ),
                ),
            },
            StyleProperty::FlexGrow(n) if *n > 0.0 => {
                max_width = Some("Infinity".to_string());
                max_height = Some("Infinity".to_string());
            }
            StyleProperty::AlignItems(align) => {
                out.align_items = Some(*align);
            }
            StyleProperty::Gap(dim) => match dimension_px(dim, theme) {
                Some(px) => out.gap_px = Some(px),
                None => state.push_unsupported(
                    span,
                    "`gap` must resolve statically to points for `@expo/ui/swift-ui` stack `spacing`.",
                ),
            },
            // Padding
            StyleProperty::PaddingTop(dim) | StyleProperty::PaddingBlockStart(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_top = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`padding-top` must resolve to points in `@expo/ui/swift-ui` `padding()`.",
                    ),
                }
            }
            StyleProperty::PaddingBottom(dim) | StyleProperty::PaddingBlockEnd(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_bottom = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`padding-bottom` must resolve to points in `@expo/ui/swift-ui` `padding()`.",
                    ),
                }
            }
            StyleProperty::PaddingLeft(dim) | StyleProperty::PaddingInlineStart(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_leading = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`padding-left`/`ps-*` must resolve to points in `@expo/ui/swift-ui` `padding({ leading })`.",
                    ),
                }
            }
            StyleProperty::PaddingRight(dim) | StyleProperty::PaddingInlineEnd(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_trailing = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`padding-right`/`pe-*` must resolve to points in `@expo/ui/swift-ui` `padding({ trailing })`.",
                    ),
                }
            }
            // Frame dimensions
            StyleProperty::Width(dim) | StyleProperty::InlineSize(dim) => match dim {
                Dimension::Length(len) => match length_px(len, theme) {
                    Some(px) => fixed_width = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`width` length cannot be resolved to points for `@expo/ui/swift-ui` `frame()`.",
                    ),
                },
                Dimension::Percent(pct) if (*pct - 100.0).abs() < 1e-6 => {
                    max_width = Some("Infinity".to_string());
                }
                other => state.push_unsupported(
                    span,
                    format!(
                        "`width: {other:?}` has no `@expo/ui/swift-ui` `frame()` equivalent (only points or `w-full` -> `maxWidth: Infinity`)."
                    ),
                ),
            },
            StyleProperty::Height(dim) | StyleProperty::BlockSize(dim) => match dim {
                Dimension::Length(len) => match length_px(len, theme) {
                    Some(px) => fixed_height = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`height` length cannot be resolved to points for `@expo/ui/swift-ui` `frame()`.",
                    ),
                },
                Dimension::Percent(pct) if (*pct - 100.0).abs() < 1e-6 => {
                    max_height = Some("Infinity".to_string());
                }
                other => state.push_unsupported(
                    span,
                    format!(
                        "`height: {other:?}` has no `@expo/ui/swift-ui` `frame()` equivalent (only points or `h-full` -> `maxHeight: Infinity`)."
                    ),
                ),
            },
            StyleProperty::MinWidth(dim) | StyleProperty::MinInlineSize(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => min_width = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`min-width` must resolve to points in `@expo/ui/swift-ui` `frame({ minWidth })`.",
                    ),
                }
            }
            StyleProperty::MaxWidth(dim) | StyleProperty::MaxInlineSize(dim) => match dim {
                Dimension::Length(len) => match length_px(len, theme) {
                    Some(px) => max_width = Some(format_num(px)),
                    None => state.push_unsupported(
                        span,
                        "`max-width` must resolve to points in `@expo/ui/swift-ui` `frame({ maxWidth })`.",
                    ),
                },
                Dimension::Percent(pct) if (*pct - 100.0).abs() < 1e-6 => {
                    max_width = Some("Infinity".to_string());
                }
                other => state.push_unsupported(
                    span,
                    format!("`max-width: {other:?}` is not supported by `@expo/ui/swift-ui` `frame()`."),
                ),
            },
            StyleProperty::MinHeight(dim) | StyleProperty::MinBlockSize(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => min_height = Some(px),
                    None => state.push_unsupported(
                        span,
                        "`min-height` must resolve to points in `@expo/ui/swift-ui` `frame({ minHeight })`.",
                    ),
                }
            }
            StyleProperty::MaxHeight(dim) | StyleProperty::MaxBlockSize(dim) => match dim {
                Dimension::Length(len) => match length_px(len, theme) {
                    Some(px) => max_height = Some(format_num(px)),
                    None => state.push_unsupported(
                        span,
                        "`max-height` must resolve to points in `@expo/ui/swift-ui` `frame({ maxHeight })`.",
                    ),
                },
                Dimension::Percent(pct) if (*pct - 100.0).abs() < 1e-6 => {
                    max_height = Some("Infinity".to_string());
                }
                other => state.push_unsupported(
                    span,
                    format!("`max-height: {other:?}` is not supported by `@expo/ui/swift-ui` `frame()`."),
                ),
            },
            StyleProperty::AspectRatio(raw) => match parse_aspect_ratio(raw) {
                Some(ratio) => aspect_ratio = Some(ratio),
                None => state.push_unsupported(
                    span,
                    format!("`aspect-ratio: {raw}` cannot be resolved to a numeric ratio for `@expo/ui/swift-ui` `aspectRatio()`."),
                ),
            },
            StyleProperty::ObjectFit(mode) if host == HostKind::Image => match *mode {
                "cover" => content_mode = Some("fill"),
                "contain" => content_mode = Some("fit"),
                other => state.push_unsupported(
                    span,
                    format!(
                        "`object-{other}` has no `@expo/ui/swift-ui` `aspectRatio({{ contentMode }})` equivalent (only `cover`/`contain`)."
                    ),
                ),
            },
            StyleProperty::Overflow(ov) => match ov {
                Overflow::Hidden => overflow_clip = true,
                Overflow::Visible => {}
                other => state.push_unsupported(
                    span,
                    format!("`overflow: {other:?}` is not supported by `@expo/ui/swift-ui` `clipped()`."),
                ),
            },
            StyleProperty::ZIndex(Some(z)) => z_index_val = Some(*z),
            StyleProperty::ZIndex(None) => {
                state.push_unsupported(
                    span,
                    "`z-auto` has no `@expo/ui/swift-ui` `zIndex(number)` equivalent.",
                );
            }
            // Background & Gradients
            StyleProperty::BackgroundColor(color) => match resolve_color_rgba(color, theme) {
                Some(rgba) => {
                    bg_color = Some(rgba);
                    out.has_custom_button_chrome = true;
                }
                None => state.push_unsupported(
                    span,
                    format!("Background colour `{color:?}` cannot be resolved for `@expo/ui/swift-ui` `background()`."),
                ),
            },
            StyleProperty::Gradient(kind, prelude) => {
                gradient_kind = Some((*kind, prelude.clone()));
                out.has_custom_button_chrome = true;
            }
            StyleProperty::GradientStopColor(stop, color) => {
                has_gradient_stop = true;
                let idx = match stop {
                    GradientStop::From => 0,
                    GradientStop::Via => 1,
                    GradientStop::To => 2,
                };
                if color.is_initial() {
                    gradient_stops[idx] = None;
                } else if let Some(rgba) = resolve_color_rgba(color, theme) {
                    gradient_stops[idx] = Some(rgba);
                } else {
                    state.push_unsupported(
                        span,
                        format!("Gradient stop colour `{color:?}` cannot be resolved for `@expo/ui/swift-ui`."),
                    );
                }
            }
            StyleProperty::GradientStopPosition(_, _) => {
                state.push_unsupported(
                    span,
                    "`@expo/ui/swift-ui` `linearGradient` `ShapeStyle` takes `colors[]` without custom stop locations.",
                );
            }
            StyleProperty::BackgroundImageNone => {
                gradient_kind = None;
            }
            // Borders
            StyleProperty::BorderTopWidth(len) => record_bw(0, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderRightWidth(len) => record_bw(1, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderBottomWidth(len) => record_bw(2, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderLeftWidth(len) => record_bw(3, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderTopStyle(bs)
            | StyleProperty::BorderRightStyle(bs)
            | StyleProperty::BorderBottomStyle(bs)
            | StyleProperty::BorderLeftStyle(bs) => match bs {
                BorderStyle::Solid | BorderStyle::Default => {}
                BorderStyle::Dashed | BorderStyle::Dotted => border_style = *bs,
                other => state.push_unsupported(
                    span,
                    format!("`border-style: {other:?}` is not supported by `@expo/ui/swift-ui`."),
                ),
            },
            StyleProperty::BorderColor(color) => match resolve_color_rgba(color, theme) {
                Some(rgba) => {
                    uniform_border_color = Some(rgba);
                    border_colors = [Some(rgba); 4];
                    out.has_custom_button_chrome = true;
                }
                None => state.push_unsupported(
                    span,
                    format!("Border colour `{color:?}` cannot be resolved for `@expo/ui/swift-ui`."),
                ),
            },
            StyleProperty::BorderTopColor(c) => record_bc(0, c, theme, span, state, &mut border_colors),
            StyleProperty::BorderRightColor(c) => record_bc(1, c, theme, span, state, &mut border_colors),
            StyleProperty::BorderBottomColor(c) => record_bc(2, c, theme, span, state, &mut border_colors),
            StyleProperty::BorderLeftColor(c) => record_bc(3, c, theme, span, state, &mut border_colors),
            // Radii (uniform only in @expo/ui/swift-ui)
            StyleProperty::BorderRadius(r) => match resolve_radius_px(r, theme) {
                Some(pair) => {
                    uniform_radius = Some(pair);
                    out.has_custom_button_chrome = true;
                }
                None => state.push_unsupported(
                    span,
                    format!("`border-radius: {r:?}` cannot be resolved for `@expo/ui/swift-ui` `clipShape()`."),
                ),
            },
            StyleProperty::BorderTopLeftRadius(_)
            | StyleProperty::BorderTopRightRadius(_)
            | StyleProperty::BorderBottomRightRadius(_)
            | StyleProperty::BorderBottomLeftRadius(_)
            | StyleProperty::BorderStartStartRadius(_)
            | StyleProperty::BorderStartEndRadius(_)
            | StyleProperty::BorderEndStartRadius(_)
            | StyleProperty::BorderEndEndRadius(_) => {
                per_corner_set = true;
            }
            // Shadows
            StyleProperty::BoxShadow(css) => outer_shadow = Some(css.clone()),
            StyleProperty::ShadowColor(color) => {
                has_shadow_modifier = true;
                if color.is_initial() {
                    outer_shadow_color = None;
                } else if let Some(rgba) = resolve_color_rgba(color, theme) {
                    outer_shadow_color = Some(rgba);
                } else {
                    state.push_unsupported(
                        span,
                        format!("Shadow colour `{color:?}` cannot be resolved for `@expo/ui/swift-ui`."),
                    );
                }
            }
            // Opacity
            StyleProperty::Opacity(alpha) => opacity_val = Some(*alpha),
            // Transforms
            StyleProperty::TranslateX(dim) => match dimension_px(dim, theme) {
                Some(px) => offset_x = Some(px),
                None => state.push_unsupported(
                    span,
                    "`translate-x` must resolve to points for `@expo/ui/swift-ui` `offset()`.",
                ),
            },
            StyleProperty::TranslateY(dim) => match dimension_px(dim, theme) {
                Some(px) => offset_y = Some(px),
                None => state.push_unsupported(
                    span,
                    "`translate-y` must resolve to points for `@expo/ui/swift-ui` `offset()`.",
                ),
            },
            StyleProperty::Translate(dims) => {
                if let Some(d0) = dims.first() {
                    match dimension_px(d0, theme) {
                        Some(px) => offset_x = Some(px),
                        None => state.push_unsupported(
                            span,
                            "`translate` X must resolve to points for `@expo/ui/swift-ui` `offset()`.",
                        ),
                    }
                }
                if let Some(d1) = dims.get(1) {
                    match dimension_px(d1, theme) {
                        Some(px) => offset_y = Some(px),
                        None => state.push_unsupported(
                            span,
                            "`translate` Y must resolve to points for `@expo/ui/swift-ui` `offset()`.",
                        ),
                    }
                }
            }
            StyleProperty::TranslateNone => {
                offset_x = Some(0.0);
                offset_y = Some(0.0);
            }
            StyleProperty::ScaleX(s) => match s.ratio() {
                Some(r) => scale_x = Some(r),
                None => state.push_unsupported(span, "`scale-x` must resolve to a ratio for `scaleEffect()`."),
            },
            StyleProperty::ScaleY(s) => match s.ratio() {
                Some(r) => scale_y = Some(r),
                None => state.push_unsupported(span, "`scale-y` must resolve to a ratio for `scaleEffect()`."),
            },
            StyleProperty::ScaleZ(s) => {
                // Tailwind `scale-105` emits ScaleX + ScaleY + ScaleZ with the same value.
                // Only flag if Z differs from 2D scale (handled below if standalone).
                if scale_x.is_none() && scale_y.is_none() && s.ratio() != Some(1.0) {
                    state.push_unsupported(
                        span,
                        "`scale-z` has no `@expo/ui/swift-ui` `scaleEffect()` Z-axis equivalent.",
                    );
                }
            }
            StyleProperty::Scale(values) => match values.as_slice() {
                [s] => match s.ratio() {
                    Some(r) => {
                        scale_x = Some(r);
                        scale_y = Some(r);
                    }
                    None => state.push_unsupported(span, "`scale` must resolve to numeric ratio."),
                },
                [sx, sy] => match (sx.ratio(), sy.ratio()) {
                    (Some(x), Some(y)) => {
                        scale_x = Some(x);
                        scale_y = Some(y);
                    }
                    _ => state.push_unsupported(span, "`scale` must resolve to numeric ratios."),
                },
                _ => state.push_unsupported(span, "3D `scale` is unsupported in `@expo/ui/swift-ui` `scaleEffect()`."),
            },
            StyleProperty::ScaleNone => {
                scale_x = Some(1.0);
                scale_y = Some(1.0);
            }
            StyleProperty::Rotate(a) | StyleProperty::RotateZ(a) => match a.degrees() {
                Some(deg) => rotate_deg = Some(deg),
                None => state.push_unsupported(
                    span,
                    "`rotate` must resolve to numeric degrees for `@expo/ui/swift-ui` `rotationEffect()`.",
                ),
            },
            StyleProperty::RotateNone => rotate_deg = Some(0.0),
            StyleProperty::TransformNone => {
                offset_x = Some(0.0);
                offset_y = Some(0.0);
                scale_x = Some(1.0);
                scale_y = Some(1.0);
                rotate_deg = Some(0.0);
            }
            StyleProperty::TransformEmpty | StyleProperty::TransformGpu => {}
            StyleProperty::Transform(fns) => {
                for func in fns {
                    match func {
                        TransformFunction::TranslateX(d) => match dimension_px(d, theme) {
                            Some(px) => offset_x = Some(px),
                            None => state.push_unsupported(span, "`translateX` must resolve to points."),
                        },
                        TransformFunction::TranslateY(d) => match dimension_px(d, theme) {
                            Some(px) => offset_y = Some(px),
                            None => state.push_unsupported(span, "`translateY` must resolve to points."),
                        },
                        TransformFunction::Scale(s) => {
                            scale_x = Some(*s);
                            scale_y = Some(*s);
                        }
                        TransformFunction::ScaleX(s) => scale_x = Some(*s),
                        TransformFunction::ScaleY(s) => scale_y = Some(*s),
                        TransformFunction::Rotate(a) | TransformFunction::RotateZ(a) => {
                            match a.degrees() {
                                Some(deg) => rotate_deg = Some(deg),
                                None => state.push_unsupported(span, "`rotate` must resolve to degrees."),
                            }
                        }
                        other => state.push_unsupported(
                            span,
                            format!("Transform function `{other:?}` is not supported by `@expo/ui/swift-ui`."),
                        ),
                    }
                }
            }
            // CSS Filters supported natively by SwiftUI modifiers!
            StyleProperty::Filter(func, raw) => match func {
                FilterFunction::Blur => {
                    if let Some(arg) = filter_fn_arg(raw, "blur").and_then(parse_css_px_token) {
                        filter_mods.push(("blur", format!("blur({})", format_num(arg))));
                    } else {
                        state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for SwiftUI `blur()`."));
                    }
                }
                FilterFunction::Brightness => {
                    if let Some(ratio) =
                        filter_fn_arg(raw, "brightness").and_then(parse_css_ratio_or_percent)
                    {
                        let delta = (ratio - 1.0).clamp(-1.0, 1.0);
                        filter_mods.push(("brightness", format!("brightness({})", format_num(delta))));
                    } else {
                        state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for SwiftUI `brightness()`."));
                    }
                }
                FilterFunction::Contrast => {
                    if let Some(ratio) =
                        filter_fn_arg(raw, "contrast").and_then(parse_css_ratio_or_percent)
                    {
                        filter_mods.push(("contrast", format!("contrast({})", format_num(ratio))));
                    } else {
                        state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for SwiftUI `contrast()`."));
                    }
                }
                FilterFunction::Saturate => {
                    if let Some(ratio) =
                        filter_fn_arg(raw, "saturate").and_then(parse_css_ratio_or_percent)
                    {
                        filter_mods.push(("saturation", format!("saturation({})", format_num(ratio))));
                    } else {
                        state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for SwiftUI `saturation()`."));
                    }
                }
                FilterFunction::HueRotate => {
                    if let Some(deg) =
                        filter_fn_arg(raw, "hue-rotate").and_then(parse_css_angle_deg)
                    {
                        filter_mods.push(("hueRotation", format!("hueRotation({})", format_num(deg))));
                    } else {
                        state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for SwiftUI `hueRotation()`."));
                    }
                }
                FilterFunction::Grayscale => {
                    if let Some(ratio) =
                        filter_fn_arg(raw, "grayscale").and_then(parse_css_ratio_or_percent)
                    {
                        filter_mods.push((
                            "grayscale",
                            format!("grayscale({})", format_num(ratio.clamp(0.0, 1.0))),
                        ));
                    } else {
                        state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for SwiftUI `grayscale()`."));
                    }
                }
                FilterFunction::Invert => {
                    if let Some(ratio) =
                        filter_fn_arg(raw, "invert").and_then(parse_css_ratio_or_percent)
                    {
                        if (ratio - 1.0).abs() < 1e-6 {
                            filter_mods.push(("colorInvert", "colorInvert(true)".to_string()));
                        } else if ratio.abs() < 1e-6 {
                            filter_mods.push(("colorInvert", "colorInvert(false)".to_string()));
                        } else {
                            state.push_unsupported(
                                span,
                                format!("Partial `filter: {raw}` is not supported by SwiftUI boolean `colorInvert()`."),
                            );
                        }
                    } else {
                        state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for SwiftUI `colorInvert()`."));
                    }
                }
                FilterFunction::None => {}
                other => state.push_unsupported(
                    span,
                    format!("Filter `{other:?}` (`{raw}`) has no `@expo/ui/swift-ui` modifier."),
                ),
            },
            // Typography (valid on Text; SwiftUI modifiers inherit via environment on containers,
            // but keeping strict host checking for text-specific layout matches Hozo's native rules)
            StyleProperty::TextColor(color) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(
                        span,
                        "`text-<color>` belongs on `<Text>` or `<TextInput>` in `@expo/ui/swift-ui`.",
                    );
                } else if let Some(rgba) = resolve_color_rgba(color, theme) {
                    text_color = Some(rgba);
                } else {
                    state.push_unsupported(
                        span,
                        format!("Text colour `{color:?}` cannot be resolved for `@expo/ui/swift-ui` `foregroundStyle()`."),
                    );
                }
            }
            StyleProperty::FontSize(len) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`text-<size>` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else if let Some(px) = length_px(len, theme) {
                    font_size = Some(px);
                } else {
                    state.push_unsupported(span, "Non-pixel `font-size` is unsupported in `@expo/ui/swift-ui` `font()`.");
                }
            }
            StyleProperty::FontWeight(weight) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`font-<weight>` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match weight.native(theme) {
                        Some(100) => font_weight = Some("ultraLight"),
                        Some(200) => font_weight = Some("thin"),
                        Some(300) => font_weight = Some("light"),
                        Some(400) => font_weight = Some("regular"),
                        Some(500) => font_weight = Some("medium"),
                        Some(600) => font_weight = Some("semibold"),
                        Some(700) => font_weight = Some("bold"),
                        Some(800) => font_weight = Some("heavy"),
                        Some(900) => font_weight = Some("black"),
                        other => state.push_unsupported(
                            span,
                            format!("`font-weight: {other:?}` has no `@expo/ui/swift-ui` `font({{ weight }})` mapping."),
                        ),
                    }
                }
            }
            StyleProperty::FontFamily(family) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`font-<family>` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match family {
                        FontFamily::Theme { name: "sans", .. } => font_design = Some("default"),
                        FontFamily::Theme { name: "serif", .. } => font_design = Some("serif"),
                        FontFamily::Theme { name: "mono", .. } => font_design = Some("monospaced"),
                        _ => {
                            let native_name = family.native(theme);
                            if !native_name.is_empty() {
                                font_family = Some(native_name);
                            }
                        }
                    }
                }
            }
            StyleProperty::FontVariant(variants) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`tabular-nums` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else if variants.len() == 1 && variants[0] == "tabular-nums" {
                    monospaced_digit = true;
                } else {
                    state.push_unsupported(
                        span,
                        format!("`font-variant: {variants:?}` is not supported by `@expo/ui/swift-ui` (only `tabular-nums` -> `monospacedDigit()`)."),
                    );
                }
            }
            StyleProperty::LineHeight(lh) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`leading-*` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match lh {
                        LineHeight::Length(len) | LineHeight::FontDefault(len) => {
                            match length_px(len, theme) {
                                Some(px) => line_height_px = Some(px),
                                None => state.push_unsupported(span, "Non-pixel `line-height` is unsupported in `@expo/ui/swift-ui`."),
                            }
                        }
                        LineHeight::Ratio(r) => line_height_ratio = Some(*r),
                    }
                }
            }
            StyleProperty::LeadingRegister(_) => {}
            StyleProperty::LetterSpacing(ls) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`tracking-*` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match ls {
                        LetterSpacing::Px(len) => match length_px(len, theme) {
                            Some(px) => kerning_px = Some(px),
                            None => state.push_unsupported(span, "Non-pixel `letter-spacing` cannot be lowered to `kerning()`."),
                        },
                        LetterSpacing::Em(em) => kerning_em = Some(em.0),
                    }
                }
            }
            StyleProperty::TextAlign(align) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`text-left/center/right` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match align {
                        TextAlign::Left | TextAlign::Css("start") => text_align = Some("leading"),
                        TextAlign::Center => text_align = Some("center"),
                        TextAlign::Right | TextAlign::Css("end") => text_align = Some("trailing"),
                        other => state.push_unsupported(
                            span,
                            format!("`text-align: {other:?}` is not accepted by `@expo/ui/swift-ui` `multilineTextAlignment()` (`leading` | `center` | `trailing`)."),
                        ),
                    }
                }
            }
            StyleProperty::TextTransform(tt) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`uppercase`/`lowercase` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match tt {
                        TextTransform::Uppercase => text_case = Some("uppercase"),
                        TextTransform::Lowercase => text_case = Some("lowercase"),
                        other => state.push_unsupported(
                            span,
                            format!("`text-transform: {other:?}` is not accepted by `@expo/ui/swift-ui` `textCase('uppercase' | 'lowercase')`."),
                        ),
                    }
                }
            }
            StyleProperty::TextDecorationLine(line) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`underline`/`line-through` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match *line {
                        "underline" => underline_active = Some(true),
                        "line-through" => strikethrough_active = Some(true),
                        "none" => {
                            underline_active = Some(false);
                            strikethrough_active = Some(false);
                        }
                        other => state.push_unsupported(
                            span,
                            format!("`text-decoration-line: {other}` is not supported by `@expo/ui/swift-ui`."),
                        ),
                    }
                }
            }
            StyleProperty::TextDecorationStyle(ds) => {
                has_decoration_aux = true;
                match ds {
                    DecorationStyle::Solid => decoration_pattern = "solid",
                    DecorationStyle::Dashed => decoration_pattern = "dash",
                    DecorationStyle::Dotted => decoration_pattern = "dot",
                    other => state.push_unsupported(
                        span,
                        format!("`text-decoration-style: {other:?}` is not supported by `@expo/ui/swift-ui` `LinePattern`."),
                    ),
                }
            }
            StyleProperty::TextDecorationColor(color) => {
                has_decoration_aux = true;
                if let Some(rgba) = resolve_color_rgba(color, theme) {
                    decoration_color = Some(rgba);
                } else {
                    state.push_unsupported(
                        span,
                        format!("Decoration colour `{color:?}` cannot be resolved for `@expo/ui/swift-ui`."),
                    );
                }
            }
            StyleProperty::LineClamp(clamp) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`line-clamp-*` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match clamp {
                        None => line_limit = Some(None),
                        Some(c) => match c.lines() {
                            Some(n) => line_limit = Some(Some(n)),
                            None => state.push_unsupported(span, "Arbitrary `line-clamp` is unsupported in `@expo/ui/swift-ui`."),
                        },
                    }
                }
            }
            StyleProperty::TextOverflow(to) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`truncate`/`text-ellipsis` belongs on `<Text>` in `@expo/ui/swift-ui`.");
                } else {
                    match to {
                        TextOverflow::Ellipsis => truncation_mode = Some("tail"),
                        TextOverflow::Clip => state.push_unsupported(
                            span,
                            "`text-clip` has no `@expo/ui/swift-ui` `truncationMode` equivalent (`head` | `middle` | `tail`).",
                        ),
                    }
                }
            }
            StyleProperty::WhiteSpace(WhiteSpace::NoWrap) if host == HostKind::Text => {
                line_limit = Some(Some(1));
            }
            StyleProperty::WhiteSpace(WhiteSpace::Normal) if host == HostKind::Text => {
                line_limit = Some(None);
            }
            StyleProperty::Keyword("font-style", "italic") if host == HostKind::Text => {
                is_italic = true;
            }
            StyleProperty::Keyword("font-style", "normal") if host == HostKind::Text => {}
            StyleProperty::Keyword("flex-wrap", "nowrap") => {}
            StyleProperty::UserSelect(sel) if host == HostKind::Text => match *sel {
                "text" | "all" | "auto" => {
                    state.require_modifier("textSelection");
                    out.modifiers.push("textSelection(true)".to_string());
                }
                "none" => {
                    state.require_modifier("textSelection");
                    out.modifiers.push("textSelection(false)".to_string());
                }
                other => state.push_unsupported(
                    span,
                    format!("`user-select: {other}` is not supported by `@expo/ui/swift-ui`."),
                ),
            },
            // Explicit refusal for all remaining properties (ZERO silent drops!)
            other => {
                state.push_unsupported(
                    span,
                    format!(
                        "`{}` is not supported by `@expo/ui/swift-ui@58.2.0`.",
                        describe_property(other)
                    ),
                );
            }
        }
    }

    // 1. Text modifiers (innermost)
    if font_size.is_some()
        || font_weight.is_some()
        || font_design.is_some()
        || font_family.is_some()
    {
        let mut fields = Vec::new();
        if let Some(fam) = font_family {
            fields.push(format!("family: {}", js_string(&fam)));
        }
        if let Some(sz) = font_size {
            fields.push(format!("size: {}", format_num(sz)));
        }
        if let Some(w) = font_weight {
            fields.push(format!("weight: '{w}'"));
        }
        if let Some(d) = font_design {
            fields.push(format!("design: '{d}'"));
        }
        state.require_modifier("font");
        out.modifiers
            .push(format!("font({{ {} }})", fields.join(", ")));
    }
    if is_italic {
        state.require_modifier("italic");
        out.modifiers.push("italic()".to_string());
    }
    if monospaced_digit {
        state.require_modifier("monospacedDigit");
        out.modifiers.push("monospacedDigit()".to_string());
    }
    if let Some(rgba) = text_color {
        state.require_modifier("foregroundStyle");
        out.modifiers
            .push(format!("foregroundStyle({})", format_swift_color(rgba)));
    }
    if let Some(px) = line_height_px {
        let base_fs = font_size.unwrap_or(17.0);
        let spacing = (px - base_fs).max(0.0);
        state.require_modifier("lineSpacing");
        out.modifiers
            .push(format!("lineSpacing({})", format_num(spacing)));
    } else if let Some(ratio) = line_height_ratio {
        if let Some(fs) = font_size {
            let spacing = (fs * ratio - fs).max(0.0);
            state.require_modifier("lineSpacing");
            out.modifiers
                .push(format!("lineSpacing({})", format_num(spacing)));
        } else {
            state.push_unsupported(
                span,
                "Unitless `leading-*` requires an explicit `text-<size>` on the same `<Text>` in `@expo/ui/swift-ui`.",
            );
        }
    }
    if let Some(px) = kerning_px {
        state.require_modifier("kerning");
        out.modifiers.push(format!("kerning({})", format_num(px)));
    } else if let Some(em) = kerning_em {
        if let Some(fs) = font_size {
            state.require_modifier("kerning");
            out.modifiers
                .push(format!("kerning({})", format_num(fs * em)));
        } else {
            state.push_unsupported(
                span,
                "Relative `tracking-*` (em) requires an explicit `text-<size>` on the same `<Text>` in `@expo/ui/swift-ui`.",
            );
        }
    }
    if let Some(align) = text_align {
        state.require_modifier("multilineTextAlignment");
        out.modifiers
            .push(format!("multilineTextAlignment('{align}')"));
    }
    if let Some(tc) = text_case {
        state.require_modifier("textCase");
        out.modifiers.push(format!("textCase('{tc}')"));
    }
    if underline_active.is_none() && strikethrough_active.is_none() && has_decoration_aux {
        state.push_unsupported(
            span,
            "Decoration colour/style requires `underline` or `line-through` on the same `<Text>` in `@expo/ui/swift-ui`.",
        );
    }
    if let Some(active) = underline_active {
        state.require_modifier("underline");
        let mut fields = vec![
            format!("isActive: {active}"),
            format!("pattern: '{decoration_pattern}'"),
        ];
        if let Some(c) = decoration_color {
            fields.push(format!("color: {}", format_swift_color(c)));
        }
        out.modifiers
            .push(format!("underline({{ {} }})", fields.join(", ")));
    }
    if let Some(active) = strikethrough_active {
        state.require_modifier("strikethrough");
        let mut fields = vec![
            format!("isActive: {active}"),
            format!("pattern: '{decoration_pattern}'"),
        ];
        if let Some(c) = decoration_color {
            fields.push(format!("color: {}", format_swift_color(c)));
        }
        out.modifiers
            .push(format!("strikethrough({{ {} }})", fields.join(", ")));
    }
    if let Some(limit) = line_limit {
        state.require_modifier("lineLimit");
        match limit {
            Some(n) => out.modifiers.push(format!("lineLimit({n})")),
            None => out.modifiers.push("lineLimit()".to_string()),
        }
    }
    if let Some(mode) = truncation_mode {
        state.require_modifier("truncationMode");
        out.modifiers.push(format!("truncationMode('{mode}')"));
    }

    // 2. Padding (innermost container modifier so background paints padded area)
    if let Some(pad_mod) = build_swift_padding(pad_top, pad_bottom, pad_leading, pad_trailing) {
        state.require_modifier("padding");
        out.modifiers.push(pad_mod);
        out.has_custom_button_chrome = true;
    }

    // 3. Frame (fixed overload and flexible overload emitted separately so `tsc` overloads stay valid!)
    if fixed_width.is_some() || fixed_height.is_some() {
        let mut fields = Vec::new();
        if let Some(w) = fixed_width {
            fields.push(format!("width: {}", format_num(w)));
        }
        if let Some(h) = fixed_height {
            fields.push(format!("height: {}", format_num(h)));
        }
        state.require_modifier("frame");
        out.modifiers
            .push(format!("frame({{ {} }})", fields.join(", ")));
    }
    if min_width.is_some() || max_width.is_some() || min_height.is_some() || max_height.is_some() {
        let mut fields = Vec::new();
        if let Some(v) = min_width {
            fields.push(format!("minWidth: {}", format_num(v)));
        }
        if let Some(v) = max_width {
            fields.push(format!("maxWidth: {v}"));
        }
        if let Some(v) = min_height {
            fields.push(format!("minHeight: {}", format_num(v)));
        }
        if let Some(v) = max_height {
            fields.push(format!("maxHeight: {v}"));
        }
        state.require_modifier("frame");
        out.modifiers
            .push(format!("frame({{ {} }})", fields.join(", ")));
    }

    // 4. Aspect ratio / image contentMode
    if aspect_ratio.is_some() || content_mode.is_some() {
        let mut fields = Vec::new();
        if let Some(r) = aspect_ratio {
            fields.push(format!("ratio: {}", format_num(r)));
        }
        if let Some(m) = content_mode {
            fields.push(format!("contentMode: '{m}'"));
        }
        state.require_modifier("aspectRatio");
        out.modifiers
            .push(format!("aspectRatio({{ {} }})", fields.join(", ")));
    }

    // 5. Background (solid or linear gradient)
    finalize_swift_background(
        bg_color,
        gradient_kind.as_ref(),
        &gradient_stops,
        has_gradient_stop,
        span,
        state,
        &mut out.modifiers,
    );

    // 6. Border (uniform only)
    finalize_swift_border(
        &border_widths,
        uniform_border_color,
        &border_colors,
        border_style,
        uniform_radius,
        span,
        state,
        &mut out.modifiers,
    );

    // 7. Corner radius / clip
    if per_corner_set {
        state.push_unsupported(
            span,
            "Per-corner radii (`rounded-t-*`, `rounded-tl-*`, etc.) are not supported by `@expo/ui/swift-ui` `clipShape()` / `cornerRadius()`.",
        );
    }
    if let Some((r, is_full)) = uniform_radius {
        state.require_modifier("clipShape");
        if is_full {
            out.modifiers.push("clipShape('capsule')".to_string());
        } else if r == 0.0 {
            out.modifiers.push("clipShape('rectangle')".to_string());
        } else {
            out.modifiers
                .push(format!("clipShape('roundedRectangle', {})", format_num(r)));
        }
    } else if overflow_clip {
        state.require_modifier("clipped");
        out.modifiers.push("clipped(true)".to_string());
    }

    // 8. Shadows
    finalize_swift_shadow(
        outer_shadow.as_deref(),
        outer_shadow_color,
        has_shadow_modifier,
        span,
        state,
        &mut out.modifiers,
    );

    // 9. Opacity, transforms, filters
    if let Some(alpha) = opacity_val {
        state.require_modifier("opacity");
        out.modifiers
            .push(format!("opacity({})", format_num(alpha)));
    }
    if offset_x.is_some() || offset_y.is_some() {
        let mut fields = Vec::new();
        if let Some(x) = offset_x {
            fields.push(format!("x: {}", format_num(x)));
        }
        if let Some(y) = offset_y {
            fields.push(format!("y: {}", format_num(y)));
        }
        state.require_modifier("offset");
        out.modifiers
            .push(format!("offset({{ {} }})", fields.join(", ")));
    }
    if let Some(deg) = rotate_deg {
        state.require_modifier("rotationEffect");
        out.modifiers
            .push(format!("rotationEffect({})", format_num(deg)));
    }
    match (scale_x, scale_y) {
        (Some(x), Some(y)) if (x - y).abs() < 1e-9 => {
            state.require_modifier("scaleEffect");
            out.modifiers
                .push(format!("scaleEffect({})", format_num(x)));
        }
        (Some(x), Some(y)) => {
            state.require_modifier("scaleEffect");
            out.modifiers.push(format!(
                "scaleEffect({{ x: {}, y: {} }})",
                format_num(x),
                format_num(y)
            ));
        }
        (Some(x), None) => {
            state.require_modifier("scaleEffect");
            out.modifiers
                .push(format!("scaleEffect({{ x: {}, y: 1 }})", format_num(x)));
        }
        (None, Some(y)) => {
            state.require_modifier("scaleEffect");
            out.modifiers
                .push(format!("scaleEffect({{ x: 1, y: {} }})", format_num(y)));
        }
        (None, None) => {}
    }
    for (import_name, call) in filter_mods {
        state.require_modifier(import_name);
        out.modifiers.push(call);
    }

    // 10. zIndex & hidden
    if let Some(z) = z_index_val {
        state.require_modifier("zIndex");
        out.modifiers.push(format!("zIndex({z})"));
    }
    if is_hidden {
        state.require_modifier("hidden");
        out.modifiers.push("hidden(true)".to_string());
    }

    out
}

fn build_swift_padding(
    top: Option<f64>,
    bottom: Option<f64>,
    leading: Option<f64>,
    trailing: Option<f64>,
) -> Option<String> {
    if top.is_none() && bottom.is_none() && leading.is_none() && trailing.is_none() {
        return None;
    }
    if let (Some(t), Some(b), Some(l), Some(r)) = (top, bottom, leading, trailing) {
        if (t - b).abs() < 1e-9 && (b - l).abs() < 1e-9 && (l - r).abs() < 1e-9 {
            return Some(format!("padding({{ all: {} }})", format_num(t)));
        }
    }
    let mut fields = Vec::new();
    match (top, bottom) {
        (Some(t), Some(b)) if (t - b).abs() < 1e-9 => {
            fields.push(format!("vertical: {}", format_num(t)));
        }
        _ => {
            if let Some(t) = top {
                fields.push(format!("top: {}", format_num(t)));
            }
            if let Some(b) = bottom {
                fields.push(format!("bottom: {}", format_num(b)));
            }
        }
    }
    match (leading, trailing) {
        (Some(l), Some(r)) if (l - r).abs() < 1e-9 => {
            fields.push(format!("horizontal: {}", format_num(l)));
        }
        _ => {
            if let Some(l) = leading {
                fields.push(format!("leading: {}", format_num(l)));
            }
            if let Some(r) = trailing {
                fields.push(format!("trailing: {}", format_num(r)));
            }
        }
    }
    Some(format!("padding({{ {} }})", fields.join(", ")))
}

fn record_bw(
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
            "Non-pixel border width is unsupported in `@expo/ui/swift-ui`.",
        ),
    }
}

fn record_bc(
    side: usize,
    color: &Color,
    theme: &Theme,
    span: SourceSpan,
    state: &mut LowerState,
    sides: &mut [Option<(u8, u8, u8, u8)>; 4],
) {
    match resolve_color_rgba(color, theme) {
        Some(rgba) => sides[side] = Some(rgba),
        None => state.push_unsupported(
            span,
            format!("Border colour `{color:?}` cannot be resolved for `@expo/ui/swift-ui`."),
        ),
    }
}

fn finalize_swift_background(
    bg_color: Option<(u8, u8, u8, u8)>,
    gradient: Option<&(GradientKind, String)>,
    stops: &[Option<(u8, u8, u8, u8)>; 3],
    has_stop: bool,
    span: SourceSpan,
    state: &mut LowerState,
    mods: &mut Vec<String>,
) {
    if let Some((kind, prelude)) = gradient {
        if *kind != GradientKind::Linear {
            state.push_unsupported(
                span,
                format!("`{}` gradients are not lowered to `@expo/ui/swift-ui` (linear gradients only).", kind.css()),
            );
            return;
        }
        let mut colors = Vec::new();
        if let Some(c) = stops[0] {
            colors.push(c);
        }
        if let Some(c) = stops[1] {
            colors.push(c);
        }
        if let Some(c) = stops[2] {
            colors.push(c);
        } else if !colors.is_empty() {
            colors.push((0, 0, 0, 0));
        }
        if colors.len() < 2 {
            state.push_unsupported(
                span,
                "`@expo/ui/swift-ui` `linearGradient` background requires at least two colour stops (`from-*` / `to-*`).",
            );
            return;
        }
        let ((sx, sy), (ex, ey)) = parse_linear_gradient_points(prelude);
        let list = colors
            .into_iter()
            .map(format_swift_color)
            .collect::<Vec<_>>()
            .join(", ");
        state.require_modifier("background");
        mods.push(format!(
            "background({{ type: 'linearGradient', colors: [{list}], startPoint: {{ x: {}, y: {} }}, endPoint: {{ x: {}, y: {} }} }})",
            format_num(sx),
            format_num(sy),
            format_num(ex),
            format_num(ey),
        ));
        return;
    }

    if has_stop {
        state.push_unsupported(
            span,
            "Gradient stops (`from-*`/`via-*`/`to-*`) without `bg-linear-*` cannot emit a SwiftUI `linearGradient`.",
        );
    }

    if let Some(rgba) = bg_color {
        state.require_modifier("background");
        mods.push(format!("background({})", format_swift_color(rgba)));
    }
}

#[allow(clippy::too_many_arguments)]
fn finalize_swift_border(
    widths: &[Option<f64>; 4],
    uniform_color: Option<(u8, u8, u8, u8)>,
    side_colors: &[Option<(u8, u8, u8, u8)>; 4],
    border_style: BorderStyle,
    radius: Option<(f64, bool)>,
    span: SourceSpan,
    state: &mut LowerState,
    mods: &mut Vec<String>,
) {
    let width = if widths.iter().all(Option::is_none) {
        None
    } else if let [Some(t), Some(r), Some(b), Some(l)] = *widths {
        if (t - r).abs() < 1e-9 && (r - b).abs() < 1e-9 && (b - l).abs() < 1e-9 {
            Some(t)
        } else {
            state.push_unsupported(
                span,
                "Per-side border widths (`border-t-*`, etc.) are not supported by `@expo/ui/swift-ui` `border()`.",
            );
            return;
        }
    } else {
        state.push_unsupported(
            span,
            "Per-side border widths (`border-t-*`, etc.) are not supported by `@expo/ui/swift-ui` `border()`.",
        );
        return;
    };

    let color = if side_colors.iter().all(Option::is_none) {
        uniform_color
    } else if let [Some(t), Some(r), Some(b), Some(l)] = *side_colors {
        if t == r && r == b && b == l {
            Some(t)
        } else {
            state.push_unsupported(
                span,
                "Per-side border colours are not supported by `@expo/ui/swift-ui` `border()`.",
            );
            return;
        }
    } else {
        state.push_unsupported(
            span,
            "Per-side border colours are not supported by `@expo/ui/swift-ui` `border()`.",
        );
        return;
    };

    if width.is_none() && color.is_none() {
        if matches!(border_style, BorderStyle::Dashed | BorderStyle::Dotted) {
            state.push_unsupported(
                span,
                "`border-dashed`/`border-dotted` requires an explicit border width or colour in `@expo/ui/swift-ui`.",
            );
        }
        return;
    }

    let w = width.unwrap_or(1.0);
    let c = color.unwrap_or((0, 0, 0, 0xff));
    if matches!(border_style, BorderStyle::Dashed | BorderStyle::Dotted) || radius.is_some() {
        state.require_modifier("strokeBorder");
        let dash = match border_style {
            BorderStyle::Dashed => ", dash: [6, 4]",
            BorderStyle::Dotted => ", dash: [2, 2]",
            _ => "",
        };
        let shape_part = match radius {
            Some((_, true)) => ", shape: 'capsule'".to_string(),
            Some((r, false)) if r > 0.0 => {
                format!(
                    ", shape: 'roundedRectangle', cornerRadius: {}",
                    format_num(r)
                )
            }
            _ => ", shape: 'rectangle'".to_string(),
        };
        mods.push(format!(
            "strokeBorder({{ content: {}, style: {{ lineWidth: {}{dash} }}{shape_part} }})",
            format_swift_color(c),
            format_num(w),
        ));
    } else {
        state.require_modifier("border");
        mods.push(format!(
            "border({{ content: {}, width: {} }})",
            format_swift_color(c),
            format_num(w),
        ));
    }
}

fn finalize_swift_shadow(
    outer_shadow: Option<&str>,
    override_color: Option<(u8, u8, u8, u8)>,
    has_modifier: bool,
    span: SourceSpan,
    state: &mut LowerState,
    mods: &mut Vec<String>,
) {
    let Some(raw) = outer_shadow else {
        if has_modifier || override_color.is_some() {
            state.push_unsupported(
                span,
                "Shadow colour modifier without a `shadow-*` utility has no standalone target in `@expo/ui/swift-ui`.",
            );
        }
        return;
    };
    if raw == "none" {
        return;
    }
    let Some(resolved) = hozo_ir::resolve_native_box_shadow(raw) else {
        state.push_unsupported(
            span,
            format!("Box shadow `{raw}` cannot be resolved statically for `@expo/ui/swift-ui`."),
        );
        return;
    };
    let Some(layers) = parse_shadow_layers(&resolved, override_color, false) else {
        state.push_unsupported(
            span,
            format!("Box shadow `{raw}` cannot be converted to `@expo/ui/swift-ui` `shadow()`."),
        );
        return;
    };
    for layer in layers {
        if layer.inset {
            state.push_unsupported(
                span,
                "Inset shadows are not supported by `@expo/ui/swift-ui` `shadow()`.",
            );
            continue;
        }
        state.require_modifier("shadow");
        mods.push(format!(
            "shadow({{ radius: {}, x: {}, y: {}, color: {} }})",
            format_num(layer.blur),
            format_num(layer.offset_x),
            format_num(layer.offset_y),
            format_swift_color(layer.color),
        ));
    }
}
