//! An element's role, written or implicit, and the props, context and
//! children that role requires or allows.

use hozo_ir::{AccessibilityRole, Child, Diagnostic, DiagnosticCode, Node, Primitive, Severity};

use super::{is_state_prop, list};
use crate::aria;

/// The ARIA role a node carries, if it is one the specification names.
pub(crate) fn aria_role(node: &Node) -> Option<&str> {
    match &node.props.accessibility_role {
        Some(AccessibilityRole::Button) => Some("button"),
        Some(AccessibilityRole::Link) => Some("link"),
        Some(AccessibilityRole::Aria(name)) => Some(name.as_str()),
        Some(AccessibilityRole::NativeOnly(_)) | None => None,
    }
}

/// Whether the node supplies an ARIA property, under any of its spellings.
///
/// `None` means "cannot tell", which is this module's answer wherever the
/// source stops being readable.
pub(super) fn supplies(node: &Node, property: &str) -> Option<bool> {
    if node.props.accessibility_state.is_some() && is_state_prop(property) {
        match node.props.accessibility_state_keys.as_ref() {
            // An object literal says exactly which states it carries, so
            // the ones it does not name are genuinely absent rather than
            // unknown -- and a required state that is missing from a
            // literal is now a finding instead of a shrug.
            Some(_) if written_props(node).contains(&property) => return Some(true),
            Some(_) => {}
            // A variable or a spread could carry anything.
            None => return None,
        }
    }
    // Web emits aria-valuenow from accessibilityValue.now. A dynamic
    // object could supply it, but a literal containing only min and max
    // still needs a current value (possibly written as a direct prop).
    if property == "aria-valuenow" && node.props.accessibility_value.is_some() {
        let keys = node.props.accessibility_value_keys.as_ref()?;
        if keys.iter().any(|key| key == "now") {
            return Some(true);
        }
    }
    let modelled = match property {
        "aria-label" => node.props.accessibility_label.is_some(),
        "aria-description" => node.props.accessibility_hint.is_some(),
        _ => false,
    };
    if modelled {
        return Some(true);
    }
    // A `{...spread}` may carry anything, so it is the same "cannot tell".
    if node.props.passthrough.iter().any(|prop| prop.is_spread) {
        return None;
    }
    Some(
        node.props
            .passthrough
            .iter()
            .filter_map(|prop| prop.name.as_deref())
            .any(|name| name == property),
    )
}

pub(super) fn check_props(
    node: &Node,
    spec: &aria::AriaRole,
    native: bool,
    diagnostics: &mut Vec<Diagnostic>,
) {
    let missing: Vec<&str> = spec
        .required_props
        .iter()
        .copied()
        .filter(|property| {
            // React Native's `accessibilityRole="header"` carries a boolean
            // heading trait on iOS VoiceOver and Android TalkBack with no
            // heading-level attribute, so do not require Web's `aria-level`
            // on the Native target.
            !(native && spec.name == "heading" && *property == "aria-level")
        })
        .filter(|property| supplies(node, property) == Some(false))
        .collect();
    if missing.is_empty() {
        return;
    }
    let missing_summary = if missing.len() == spec.required_props.len() {
        if spec.required_props.len() == 1 {
            "does not supply it"
        } else {
            "has none of them"
        }
    } else {
        "has only some of them"
    };
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::AriaIncompletePattern,
        severity: Severity::Warning,
        message: format!(
            "`role=\"{}\"` needs {} to mean anything, and this element {missing_summary}. \
             The element renders correctly either way; what changes is what a screen reader \
             announces.",
            spec.name,
            list(spec.required_props),
        ),
        span: node.span,
    });
}

pub(super) fn check_context(
    node: &Node,
    spec: &aria::AriaRole,
    ancestors: &[&str],
    diagnostics: &mut Vec<Diagnostic>,
) {
    if spec.required_context.is_empty() {
        return;
    }
    if spec
        .required_context
        .iter()
        .any(|role| ancestors.contains(role))
    {
        return;
    }
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::AriaIncompletePattern,
        severity: Severity::Warning,
        message: context_message(spec),
        span: node.span,
    });
}

pub(crate) fn context_message(spec: &aria::AriaRole) -> String {
    format!(
        "`role=\"{}\"` needs an ancestor with role {}. No matching ancestor is visible in this JSX tree. Check whether the caller supplies it.",
        spec.name,
        spec.required_context.iter().map(|name| format!("`{name}`")).collect::<Vec<_>>().join(" or "),
    )
}

// A layout View does not establish a new owner. Stop at widgets so an
// inner tablist cannot supply the outer tablist's missing tabs. An opaque
// subtree could supply the role, so it also rules out a definite warning.
fn may_own(node: &Node, required: &[&str]) -> bool {
    if node.props.has_spread()
        || node
            .props
            .passthrough
            .iter()
            .any(|prop| prop.name.as_deref() == Some("aria-owns"))
    {
        return true;
    }
    node.children.iter().any(|child| match child {
        Child::Text(_) => false,
        Child::Verbatim { .. } => true,
        Child::Node(child) => {
            let opaque_role = child
                .props
                .passthrough
                .iter()
                .any(|p| matches!(p.name.as_deref(), Some("role" | "accessibilityRole")));
            if child.props.has_spread() || opaque_role {
                return true;
            }
            let role = aria_role(child).or_else(|| implicit_role(child));
            if role.is_some_and(|name| required.contains(&name)) {
                return true;
            }
            child.primitive == Primitive::View
                && matches!(role, Some("generic" | "none" | "presentation"))
                && may_own(child, required)
        }
    })
}

