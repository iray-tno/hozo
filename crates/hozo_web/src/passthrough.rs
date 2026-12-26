//! The props Hozo does not model, re-emitted last, and `<a>`'s
//! `external`, which decides the `target` and `rel` they must not undo.

use hozo_ir::{Diagnostic, DiagnosticCode, Node, Primitive, Severity, SourceCopy};

use crate::{
    attribute_value_slice, attribute_value_source, omit_later_names, render_verbatim,
    source_evidence, source_text, spread_argument, Element, WebRenderContext, MAX_LINES,
};

/// `target` and `rel` for an `<a>`'s `external` prop or a hand-written
/// `_blank`. True when `external` set `target`, so the authored one is dropped.
pub(crate) fn external_link(node: &Node, tag: &str, source: &str, attrs: &mut String) -> bool {
    let mut external_target_consumed = false;
    if tag == "a" {
        let named = |wanted: &str| {
            node.props
                .passthrough
                .iter()
                .find(|prop| prop.name.as_deref() == Some(wanted))
        };
        let authored_rel = named("rel").is_some();
        match named("external") {
            // `<Link external>` and `external={true}`. Known here, so it
            // becomes the attributes it means rather than a ternary over
            // a constant -- the shape `focusable` already uses above.
            Some(prop) if prop.literal.as_deref() == Some("true") => {
                external_target_consumed = true;
                attrs.push_str(" target=\"_blank\"");
                if !authored_rel {
                    attrs.push_str(" rel=\"noreferrer noopener\"");
                }
            }
            // `external={false}` says nothing beyond dropping the prop.
            Some(prop) if prop.literal.is_some() => {}
            Some(prop) => {
                // Carried as a ternary rather than decided, which is what
                // Hozo does with every expression it cannot read. The
                // expression is emitted twice; `data-hozo-disabled` above
                // already re-emits `disabled` the same way.
                external_target_consumed = true;
                let expr = attribute_value_source(source, prop.span);
                attrs.push_str(&format!(" target={{({expr}) ? '_blank' : undefined}}"));
                if !authored_rel {
                    attrs.push_str(&format!(
                        " rel={{({expr}) ? 'noreferrer noopener' : undefined}}"
                    ));
                }
            }
            None => {}
        }
        // A `_blank` written out by hand earns the same `rel`: the risk
        // belongs to the new browsing context, not to the spelling.
        if named("external").is_none() && !authored_rel {
            if let Some(prop) = named("target") {
                match prop.literal.as_deref() {
                    Some("_blank") => attrs.push_str(" rel=\"noreferrer noopener\""),
                    Some(_) => {}
                    None => {
                        let expr = attribute_value_source(source, prop.span);
                        attrs.push_str(&format!(
                            " rel={{(({expr}) === '_blank') ? 'noreferrer noopener' : undefined}}"
                        ));
                    }
                }
            }
        }
    }
    external_target_consumed
}

/// Whether a `Text` needs `TEXT_BASE_CSS`. A spread may carry the props: a
/// wrapper that hands its own on is how a design system writes its `Text`.
pub(crate) fn reads_text_base(node: &Node) -> bool {
    node.primitive == Primitive::Text
        && node.props.passthrough.iter().any(|prop| {
            prop.is_spread || matches!(prop.name.as_deref(), Some("numberOfLines" | "selectable"))
        })
}

