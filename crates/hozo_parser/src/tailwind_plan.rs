//! Planning consumes the existing parse, after forwarding, before a backend
//! loses utility/source boundaries. No source text or AST parser is needed.
use crate::ParseOutput;
pub use hozo_ir::TailwindWriteEvidence as TailwindPlanWrite;
use hozo_ir::{
    Child, Condition, Diagnostic, DiagnosticCode, Node, Severity, SourceSpan, StyleDeclaration,
    StyleSource, TailwindOrderContext, TailwindRuleBinding, TailwindUnitBindings, TailwindUnits,
    TailwindWritePlan,
};

pub struct TailwindRootPlan {
    pub fingerprint: String,
    pub ordered: bool,
    pub sites: Vec<TailwindPlanSite>,
}

pub struct TailwindPlanSite {
    pub span: SourceSpan,
    pub class_prop: &'static str,
    pub write_count: usize,
    pub blocks: Vec<TailwindPlanBlock>,
}

pub struct TailwindPlanBlock {
    pub start: usize,
    pub end: usize,
    pub source: StyleSource,
    pub guarded: bool,
    pub status: &'static str,
    pub candidate: Option<String>,
    pub candidate_id: Option<u32>,
    pub rule_ids: Vec<u32>,
    pub writes: Vec<TailwindPlanWrite>,
    /// Why `order_scalars` cannot rank this block, or `None` when every
    /// write in it can be ranked. An input is ordered only when none of its
    /// blocks has a barrier; this is what keeps it on the authored-order
    /// path, reported so a corpus can be counted rather than guessed.
    pub barrier: Option<&'static str>,
}

/// Why the order of two conflicting classes was not Tailwind's, and what to do.
const ORDER_AS_WRITTEN: &str = "Hozo orders a class list as Tailwind does, except around a class \
    it cannot rank (an arbitrary value, or a class the project's own CSS defines). Remove the \
    class that should not apply.";

/// One shared module binding, not one rebind per root/element/slot. The report
/// is build-time evidence; descriptors never enter emitted application code.
pub fn plan_module_tailwind(
    output: &mut ParseOutput,
    context: &TailwindOrderContext,
    capture: bool,
) -> Vec<TailwindRootPlan> {
    plan_module(output, context, PlanMode::PassThrough { capture })
}

/// Explicit compiler-core operation, not a new user flag or adapter default.
/// Final static/fallback namespace publication must precede installation.
pub fn order_module_tailwind(output: &mut ParseOutput, context: &TailwindOrderContext) {
    plan_module(output, context, PlanMode::Scalars);
}

/// Transfer a captured register before the backends lose utility identity.
/// Plain projects do not walk the tree again. An unconditional class can
/// supplement this element, but a JS guard is not the captured CSS rule.
pub fn capture_utility_leading(output: &mut ParseOutput, theme: &hozo_ir::Theme) {
    use hozo_ir::{StyleProperty, Theme};
    if !theme.has_utility_leading_registers() {
        return;
    }
    fn site(style: &mut Vec<StyleDeclaration>, units: &TailwindUnits, theme: &Theme) {
        let mut index = 0;
        while index < style.len() {
            let declaration = &style[index];
            let px = (declaration.condition == Condition::Always
                && matches!(declaration.property, StyleProperty::TextColor(_)))
            .then(|| {
                declaration
                    .source
                    .utility()
                    .and_then(|id| units.candidate(id))
                    .and_then(|name| theme.utility_leading_register(name))
            })
            .flatten();
            if let Some(px) = px {
                let declaration = StyleDeclaration {
                    property: StyleProperty::LeadingRegister(px),
                    condition: Condition::Always,
                    source: declaration.source,
                };
                style.insert(index + 1, declaration);
                index += 1;
            }
            index += 1;
        }
    }
    fn visit(node: &mut Node, units: &TailwindUnits, theme: &Theme) {
        site(&mut node.style, units, theme);
        for slot in &mut node.props.class_slots {
            site(&mut slot.style, units, theme);
        }
        for prop in &mut node.props.passthrough {
            for nested in &mut prop.nested {
                visit(&mut nested.node, units, theme);
            }
        }
        for child in &mut node.children {
            match child {
                Child::Node(node) => visit(node, units, theme),
                Child::Verbatim { nested, .. } => {
                    for entry in nested {
                        visit(&mut entry.node, units, theme);
                    }
                }
                Child::Text(_) => {}
            }
        }
    }
    for root in &mut output.roots {
        if let Some(units) = root.tailwind_units.as_deref() {
            visit(&mut root.node, units, theme);
            site(&mut root.forwarded, units, theme);
        }
    }
}

