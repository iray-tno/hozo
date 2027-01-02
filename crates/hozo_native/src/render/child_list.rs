//! An element's children, rendered in source order with their sibling
//! positions and what this element hands down to them.

use super::*;

fn node_peer_interaction_needs(
    node: &Node,
    position: SiblingPosition,
    from_ancestor: FromAncestor<'_>,
) -> (bool, bool, bool) {
    let mut pointer = false;
    let mut focus = false;
    let mut focus_visible = false;
    let mut scan = |condition: &Condition| {
        if structural::condition_statically_false(condition, node, position) {
            return;
        }
        if condition_contains(condition, |c| {
            matches!(peer_interaction_state(c), Some("hovered" | "pressed"))
        }) {
            pointer = true;
        }
        if condition_contains(condition, |c| {
            matches!(peer_interaction_state(c), Some("focused" | "focusVisible"))
        }) {
            focus = true;
        }
        if condition_contains(condition, |c| {
            peer_interaction_state(c) == Some("focusVisible")
        }) {
            focus_visible = true;
        }
    };
    let has_child_target = node
        .children
        .iter()
        .any(|c| matches!(c, hozo_ir::Child::Node(_) | hozo_ir::Child::Verbatim { .. }));
    for decl in from_ancestor
        .direct
        .iter()
        .chain(from_ancestor.all.iter())
        .chain(node.style.iter())
    {
        if decl.condition.split_subtree().is_some() && !has_child_target {
            continue;
        }
        scan(&decl.condition);
    }
    for slot in &node.props.class_slots {
        for decl in &slot.style {
            scan(&decl.condition);
        }
    }
    (pointer, focus, focus_visible)
}

/// Whether a child is an expression that may turn out to be text. A comment
/// is not one, and neither is an element: the compiler can see those render
/// no bare string.
fn may_be_text(child: &hozo_ir::Child, source: &str) -> bool {
    let hozo_ir::Child::Verbatim { source: expr, .. } = child else {
        return false;
    };
    let Some(inner) = source[expr.0.start as usize..expr.0.end as usize]
        .strip_prefix('{')
        .and_then(|rest| rest.strip_suffix('}'))
    else {
        return false;
    };
    let inner = inner.trim();
    !inner.is_empty() && !(inner.starts_with("/*") && inner.find("*/") == Some(inner.len() - 2))
}

/// Where the text run starting at `start` ends, exclusive, when it mixes
/// strings with expressions. Each string used to get its own `Text`, which
/// left the number in `Pressed {count} times` outside any, and React Native
/// draws no text there (#2779).
fn mixed_run_end(children: &[hozo_ir::Child], start: usize, source: &str) -> Option<usize> {
    let len = children[start..]
        .iter()
        .take_while(|child| matches!(child, hozo_ir::Child::Text(_)) || may_be_text(child, source))
        .count();
    let run = &children[start..start + len];
    let has_string = run
        .iter()
        .any(|child| matches!(child, hozo_ir::Child::Text(_)));
    let has_expression = run.iter().any(|child| may_be_text(child, source));
    (has_string && has_expression).then_some(start + len)
}

