//! `@expo/ui/jetpack-compose` + `@expo/ui/jetpack-compose/modifiers` lowering (`@expo/ui@58.2.0`).
//!
//! Jetpack Compose modifiers apply **outside-in** (left to right, matching
//! `@expo/ui`'s own `transformStyle.android.js`):
//!   zIndex/weight -> sizing -> transforms/alpha/blur -> dropShadow -> border/clip/background
//!   -> innerShadow -> scroll -> padding -> clickable -> semantics -> testID

use hozo_ir::{
    AccessibilityRole, Align, BorderStyle, Child, Color, Dimension, ExprRef, FilterFunction,
    FlexDirection, FlexShorthand, FontFamily, HeadingLevel, Justify, Length, LetterSpacing,
    LineHeight, Node, Overflow, Primitive, Radius, SourceSpan, StyleProperty, TextAlign,
    TextOverflow, Theme, TransformFunction, WhiteSpace,
};

use crate::expr::{escape_jsx_text, render_condition_expr, source_text};
use crate::style::js_string;

use super::{
    build_modifiers_attr, describe_property, diagnose_dynamic_classes, dimension_px, filter_fn_arg,
    format_compose_color, format_element, format_num, host_kind, is_default_display, length_px,
    lower_dispatch, lower_verbatim, parse_css_px_token, parse_shadow_layers, resolve_color_rgba,
    resolve_expo_condition, resolve_radius_px, ConditionOutcome, HostKind, LowerState,
};

#[derive(Default)]
struct ComposeCompiledGroup {
    direction: Option<FlexDirection>,
    flex_wrap: bool,
    align_items: Option<Align>,
    justify_content: Option<Justify>,
    gap_px: Option<f64>,
    row_gap_px: Option<f64>,
    col_gap_px: Option<f64>,
    modifiers: Vec<String>,
    /// Compose `<Text>` top-level props (`color`, `maxLines`, `overflow`, `softWrap`).
    text_props: Vec<(String, String)>,
    /// Compose `<Text style={{ ... }}>` (`TextStyle`) or `<BasicTextField textStyle={{ ... }}>`.
    text_style: Vec<(String, String)>,
    /// Compose `<Image contentScale="..." />`.
    image_content_scale: Option<&'static str>,
    /// Compose `<Button colors={{ containerColor }} />` when bg is set on Button.
    button_container_color: Option<String>,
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
                "Primitive `{:?}` has no `@expo/ui/jetpack-compose` host equivalent.",
                node.primitive
            ),
        );
        return (source_text(source, ExprRef(node.span)).to_string(), false);
    };

    diagnose_dynamic_classes(node, state);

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
    let mut guarded_compiled: Vec<(String, ComposeCompiledGroup)> = Vec::new();
    for (guard, props) in &guarded_groups {
        let compiled = compile_property_group(props, host, node.span, theme, state);
        if compiled.direction.is_some()
            || compiled.flex_wrap
            || compiled.align_items.is_some()
            || compiled.justify_content.is_some()
            || compiled.gap_px.is_some()
        {
            state.push_unwired_variant(
                node.span,
                "Conditional Row/Column/FlowRow arrangement or alignment cannot be toggled through Compose modifiers.",
            );
        }
        guarded_compiled.push((guard.clone(), compiled));
    }

    let mut attrs: Vec<String> = Vec::new();
    let mut extra_mods: Vec<String> = Vec::new();
    let mut scroll_mods: Vec<String> = Vec::new();

    let is_row = matches!(base.direction, Some(FlexDirection::Row));
    let is_flow_row = is_row && base.flex_wrap;
    if base.flex_wrap && !is_row {
        state.push_unsupported(
            node.span,
            "`flex-wrap: wrap` on a column has no `@expo/ui/jetpack-compose` `FlowColumn` host (only `FlowRow` for horizontal wrapping).",
        );
    }

    let is_horizontal_scroll =
        host == HostKind::ScrollView && node.props.scroll_horizontal.is_some();

    let tag: &'static str = match host {
        HostKind::View | HostKind::Pressable | HostKind::Link => {
            if is_flow_row {
                state.require_ui("FlowRow");
                "FlowRow"
            } else if is_row {
                state.require_ui("Row");
                "Row"
            } else {
                state.require_ui("Column");
                "Column"
            }
        }
        HostKind::ScrollView => {
            if is_horizontal_scroll {
                state.require_ui("Row");
                state.require_modifier("horizontalScroll");
                scroll_mods.push("horizontalScroll()".to_string());
                "Row"
            } else {
                state.require_ui("Column");
                state.require_modifier("verticalScroll");
                scroll_mods.push("verticalScroll()".to_string());
                "Column"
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
        HostKind::TextInput => {
            state.require_ui("BasicTextField");
            "BasicTextField"
        }
        HostKind::Image => {
            state.require_ui("Image");
            "Image"
        }
        HostKind::Separator => {
            state.require_ui("HorizontalDivider");
            "HorizontalDivider"
        }
        HostKind::Progress => {
            state.require_ui("LinearProgressIndicator");
            "LinearProgressIndicator"
        }
    };

    // Layout arrangement & alignment props on Column / Row / FlowRow.
    if matches!(
        host,
        HostKind::View | HostKind::Pressable | HostKind::Link | HostKind::ScrollView
    ) {
        emit_compose_layout_props(tag, &base, node.span, state, &mut attrs);
    } else if (base.gap_px.is_some()
        || base.justify_content.is_some()
        || base.align_items.is_some())
        && host != HostKind::Button
    {
        state.push_unsupported(
            node.span,
            format!("Layout arrangement/alignment props belong on Column/Row/FlowRow in `@expo/ui/jetpack-compose`, not `<{tag}>`."),
        );
    }

    // Emit Compose `<Text>` top-level props + `style={{ ... }}`
    if host == HostKind::Text {
        emit_merged_text_props(&base, &guarded_compiled, &mut attrs);
        emit_merged_object_prop(
            "style",
            &base.text_style,
            &guarded_compiled,
            |g| &g.text_style,
            &mut attrs,
        );
    } else if host == HostKind::TextInput {
        emit_merged_object_prop(
            "textStyle",
            &base.text_style,
            &guarded_compiled,
            |g| &g.text_style,
            &mut attrs,
        );
    }

    // Emit Compose `<Image contentScale={...} />`
    if host == HostKind::Image {
        let overrides: Vec<(&str, &str)> = guarded_compiled
            .iter()
            .filter_map(|(guard, g)| g.image_content_scale.map(|s| (guard.as_str(), s)))
            .collect();
        if overrides.is_empty() {
            if let Some(scale) = base.image_content_scale {
                attrs.push(format!("contentScale=\"{scale}\""));
            }
        } else {
            let mut expr = base
                .image_content_scale
                .map_or_else(|| "undefined".to_string(), js_string);
            for (guard, scale) in overrides {
                expr = format!("({guard} ? {} : {expr})", js_string(scale));
            }
            attrs.push(format!("contentScale={{{expr}}}"));
        }
    }

    // Emit Compose `<Button colors={{ containerColor }} />`
    if host == HostKind::Button {
        emit_button_colors(&base, &guarded_compiled, &mut attrs);
    }

    // Host-specific props & event modifiers.
    let mut placeholder_slot: Option<String> = None;
    lower_host_props(
        node,
        host,
        source,
        state,
        &mut attrs,
        &mut extra_mods,
        &mut placeholder_slot,
    );

    // Accessibility (`semantics` + `testID`) — explicitly diagnoses Compose parity gaps!
    lower_accessibility(node, host, source, state, &mut attrs, &mut extra_mods);

    // Combine modifiers: base -> scroll -> guarded -> extra (outside-in).
    let mut base_mods = base.modifiers;
    base_mods.extend(scroll_mods);
    let guarded_mod_lists: Vec<(String, Vec<String>)> = guarded_compiled
        .into_iter()
        .filter(|(_, g)| !g.modifiers.is_empty())
        .map(|(guard, g)| (guard, g.modifiers))
        .collect();

    if !extra_mods.is_empty() && !guarded_mod_lists.is_empty() {
        let mut parts = base_mods;
        for (guard, mods) in &guarded_mod_lists {
            parts.push(format!("...({guard} ? [{}] : [])", mods.join(", ")));
        }
        parts.extend(extra_mods);
        attrs.push(format!("modifiers={{[{}]}}", parts.join(", ")));
    } else {
        base_mods.extend(extra_mods);
        if let Some(mod_attr) = build_modifiers_attr(&base_mods, &guarded_mod_lists) {
            attrs.push(mod_attr);
        }
    }

    if matches!(
        host,
        HostKind::Image | HostKind::Separator | HostKind::Progress
    ) {
        return (format_element(tag, &attrs, None), true);
    }

    if host == HostKind::TextInput {
        return (
            format_element(tag, &attrs, placeholder_slot.as_deref()),
            true,
        );
    }

    if node.children.is_empty() {
        return (format_element(tag, &attrs, None), true);
    }

    let mut inner = String::new();
    for child in &node.children {
        match child {
            Child::Node(child_node) => {
                let (child_jsx, _) = lower_dispatch(child_node, source, theme, state);
                inner.push_str(&child_jsx);
            }
            Child::Text(t) => inner.push_str(&escape_jsx_text(t)),
            Child::Verbatim {
                source: expr,
                nested,
                ..
            } => {
                inner.push_str(&lower_verbatim(*expr, nested, source, theme, state));
            }
        }
    }
    (format_element(tag, &attrs, Some(&inner)), true)
}

