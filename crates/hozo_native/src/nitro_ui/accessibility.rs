//! Accessibility props, lowered to the API proposed upstream for NitroUI.
//!
//! `nitro-ui-renderer@0.4.0` has none. They are under review as a stack of
//! pull requests on margelo/nitro-ui#838 (#861 to #877, pinned here at
//! `1325fbf3`). Those use web names -- `role`, `aria-label`, `aria-checked` --
//! which is the vocabulary `hozo_ir` already keeps, so most of this is a
//! rename. What the proposal has no word for is still reported, so a screen
//! reader user never loses something silently.

use hozo_ir::{AccessibilityRole, Node, Primitive};

use super::{HostKind, LowerState};
use crate::expr::{render_condition_expr, source_text};
use crate::style::js_string;

/// `AccessibilityRole` in the proposal's `View.nitro.ts`, plus the two that
/// clear a role.
const ROLES: &[&str] = &[
    "alert",
    "button",
    "checkbox",
    "combobox",
    "dialog",
    "grid",
    "group",
    "heading",
    "img",
    "link",
    "list",
    "listitem",
    "menu",
    "menubar",
    "menuitem",
    "progressbar",
    "radio",
    "radiogroup",
    "scrollbar",
    "searchbox",
    "slider",
    "spinbutton",
    "switch",
    "tab",
    "tablist",
    "timer",
    "toolbar",
    "none",
    "presentation",
];

/// The `aria-*` props of the proposal's `AccessibilityProps`. An author who
/// writes one of these gets it as written.
const ARIA_PROPS: &[&str] = &[
    "aria-label",
    "aria-disabled",
    "aria-selected",
    "aria-checked",
    "aria-expanded",
    "aria-busy",
    "aria-hidden",
    "aria-valuemin",
    "aria-valuemax",
    "aria-valuenow",
    "aria-valuetext",
    "aria-modal",
];

const STATE_KEYS: &[&str] = &["disabled", "selected", "checked", "expanded", "busy"];
const VALUE_KEYS: &[(&str, &str)] = &[
    ("min", "aria-valuemin"),
    ("max", "aria-valuemax"),
    ("now", "aria-valuenow"),
    ("text", "aria-valuetext"),
];

/// The role a primitive has before the author says anything, in the
/// proposal's words. `Err` names a role the proposal has no word for.
fn primitive_role(node: &Node) -> Result<Option<&'static str>, &'static str> {
    Ok(match node.primitive {
        Primitive::Heading => Some("heading"),
        Primitive::Button => Some("button"),
        Primitive::Link => Some("link"),
        Primitive::List | Primitive::TermList => Some("list"),
        Primitive::ListItem => Some("listitem"),
        Primitive::Fieldset => Some("group"),
        Primitive::Image if node.props.has_accessible_name() == Some(true) => Some("img"),
        Primitive::Nav => return Err("navigation"),
        Primitive::Main => return Err("main"),
        Primitive::Header => return Err("banner"),
        Primitive::Footer => return Err("contentinfo"),
        Primitive::Aside => return Err("complementary"),
        Primitive::Article => return Err("article"),
        Primitive::Figure => return Err("figure"),
        _ => None,
    })
}

/// With accessibility off, one warning per element that would have carried
/// any, naming what was dropped, so a screen-reader gap is never silent.
pub(super) fn report_dropped_accessibility(node: &Node, attrs: &[String], state: &mut LowerState) {
    if attrs.is_empty() {
        return;
    }
    let mut names: Vec<&str> = attrs
        .iter()
        .map(|attr| attr.split('=').next().unwrap_or(attr).trim())
        .collect();
    let mut seen = std::collections::HashSet::new();
    names.retain(|name| seen.insert(*name));
    let list = names
        .iter()
        .map(|name| format!("`{name}`"))
        .collect::<Vec<_>>()
        .join(", ");
    state.push_a11y_gap(
        node.span,
        format!(
            "nitro-ui-renderer@0.4.0 has no accessibility props, so {list} is not passed and assistive technology does not get it. Set `accessibility: 'proposed'` to emit the API proposed on margelo/nitro-ui#838."
        ),
    );
}