/// A context for this module's classes built from the Tailwind facts
/// compiled into Hozo, for a compile with no project CSS (#1230). Each class's
/// parsed writes choose between a root's bodies; a class the built-in data
/// cannot describe keeps its input in authored order.
pub fn builtin_tailwind_context<'a>(
    names: impl IntoIterator<Item = &'a str>,
) -> Result<TailwindOrderContext, String> {
    TailwindOrderContext::new(hozo_ir::builtin_tailwind_snapshot(names.into_iter().map(
        |name| {
            let writes = crate::resolve_class_name(name)
                .map(|utility| {
                    utility
                        .groups
                        .into_iter()
                        .flat_map(|(_, properties)| properties)
                        .collect()
                })
                .unwrap_or_default();
            (name, writes)
        },
    )))
}

/// Tailwind's order for a module compiled with no project context: the
/// standalone API, WASM and tests rank with built-in descriptors, as a
/// captured project ranks with its own, so Tailwind's order is the default
/// everywhere rather than only where a project's CSS was captured.
pub fn order_module_tailwind_builtin(output: &mut ParseOutput) {
    let names: Vec<String> = output
        .roots
        .iter()
        .filter_map(|root| root.tailwind_units.as_deref())
        .flat_map(|units| units.iter().map(|(_, name)| name.to_string()))
        .collect();
    if names.is_empty() {
        return;
    }
    if let Ok(context) = builtin_tailwind_context(names.iter().map(String::as_str)) {
        order_module_tailwind(output, &context);
    }
}

/// What one root's walk collects: the report, and what ordering has to say.
#[derive(Default)]
struct PlanOutput {
    sites: Vec<TailwindPlanSite>,
    diagnostics: Vec<Diagnostic>,
}

#[derive(Clone, Copy)]
enum PlanMode {
    PassThrough { capture: bool },
    Scalars,
}

impl PlanMode {
    fn capture(self) -> bool {
        matches!(self, Self::PassThrough { capture: true })
    }
}

fn plan_module(
    output: &mut ParseOutput,
    context: &TailwindOrderContext,
    mode: PlanMode,
) -> Vec<TailwindRootPlan> {
    let shared = output
        .roots
        .iter()
        .find_map(|root| root.tailwind_units.clone());
    let empty = TailwindUnits::default();
    let bindings = context.bind(shared.as_deref().unwrap_or(&empty));
    let mut reports = Vec::new();
    let mut diagnostics = Vec::new();
    for root in &mut output.roots {
        let mut out = PlanOutput::default();
        plan_node(&mut root.node, &bindings, mode, &mut out);
        if !root.forwarded.is_empty() {
            plan_site(
                &mut root.forwarded,
                root.node.span,
                "forwarded",
                &bindings,
                mode,
                &mut out,
            );
        }
        diagnostics.append(&mut out.diagnostics);
        if mode.capture() {
            reports.push(TailwindRootPlan {
                fingerprint: context.snapshot().fingerprint.clone(),
                ordered: false,
                sites: out.sites,
            });
        }
    }
    // A module is ordered once per compile. Should a caller order it again,
    // the same finding is not said twice.
    for diagnostic in diagnostics {
        if !output.diagnostics.contains(&diagnostic) {
            output.diagnostics.push(diagnostic);
        }
    }
    reports
}