fn emit_compose_layout_props(
    tag: &'static str,
    base: &ComposeCompiledGroup,
    span: SourceSpan,
    state: &mut LowerState,
    attrs: &mut Vec<String>,
) {
    let is_row = matches!(tag, "Row" | "FlowRow");
    let main_gap = if is_row {
        base.col_gap_px.or(base.gap_px)
    } else {
        base.row_gap_px.or(base.gap_px)
    };
    let cross_gap = if is_row {
        base.row_gap_px
    } else {
        base.col_gap_px
    };

    // Arrangement (main axis)
    let arrangement_prop = if is_row {
        "horizontalArrangement"
    } else {
        "verticalArrangement"
    };
    match (base.justify_content, main_gap) {
        (Some(j), Some(_)) if !matches!(j, Justify::Start) => {
            state.push_unsupported(
                span,
                format!(
                    "`@expo/ui/jetpack-compose` `{arrangement_prop}` cannot combine `{j:?}` with `spacedBy` (`gap-*`) simultaneously."
                ),
            );
        }
        (Some(j), _) => {
            let mapped = if is_row {
                match j {
                    Justify::Start => Some("'start'"),
                    Justify::Center => Some("'center'"),
                    Justify::End => Some("'end'"),
                    Justify::Between => Some("'spaceBetween'"),
                    Justify::Around => Some("'spaceAround'"),
                    Justify::Evenly => Some("'spaceEvenly'"),
                    _ => None,
                }
            } else {
                match j {
                    Justify::Start => Some("'top'"),
                    Justify::Center => Some("'center'"),
                    Justify::End => Some("'bottom'"),
                    Justify::Between => Some("'spaceBetween'"),
                    Justify::Around => Some("'spaceAround'"),
                    Justify::Evenly => Some("'spaceEvenly'"),
                    _ => None,
                }
            };
            match mapped {
                Some(v) => attrs.push(format!("{arrangement_prop}={{{v}}}").replace("{'", "\"").replace("'}", "\"")),
                None => state.push_unsupported(
                    span,
                    format!("`justify-content: {j:?}` is not supported by `@expo/ui/jetpack-compose` `{arrangement_prop}`."),
                ),
            }
        }
        (None, Some(gap)) => {
            attrs.push(format!(
                "{arrangement_prop}={{{{ spacedBy: {} }}}}",
                format_num(gap)
            ));
        }
        (None, None) => {}
    }

    if tag == "FlowRow" {
        if let Some(vg) = cross_gap.or(base.gap_px) {
            attrs.push(format!(
                "verticalArrangement={{{{ spacedBy: {} }}}}",
                format_num(vg)
            ));
        }
    } else if cross_gap.is_some() {
        state.push_unsupported(
            span,
            format!("Cross-axis gap is not supported on `@expo/ui/jetpack-compose` `<{tag}>`."),
        );
    }

    // Alignment (cross axis)
    if let Some(align) = base.align_items {
        if tag == "FlowRow" {
            // FlowRow does not expose verticalAlignment prop in @expo/ui@58.2.0.
            if !matches!(align, Align::Start) {
                state.push_unsupported(
                    span,
                    "`@expo/ui/jetpack-compose` `<FlowRow>` does not expose `verticalAlignment` (`items-*`).",
                );
            }
        } else if is_row {
            match align {
                Align::Start => attrs.push("verticalAlignment=\"top\"".to_string()),
                Align::Center => attrs.push("verticalAlignment=\"center\"".to_string()),
                Align::End => attrs.push("verticalAlignment=\"bottom\"".to_string()),
                other => state.push_unsupported(
                    span,
                    format!("`align-items: {other:?}` is not supported by `@expo/ui/jetpack-compose` `<Row verticalAlignment>`."),
                ),
            }
        } else {
            match align {
                Align::Start => attrs.push("horizontalAlignment=\"start\"".to_string()),
                Align::Center => attrs.push("horizontalAlignment=\"center\"".to_string()),
                Align::End => attrs.push("horizontalAlignment=\"end\"".to_string()),
                other => state.push_unsupported(
                    span,
                    format!("`align-items: {other:?}` is not supported by `@expo/ui/jetpack-compose` `<Column horizontalAlignment>`."),
                ),
            }
        }
    }
}