/// React Native's `Text` props the DOM has no attribute for (#2547), as the
/// attributes `TEXT_BASE_CSS` selects on. False when `prop` is not one.
fn text_prop(
    prop: &hozo_ir::PassthroughProp,
    source: &str,
    attrs: &mut String,
    diagnostics: &mut Vec<Diagnostic>,
) -> bool {
    let mut not_on_web = |message: String| {
        diagnostics.push(Diagnostic {
            code: DiagnosticCode::NotWiredOnWeb,
            severity: Severity::Warning,
            message,
            span: prop.span.0,
        });
    };
    let attribute = match prop.name.as_deref() {
        Some("numberOfLines") => {
            let lines = prop.literal.as_deref().and_then(|text| text.parse().ok());
            if lines.is_some_and(|lines: f64| lines > MAX_LINES) {
                not_on_web(format!(
                    "`numberOfLines` cuts text to at most {MAX_LINES} lines on Web, so this text is \
                     shown whole there. `line-clamp-[n]` takes any number on both platforms."
                ));
            }
            "data-hozo-lines"
        }
        Some("selectable") => "data-hozo-selectable",
        Some("ellipsizeMode") => {
            if prop.literal.as_deref() != Some("tail") {
                not_on_web(
                    "`ellipsizeMode` has no effect on Web: cut text always ends in an ellipsis \
                     there, which is `tail`."
                        .to_string(),
                );
            }
            return true;
        }
        _ => return false,
    };
    attrs.push_str(&format!(
        " {attribute}={{{}}}",
        attribute_value_source(source, prop.span)
    ));
    true
}

/// Props with no DOM meaning, which the uncompiled Web primitives drop.
/// Custom actions answer a screen reader's swipe and `accessible` groups a
/// subtree into one element (#2674); `hitSlop` and `android_ripple` are
/// touch feedback, `collapsable` is a Native layout hint, and the keyboard's
/// appearance and placeholder colour are the platform's own.
pub(crate) const NATIVE_ONLY_PROPS: &[&str] = &[
    "accessible",
    "accessibilityActions",
    "onAccessibilityAction",
    "android_ripple",
    "collapsable",
    "hitSlop",
    "keyboardAppearance",
    "placeholderTextColor",
];

/// A `TextInput`'s keyboard props, which the DOM does not have under these
/// names. Passed through, `onKeyPress` reached `<input onKeyPress>` and ran
/// on `keypress`, which never fires for Escape, Tab or the arrows, and
/// `onSubmitEditing`, `blurOnSubmit` and `returnKeyType` were unknown
/// attributes that did nothing (#2660). The uncompiled `HozoTextInput` runs
/// all of them from `keydown`; `hozoTextInputDomProps` is that same
/// translation, already used for a spread, so they go through it.
const TEXT_INPUT_KEY_PROPS: &[&str] = &[
    "onKeyPress",
    "onSubmitEditing",
    "blurOnSubmit",
    "returnKeyType",
];

/// `name: value` for each keyboard prop written on a lowered `TextInput`,
/// or `None` when there are none or one carries nested JSX this cannot
/// copy, in which case they pass through as before.
fn text_input_key_props(
    node: &Node,
    tag: &str,
    is_hozo_component: bool,
    source: &str,
) -> Option<Vec<String>> {
    if node.primitive != Primitive::TextInput
        || is_hozo_component
        || !matches!(tag, "input" | "textarea")
    {
        return None;
    }
    let mut entries = Vec::new();
    for prop in &node.props.passthrough {
        let Some(name) = prop.name.as_deref() else {
            continue;
        };
        if !TEXT_INPUT_KEY_PROPS.contains(&name) {
            continue;
        }
        if !prop.nested.is_empty() {
            return None;
        }
        let value =
            attribute_value_slice(source, prop.span).unwrap_or(std::borrow::Cow::Borrowed("true"));
        entries.push(format!("{name}: ({value})"));
    }
    (!entries.is_empty()).then_some(entries)
}