/// Every child, in source order. A `Verbatim` is re-emitted from source
/// rather than dropped; a bare string on a non-Text element gets the
/// wrapper described above. Returns `(rendered, needs_peer_scope)`.
#[allow(clippy::too_many_arguments)]
pub(super) fn render_child_list(
    node: &Node,
    component: &str,
    for_children: AncestorContext<'_>,
    child_interaction_context: bool,
    raw_text_group_query: bool,
    base_name: &str,
    position: SiblingPosition,
    parent_group_ancestor: Option<GroupAncestor<'_>>,
    parent_peers: &[PeerSibling<'_>],
    first_letter: Option<&super::pseudo::FirstLetterStyle>,
    // Whether an expression that is text would not be drawn here.
    loose_text: bool,
    cx: &mut NativeRenderContext<'_>,
) -> (Rendered, bool, bool) {
    let mut inner = Rendered::new(cx.source_evidence);
    // Tracks whether any earlier sibling could occupy an element position.
    // A `Verbatim` may render nothing, one element, or a hundred
    // (`{items.map(..)}`), so everything after one has no compile-time
    // position at all.
    // Both ends are decided up front, because "is anything after this one"
    // can't be answered while walking forwards.
    let positions = structural::sibling_positions(&node.children);

    let has_any_peer = node.children.iter().any(|child| {
        matches!(
            child,
            hozo_ir::Child::Node(child_node)
                if child_node.carried_classes.iter().any(|cls| cls == "peer")
        )
    });
    let has_peer_with_follower = has_any_peer
        && node.children.iter().enumerate().any(|(i, child)| {
            matches!(
                child,
                hozo_ir::Child::Node(child_node)
                    if child_node.carried_classes.iter().any(|cls| cls == "peer")
            ) && node.children[i + 1..]
                .iter()
                .any(|later| matches!(later, hozo_ir::Child::Node(_)))
        });
    let mut publish_ids: Vec<Option<usize>> = Vec::new();
    let mut publish_focus_visible: Vec<bool> = Vec::new();
    let mut needs_peer_scope = false;
    if has_any_peer {
        let child_needs: Vec<(bool, bool, bool)> = node
            .children
            .iter()
            .enumerate()
            .map(|(index, child)| match child {
                hozo_ir::Child::Node(child_node) => node_peer_interaction_needs(
                    child_node,
                    positions[index],
                    for_children.from_ancestor,
                ),
                _ => (false, false, false),
            })
            .collect();
        publish_ids = vec![None; node.children.len()];
        publish_focus_visible = vec![false; node.children.len()];
        let mut next_peer_id = 0usize;
        for (index, child) in node.children.iter().enumerate() {
            let hozo_ir::Child::Node(child_node) = child else {
                continue;
            };
            if !child_node.carried_classes.iter().any(|cls| cls == "peer") {
                continue;
            }
            let can_pointer = interaction::owns_events(child_node);
            let can_focus = can_pointer || child_node.primitive == Primitive::TextInput;
            if !can_focus {
                continue;
            }
            let later = &child_needs[index + 1..];
            let wants_pointer = can_pointer && later.iter().any(|&(p, _, _)| p);
            let wants_focus = later.iter().any(|&(_, f, _)| f);
            let wants_fv = later.iter().any(|&(_, _, fv)| fv);
            if wants_pointer || wants_focus {
                publish_ids[index] = Some(next_peer_id);
                publish_focus_visible[index] = wants_fv;
                next_peer_id += 1;
                needs_peer_scope = true;
            }
        }
    }

    let mut preceding_peers: Vec<PeerSibling<'_>> = Vec::new();
    let mut first_letter_applied = false;
    // `SvgText` holds a string itself, so wrapping one in React Native's
    // `Text` puts a text node where an SVG element belongs -- the string
    // vanishes rather than rendering. The wrapper exists because a bare
    // string inside a `View` crashes; inside `<Svg.Text>` there is nothing
    // to fix.
    let holds_text = renders_text(component) || component == "SvgText";
    // The mixed run being collected, and the child index it ends before.
    let mut run: Option<(Rendered, usize)> = None;
    for (index, child) in node.children.iter().enumerate() {
        if run.as_ref().is_some_and(|(_, end)| *end == index) {
            let (content, _) = run.take().expect("checked above");
            inner.append(wrap_run(
                content,
                for_children.inherited,
                for_children.caller_text,
                base_name,
                node,
                position,
                child_interaction_context,
                raw_text_group_query,
                parent_group_ancestor,
                parent_peers,
                cx,
            ));
        }
        // `first-letter:` splits the string itself and wraps the whole list.
        if run.is_none() && !holds_text && first_letter.is_none() {
            run = mixed_run_end(&node.children, index, cx.source)
                .map(|end| (Rendered::new(cx.source_evidence), end));
        }
        match child {
            hozo_ir::Child::Node(child_node) => {
                let child_position = positions[index];
                let peer_ctx = if has_any_peer {
                    PeerContext {
                        preceding: &preceding_peers,
                        publish_id: publish_ids[index],
                        publish_focus_visible: publish_focus_visible[index],
                        parent_has_later_peer_target: has_peer_with_follower,
                    }
                } else {
                    PeerContext::default()
                };
                inner.append(render_node(
                    child_node,
                    child_position,
                    child_interaction_context,
                    for_children,
                    peer_ctx,
                    cx,
                ));
                if has_any_peer && child_node.carried_classes.iter().any(|cls| cls == "peer") {
                    preceding_peers.push(PeerSibling {
                        node: child_node,
                        position: child_position,
                        interactive_id: publish_ids[index],
                    });
                }
            }
            hozo_ir::Child::Text(text) => {
                let text = if node.primitive == Primitive::NoBreak {
                    text.replace(' ', "\u{00A0}")
                } else {
                    text.clone()
                };
                if index == 0 && !first_letter_applied {
                    if let Some(fl) = first_letter {
                        if let Some((ws, head, tail)) = super::pseudo::split_first_letter(&text) {
                            inner
                                .text
                                .push_str(&fl.render_static_split(ws, head, tail, cx));
                            first_letter_applied = true;
                            continue;
                        }
                    }
                }
                let escaped = escape_jsx_text(&text);
                if let Some((content, _)) = &mut run {
                    content.text.push_str(&escaped);
                    continue;
                }
                inner.text.push_str(&if !holds_text {
                    wrap_in_text(
                        &escaped,
                        for_children.inherited,
                        for_children.caller_text,
                        base_name,
                        node,
                        position,
                        child_interaction_context,
                        raw_text_group_query,
                        parent_group_ancestor,
                        parent_peers,
                        cx,
                    )
                } else {
                    escaped
                });
            }
            hozo_ir::Child::Verbatim {
                source: expr_ref,
                nested,
                may_be_text,
            } => {
                let loose = loose_text && run.is_none() && *may_be_text;
                let expr_ref = if loose {
                    without_braces(*expr_ref, cx.source)
                } else {
                    *expr_ref
                };
                let rendered = render_verbatim(
                    expr_ref,
                    nested,
                    for_children.inherited,
                    child_interaction_context,
                    for_children.group_ancestor,
                    for_children.subtree_report,
                    for_children.list_marker,
                    for_children.list_ordered,
                    cx,
                );
                match &mut run {
                    Some((content, _)) => content.append(rendered),
                    None if loose => inner.append(wrap_loose(
                        rendered,
                        for_children.inherited,
                        for_children.caller_text,
                        base_name,
                        node,
                        position,
                        child_interaction_context,
                        raw_text_group_query,
                        parent_group_ancestor,
                        parent_peers,
                        cx,
                    )),
                    None => inner.append(rendered),
                }
            }
        }
    }
    if let Some((content, _)) = run {
        inner.append(wrap_run(
            content,
            for_children.inherited,
            for_children.caller_text,
            base_name,
            node,
            position,
            child_interaction_context,
            raw_text_group_query,
            parent_group_ancestor,
            parent_peers,
            cx,
        ));
    }
    (inner, needs_peer_scope, first_letter_applied)
}

/// A host that puts its children on the screen and draws none that is text.
/// Any other component decides for itself what a string in it is.
pub(super) fn draws_no_text(component: &str) -> bool {
    matches!(
        component,
        "View" | "Animated.View" | "Pressable" | "ScrollView"
    )
}

/// `{label}` as `label`. A fragment has no braces, and stays as it is.
fn without_braces(expr: hozo_ir::ExprRef, source: &str) -> hozo_ir::ExprRef {
    let mut inner = expr;
    if source[expr.0.start as usize..].starts_with('{') {
        inner.0.start += 1;
        inner.0.end -= 1;
    }
    inner
}

/// An expression that may turn out to be text, looked at when it runs. A
/// call and not a component around it: an element comes back as it was given,
/// so a parent that counts or spaces its children still sees each of them.
#[allow(clippy::too_many_arguments)]
pub(super) fn wrap_loose(
    content: Rendered,
    inherited: &[StyleDeclaration],
    caller_text: &[crate::context::CallerText],
    base_name: &str,
    node: &Node,
    position: SiblingPosition,
    interaction_context: bool,
    group_interaction_query: bool,
    group_ancestor: Option<GroupAncestor<'_>>,
    peers: &[PeerSibling<'_>],
    cx: &mut NativeRenderContext<'_>,
) -> Rendered {
    let template = wrap_in_text(
        "",
        inherited,
        caller_text,
        base_name,
        node,
        position,
        interaction_context,
        group_interaction_query,
        group_ancestor,
        peers,
        cx,
    );
    cx.runtime.need_component("hozoLooseText");
    // Built only for text. Most of what passes here is `{children}`, and an
    // element made for nothing on each render is what this would cost.
    let close = format!(", () => {template})}}");
    let text = format!("{{hozoLooseText({}{close}", content.text);
    content.wrap(text, close.len())
}

/// The run, with the `Text` a lone string here would get handed over empty:
/// which of the expressions are text is known only at run time.
#[allow(clippy::too_many_arguments)]
fn wrap_run(
    content: Rendered,
    inherited: &[StyleDeclaration],
    caller_text: &[crate::context::CallerText],
    base_name: &str,
    node: &Node,
    position: SiblingPosition,
    interaction_context: bool,
    group_interaction_query: bool,
    group_ancestor: Option<GroupAncestor<'_>>,
    peers: &[PeerSibling<'_>],
    cx: &mut NativeRenderContext<'_>,
) -> Rendered {
    let template = wrap_in_text(
        "",
        inherited,
        caller_text,
        base_name,
        node,
        position,
        interaction_context,
        group_interaction_query,
        group_ancestor,
        peers,
        cx,
    );
    cx.runtime.need_component("HozoTextRun");
    let close = "</HozoTextRun>";
    let text = format!("<HozoTextRun text={{{template}}}>{}{close}", content.text);
    content.wrap(text, close.len())
}