fn emit_merged_text_props(
    base: &ComposeCompiledGroup,
    guarded: &[(String, ComposeCompiledGroup)],
    attrs: &mut Vec<String>,
) {
    let mut keys: Vec<String> = base.text_props.iter().map(|(k, _)| k.clone()).collect();
    for (_, g) in guarded {
        for (k, _) in &g.text_props {
            if !keys.contains(k) {
                keys.push(k.clone());
            }
        }
    }
    for key in keys {
        let base_val = base
            .text_props
            .iter()
            .find(|(k, _)| k == &key)
            .map(|(_, v)| v.clone());
        let overrides: Vec<(&str, &str)> = guarded
            .iter()
            .filter_map(|(guard, g)| {
                g.text_props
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
}

fn emit_merged_object_prop<F>(
    prop_name: &str,
    base: &[(String, String)],
    guarded: &[(String, ComposeCompiledGroup)],
    pick: F,
    attrs: &mut Vec<String>,
) where
    F: Fn(&ComposeCompiledGroup) -> &[(String, String)],
{
    let guarded_parts: Vec<(&str, &[(String, String)])> = guarded
        .iter()
        .filter_map(|(g, grp)| {
            let slice = pick(grp);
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

fn emit_button_colors(
    base: &ComposeCompiledGroup,
    guarded: &[(String, ComposeCompiledGroup)],
    attrs: &mut Vec<String>,
) {
    let overrides: Vec<(&str, &str)> = guarded
        .iter()
        .filter_map(|(guard, g)| {
            g.button_container_color
                .as_deref()
                .map(|c| (guard.as_str(), c))
        })
        .collect();
    if base.button_container_color.is_none() && overrides.is_empty() {
        return;
    }
    let expr = if overrides.is_empty() {
        base.button_container_color.clone().unwrap()
    } else {
        let mut e = base
            .button_container_color
            .clone()
            .unwrap_or_else(|| "undefined".to_string());
        for (guard, color) in overrides {
            e = format!("({guard} ? {color} : {e})");
        }
        e
    };
    attrs.push(format!("colors={{{{ containerColor: {expr} }}}}"));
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

fn lower_host_props(
    node: &Node,
    host: HostKind,
    source: &str,
    state: &mut LowerState,
    attrs: &mut Vec<String>,
    extra_mods: &mut Vec<String>,
    placeholder_slot: &mut Option<String>,
) {
    let props = &node.props;
    match host {
        HostKind::Button => {
            if let Some(on_press) = props.on_press {
                attrs.push(format!("onClick={{{}}}", source_text(source, on_press)));
            }
            if let Some(disabled) = props.effective_disabled() {
                attrs.push(format!(
                    "enabled={{!({})}}",
                    render_condition_expr(source, &disabled)
                ));
            }
        }
        HostKind::Pressable | HostKind::Link => {
            if let Some(on_press) = props.on_press {
                state.require_modifier("clickable");
                extra_mods.push(format!("clickable({})", source_text(source, on_press)));
            }
            if host == HostKind::Link && props.on_press.is_none() {
                state.push_unsupported(
                    node.span,
                    "`@expo/ui/jetpack-compose` has no dedicated `<Link>` component; supply `onPress` or bridge via React Native Linking.",
                );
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
                attrs.push(format!("value={{{state_expr}}}"));
            }
            if let Some(val) = find_passthrough_attr(node, "value") {
                state.push_unsupported(
                    val.span.0,
                    "`@expo/ui/jetpack-compose` `<BasicTextField>` takes `ObservableState<string>` via `useNativeState()`, not a controlled React `value` string prop.",
                );
            }
            if let Some(placeholder) = find_passthrough_attr(node, "placeholder") {
                state.require_ui("Text");
                let text_child = match &placeholder.literal {
                    Some(lit) => escape_jsx_text(lit),
                    None => format!(
                        "{{{}}}",
                        extract_attr_value_expr(
                            &source_text(source, placeholder.span),
                            "placeholder"
                        )
                    ),
                };
                *placeholder_slot = Some(format!(
                    "<BasicTextField.Placeholder><Text>{text_child}</Text></BasicTextField.Placeholder>"
                ));
            }
            if let Some(on_change) = props.text_input.on_change_text {
                attrs.push(format!(
                    "onValueChange={{{}}}",
                    source_text(source, on_change)
                ));
            }
            if let Some(disabled) = props.effective_disabled() {
                attrs.push(format!(
                    "enabled={{!({})}}",
                    render_condition_expr(source, &disabled)
                ));
            }
            if let Some(read_only) = &props.text_input.read_only {
                attrs.push(format!(
                    "readOnly={{{}}}",
                    render_condition_expr(source, read_only)
                ));
            }
            if let Some(multiline) = &props.text_input.multiline {
                attrs.push(format!(
                    "singleLine={{!({})}}",
                    render_condition_expr(source, multiline)
                ));
            }
            if let Some(secure) = &props.text_input.secure_text_entry {
                attrs.push(format!(
                    "visualTransformation={{({}) ? 'password' : 'none'}}",
                    render_condition_expr(source, secure)
                ));
            }
            if let Some(kb) = props
                .text_input
                .input_mode
                .as_deref()
                .or(props.text_input.keyboard_type.as_deref())
            {
                let mapped = match kb {
                    "email" | "email-address" => Some("email"),
                    "numeric" | "number-pad" => Some("number"),
                    "decimal" | "decimal-pad" => Some("decimal"),
                    "tel" | "phone-pad" => Some("phone"),
                    "url" => Some("uri"),
                    "text" | "default" => Some("text"),
                    _ => None,
                };
                match mapped {
                    Some(ckb) => attrs.push(format!("keyboardOptions={{{{ keyboardType: '{ckb}' }}}}")),
                    None => state.push_unsupported(
                        node.span,
                        format!("Keyboard type `{kb}` has no `@expo/ui/jetpack-compose` `TextFieldKeyboardType` mapping."),
                    ),
                }
            }
        }
        HostKind::Image => {
            if let Some(src) = props.image_src {
                let expr = source_text(source, src);
                attrs.push(format!("source={{{{ uri: {expr} }}}}"));
            }
            if let Some(alt) = find_passthrough_attr(node, "alt") {
                let expr = match &alt.literal {
                    Some(lit) => js_string(lit),
                    None => {
                        extract_attr_value_expr(&source_text(source, alt.span), "alt").to_string()
                    }
                };
                attrs.push(format!("contentDescription={{{expr}}}"));
            } else if let Some(label) = props.accessibility_label {
                attrs.push(format!(
                    "contentDescription={{{}}}",
                    source_text(source, label)
                ));
            }
        }
        HostKind::ScrollView => {
            if props.shows_vertical_scroll_indicator.is_some()
                || props.shows_horizontal_scroll_indicator.is_some()
            {
                state.push_unsupported(
                    node.span,
                    "`@expo/ui/jetpack-compose` `verticalScroll()`/`horizontalScroll()` modifiers do not expose `showsVerticalScrollIndicator`/`showsHorizontalScrollIndicator`.",
                );
            }
        }
        HostKind::Progress => {
            if let Some(val) = find_passthrough_attr(node, "value") {
                let expr = match &val.literal {
                    Some(lit) => lit.clone(),
                    None => {
                        extract_attr_value_expr(&source_text(source, val.span), "value").to_string()
                    }
                };
                attrs.push(format!("progress={{{expr}}}"));
            }
        }
        HostKind::View | HostKind::Text | HostKind::Separator => {
            if let Some(on_press) = props.on_press {
                state.require_modifier("clickable");
                extra_mods.push(format!("clickable({})", source_text(source, on_press)));
            }
        }
    }
}

fn lower_accessibility(
    node: &Node,
    host: HostKind,
    source: &str,
    state: &mut LowerState,
    _attrs: &mut Vec<String>,
    mods: &mut Vec<String>,
) {
    let props = &node.props;

    // `testID` is a modifier in `@expo/ui/jetpack-compose/modifiers`.
    if let Some(test_id) = props.test_id {
        state.require_modifier("testID");
        mods.push(format!("testID({})", source_text(source, test_id)));
    }

    // `contentDescription` via `semantics({ contentDescription })` (except Image, which has a direct prop).
    if host != HostKind::Image {
        if let Some(label) = props.accessibility_label {
            state.require_modifier("semantics");
            mods.push(format!(
                "semantics({{ contentDescription: {} }})",
                source_text(source, label)
            ));
        }
    }

    // Honest accessibility gap reporting for `@expo/ui/jetpack-compose@58.2.0`,
    // whose `SemanticsConfig` exposes ONLY `{ contentDescription?, contentType? }`.
    if props.accessibility_hint.is_some() {
        state.push_a11y_gap(
            node.span,
            "`@expo/ui/jetpack-compose` `semantics()` does not support `accessibilityHint` (only `contentDescription` and `contentType`).",
        );
    }
    if props.accessibility_live_region.is_some() {
        state.push_a11y_gap(
            node.span,
            "`@expo/ui/jetpack-compose` `semantics()` does not expose `liveRegion`.",
        );
    }
    if props.accessibility_state.is_some() {
        state.push_a11y_gap(
            node.span,
            "`@expo/ui/jetpack-compose` `semantics()` does not expose `accessibilityState` (`checked`, `selected`, `expanded`, `busy`).",
        );
    }
    if node.primitive == Primitive::Heading {
        state.push_a11y_gap(
            node.span,
            "`@expo/ui/jetpack-compose` `semantics()` does not expose Compose's `heading()` semantic property, so TalkBack will not treat `<Heading>` as a heading.",
        );
    } else if let Some(role) = &props.accessibility_role {
        if !matches!((host, role), (HostKind::Button, AccessibilityRole::Button)) {
            state.push_a11y_gap(
                node.span,
                format!(
                    "`@expo/ui/jetpack-compose` `semantics()` does not expose ARIA/semantic role `{role:?}`."
                ),
            );
        }
    }
}

fn compile_property_group(
    props: &[StyleProperty],
    host: HostKind,
    span: SourceSpan,
    theme: &Theme,
    state: &mut LowerState,
) -> ComposeCompiledGroup {
    let mut out = ComposeCompiledGroup::default();

    // First pass for font size (resolves em tracking / ratio leading)
    let mut resolved_font_size: Option<f64> = None;
    for prop in props {
        if let StyleProperty::FontSize(len) = prop {
            if let Some(px) = length_px(len, theme) {
                resolved_font_size = Some(px);
            }
        }
    }

    // Sizing state
    let mut width_px: Option<f64> = None;
    let mut height_px: Option<f64> = None;
    let mut fill_max_width: Option<f64> = None;
    let mut fill_max_height: Option<f64> = None;
    let mut min_width_px: Option<f64> = None;
    let mut min_height_px: Option<f64> = None;
    let mut weight_val: Option<f64> = None;

    // Padding state: [start, top, end, bottom]
    let mut pad_start: Option<f64> = None;
    let mut pad_top: Option<f64> = None;
    let mut pad_end: Option<f64> = None;
    let mut pad_bottom: Option<f64> = None;

    // Visual state
    let mut bg_color: Option<(u8, u8, u8, u8)> = None;
    let mut border_widths: [Option<f64>; 4] = [None; 4];
    let mut border_colors: [Option<(u8, u8, u8, u8)>; 4] = [None; 4];
    let mut uniform_border_color: Option<(u8, u8, u8, u8)> = None;

    // Corner radii: Compose `Shapes.RoundedCorner` supports BOTH uniform AND per-corner!
    let mut uniform_radius: Option<(f64, bool)> = None;
    let mut corner_radii: [Option<f64>; 4] = [None; 4]; // topStart, topEnd, bottomEnd, bottomStart
    let mut overflow_clip = false;

    // Shadows (Compose has `dropShadow(shape, config)` and `innerShadow(shape, config)`!)
    let mut outer_shadow: Option<String> = None;
    let mut outer_shadow_color: Option<(u8, u8, u8, u8)> = None;
    let mut inset_shadow: Option<String> = None;
    let mut inset_shadow_color: Option<(u8, u8, u8, u8)> = None;
    let mut has_shadow_modifier = false;

    // Transforms, alpha, blur, zIndex
    let mut alpha_val: Option<f64> = None;
    let mut blur_px: Option<f64> = None;
    let mut z_index_val: Option<i32> = None;
    let mut offset_x: Option<f64> = None;
    let mut offset_y: Option<f64> = None;
    let mut rotate_deg: Option<f64> = None;
    let mut rotate_x_deg: Option<f64> = None;
    let mut rotate_y_deg: Option<f64> = None;
    let mut scale_x: Option<f64> = None;
    let mut scale_y: Option<f64> = None;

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
            StyleProperty::Display(other) => state.push_unsupported(
                span,
                format!("`display: {other:?}` has no `@expo/ui/jetpack-compose` modifier."),
            ),
            StyleProperty::FlexDirection(dir) => match dir {
                FlexDirection::Row | FlexDirection::Column => out.direction = Some(*dir),
                FlexDirection::RowReverse | FlexDirection::ColumnReverse => state.push_unsupported(
                    span,
                    format!("`flex-direction: {dir:?}` is not supported by `@expo/ui/jetpack-compose` Row/Column."),
                ),
            },
            StyleProperty::Keyword("flex-wrap", "wrap") => out.flex_wrap = true,
            StyleProperty::Keyword("flex-wrap", "nowrap") => {}
            StyleProperty::Keyword("flex-wrap", other) => state.push_unsupported(
                span,
                format!("`flex-wrap: {other}` is not supported by `@expo/ui/jetpack-compose`."),
            ),
            StyleProperty::Flex(shorthand) => match shorthand {
                FlexShorthand::Grow(n) if *n > 0.0 => weight_val = Some(*n),
                other => state.push_unsupported(
                    span,
                    format!("`flex: {other:?}` has no direct `@expo/ui/jetpack-compose` modifier (only `flex-<n>` -> `weight(n)`)."),
                ),
            },
            StyleProperty::FlexGrow(n) if *n > 0.0 => weight_val = Some(*n),
            StyleProperty::AlignItems(align) => out.align_items = Some(*align),
            StyleProperty::JustifyContent(justify) => out.justify_content = Some(*justify),
            StyleProperty::Gap(dim) => match dimension_px(dim, theme) {
                Some(px) => out.gap_px = Some(px),
                None => state.push_unsupported(
                    span,
                    "`gap` must resolve statically to dp for `@expo/ui/jetpack-compose` `spacedBy`.",
                ),
            },
            StyleProperty::RowGap(dim) => match dimension_px(dim, theme) {
                Some(px) => out.row_gap_px = Some(px),
                None => state.push_unsupported(span, "`row-gap` must resolve to dp in Compose."),
            },
            StyleProperty::ColumnGap(dim) => match dimension_px(dim, theme) {
                Some(px) => out.col_gap_px = Some(px),
                None => state.push_unsupported(span, "`column-gap` must resolve to dp in Compose."),
            },
            // Padding
            StyleProperty::PaddingTop(dim) | StyleProperty::PaddingBlockStart(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_top = Some(px),
                    None => state.push_unsupported(span, "`padding-top` must resolve to dp in Compose."),
                }
            }
            StyleProperty::PaddingBottom(dim) | StyleProperty::PaddingBlockEnd(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_bottom = Some(px),
                    None => state.push_unsupported(span, "`padding-bottom` must resolve to dp in Compose."),
                }
            }
            StyleProperty::PaddingLeft(dim) | StyleProperty::PaddingInlineStart(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_start = Some(px),
                    None => state.push_unsupported(span, "`padding-left`/`ps-*` must resolve to dp in Compose."),
                }
            }
            StyleProperty::PaddingRight(dim) | StyleProperty::PaddingInlineEnd(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => pad_end = Some(px),
                    None => state.push_unsupported(span, "`padding-right`/`pe-*` must resolve to dp in Compose."),
                }
            }
            // Sizing (`width`, `height`, `size`, `fillMaxWidth(fraction)`, `fillMaxHeight(fraction)`, `defaultMinSize`)
            StyleProperty::Width(dim) | StyleProperty::InlineSize(dim) => match dim {
                Dimension::Length(len) => match length_px(len, theme) {
                    Some(px) => width_px = Some(px),
                    None => state.push_unsupported(span, "`width` length cannot be resolved to dp in Compose."),
                },
                Dimension::Percent(pct) if *pct > 0.0 && *pct <= 100.0 => {
                    fill_max_width = Some(*pct / 100.0);
                }
                other => state.push_unsupported(
                    span,
                    format!("`width: {other:?}` is not supported by `@expo/ui/jetpack-compose` `width()`/`fillMaxWidth()`."),
                ),
            },
            StyleProperty::Height(dim) | StyleProperty::BlockSize(dim) => match dim {
                Dimension::Length(len) => match length_px(len, theme) {
                    Some(px) => height_px = Some(px),
                    None => state.push_unsupported(span, "`height` length cannot be resolved to dp in Compose."),
                },
                Dimension::Percent(pct) if *pct > 0.0 && *pct <= 100.0 => {
                    fill_max_height = Some(*pct / 100.0);
                }
                other => state.push_unsupported(
                    span,
                    format!("`height: {other:?}` is not supported by `@expo/ui/jetpack-compose` `height()`/`fillMaxHeight()`."),
                ),
            },
            StyleProperty::MinWidth(dim) | StyleProperty::MinInlineSize(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => min_width_px = Some(px),
                    None => state.push_unsupported(span, "`min-width` must resolve to dp for Compose `defaultMinSize()`."),
                }
            }
            StyleProperty::MinHeight(dim) | StyleProperty::MinBlockSize(dim) => {
                match dimension_px(dim, theme) {
                    Some(px) => min_height_px = Some(px),
                    None => state.push_unsupported(span, "`min-height` must resolve to dp for Compose `defaultMinSize()`."),
                }
            }
            StyleProperty::Overflow(ov) => match ov {
                Overflow::Hidden => overflow_clip = true,
                Overflow::Visible => {}
                other => state.push_unsupported(
                    span,
                    format!("`overflow: {other:?}` is not supported by `@expo/ui/jetpack-compose`."),
                ),
            },
            StyleProperty::ZIndex(Some(z)) => z_index_val = Some(*z),
            StyleProperty::ZIndex(None) => {
                state.push_unsupported(span, "`z-auto` has no `@expo/ui/jetpack-compose` `zIndex(number)` equivalent.");
            }
            // Background (solid color only — Compose has no gradient modifier in @expo/ui@58.2.0!)
            StyleProperty::BackgroundColor(color) => match resolve_color_rgba(color, theme) {
                Some(rgba) => bg_color = Some(rgba),
                None => state.push_unsupported(
                    span,
                    format!("Background colour `{color:?}` cannot be resolved for `@expo/ui/jetpack-compose`."),
                ),
            },
            StyleProperty::BackgroundImageNone => {}
            // Borders
            StyleProperty::BorderTopWidth(len) => record_bw(0, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderRightWidth(len) => record_bw(1, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderBottomWidth(len) => record_bw(2, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderLeftWidth(len) => record_bw(3, len, theme, span, state, &mut border_widths),
            StyleProperty::BorderTopStyle(bs)
            | StyleProperty::BorderRightStyle(bs)
            | StyleProperty::BorderBottomStyle(bs)
            | StyleProperty::BorderLeftStyle(bs) => {
                if !matches!(bs, BorderStyle::Solid | BorderStyle::Default) {
                    state.push_unsupported(
                        span,
                        format!("`border-style: {bs:?}` is not supported by `@expo/ui/jetpack-compose` (solid borders only)."),
                    );
                }
            }
            StyleProperty::BorderColor(color) => match resolve_color_rgba(color, theme) {
                Some(rgba) => {
                    uniform_border_color = Some(rgba);
                    border_colors = [Some(rgba); 4];
                }
                None => state.push_unsupported(
                    span,
                    format!("Border colour `{color:?}` cannot be resolved for `@expo/ui/jetpack-compose`."),
                ),
            },
            StyleProperty::BorderTopColor(c) => record_bc(0, c, theme, span, state, &mut border_colors),
            StyleProperty::BorderRightColor(c) => record_bc(1, c, theme, span, state, &mut border_colors),
            StyleProperty::BorderBottomColor(c) => record_bc(2, c, theme, span, state, &mut border_colors),
            StyleProperty::BorderLeftColor(c) => record_bc(3, c, theme, span, state, &mut border_colors),
            // Radii (Compose `Shapes.RoundedCorner` supports per-corner radii!)
            StyleProperty::BorderRadius(r) => match resolve_radius_px(r, theme) {
                Some(pair) => {
                    uniform_radius = Some(pair);
                    corner_radii = [Some(pair.0); 4];
                }
                None => state.push_unsupported(
                    span,
                    format!("`border-radius: {r:?}` cannot be resolved for `@expo/ui/jetpack-compose` `Shapes.RoundedCorner`."),
                ),
            },
            StyleProperty::BorderTopLeftRadius(r) | StyleProperty::BorderStartStartRadius(r) => {
                record_cr(0, r, theme, span, state, &mut corner_radii, &mut uniform_radius);
            }
            StyleProperty::BorderTopRightRadius(r) | StyleProperty::BorderStartEndRadius(r) => {
                record_cr(1, r, theme, span, state, &mut corner_radii, &mut uniform_radius);
            }
            StyleProperty::BorderBottomRightRadius(r) | StyleProperty::BorderEndEndRadius(r) => {
                record_cr(2, r, theme, span, state, &mut corner_radii, &mut uniform_radius);
            }
            StyleProperty::BorderBottomLeftRadius(r) | StyleProperty::BorderEndStartRadius(r) => {
                record_cr(3, r, theme, span, state, &mut corner_radii, &mut uniform_radius);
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
                    state.push_unsupported(span, format!("Shadow colour `{color:?}` cannot be resolved."));
                }
            }
            StyleProperty::InsetShadow(css) => inset_shadow = Some(css.clone()),
            StyleProperty::InsetShadowColor(color) => {
                has_shadow_modifier = true;
                if color.is_initial() {
                    inset_shadow_color = None;
                } else if let Some(rgba) = resolve_color_rgba(color, theme) {
                    inset_shadow_color = Some(rgba);
                } else {
                    state.push_unsupported(span, format!("Inset shadow colour `{color:?}` cannot be resolved."));
                }
            }
            // Opacity & Blur
            StyleProperty::Opacity(a) => alpha_val = Some(*a),
            StyleProperty::Filter(FilterFunction::Blur, raw) => {
                if let Some(px) = filter_fn_arg(raw, "blur").and_then(parse_css_px_token) {
                    blur_px = Some(px);
                } else {
                    state.push_unsupported(span, format!("`filter: {raw}` cannot be resolved for Compose `blur()`."));
                }
            }
            StyleProperty::Filter(FilterFunction::None, _) => {}
            // Transforms (`offset`, `rotate`, `graphicsLayer`)
            StyleProperty::TranslateX(dim) => match dimension_px(dim, theme) {
                Some(px) => offset_x = Some(px),
                None => state.push_unsupported(span, "`translate-x` must resolve to dp in Compose."),
            },
            StyleProperty::TranslateY(dim) => match dimension_px(dim, theme) {
                Some(px) => offset_y = Some(px),
                None => state.push_unsupported(span, "`translate-y` must resolve to dp in Compose."),
            },
            StyleProperty::Translate(dims) => {
                if let Some(d0) = dims.first() {
                    match dimension_px(d0, theme) {
                        Some(px) => offset_x = Some(px),
                        None => state.push_unsupported(span, "`translate` X must resolve to dp."),
                    }
                }
                if let Some(d1) = dims.get(1) {
                    match dimension_px(d1, theme) {
                        Some(px) => offset_y = Some(px),
                        None => state.push_unsupported(span, "`translate` Y must resolve to dp."),
                    }
                }
            }
            StyleProperty::TranslateNone => {
                offset_x = Some(0.0);
                offset_y = Some(0.0);
            }
            StyleProperty::ScaleX(s) => match s.ratio() {
                Some(r) => scale_x = Some(r),
                None => state.push_unsupported(span, "`scale-x` must resolve to ratio for `graphicsLayer`."),
            },
            StyleProperty::ScaleY(s) => match s.ratio() {
                Some(r) => scale_y = Some(r),
                None => state.push_unsupported(span, "`scale-y` must resolve to ratio for `graphicsLayer`."),
            },
            StyleProperty::ScaleZ(s) => {
                if scale_x.is_none() && scale_y.is_none() && s.ratio() != Some(1.0) {
                    state.push_unsupported(span, "`scale-z` has no Compose `graphicsLayer` Z-scale equivalent.");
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
                _ => state.push_unsupported(span, "3D `scale` is unsupported in Compose `graphicsLayer`."),
            },
            StyleProperty::ScaleNone => {
                scale_x = Some(1.0);
                scale_y = Some(1.0);
            }
            StyleProperty::Rotate(a) | StyleProperty::RotateZ(a) => match a.degrees() {
                Some(deg) => rotate_deg = Some(deg),
                None => state.push_unsupported(span, "`rotate` must resolve to degrees in Compose."),
            },
            StyleProperty::RotateX(a) => match a.degrees() {
                Some(deg) => rotate_x_deg = Some(deg),
                None => state.push_unsupported(span, "`rotate-x` must resolve to degrees for `graphicsLayer`."),
            },
            StyleProperty::RotateY(a) => match a.degrees() {
                Some(deg) => rotate_y_deg = Some(deg),
                None => state.push_unsupported(span, "`rotate-y` must resolve to degrees for `graphicsLayer`."),
            },
            StyleProperty::RotateNone => {
                rotate_deg = Some(0.0);
                rotate_x_deg = Some(0.0);
                rotate_y_deg = Some(0.0);
            }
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
                            None => state.push_unsupported(span, "`translateX` must resolve to dp."),
                        },
                        TransformFunction::TranslateY(d) => match dimension_px(d, theme) {
                            Some(px) => offset_y = Some(px),
                            None => state.push_unsupported(span, "`translateY` must resolve to dp."),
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
                        TransformFunction::RotateX(a) => match a.degrees() {
                            Some(deg) => rotate_x_deg = Some(deg),
                            None => state.push_unsupported(span, "`rotateX` must resolve to degrees."),
                        },
                        TransformFunction::RotateY(a) => match a.degrees() {
                            Some(deg) => rotate_y_deg = Some(deg),
                            None => state.push_unsupported(span, "`rotateY` must resolve to degrees."),
                        },
                        other => state.push_unsupported(
                            span,
                            format!("Transform function `{other:?}` is not supported by `@expo/ui/jetpack-compose`."),
                        ),
                    }
                }
            }
            // Typography (`<Text color maxLines overflow softWrap style={{ ... }} />`)
            StyleProperty::TextColor(color) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(
                        span,
                        "`text-<color>` belongs on `<Text>` or `<TextInput>` in `@expo/ui/jetpack-compose`.",
                    );
                } else if let Some(rgba) = resolve_color_rgba(color, theme) {
                    if host == HostKind::Text {
                        set_kv(&mut out.text_props, "color", format_compose_color(rgba));
                    } else {
                        set_kv(&mut out.text_style, "color", format_compose_color(rgba));
                    }
                } else {
                    state.push_unsupported(span, format!("Text colour `{color:?}` cannot be resolved."));
                }
            }
            StyleProperty::FontSize(len) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`text-<size>` belongs on `<Text>` in `@expo/ui/jetpack-compose`.");
                } else if let Some(px) = length_px(len, theme) {
                    set_kv(&mut out.text_style, "fontSize", format_num(px));
                } else {
                    state.push_unsupported(span, "Non-pixel `font-size` is unsupported in `@expo/ui/jetpack-compose`.");
                }
            }
            StyleProperty::FontWeight(weight) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`font-<weight>` belongs on `<Text>` in `@expo/ui/jetpack-compose`.");
                } else if let Some(w) = weight.native(theme) {
                    set_kv(&mut out.text_style, "fontWeight", format!("'{w}'"));
                } else {
                    state.push_unsupported(
                        span,
                        format!("`font-weight: {weight:?}` is not in Compose `TextFontWeight` (`100`..`900`)."),
                    );
                }
            }
            StyleProperty::FontFamily(family) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`font-<family>` belongs on `<Text>` in `@expo/ui/jetpack-compose`.");
                } else {
                    let val = match family {
                        FontFamily::Theme { name: "sans", .. } => "'sansSerif'".to_string(),
                        FontFamily::Theme { name: "serif", .. } => "'serif'".to_string(),
                        FontFamily::Theme { name: "mono", .. } => "'monospace'".to_string(),
                        _ => js_string(&family.native(theme)),
                    };
                    set_kv(&mut out.text_style, "fontFamily", val);
                }
            }
            StyleProperty::Keyword("font-style", "italic") if host == HostKind::Text => {
                set_kv(&mut out.text_style, "fontStyle", "'italic'".to_string());
            }
            StyleProperty::Keyword("font-style", "normal") if host == HostKind::Text => {
                set_kv(&mut out.text_style, "fontStyle", "'normal'".to_string());
            }
            StyleProperty::LineHeight(lh) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`leading-*` belongs on `<Text>` in `@expo/ui/jetpack-compose`.");
                } else {
                    match lh {
                        LineHeight::Length(len) | LineHeight::FontDefault(len) => {
                            match length_px(len, theme) {
                                Some(px) => set_kv(&mut out.text_style, "lineHeight", format_num(px)),
                                None => state.push_unsupported(span, "Non-pixel `line-height` is unsupported in Compose."),
                            }
                        }
                        LineHeight::Ratio(ratio) => match resolved_font_size {
                            Some(fs) => set_kv(&mut out.text_style, "lineHeight", format_num(fs * ratio)),
                            None => state.push_unsupported(
                                span,
                                "Unitless `leading-*` requires an explicit `text-<size>` on the same `<Text>` in `@expo/ui/jetpack-compose`.",
                            ),
                        },
                    }
                }
            }
            StyleProperty::LeadingRegister(_) => {}
            StyleProperty::LetterSpacing(ls) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`tracking-*` belongs on `<Text>` in `@expo/ui/jetpack-compose`.");
                } else {
                    match ls {
                        LetterSpacing::Px(len) => match length_px(len, theme) {
                            Some(px) => set_kv(&mut out.text_style, "letterSpacing", format_num(px)),
                            None => state.push_unsupported(span, "Non-pixel `letter-spacing` is unsupported in Compose."),
                        },
                        LetterSpacing::Em(em) => match resolved_font_size {
                            Some(fs) => set_kv(&mut out.text_style, "letterSpacing", format_num(fs * em.0)),
                            None => state.push_unsupported(
                                span,
                                "Relative `tracking-*` (em) requires an explicit `text-<size>` on the same `<Text>` in `@expo/ui/jetpack-compose`.",
                            ),
                        },
                    }
                }
            }
            StyleProperty::TextAlign(align) => {
                if !matches!(host, HostKind::Text | HostKind::TextInput) {
                    state.push_unsupported(span, "`text-align` belongs on `<Text>` in `@expo/ui/jetpack-compose`.");
                } else {
                    let val = match align {
                        TextAlign::Left => Some("'left'"),
                        TextAlign::Right => Some("'right'"),
                        TextAlign::Center => Some("'center'"),
                        TextAlign::Css("justify") => Some("'justify'"),
                        TextAlign::Css("start") if host == HostKind::Text => Some("'start'"),
                        TextAlign::Css("end") if host == HostKind::Text => Some("'end'"),
                        _ => None,
                    };
                    match val {
                        Some(v) => set_kv(&mut out.text_style, "textAlign", v.to_string()),
                        None => state.push_unsupported(
                            span,
                            format!("`text-align: {align:?}` is not accepted by `@expo/ui/jetpack-compose`."),
                        ),
                    }
                }
            }
            StyleProperty::TextDecorationLine(line) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`underline`/`line-through` belongs on `<Text>` in Compose.");
                } else {
                    match *line {
                        "underline" => set_kv(&mut out.text_style, "textDecoration", "'underline'".to_string()),
                        "line-through" => set_kv(&mut out.text_style, "textDecoration", "'lineThrough'".to_string()),
                        "none" => set_kv(&mut out.text_style, "textDecoration", "'none'".to_string()),
                        other => state.push_unsupported(
                            span,
                            format!("`text-decoration-line: {other}` is not supported by Compose `TextDecoration`."),
                        ),
                    }
                }
            }
            StyleProperty::LineClamp(clamp) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`line-clamp-*` belongs on `<Text>` in Compose.");
                } else {
                    match clamp {
                        None => {}
                        Some(c) => match c.lines() {
                            Some(n) => {
                                set_kv(&mut out.text_props, "maxLines", n.to_string());
                                set_kv(&mut out.text_props, "overflow", "'ellipsis'".to_string());
                            }
                            None => state.push_unsupported(span, "Arbitrary `line-clamp` is unsupported in Compose."),
                        },
                    }
                }
            }
            StyleProperty::TextOverflow(to) => {
                if host != HostKind::Text {
                    state.push_unsupported(span, "`truncate`/`text-ellipsis`/`text-clip` belongs on `<Text>` in Compose.");
                } else {
                    let val = match to {
                        TextOverflow::Ellipsis => "'ellipsis'",
                        TextOverflow::Clip => "'clip'",
                    };
                    set_kv(&mut out.text_props, "overflow", val.to_string());
                }
            }
            StyleProperty::WhiteSpace(WhiteSpace::NoWrap) if host == HostKind::Text => {
                set_kv(&mut out.text_props, "softWrap", "false".to_string());
                set_kv(&mut out.text_props, "maxLines", "1".to_string());
            }
            StyleProperty::WhiteSpace(WhiteSpace::Normal) if host == HostKind::Text => {
                set_kv(&mut out.text_props, "softWrap", "true".to_string());
            }
            // Image contentScale
            StyleProperty::ObjectFit(mode) if host == HostKind::Image => match *mode {
                "cover" => out.image_content_scale = Some("crop"),
                "contain" => out.image_content_scale = Some("fit"),
                "fill" => out.image_content_scale = Some("fillBounds"),
                "none" => out.image_content_scale = Some("none"),
                "scale-down" => out.image_content_scale = Some("inside"),
                other => state.push_unsupported(
                    span,
                    format!("`object-{other}` has no `@expo/ui/jetpack-compose` `ImageContentScale` equivalent."),
                ),
            },
            // Explicit refusal for all remaining properties (ZERO silent drops!)
            other => {
                state.push_unsupported(
                    span,
                    format!(
                        "`{}` is not supported by `@expo/ui/jetpack-compose@58.2.0`.",
                        describe_property(other)
                    ),
                );
            }
        }
    }

    // Outside-in modifier emission order:
    // 1. zIndex & weight
    if let Some(z) = z_index_val {
        state.require_modifier("zIndex");
        out.modifiers.push(format!("zIndex({z})"));
    }
    if let Some(w) = weight_val {
        state.require_modifier("weight");
        out.modifiers.push(format!("weight({})", format_num(w)));
    }

    // 2. Sizing
    match (fill_max_width, fill_max_height) {
        (Some(fw), Some(fh)) if (fw - fh).abs() < 1e-6 => {
            state.require_modifier("fillMaxSize");
            if (fw - 1.0).abs() < 1e-6 {
                out.modifiers.push("fillMaxSize()".to_string());
            } else {
                out.modifiers
                    .push(format!("fillMaxSize({})", format_num(fw)));
            }
        }
        _ => {
            if let Some(fw) = fill_max_width {
                state.require_modifier("fillMaxWidth");
                if (fw - 1.0).abs() < 1e-6 {
                    out.modifiers.push("fillMaxWidth()".to_string());
                } else {
                    out.modifiers
                        .push(format!("fillMaxWidth({})", format_num(fw)));
                }
            }
            if let Some(fh) = fill_max_height {
                state.require_modifier("fillMaxHeight");
                if (fh - 1.0).abs() < 1e-6 {
                    out.modifiers.push("fillMaxHeight()".to_string());
                } else {
                    out.modifiers
                        .push(format!("fillMaxHeight({})", format_num(fh)));
                }
            }
        }
    }
    match (width_px, height_px) {
        (Some(w), Some(h)) => {
            state.require_modifier("size");
            out.modifiers
                .push(format!("size({}, {})", format_num(w), format_num(h)));
        }
        (Some(w), None) => {
            state.require_modifier("width");
            out.modifiers.push(format!("width({})", format_num(w)));
        }
        (None, Some(h)) => {
            state.require_modifier("height");
            out.modifiers.push(format!("height({})", format_num(h)));
        }
        (None, None) => {}
    }
    if min_width_px.is_some() || min_height_px.is_some() {
        let mut fields = Vec::new();
        if let Some(w) = min_width_px {
            fields.push(format!("minWidth: {}", format_num(w)));
        }
        if let Some(h) = min_height_px {
            fields.push(format!("minHeight: {}", format_num(h)));
        }
        state.require_modifier("defaultMinSize");
        out.modifiers
            .push(format!("defaultMinSize({{ {} }})", fields.join(", ")));
    }

    // 3. Transforms, alpha, blur
    let needs_graphics_layer =
        scale_x.is_some() || scale_y.is_some() || rotate_x_deg.is_some() || rotate_y_deg.is_some();
    if needs_graphics_layer {
        let mut fields = Vec::new();
        if let Some(x) = scale_x {
            fields.push(format!("scaleX: {}", format_num(x)));
        }
        if let Some(y) = scale_y {
            fields.push(format!("scaleY: {}", format_num(y)));
        }
        if let Some(rx) = rotate_x_deg {
            fields.push(format!("rotationX: {}", format_num(rx)));
        }
        if let Some(ry) = rotate_y_deg {
            fields.push(format!("rotationY: {}", format_num(ry)));
        }
        if let Some(rz) = rotate_deg {
            fields.push(format!("rotationZ: {}", format_num(rz)));
        }
        if let Some(ox) = offset_x {
            fields.push(format!("translationX: {}", format_num(ox)));
        }
        if let Some(oy) = offset_y {
            fields.push(format!("translationY: {}", format_num(oy)));
        }
        state.require_modifier("graphicsLayer");
        out.modifiers
            .push(format!("graphicsLayer({{ {} }})", fields.join(", ")));
    } else {
        if offset_x.is_some() || offset_y.is_some() {
            state.require_modifier("offset");
            out.modifiers.push(format!(
                "offset({}, {})",
                format_num(offset_x.unwrap_or(0.0)),
                format_num(offset_y.unwrap_or(0.0))
            ));
        }
        if let Some(deg) = rotate_deg {
            state.require_modifier("rotate");
            out.modifiers.push(format!("rotate({})", format_num(deg)));
        }
    }
    if let Some(a) = alpha_val {
        state.require_modifier("alpha");
        out.modifiers.push(format!("alpha({})", format_num(a)));
    }
    if let Some(b) = blur_px {
        state.require_modifier("blur");
        out.modifiers.push(format!("blur({})", format_num(b)));
    }

    // Resolve clip shape (used by clip, rounded border simulation, and dropShadow/innerShadow)
    let shape_expr = build_compose_shape(uniform_radius, &corner_radii);

    // 4. Outer drop shadow (before clip/background)
    finalize_compose_shadows(
        outer_shadow.as_deref(),
        outer_shadow_color,
        false,
        shape_expr.as_deref(),
        span,
        state,
        &mut out.modifiers,
    );

    // 5. Border + clip + background (following @expo/ui transformStyle.android.js box model!)
    let border_pair = resolve_compose_border(
        &border_widths,
        uniform_border_color,
        &border_colors,
        span,
        state,
    );
    if host == HostKind::Button {
        if let Some(bg) = bg_color {
            out.button_container_color = Some(format_compose_color(bg));
        }
        if let Some((bw, bc)) = border_pair {
            state.require_modifier("border");
            out.modifiers.push(format!(
                "border({}, {})",
                format_num(bw),
                format_compose_color(bc)
            ));
        }
        if let Some(shape) = &shape_expr {
            state.require_modifier("clip");
            state.require_modifier("Shapes");
            out.modifiers.push(format!("clip({shape})"));
        }
    } else {
        match (border_pair, &shape_expr) {
            (Some((bw, bc)), Some(shape)) => {
                // Compose `border()` has no shape param; match `@expo/ui`'s layered clip+bg pattern.
                state.require_modifier("clip");
                state.require_modifier("Shapes");
                state.require_modifier("background");
                state.require_modifier("paddingAll");
                out.modifiers.push(format!("clip({shape})"));
                out.modifiers
                    .push(format!("background({})", format_compose_color(bc)));
                out.modifiers
                    .push(format!("paddingAll({})", format_num(bw)));
                out.modifiers.push(format!("clip({shape})"));
                if let Some(bg) = bg_color {
                    out.modifiers
                        .push(format!("background({})", format_compose_color(bg)));
                }
            }
            (Some((bw, bc)), None) => {
                state.require_modifier("border");
                out.modifiers.push(format!(
                    "border({}, {})",
                    format_num(bw),
                    format_compose_color(bc)
                ));
                if let Some(bg) = bg_color {
                    state.require_modifier("background");
                    out.modifiers
                        .push(format!("background({})", format_compose_color(bg)));
                }
            }
            (None, Some(shape)) => {
                state.require_modifier("clip");
                state.require_modifier("Shapes");
                out.modifiers.push(format!("clip({shape})"));
                if let Some(bg) = bg_color {
                    state.require_modifier("background");
                    out.modifiers
                        .push(format!("background({})", format_compose_color(bg)));
                }
            }
            (None, None) => {
                if overflow_clip {
                    state.require_modifier("clip");
                    state.require_modifier("Shapes");
                    out.modifiers.push("clip(Shapes.Rectangle)".to_string());
                }
                if let Some(bg) = bg_color {
                    state.require_modifier("background");
                    out.modifiers
                        .push(format!("background({})", format_compose_color(bg)));
                }
            }
        }
    }

    // 6. Inner shadow (must come after background in Compose)
    if inset_shadow.is_some() {
        finalize_compose_shadows(
            inset_shadow.as_deref(),
            inset_shadow_color,
            true,
            shape_expr.as_deref(),
            span,
            state,
            &mut out.modifiers,
        );
    } else if outer_shadow.is_none()
        && (has_shadow_modifier || outer_shadow_color.is_some() || inset_shadow_color.is_some())
    {
        state.push_unsupported(
            span,
            "Shadow colour modifier without a matching `shadow-*`/`inset-shadow-*` utility has no standalone target in `@expo/ui/jetpack-compose`.",
        );
    }

    // 7. Padding (innermost — inside background!)
    if let Some((import_name, call)) =
        build_compose_padding(pad_start, pad_top, pad_end, pad_bottom)
    {
        state.require_modifier(import_name);
        out.modifiers.push(call);
    }

    out
}

