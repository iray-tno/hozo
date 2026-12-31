//! An element's text styles, split from its own: what it hands down to its
//! children, what it publishes around children the compiler cannot see, and
//! the warning when they reach no text at all.

use super::*;

/// The element's styles once its text properties are split off.
pub(super) struct TextHandoff {
    pub(super) text_declarations: Vec<StyleDeclaration>,
    pub(super) own_declarations: Vec<StyleDeclaration>,
    pub(super) current_font_size: Option<f64>,
    pub(super) descend: Vec<StyleDeclaration>,
    /// `descend`, unless the label's text is styled at run time instead.
    pub(super) to_children_text: Vec<StyleDeclaration>,
    pub(super) forwards_label: bool,
    /// What the label is styled with before the caller's classes.
    pub(super) label_declarations: Vec<StyleDeclaration>,
    pub(super) unified_scope: Vec<StyleDeclaration>,
    /// The caller's classes, resolved at run time, are published too (#2569).
    pub(super) runtime_scope: bool,
}

pub(super) fn hand_down_text(
    node: &Node,
    component: &str,
    style: &[StyleDeclaration],
    inherited: &[StyleDeclaration],
    parent_font_size: Option<f64>,
    cx: &mut NativeRenderContext<'_>,
) -> TextHandoff {
    // Everything else hands its text properties down rather than keeping
    // them: React Native's View has no `fontSize`, so leaving them here
    // would be a style that renders nothing while the same source renders
    // correctly on Web.
    // TextInput paints its value, not JSX children. Its own font/colour
    // belongs on the field too; do not hand it to nonexistent child Text.
    // An explicit leaf carrier may target an existing box/owned-label split.
    // Keep its assessed text fields in the same priority/style writer, without
    // manufacturing a child, inheritance scope or extra runtime text callback.
    let (text_declarations, own_declarations): (Vec<_>, Vec<_>) =
        if renders_text(component) || component == "TextInput" || cx.owner_inputs.split_text {
            (Vec::new(), style.to_vec())
        } else {
            style
                .iter()
                .cloned()
                .partition(|d| is_text_property(&d.property))
        };
    // A table, its sections and its rows pass their text styles to the cells
    // below them at run time, so they keep them as well as handing them down:
    // a cell is often rendered by a component the compiler cannot see into.
    let passes_text_on = matches!(component, "HozoTable" | "HozoTableSection" | "HozoTableRow");
    let own_declarations = if passes_text_on {
        style.to_vec()
    } else {
        own_declarations
    };
    // Ambient font size for child relative typography:
    let current_font_size = style
        .iter()
        .rev()
        .find_map(|d| match &d.property {
            StyleProperty::FontSize(Length::Px(px)) if d.condition == Condition::Always => {
                Some(*px)
            }
            _ => None,
        })
        .or(parent_font_size);
    // Passed to every child, and to the `Text` wrapper a raw string gets.
    // The element's own come after what it inherited, for the same
    // last-wins reason.
    //
    // `disabled:` is this element's state, and a child has no `disabled`
    // of its own to drive it: handed down as it was, a nested Text was told
    // its `disabled` prop was missing and the style was never applied. So
    // it goes down already bound to this element's prop, the way a
    // package component's does to the caller's (#950).
    let disabled = node.props.effective_disabled();
    let descend: Vec<StyleDeclaration> = inherited
        .iter()
        .cloned()
        .chain(
            text_declarations
                .iter()
                .filter(|d| !matches!(d.property, StyleProperty::LeadingRegister(_)))
                .map(|d| bound_to_disabled(d, disabled.as_ref())),
        )
        .collect();

    // Handing them down is only half the job: they have to land somewhere.
    // Reported here rather than dropped, because a text size that reaches
    // no text is precisely a style that renders correctly on Web and does
    // nothing on device -- which is the divergence worth a build message.
    //
    // Except on a pressable whose label the compiler cannot see: there it
    // reaches the label at runtime instead, through `hozoTextStyle` (#876).
    // A link is one too: `HozoLink` hands its props to the `HozoPressable`
    // it renders through, which is what a Button with an `href` becomes.
    let has_label = matches!(component, "Pressable" | "HozoLink");
    // A caller's class may style the label too, and is known only at run time
    // (#3120). The element's own go the same way then, also to a Text in
    // sight: a copy of them on that Text would beat the caller's.
    let caller_label = has_label
        && !cx.text_reference
        && crate::render::class_fallback::has_runtime_classes(node)
        && crate::pattern::interaction_slot(node.primitive, "className").is_none()
        && inherited.iter().all(|d| d.condition == Condition::Always)
        && label_takes_all_text(node);
    let forwards_label = caller_label
        || (!text_declarations.is_empty()
            && has_label
            && (cx.text_reference || !matches!(text_reach(node), TextReach::Certain)));
    let label_declarations = if caller_label {
        inherited
            .iter()
            .chain(&text_declarations)
            .cloned()
            .collect()
    } else {
        text_declarations.clone()
    };
    let to_children_text = if caller_label {
        Vec::new()
    } else {
        descend.clone()
    };
    // Decision 013: a container that hands text styles down and has a child
    // the compiler cannot see publishes them around its children instead,
    // as far as the run-time protocol can carry them. What it cannot carry
    // keeps the warning below.
    //
    // Only inside a plain `View`. A runtime component -- a table section, a
    // pressable styling its label -- reads its direct children, and a scope
    // between them would hide every one of them from it. So would a
    // `ScrollView`'s `stickyHeaderIndices`, which count them.
    let publishes = cx.text_unified
        && matches!(component, "View" | "Animated.View")
        && !forwards_label
        && !is_text_primitive(node.primitive)
        && !renders_text(component)
        && (spread_children(node).is_some_and(|children| children.certain)
            || node
                .children
                .iter()
                .any(|child| matches!(child, hozo_ir::Child::Verbatim { .. })));
    // A class the build could not read, typically the caller's `className`,
    // may carry text styles too. On the Web they reach the text inside; here
    // the View would take them and drop them. So they are published as well,
    // after the container's own, which they beat as a caller's class does
    // (decision 009). Only the seven protocol fields are read from them.
    // Not through a pattern's class route, which resolves with its owner.
    let runtime_scope = publishes
        && crate::render::class_fallback::has_runtime_classes(node)
        && crate::pattern::interaction_slot(node.primitive, "className").is_none();
    let unified_scope: Vec<StyleDeclaration> = if publishes {
        descend
            .iter()
            .filter(|d| crate::text_region::protocol_scalar(d, cx.theme))
            .cloned()
            .collect()
    } else {
        Vec::new()
    };
    let scope_carries_all = !unified_scope.is_empty()
        && text_declarations
            .iter()
            .all(|d| crate::text_region::protocol_scalar(d, cx.theme));
    if !text_declarations.is_empty() && !forwards_label && !scope_carries_all && !passes_text_on {
        match text_reach(node) {
            TextReach::Certain => {}
            TextReach::Opaque => cx.diagnostics.push(unwired_variant(
                node,
                "this element's text styles are handed down to its children, and one of them is \
                 an expression or a component the compiler doesn't read. React Native doesn't \
                 inherit text styles from a View, so if the text is rendered in there it will \
                 come out at the default size. Put the `text-*` on the Text itself.",
                Severity::Warning,
            )),
            TextReach::None => cx.diagnostics.push(unwired_variant(
                node,
                "this element sets text styles and contains no text. React Native has no \
                 `fontSize` on a View, so there is nothing for them to apply to -- on Web the \
                 same source would style whatever is put inside later.",
                Severity::Warning,
            )),
        }
    }
    TextHandoff {
        text_declarations,
        own_declarations,
        current_font_size,
        descend,
        to_children_text,
        forwards_label,
        label_declarations,
        unified_scope,
        runtime_scope,
    }
}