fn plan_site(
    declarations: &mut Vec<StyleDeclaration>,
    span: SourceSpan,
    class_prop: &'static str,
    bindings: &TailwindUnitBindings<'_>,
    mode: PlanMode,
    out: &mut PlanOutput,
) {
    let plan = TailwindWritePlan::passthrough(std::mem::take(declarations), bindings);
    if matches!(mode, PlanMode::Scalars) {
        let plan = plan.order_scalars();
        for conflict in plan.authored_conflicts() {
            let (earlier, later) = (conflict.earlier, conflict.later);
            let pair = format!(
                "`{earlier}` and `{later}` in {class_prop} set the same property under the \
                 same condition. `{later}` applies because it is written last"
            );
            let message = match conflict.tailwind_applies_last {
                Some(tailwind) => format!(
                    "{pair}; Tailwind's stylesheet order would apply `{tailwind}`. \
                     {ORDER_AS_WRITTEN}"
                ),
                None => format!(
                    "{pair}; one of the two has no place in Tailwind's order that Hozo can \
                     read. {ORDER_AS_WRITTEN}"
                ),
            };
            out.diagnostics.push(Diagnostic {
                code: DiagnosticCode::TailwindOrderAsWritten,
                severity: Severity::Warning,
                message,
                span,
            });
        }
        *declarations = plan.into_declarations();
        return;
    }
    if !mode.capture() {
        *declarations = plan.into_declarations();
        return;
    }
    let blocks =
        plan.blocks()
            .map(|block| {
                let (status, descriptor) = match block.binding {
                    Some(TailwindRuleBinding::Described(candidate)) => {
                        ("described", Some(candidate))
                    }
                    Some(TailwindRuleBinding::NotGenerated(candidate)) => {
                        ("not-generated", Some(candidate))
                    }
                    Some(TailwindRuleBinding::Uncollected) => ("uncollected", None),
                    None => (
                        match block.source {
                            StyleSource::Unspecified => "unspecified",
                            StyleSource::Stylex(_) => "stylex",
                            _ => "missing-identity",
                        },
                        None,
                    ),
                };
                let writes: Vec<TailwindPlanWrite> = block
                    .declarations
                    .iter()
                    .enumerate()
                    .map(|(index, declaration)| {
                        let index = block.range.start + index;
                        match descriptor {
                            Some(candidate) => bindings.context().write_evidence(
                                &candidate.candidate,
                                index,
                                &declaration.property,
                            ),
                            None => TailwindPlanWrite::unknown(index, status),
                        }
                    })
                    .collect();
                // The same question `order_scalars` asks of each write, in the
                // same order: ownership first, then the scalar domain, then the
                // write's own condition against the rule's.
                let barrier =
                    match descriptor {
                        None => Some(status),
                        Some(candidate) => block.declarations.iter().zip(&writes).find_map(
                            |(declaration, write)| {
                                if let Some(reason) = write.reason {
                                    return Some(reason);
                                }
                                if !hozo_ir::scalar_tailwind_property(&declaration.property) {
                                    return Some("not-scalar-property");
                                }
                                bindings
                                    .context()
                                    .scalar_write_priority(
                                        &candidate.candidate,
                                        &declaration.condition,
                                        &declaration.property,
                                    )
                                    .is_none()
                                    .then_some("unassessed-condition")
                            },
                        ),
                    };
                TailwindPlanBlock {
                    start: block.range.start,
                    end: block.range.end,
                    source: block.source,
                    guarded: *block.condition != Condition::Always,
                    status,
                    candidate: block
                        .source
                        .utility()
                        .and_then(|id| bindings.units().candidate(id))
                        .map(str::to_owned),
                    candidate_id: descriptor.map(|candidate| candidate.id),
                    rule_ids: descriptor.map_or_else(Vec::new, |candidate| {
                        candidate.rules.iter().map(|rule| rule.id).collect()
                    }),
                    writes,
                    barrier,
                }
            })
            .collect();
    // This is the plan's actual output consumed by both lowerers, not a
    // side analysis over a second parse or reconstructed author expression.
    *declarations = plan.into_declarations();
    out.sites.push(TailwindPlanSite {
        span,
        class_prop,
        write_count: declarations.len(),
        blocks,
    });
}