/// Every passthrough prop, in source order, after the modeled ones.
pub(crate) fn emit(
    element: Element<'_>,
    external_target_consumed: bool,
    attrs: &mut String,
    attr_copies: &mut Option<Vec<SourceCopy>>,
    cx: &mut WebRenderContext<'_>,
) {
    let Element {
        node,
        tag,
        disabled_expr,
        is_hozo_component,
    } = element;
    let source = cx.source;
    let caret_group = crate::text_input::caret_prop_group(node, tag, is_hozo_component);
    if caret_group == Some(true) {
        crate::text_input::emit_caret_group(node, tag, true, attrs, attr_copies, cx);
        return;
    }
    let mut caret_group_written = false;
    let key_props = text_input_key_props(node, tag, is_hozo_component, source);
    let mut key_props_written = false;
    let focus_within = node
        .focus_within_change()
        .filter(|_| !is_hozo_component)
        .map(|prop| prop.span);
    for prop in &node.props.passthrough {
        // A box's `onFocusWithinChange` is its `focus` and `blur`, which
        // React bubbles: one translation for the named prop, a spread and
        // the uncompiled View (#2686). The author's own `onFocus` and
        // `onBlur` go into the same call, since a second `onFocus` here
        // would replace the one it returns.
        if let Some(callback) = focus_within {
            match prop.name.as_deref() {
                Some("onFocusWithinChange") => {
                    let mut entries = vec![format!(
                        "onFocusWithinChange: ({})",
                        attribute_value_source(source, callback)
                    )];
                    for name in ["onFocus", "onBlur"] {
                        if let Some(own) = node
                            .props
                            .passthrough
                            .iter()
                            .find(|prop| prop.name.as_deref() == Some(name))
                        {
                            entries.push(format!(
                                "{name}: ({})",
                                attribute_value_source(source, own.span)
                            ));
                        }
                    }
                    attrs.push_str(&format!(
                        " {{...hozoViewDomProps({{ {} }})}}",
                        entries.join(", ")
                    ));
                    continue;
                }
                Some("onFocus" | "onBlur") => continue,
                _ => {}
            }
        }
        // Passed through, React writes these as attributes nothing reads, or
        // warns about a handler. A component such as `HozoPressable` drops
        // them itself.
        if !is_hozo_component
            && prop
                .name
                .as_deref()
                .is_some_and(|name| NATIVE_ONLY_PROPS.contains(&name))
        {
            continue;
        }
        if !is_hozo_component
            && node.primitive == Primitive::ScrollView
            && prop
                .name
                .as_deref()
                .is_some_and(|name| crate::scroll::PLATFORM_PROPS.contains(&name))
        {
            continue;
        }
        // The uncompiled TextInput says this as `aria-labelledby`; passed
        // through, the field lost the label it points at.
        if !is_hozo_component && prop.name.as_deref() == Some("accessibilityLabelledBy") {
            attrs.push_str(&format!(
                " aria-labelledby={{{}}}",
                attribute_value_source(source, prop.span)
            ));
            continue;
        }
        if let Some(entries) = &key_props {
            if prop
                .name
                .as_deref()
                .is_some_and(|name| TEXT_INPUT_KEY_PROPS.contains(&name))
            {
                // One call for all of them, where the first was written:
                // `onSubmitEditing` and `blurOnSubmit` ride on the same
                // `keydown` handler as `onKeyPress`, and two calls would
                // each set `onKeyDown`, the later replacing the earlier.
                if !key_props_written {
                    key_props_written = true;
                    let multiline = if tag == "textarea" { ", true" } else { "" };
                    attrs.push_str(&format!(
                        " {{...hozoTextInputDomProps({{ {} }}{multiline})}}",
                        entries.join(", ")
                    ));
                }
                continue;
            }
        }
        if tag == "a" {
            if let Some(disabled) = &disabled_expr {
                if prop.name.as_deref() == Some("tabIndex") {
                    continue; // Emitted once above, guarded by disabled.
                }
                if let Some(name @ ("onClick" | "onAuxClick")) = prop.name.as_deref() {
                    let value = attribute_value_slice(source, prop.span)
                        .unwrap_or(std::borrow::Cow::Borrowed("true"));
                    let value = value.as_ref();
                    source_evidence::expression(
                        attrs,
                        attr_copies,
                        source,
                        value,
                        &format!(" {name}={{({disabled}) ? (event) => event.preventDefault() : "),
                        "}",
                    );
                    continue;
                }
            }
        }
        if let Some(slot) = node
            .primitive
            .class_slots()
            .iter()
            .find(|slot| prop.name.as_deref() == Some(slot.class_prop))
        {
            let text = source_text(source, prop.span);
            if let Some(expression) = text
                .split_once('=')
                .map(|(_, value)| value.trim())
                .and_then(|value| {
                    value
                        .strip_prefix('{')
                        .and_then(|value| value.strip_suffix('}'))
                })
            {
                // Slot classes land on a child, not the widget's root.
                // Mark that exact target, evaluate once and preserve absent
                // values so component defaults and descendant raw HTML stay
                // untouched. Native resolves this same dynamic slot last.
                let prefix = if slot.state {
                    format!(
                        " {}={{((value) => typeof value === 'string' ? value.replace(/\\S+/g, (t) => t.startsWith('hozo-') ? t : t + ' hozo-s:' + t).replace(/\\S/, 'hozo-candidate-owner hozo-candidate-slot-owner $&') : value)(",
                        slot.class_prop
                    )
                } else {
                    format!(
                        " {}={{((value) => typeof value === 'string' ? value.replace(/\\S/, 'hozo-candidate-owner hozo-candidate-slot-owner $&') : value)(",
                        slot.class_prop
                    )
                };
                source_evidence::expression(attrs, attr_copies, source, expression, &prefix, ")}");
                continue;
            }
        }
        if node.primitive == Primitive::Text
            && !is_hozo_component
            && text_prop(prop, source, attrs, cx.diagnostics)
        {
            continue;
        }
        // Language describes the content, not its accessible name. Keep it
        // in JSX order with spreads, and in RN spelling on component hosts.
        if !is_hozo_component && prop.name.as_deref() == Some("accessibilityLanguage") {
            if let Some(value) = attribute_value_slice(source, prop.span) {
                source_evidence::expression(attrs, attr_copies, source, &value, " lang={", "}");
            }
            continue;
        }
        // A role read at build time is a `role` already. One only known at
        // runtime may be React Native's name for it, which a spread translates.
        if !is_hozo_component && prop.name.as_deref() == Some("accessibilityRole") {
            attrs.push_str(&format!(
                " {{...hozoViewDomProps({{ accessibilityRole: {} }})}}",
                attribute_value_source(source, prop.span)
            ));
            continue;
        }
        if caret_group == Some(false) && crate::text_input::in_caret_group(prop, false) {
            if !caret_group_written {
                caret_group_written = true;
                crate::text_input::emit_caret_group(node, tag, false, attrs, attr_copies, cx);
            }
            continue;
        }
        // React Native accepts a recursively nested StyleProp array; React
        // DOM accepts one object. Passing the array through does not throw:
        // React serializes its numeric indices as CSS property names and
        // the browser ignores them, which is a quiet total style loss.
        // Keep the native-shaped value and normalize it only on a host DOM
        // element. A fallback component owns the same conversion itself.
        if !is_hozo_component && prop.name.as_deref() == Some("style") {
            if let Some(value) = attribute_value_slice(source, prop.span) {
                let value = value.as_ref();
                source_evidence::expression(
                    attrs,
                    attr_copies,
                    source,
                    value,
                    " style={hozoDomStyle(",
                    ")}",
                );
            } else {
                attrs.push_str(" style={hozoDomStyle(true)}");
            }
            continue;
        }
        // A spread can carry the same style without naming it in source.
        // The helper returns an ordinary spread unchanged when it has no
        // style key, so allocation is paid only by the dynamic path that
        // actually needs normalization.
        if !is_hozo_component && prop.is_spread {
            let text = source_text(source, prop.span);
            let text: &str = &text;
            let value = text
                .strip_prefix("{...")
                .and_then(|rest| rest.strip_suffix('}'))
                .unwrap_or(text)
                .trim();
            // A Button decided at build time still receives its spread in
            // the primitive's vocabulary (`onPress`, `accessibilityLabel`),
            // which means nothing to a DOM element (#1096). Translate it the
            // way the uncompiled Button translates its named props.
            let (open, close) = match (node.primitive, tag) {
                (Primitive::Button, "button") => {
                    (" {...hozoButtonDomProps(".to_string(), ")}".to_string())
                }
                (Primitive::Button, "a") => (
                    " {...hozoLinkDomProps(".to_string(),
                    match &disabled_expr {
                        Some(disabled) => format!(", ({disabled}))}}"),
                        None => ")}".to_string(),
                    },
                ),
                // The same for a TextInput: `onChangeText`, `editable` and the
                // rest are the primitive's words, not the DOM's (#1118).
                (Primitive::TextInput, "input") => {
                    (" {...hozoTextInputDomProps(".to_string(), ")}".to_string())
                }
                (Primitive::TextInput, "textarea") => (
                    " {...hozoTextInputDomProps(".to_string(),
                    ", true)}".to_string(),
                ),
                // And for everything else that shares the universal props:
                // `accessibilityLabel`, `testID`, `accessibilityState` (#1122).
                (Primitive::Image, "img") => {
                    (" {...hozoImageDomProps(".to_string(), ")}".to_string())
                }
                (Primitive::Svg(_), _) => (" {...hozoDomProps(".to_string(), ")}".to_string()),
                // A row's `onPress` is its row press, as the named prop is.
                (Primitive::ListItem | Primitive::TableRow, _) => {
                    (" {...hozoRowDomProps(".to_string(), ")}".to_string())
                }
                _ => (" {...hozoViewDomProps(".to_string(), ")}".to_string()),
            };
            // A prop written after the spread overrides it in JSX, but the
            // modeled props were emitted above, before it. Take those keys
            // out of the spread so the author's later value still wins
            // (#1127). Only when there are any: the common case stays a
            // plain spread with no allocation.
            let (open, close) = match omit_later_names(prop, &node.props.passthrough) {
                Some(destructure) => (
                    format!("{open}(({destructure}) => _hozoRest)(("),
                    format!(") ?? {{}}){close}"),
                ),
                None => (open, close),
            };
            spread_argument(prop, value, &open, &close, attrs, attr_copies, cx);
            continue;
        }
        // `external` is not an attribute the DOM has; it was lowered into
        // `target` and `rel` above. The authored `target` goes with it
        // when it did, because `external` means `_blank` and passthrough
        // props are emitted last -- left in place it would win, and
        // `@hozo/engine`'s half resolves the contradiction the other way.
        if tag == "a" {
            let name = prop.name.as_deref();
            if name == Some("external") || (external_target_consumed && name == Some("target")) {
                continue;
            }
        }
        // `decorative` and `orientation` are Hozo's words for a rule, not
        // the DOM's. They were reaching `<hr>` as attributes nothing reads,
        // while `markup::separator_attrs` says what they actually mean.
        if node.primitive == Primitive::Separator
            && matches!(
                prop.name.as_deref(),
                Some("decorative") | Some("orientation")
            )
        {
            continue;
        }
        // The same as a translated spread above, for one kept as written
        // (a component such as `HozoView`): its modeled props were emitted
        // first, so the keys the author wrote after it come out of it.
        if prop.is_spread {
            if let Some(destructure) = omit_later_names(prop, &node.props.passthrough) {
                let text = source_text(source, prop.span);
                let text: &str = &text;
                let value = text
                    .strip_prefix("{...")
                    .and_then(|rest| rest.strip_suffix('}'))
                    .unwrap_or(text)
                    .trim();
                spread_argument(
                    prop,
                    value,
                    &format!(" {{...(({destructure}) => _hozoRest)(("),
                    ") ?? {})}",
                    attrs,
                    attr_copies,
                    cx,
                );
                continue;
            }
        }
        attrs.push(' ');
        source_evidence::append(
            attrs,
            attr_copies,
            render_verbatim(prop.span, &prop.nested, cx),
        );
    }
}