fn set_kv(list: &mut Vec<(String, String)>, key: &str, value: String) {
    if let Some(existing) = list.iter_mut().find(|(k, _)| k == key) {
        existing.1 = value;
    } else {
        list.push((key.to_string(), value));
    }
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
        None => state.push_unsupported(span, "Non-pixel border width is unsupported in Compose."),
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
            format!("Border colour `{color:?}` cannot be resolved in Compose."),
        ),
    }
}

fn record_cr(
    corner: usize,
    radius: &Radius,
    theme: &Theme,
    span: SourceSpan,
    state: &mut LowerState,
    corners: &mut [Option<f64>; 4],
    uniform: &mut Option<(f64, bool)>,
) {
    *uniform = None;
    match resolve_radius_px(radius, theme) {
        Some((px, _)) => corners[corner] = Some(px),
        None => state.push_unsupported(
            span,
            format!(
                "Corner radius `{radius:?}` cannot be resolved for Compose `Shapes.RoundedCorner`."
            ),
        ),
    }
}

fn build_compose_shape(uniform: Option<(f64, bool)>, corners: &[Option<f64>; 4]) -> Option<String> {
    if let Some((r, is_full)) = uniform {
        if is_full {
            return Some("Shapes.Circle".to_string());
        }
        if r == 0.0 {
            return Some("Shapes.Rectangle".to_string());
        }
        return Some(format!("Shapes.RoundedCorner({})", format_num(r)));
    }
    if corners.iter().all(Option::is_none) {
        return None;
    }
    let mut fields = Vec::new();
    let names = ["topStart", "topEnd", "bottomEnd", "bottomStart"];
    for (i, val) in corners.iter().enumerate() {
        if let Some(r) = val {
            fields.push(format!("{}: {}", names[i], format_num(*r)));
        }
    }
    Some(format!("Shapes.RoundedCorner({{ {} }})", fields.join(", ")))
}