fn plan_node(
    node: &mut Node,
    bindings: &TailwindUnitBindings<'_>,
    mode: PlanMode,
    out: &mut PlanOutput,
) {
    plan_site(&mut node.style, node.span, "className", bindings, mode, out);
    for slot in &mut node.props.class_slots {
        plan_site(
            &mut slot.style,
            slot.span,
            slot.slot.class_prop,
            bindings,
            mode,
            out,
        );
    }
    for prop in &mut node.props.passthrough {
        for nested in &mut prop.nested {
            plan_node(&mut nested.node, bindings, mode, out);
        }
    }
    for child in &mut node.children {
        match child {
            Child::Node(node) => plan_node(node, bindings, mode, out),
            Child::Verbatim { nested, .. } => {
                for entry in nested {
                    plan_node(&mut entry.node, bindings, mode, out);
                }
            }
            Child::Text(_) => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use hozo_ir::TailwindOrderSnapshot;

    #[test]
    fn scalar_ordering_visits_real_nested_and_secondary_ir_without_touching_captured_expressions() {
        let source = r#"import {View,Text,Avatar,cx} from '@hozo/core';
            const el=<View className="p-4 p-2">
              <Avatar fallbackClassName="text-red-500 text-blue-500"/>
              <Unknown><Text className="text-red-500 text-blue-500">Nested</Text></Unknown>
              <View className={cx('p-4', check() && 'p-2')}/>
            </View>;"#;
        let mut parsed = crate::parse_tsx(source);
        let before = parsed.roots.clone();
        let mut pointers = Vec::new();
        for root in &parsed.roots {
            allocations(&root.node, &mut pointers);
        }
        let context = TailwindOrderContext::new(hozo_ir::portable_tailwind_snapshot()).unwrap();
        order_module_tailwind(&mut parsed, &context);
        let mut after = Vec::new();
        for root in &parsed.roots {
            allocations(&root.node, &mut after);
        }
        assert_eq!(after, pointers);
        assert_eq!(parsed.roots[0].node.span, before[0].node.span);
        let root = &parsed.roots[0];
        let units = root.tailwind_units.as_ref().unwrap();
        let last_name = |style: &[StyleDeclaration]| {
            units
                .candidate(style.last().unwrap().source.utility().unwrap())
                .unwrap()
        };
        assert_eq!(last_name(&root.node.style), "p-4");
        let Child::Node(avatar) = &root.node.children[0] else {
            panic!()
        };
        assert_eq!(
            last_name(&avatar.props.class_slots[0].style),
            "text-red-500"
        );
        // The parser's own full-IR equality checks below remain the ordinary
        // pass-through control; this checks the changed objects, not a report.
        assert!(root
            .node
            .style
            .iter()
            .all(|decl| matches!(decl.source, StyleSource::TailwindOrdered { .. })));
        let Child::Node(guarded) = root.node.children.last().unwrap() else {
            panic!()
        };
        let Child::Node(old_guarded) = before[0].node.children.last().unwrap() else {
            panic!()
        };
        // A captured guard is evaluated once, at its original position, in
        // a separate predicate array; reordering the declarations it guards
        // cannot move or repeat that evaluation. So the input is ranked like
        // any other -- `p-4` ends last, as Tailwind's order has it -- and
        // every declaration, captured expression included, is kept as it was.
        assert_eq!(last_name(&guarded.style), "p-4");
        assert!(guarded
            .style
            .iter()
            .all(|decl| matches!(decl.source, StyleSource::TailwindOrdered { .. })));
        assert_eq!(guarded.style.len(), old_guarded.style.len());
        for old in &old_guarded.style {
            assert!(guarded.style.iter().any(|new| new.property == old.property
                && new.condition == old.condition
                && new.source.utility() == old.source.utility()));
        }
    }

    #[test]
    fn portable_context_plans_existing_ir_without_a_node_callback_or_a_second_parse() {
        let mut parsed = crate::parse_tsx(
            r#"import {View,Avatar,cx} from '@hozo/core';
            const el=<View className={cx('px-2 hover:focus:p-4', ready && 'p-2')}>
              <Avatar fallbackClassName="text-blue-500"/><View className="p-3"/>
            </View>;"#,
        );
        let before = parsed.roots.clone();
        let context = TailwindOrderContext::new(hozo_ir::portable_tailwind_snapshot()).unwrap();
        let report = plan_module_tailwind(&mut parsed, &context, true);
        assert_eq!(parsed.roots[0].node, before[0].node);
        let blocks = report
            .iter()
            .flat_map(|root| &root.sites)
            .flat_map(|site| &site.blocks)
            .collect::<Vec<_>>();
        assert!(blocks
            .iter()
            .any(|block| block.candidate.as_deref() == Some("p-2")
                && block.guarded
                && block
                    .writes
                    .iter()
                    .all(|write| write.specificity == Some([0, 1, 0]))));
        assert!(blocks.iter().any(
            |block| block.candidate.as_deref() == Some("hover:focus:p-4")
                && block
                    .writes
                    .iter()
                    .all(|write| write.specificity == Some([0, 3, 0]))
        ));
        assert!(blocks.iter().any(
            |block| block.candidate.as_deref() == Some("p-3") && block.status == "uncollected"
        ));
        assert!(blocks
            .iter()
            .any(|block| block.candidate.as_deref() == Some("text-blue-500")
                && block
                    .writes
                    .iter()
                    .all(|write| write.css_property.as_deref() == Some("color"))));
    }

    fn allocations(node: &Node, out: &mut Vec<(*const StyleDeclaration, usize)>) {
        out.push((node.style.as_ptr(), node.style.capacity()));
        for slot in &node.props.class_slots {
            out.push((slot.style.as_ptr(), slot.style.capacity()));
        }
        for prop in &node.props.passthrough {
            for nested in &prop.nested {
                allocations(&nested.node, out);
            }
        }
        for child in &node.children {
            match child {
                Child::Node(node) => allocations(node, out),
                Child::Verbatim { nested, .. } => {
                    for nested in nested {
                        allocations(&nested.node, out);
                    }
                }
                Child::Text(_) => {}
            }
        }
    }

    #[test]
    fn planning_existing_ir_preserves_every_node_capture_and_allocation_with_or_without_evidence() {
        let mut parsed = crate::parse_tsx(
            r#"
import {Pressable,View,Text,Avatar,cx} from '@hozo/core';
const el=<Pressable className={cx('p-2 hover:p-4', check() && 'p-4', extra)}>
  <Avatar fallbackClassName={cx('font-bold', ready && 'text-lg', extra)}/>
  {ready && <Text className="text-lg">Nested</Text>}
  <Unknown><View className="p-2"/></Unknown>
  <View renderItem={()=> <Text className="font-bold">Prop</Text>}/>
</Pressable>;
const other=<View className="p-2"/>;
"#,
        );
        // Direct Rust callers can omit provenance for an authored write.
        // Absence must not be misreported as proof of a synthetic default.
        parsed.roots[1].node.style[0].source = StyleSource::Unspecified;
        let before = parsed.roots.clone();
        let mut pointers = Vec::new();
        for root in &parsed.roots {
            allocations(&root.node, &mut pointers);
        }
        let context = TailwindOrderContext::new(TailwindOrderSnapshot {
            schema: 1,
            policy: "tailwind-rule-signatures-v1".into(),
            tailwind_version: "test".into(),
            fingerprint: "a".repeat(64),
            stylesheets: vec![],
            candidates: vec![],
        })
        .unwrap();
        for capture in [false, true] {
            let report = plan_module_tailwind(&mut parsed, &context, capture);
            assert_eq!(report.len(), if capture { parsed.roots.len() } else { 0 });
            if capture {
                assert!(report
                    .iter()
                    .flat_map(|root| &root.sites)
                    .flat_map(|site| &site.blocks)
                    .any(|block| block.status == "unspecified"
                        && block.candidate.is_none()
                        && block.candidate_id.is_none()));
            }
            let mut after = Vec::new();
            for (root, expected) in parsed.roots.iter().zip(&before) {
                assert_eq!(root.node, expected.node);
                assert_eq!(root.forwarded, expected.forwarded);
                assert_eq!(root.hook_slot, expected.hook_slot);
                assert!(std::sync::Arc::ptr_eq(
                    root.tailwind_units.as_ref().unwrap(),
                    expected.tailwind_units.as_ref().unwrap()
                ));
                allocations(&root.node, &mut after);
            }
            assert_eq!(
                after, pointers,
                "the plan must not clone/reallocate style vectors"
            );
        }
    }
}

#[cfg(test)]
mod order_as_written {
    use hozo_ir::DiagnosticCode;

    fn warnings(classes: &str) -> Vec<String> {
        let source =
            format!("import {{View}} from '@hozo/core'; const el=<View className=\"{classes}\"/>;");
        let mut parsed = crate::parse_tsx(&source);
        super::order_module_tailwind_builtin(&mut parsed);
        // Ordering twice must not say it twice.
        super::order_module_tailwind_builtin(&mut parsed);
        parsed
            .diagnostics
            .into_iter()
            .filter(|diagnostic| diagnostic.code == DiagnosticCode::TailwindOrderAsWritten)
            .map(|diagnostic| diagnostic.message)
            .collect()
    }

    #[test]
    fn a_conflict_left_in_written_order_names_both_classes_and_tailwinds_choice() {
        // `columns-(--layout)` cannot be ranked, so `p-4` and `p-2` keep the
        // order they were written in; Tailwind's sheet has `p-2` first.
        let found = warnings("p-4 columns-(--layout) p-2");
        assert_eq!(found.len(), 1, "{found:?}");
        assert!(found[0].starts_with("`p-4` and `p-2` in className"));
        assert!(found[0].contains("Tailwind's stylesheet order would apply `p-4`"));
    }

    #[test]
    fn written_order_that_is_already_tailwinds_says_nothing() {
        assert!(warnings("p-2 columns-(--layout) p-4").is_empty());
        // No barrier: the plan sorts the input, so nothing was left to authorship.
        assert!(warnings("p-4 p-2").is_empty());
        assert!(warnings("px-4 p-2").is_empty());
        // Different sides, different conditions and composing registers are
        // not one slot with one winner.
        assert!(warnings("px-4 columns-(--layout) py-2").is_empty());
        assert!(warnings("p-4 columns-(--layout) hover:p-2").is_empty());
        assert!(warnings("rotate-45 scale-50 columns-(--layout)").is_empty());
    }

    #[test]
    fn a_logical_edge_and_a_physical_edge_of_one_side_are_one_slot() {
        let found = warnings("px-4 columns-(--layout) p-2");
        assert_eq!(found.len(), 1, "{found:?}");
        assert!(found[0].contains("would apply `px-4`"));
    }

    #[test]
    fn two_classes_under_one_unlisted_variant_are_compared_by_their_utilities() {
        // Whatever `[&>a]:` ranks as, it ranks the same for both.
        assert!(warnings("[&>a]:p-1 [&>a]:ps-3").is_empty());
        assert!(warnings("web:data-[x=y]:-m-1 web:data-[x=y]:-ms-3").is_empty());
        let found = warnings("[&>a]:ps-3 [&>a]:p-1");
        assert_eq!(found.len(), 1, "{found:?}");
        assert!(found[0].contains("would apply `[&>a]:ps-3`"), "{found:?}");
        // The same where there is no variant and the write has no rank.
        assert!(warnings("tracking-[1em] tracking-wide").is_empty());
        let found = warnings("tracking-wide tracking-[1em]");
        assert!(
            found[0].contains("would apply `tracking-wide`"),
            "{found:?}"
        );
        // One value each: the utility's name decides, and `p-4` is later.
        let found = warnings("[&>a]:p-4 [&>a]:p-2");
        assert!(found[0].contains("would apply `[&>a]:p-4`"), "{found:?}");
    }

    #[test]
    fn a_class_with_no_readable_place_in_tailwinds_order_is_reported_either_way_round() {
        for classes in [
            "data-[disabled]:p-1 data-disabled:p-2",
            "data-disabled:p-2 data-[disabled]:p-1",
        ] {
            let found = warnings(classes);
            assert_eq!(found.len(), 1, "{classes}: {found:?}");
            assert!(found[0].contains("no place in Tailwind's order"));
        }
    }
}