pub(super) fn check_owned(node: &Node, spec: &aria::AriaRole, diagnostics: &mut Vec<Diagnostic>) {
    if spec.required_owned.is_empty() || may_own(node, spec.required_owned) {
        return;
    }
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::AriaIncompletePattern,
        severity: Severity::Warning,
        message: format!(
            "`role=\"{}\"` has to contain {}, and none of its children carry that role. An \
             empty one of these is announced as an empty {}.",
            spec.name,
            list(spec.required_owned),
            spec.name,
        ),
        span: node.span,
    });
}

/// The role a primitive means when the author wrote none.
///
/// Only meanings known from this node. An authored but opaque/Native-only
/// role, or a spread that could change it, is not the primitive's default.
/// Context-dependent roles (header/footer, summary, table header scope) and
/// input types stay unknown rather than borrowing a nearby role's rules.
pub(super) fn implicit_role(node: &Node) -> Option<&'static str> {
    if node.props.accessibility_role.is_some()
        || node.props.has_spread()
        || node
            .props
            .passthrough
            .iter()
            .any(|p| matches!(p.name.as_deref(), Some("role" | "accessibilityRole")))
    {
        return None;
    }
    let has_href = node
        .props
        .passthrough
        .iter()
        .any(|p| p.name.as_deref() == Some("href"));
    match node.primitive {
        Primitive::View | Primitive::Text | Primitive::ScrollView => Some("generic"),
        Primitive::Pressable if has_href => Some("link"),
        Primitive::Pressable => Some("generic"),
        Primitive::Button if has_href => Some("link"),
        Primitive::Button => Some("button"),
        Primitive::Link if has_href => Some("link"),
        Primitive::Image
            if !node
                .props
                .passthrough
                .iter()
                .any(|p| p.name.as_deref() == Some("alt"))
                || literal(node, "alt").is_some_and(|alt| !alt.is_empty()) =>
        {
            Some("img")
        }
        Primitive::Paragraph => Some("paragraph"),
        Primitive::Heading => Some("heading"),
        Primitive::Section if node.props.has_accessible_name() == Some(true) => Some("region"),
        Primitive::Article => Some("article"),
        Primitive::Nav => Some("navigation"),
        Primitive::Main => Some("main"),
        Primitive::Aside => Some("complementary"),
        Primitive::Search => Some("search"),
        Primitive::Figure => Some("figure"),
        Primitive::Fieldset | Primitive::Details => Some("group"),
        Primitive::List => Some("list"),
        Primitive::ListItem => Some("listitem"),
        Primitive::Separator
            if !node.props.passthrough.iter().any(|p| {
                p.name.as_deref() == Some("decorative") && p.literal.as_deref() != Some("false")
            }) =>
        {
            Some("separator")
        }
        Primitive::Progress => Some("progressbar"),
        Primitive::Meter => Some("meter"),
        Primitive::Dialog => Some("dialog"),
        Primitive::Table => Some("table"),
        Primitive::TableHeader | Primitive::TableBody | Primitive::TableFooter => Some("rowgroup"),
        Primitive::TableRow => Some("row"),
        Primitive::TableCell => Some("cell"),
        _ => None,
    }
}

/// Walk the mapping once so a state written in both spellings is reported
/// once. A dynamic direct prop could be undefined, and a spread can replace
/// it, so only count direct values we can see.
fn written_props(node: &Node) -> Vec<&'static str> {
    let keys = node.props.accessibility_state_keys.as_deref();
    let direct = !node.props.has_spread();
    let mut written = Vec::new();
    for &(aria_name, key) in ARIA_STATE_KEYS {
        let in_state = keys.is_some_and(|keys| keys.iter().any(|name| name == key));
        if in_state || (direct && literal(node, aria_name).is_some()) {
            written.push(aria_name);
        }
    }
    written
}

/// `accessibilityState`'s keys and the ARIA property each becomes. The
/// same mapping the Web backend emits from; it is one to one.
pub(super) const ARIA_STATE_KEYS: &[(&str, &str)] = &[
    ("aria-disabled", "disabled"),
    ("aria-selected", "selected"),
    ("aria-checked", "checked"),
    ("aria-busy", "busy"),
    ("aria-expanded", "expanded"),
];

/// A state the role does not accept.
///
/// Only for states written out by name. An opaque `accessibilityState`
/// could carry anything, and the rest of this module's rule is that an
/// unreadable expression means "cannot tell" rather than "no".
pub(super) fn check_allowed(node: &Node, spec: &aria::AriaRole, diagnostics: &mut Vec<Diagnostic>) {
    let refused: Vec<&str> = written_props(node)
        .into_iter()
        .filter(|prop| !aria::allows_prop(spec, prop))
        .collect();
    if refused.is_empty() {
        return;
    }
    diagnostics.push(Diagnostic {
        code: DiagnosticCode::AriaPropNotAllowed,
        severity: Severity::Warning,
        message: format!(
            "`role=\"{}\"` does not take {}. Assistive technology has nothing to do with {} \
             here, so the state is carried into the output and never announced.",
            spec.name,
            list(&refused),
            if refused.len() == 1 { "it" } else { "them" },
        ),
        span: node.span,
    });
}

/// The literal value of a prop the compiler could read, if it is there.
pub(super) fn literal<'a>(node: &'a Node, name: &str) -> Option<&'a str> {
    node.props
        .passthrough
        .iter()
        .find(|prop| prop.name.as_deref() == Some(name))
        .and_then(|prop| prop.literal.as_deref())
}