fn resolve_compose_border(
    widths: &[Option<f64>; 4],
    uniform_color: Option<(u8, u8, u8, u8)>,
    side_colors: &[Option<(u8, u8, u8, u8)>; 4],
    span: SourceSpan,
    state: &mut LowerState,
) -> Option<(f64, (u8, u8, u8, u8))> {
    let width = if widths.iter().all(Option::is_none) {
        None
    } else if let [Some(t), Some(r), Some(b), Some(l)] = *widths {
        if (t - r).abs() < 1e-9 && (r - b).abs() < 1e-9 && (b - l).abs() < 1e-9 {
            Some(t)
        } else {
            state.push_unsupported(
                span,
                "Per-side border widths (`border-t-*`, etc.) are not supported by `@expo/ui/jetpack-compose` `border()`.",
            );
            return None;
        }
    } else {
        state.push_unsupported(
            span,
            "Per-side border widths (`border-t-*`, etc.) are not supported by `@expo/ui/jetpack-compose` `border()`.",
        );
        return None;
    };

    let color = if side_colors.iter().all(Option::is_none) {
        uniform_color
    } else if let [Some(t), Some(r), Some(b), Some(l)] = *side_colors {
        if t == r && r == b && b == l {
            Some(t)
        } else {
            state.push_unsupported(
                span,
                "Per-side border colours are not supported by `@expo/ui/jetpack-compose` `border()`.",
            );
            return None;
        }
    } else {
        state.push_unsupported(
            span,
            "Per-side border colours are not supported by `@expo/ui/jetpack-compose` `border()`.",
        );
        return None;
    };

    if width.is_none() && color.is_none() {
        return None;
    }
    Some((width.unwrap_or(1.0), color.unwrap_or((0, 0, 0, 0xff))))
}

