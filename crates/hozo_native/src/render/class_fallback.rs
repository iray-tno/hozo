//! The classes the source could not decompose, handed to the generated
//! resolver: through a pattern's class route, or as `hozoClasses` calls with
//! the state a pressable tracks and the effect families it defers.

use super::*;

/// The runtime-resolved classes, for the caller to put around the element's
/// own state styles once it has them all. Returns them with whether the
/// element hands the resolver its tracked state, and the pattern's class route
/// when it has one.
pub(super) fn class_fallback(
    node: &Node,
    component: &str,
    has_compiled_parts: bool,
    deferred_effects: u8,
    cx: &mut NativeRenderContext<'_>,
) -> (
    bool,
    Option<crate::class_route::PatternClasses>,
    crate::class_route::RuntimeClasses,
) {
    let source = cx.source;
    // After the compiled resting styles, so it wins the same way it would in
    // the source: `cn('p-4', getDynamic())` puts the opaque part last, and RN
    // resolves a style array last-wins just like JSX's own duplicate-prop
    // rule. Before the element's state styles, which a caller's class does
    // not beat on Web either: a disabled button looks disabled whatever
    // colour it was given (#881). Its class for that state does, and comes
    // after them (#3119).
    //
    // A pressable hands the resolver the state it tracks, so a runtime
    // `active:` or `hover:` class applies as a compiled one does (#886).
    let runtime_states =
        has_runtime_classes(node) && matches!(component, "Pressable" | "HozoLink" | "TextInput");
    if runtime_states {
        cx.runtime_states.push(crate::OwnerCallback {
            span: node.span,
            class_prop: "className",
        });
    }
    let class_state = runtime_class_state(node, source, runtime_states);
    let pattern_classes = if crate::pattern::interaction_slot(node.primitive, "className").is_some()
    {
        crate::class_route::PatternClasses::new(
            node.primitive,
            "className",
            runtime_values(node, source),
            has_compiled_parts,
            source,
            None,
        )
    } else {
        None
    };
    let runtime_classes = if let Some(route) = &pattern_classes {
        route.residuals()
    } else {
        crate::class_route::RuntimeClasses {
            values: runtime_values(node, source),
            state: class_state,
            deferred_effects,
        }
    };
    (runtime_states, pattern_classes, runtime_classes)
}

/// The same classes again for a pressable's label, whose text styles its
/// `style` cannot carry (#3120), with the state the pressable tracks.
pub(super) fn runtime_label_classes(
    node: &Node,
    cx: &NativeRenderContext<'_>,
) -> crate::class_route::RuntimeClasses {
    crate::class_route::RuntimeClasses {
        values: runtime_values(node, cx.source),
        state: runtime_class_state(node, cx.source, true),
        deferred_effects: 0,
    }
}

/// Whether the element has classes only the program knows.
pub(crate) fn has_runtime_classes(node: &Node) -> bool {
    !node.class_name_fallback.is_empty() || caller_class(node).is_some()
}

/// The props a caller's `className` arrives in, when the element spreads them
/// and has no class list of its own (`<View {...props} />`).
///
/// The Web hands the whole spread to the element, `className` with it. React
/// Native has no such prop and ignored it, so a component written this way
/// took its caller's classes on one platform only. Read as if the author had
/// written `className={props.className}`.
///
/// Not for a pattern, whose owner receives the spread and reads it itself, and
/// not for two such spreads, where which one supplies it is not known here.
fn caller_class(node: &Node) -> Option<&str> {
    let hosts_classes = node.primitive.is_view_box()
        || crate::text::is_text_primitive(node.primitive)
        || matches!(
            node.primitive,
            Primitive::Pressable | Primitive::TextInput | Primitive::Image | Primitive::ScrollView
        );
    let mut spreads = node
        .props
        .passthrough
        .iter()
        .filter_map(|prop| prop.caller_class.as_deref());
    let only = spreads.next()?;
    (hosts_classes && spreads.next().is_none()).then_some(only)
}

fn runtime_values(node: &Node, source: &str) -> Vec<String> {
    node.class_name_fallback
        .iter()
        .map(|expr_ref| {
            node.root_class_evaluation().map_or_else(
                || source_text(source, *expr_ref).into_owned(),
                |evaluation| evaluation.value(source, *expr_ref),
            )
        })
        .chain(caller_class(node).map(|props| format!("{props}?.className")))
        .collect()
}

/// The classes the source could not decompose, as plain resolver calls, for
/// `HozoInheritedScope` to publish their text fields to children the build
/// cannot see (#2569). Without state: a View tracks none.
pub(super) fn runtime_text_scope(node: &Node, cx: &NativeRenderContext<'_>) -> Vec<String> {
    runtime_values(node, cx.source)
        .into_iter()
        .map(|value| format!("hozoClasses({value})"))
        .collect()
}

/// Web concatenates an unresolvable `className` back on and lets the
/// browser's CSS engine match it. React Native has no className and no
/// CSS engine, so the string is handed to the generated resolver
/// instead (see `render_candidate_module`), which looks each class up in
/// the project-wide candidate map. Warning rather than error: the styles
/// do arrive for supported candidates scanned somewhere in the project.
/// Registered patterns resolve with their actual owner's state; ordinary
/// primitives keep their existing callback/prop state path below.
pub(super) fn warn_unresolved(node: &Node, source: &str, diagnostics: &mut Vec<Diagnostic>) {
    for expr_ref in &node.class_name_fallback {
        let code = hozo_parser::class_fallback_code(authored_text(source, *expr_ref), "className");
        let message = if crate::pattern::interaction_slot(node.primitive, "className").is_some() {
            "`className` can't be resolved at build time. Its pattern slot resolves it on device \
             from the project-wide candidate map with that owner's available state. \
             Use a static string for build-time validation; runtime condition support remains limited."
                .to_string()
        } else {
            format!(
                "`{}` can't be resolved at build time, so it's resolved on device from the \
                 project-wide candidate map. Conditional utilities (`hover:`, `md:`, `pressed:`) \
                 can't be carried that way and will warn at runtime -- write those as a static \
                 className so they compile to a real style variant.",
                authored_text(source, *expr_ref)
            )
        };
        diagnostics.push(Diagnostic {
            code,
            severity: hozo_parser::class_fallback_severity(code),
            message: message + hozo_parser::class_fallback_note(code),
            span: node.span,
        });
    }
}