pub(super) fn lower_accessibility(
    node: &Node,
    host: HostKind,
    source: &str,
    state: &mut LowerState,
    attrs: &mut Vec<String>,
) {
    let props = &node.props;
    let authored = props.passthrough.iter().filter_map(|p| p.name.as_deref());
    let written = |name: &str| authored.clone().any(|n| n == name);

    let role = match &props.accessibility_role {
        Some(AccessibilityRole::Button) => Ok(Some("button")),
        Some(AccessibilityRole::Link) => Ok(Some("link")),
        Some(AccessibilityRole::Aria(name)) => ROLES
            .iter()
            .find(|known| **known == name)
            .copied()
            .map(Some)
            .ok_or(name.as_str()),
        Some(AccessibilityRole::NativeOnly(name)) => Err(name.as_str()),
        None => primitive_role(node),
    };
    match role {
        Ok(Some(role)) if !written("role") => attrs.push(format!("role=\"{role}\"")),
        Ok(_) => {}
        Err(missing) => state.push_a11y_gap(
            node.span,
            format!(
                "The proposed NitroUI accessibility API has no `{missing}` role, so assistive technology is not told this element is one."
            ),
        ),
    }

    // A pressable reads as one element with its children's text, as
    // React Native's Pressable does. The proposal defaults `accessible` to
    // false on a View.
    if host == HostKind::PressableView && !written("accessible") {
        attrs.push("accessible".to_string());
    }
    if node.primitive == Primitive::Image && props.has_accessible_name() == Some(true) {
        attrs.push("accessible".to_string());
    }

    if let Some(label) = props.accessibility_label {
        attrs.push(format!("aria-label={{{}}}", source_text(source, label)));
    } else if let Some(alt) = props
        .passthrough
        .iter()
        .find(|p| p.name.as_deref() == Some("alt"))
    {
        match &alt.literal {
            Some(text) => attrs.push(format!("aria-label={{{}}}", js_string(text))),
            None => {
                let text = source_text(source, alt.span);
                attrs.push(format!("aria-label{}", &text["alt".len()..]));
            }
        }
    }
    if let Some(hint) = props.accessibility_hint {
        attrs.push(format!(
            "accessibilityHint={{{}}}",
            source_text(source, hint)
        ));
    }

    // `accessibilityState` is one object in React Native and one prop per
    // key here. An object literal says which keys it has; anything else is
    // read for all of them, and a missing key is `undefined`, which unsets.
    if let Some(value) = props.accessibility_state {
        let object = source_text(source, value);
        for key in STATE_KEYS {
            let listed = props
                .accessibility_state_keys
                .as_ref()
                .is_none_or(|keys| keys.iter().any(|k| k == key));
            // `disabled` also comes from the `disabled` prop, below.
            if listed && *key != "disabled" && !written(&format!("aria-{key}")) {
                attrs.push(format!("aria-{key}={{({object})?.{key}}}"));
            }
        }
    }
    if let Some(disabled) = props.effective_disabled() {
        if !written("aria-disabled") {
            let expr = render_condition_expr(source, &disabled);
            attrs.push(format!("aria-disabled={{{expr}}}"));
        }
    }
    if let Some(value) = props.accessibility_value {
        let object = source_text(source, value);
        for (key, prop) in VALUE_KEYS {
            let listed = props
                .accessibility_value_keys
                .as_ref()
                .is_none_or(|keys| keys.iter().any(|k| k == key));
            if listed && !written(prop) {
                attrs.push(format!("{prop}={{({object})?.{key}}}"));
            }
        }
    }
    if props.accessibility_live_region.is_some() {
        state.push_a11y_gap(
            node.span,
            "The proposed NitroUI accessibility API has no live region (announcements are margelo/nitro-ui#1021), so a change here is not announced.",
        );
    }

    for pass in &props.passthrough {
        let Some(name) = pass.name.as_deref() else {
            continue;
        };
        if ARIA_PROPS.contains(&name) || name == "accessible" {
            attrs.push(source_text(source, pass.span).to_string());
        }
    }
}