/// Whether `HozoPressable` reaches all the text there is below: it styles the
/// strings and the `Text`s that are its direct children, and none deeper.
/// With no children, written or in a spread, there is none.
fn label_takes_all_text(node: &Node) -> bool {
    let takes_children = !node.children.is_empty()
        || node
            .props
            .passthrough
            .iter()
            .any(|prop| prop.is_spread || prop.name.as_deref() == Some("children"));
    let bare = |node: &Node| matches!(text_reach(node), TextReach::None);
    takes_children
        && node.children.iter().all(|child| match child {
            hozo_ir::Child::Text(_) => true,
            hozo_ir::Child::Node(child) => child.primitive == Primitive::Text || bare(child),
            hozo_ir::Child::Verbatim { nested, .. } => nested
                .iter()
                .all(|n| !is_text_primitive(n.node.primitive) && bare(&n.node)),
        })
}

/// The label's text styles, by state, for `HozoPressable` to hand to a
/// label that arrives as `children`. Compiled here like any other entry;
/// only which element they land on waits for runtime.
#[allow(clippy::too_many_arguments)]
pub(super) fn label_style(
    forwards_label: bool,
    label_declarations: &[StyleDeclaration],
    base_name: &str,
    node: &Node,
    position: SiblingPosition,
    group_interaction_query: bool,
    group_ancestor: Option<GroupAncestor<'_>>,
    peers: &[PeerSibling<'_>],
    cx: &mut NativeRenderContext<'_>,
) -> Option<String> {
    if forwards_label {
        let mut parts = Vec::new();
        let mut pressed = Vec::new();
        let target = crate::conditions::StyleTarget {
            theme: cx.theme,
            owner_facts: &[],
            owner_events: &[],
            node,
            position,
            interaction_context: true,
            group_interaction_query,
            group_ancestor,
            peers,
            pattern_slot: None,
            composition: Default::default(),
        };
        let state_start = build_style_entries(
            label_declarations,
            &format!("{base_name}_label"),
            &target,
            &mut parts,
            &mut pressed,
            None,
            cx,
        );
        let mut own_states = parts.split_off(state_start.min(parts.len()));
        own_states.extend(pressed);
        let caller = class_fallback::runtime_label_classes(node, cx);
        if caller.values.is_empty() {
            parts.extend(own_states);
        } else {
            // The picked fields are all a label is ever handed, so the
            // element's own states pass through whole.
            cx.runtime.need_component("hozoCallerText");
            let calls = caller.around(own_states);
            let caller = match calls.as_slice() {
                [call] => format!("hozoCallerText({call}, [])"),
                calls => format!("hozoCallerText([{}], [])", calls.join(", ")),
            };
            if parts.is_empty() {
                // Not in an array: with nothing to say, the label stays as it is.
                return Some(caller);
            }
            parts.push(caller);
        }
        (!parts.is_empty()).then(|| format!("[{}]", parts.join(", ")))
    } else {
        None
    }
}