fn build_compose_padding(
    start: Option<f64>,
    top: Option<f64>,
    end: Option<f64>,
    bottom: Option<f64>,
) -> Option<(&'static str, String)> {
    if start.is_none() && top.is_none() && end.is_none() && bottom.is_none() {
        return None;
    }
    let s = start.unwrap_or(0.0);
    let t = top.unwrap_or(0.0);
    let e = end.unwrap_or(0.0);
    let b = bottom.unwrap_or(0.0);
    if (s - t).abs() < 1e-9 && (t - e).abs() < 1e-9 && (e - b).abs() < 1e-9 {
        Some(("paddingAll", format!("paddingAll({})", format_num(s))))
    } else {
        Some((
            "padding",
            format!(
                "padding({}, {}, {}, {})",
                format_num(s),
                format_num(t),
                format_num(e),
                format_num(b)
            ),
        ))
    }
}

fn finalize_compose_shadows(
    raw_shadow: Option<&str>,
    override_color: Option<(u8, u8, u8, u8)>,
    inset: bool,
    shape_expr: Option<&str>,
    span: SourceSpan,
    state: &mut LowerState,
    mods: &mut Vec<String>,
) {
    let Some(raw) = raw_shadow else {
        return;
    };
    if raw == "none" {
        return;
    }
    let Some(resolved) = hozo_ir::resolve_native_box_shadow(raw) else {
        state.push_unsupported(
            span,
            format!(
                "Box shadow `{raw}` cannot be resolved statically for `@expo/ui/jetpack-compose`."
            ),
        );
        return;
    };
    let Some(layers) = parse_shadow_layers(&resolved, override_color, inset) else {
        state.push_unsupported(
            span,
            format!("Box shadow `{raw}` cannot be converted to `@expo/ui/jetpack-compose` shadow modifiers."),
        );
        return;
    };
    let shape = shape_expr.unwrap_or("Shapes.Rectangle");
    state.require_modifier("Shapes");
    for layer in layers {
        let mod_name = if layer.inset {
            "innerShadow"
        } else {
            "dropShadow"
        };
        state.require_modifier(mod_name);
        let (r, g, b, a) = layer.color;
        let alpha_frac = f64::from(a) / 255.0;
        let hex_rgb = format!("'#{r:02x}{g:02x}{b:02x}'");
        mods.push(format!(
            "{mod_name}({shape}, {{ radius: {}, spread: {}, color: {hex_rgb}, offsetX: {}, offsetY: {}, alpha: {} }})",
            format_num(layer.blur),
            format_num(layer.spread),
            format_num(layer.offset_x),
            format_num(layer.offset_y),
            format_num(alpha_frac),
        ));
    }
}
