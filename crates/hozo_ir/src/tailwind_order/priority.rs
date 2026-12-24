//! A bounded author-rule priority in one utility input tier, not a complete
//! CSS cascade or permission to reorder authored expressions/unknown writes.
use super::TailwindOrderContext;
use crate::tailwind_assessment::{
    aria_owner_index, negated_aria_owner_index, negated_interaction_index, OWNER_PREDICATE_COUNT,
};
use crate::{
    assess_tailwind_rule, assess_tailwind_write, scalar_tailwind_property, Condition, Environment,
    RuleAssessmentError, StyleProperty, TailwindWriteOwnership,
};
use std::borrow::Cow;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TailwindRulePriority {
    /// Relative to assessed rules in this context only, not an emission rank.
    pub rank: usize,
    pub important: bool,
    pub specificity: [u32; 3],
    /// Cached assessment, not a second per-write selector parse or sort key.
    owner: [u16; OWNER_PREDICATE_COUNT],
}

/// Shared evidence for an original IR write, before either backend expands
/// it. The index belongs to its containing write group, not an RN style key.
#[derive(Debug)]
pub struct TailwindWriteEvidence {
    pub index: usize,
    pub rule_id: Option<u32>,
    pub css_property: Option<String>,
    pub specificity: Option<[u32; 3]>,
    pub priority_rank: Option<usize>,
    pub important: Option<bool>,
    pub reason: Option<&'static str>,
}

impl TailwindWriteEvidence {
    pub fn unknown(index: usize, reason: &'static str) -> Self {
        Self {
            index,
            rule_id: None,
            css_property: None,
            specificity: None,
            priority_rank: None,
            important: None,
            reason: Some(reason),
        }
    }
}

impl TailwindOrderContext {
    /// A scalar IR write can participate only when its actual predicate is
    /// the assessed rule's predicate. Captured JS/media/foreign guards are
    /// not silently treated as the candidate's owner state.
    pub fn scalar_write_priority(
        &self,
        name: &str,
        condition: &Condition,
        property: &StyleProperty,
    ) -> Option<TailwindRulePriority> {
        if !scalar_tailwind_property(property) {
            return None;
        }
        let candidate = self.lookup(name)?;
        let [rule] = candidate.rules.as_slice() else {
            return None;
        };
        let priority = self.rule_priority(candidate, rule.id)?.ok()?;
        if priority.important {
            return None;
        }
        let mut actual = [0_u16; OWNER_PREDICATE_COUNT];
        let mut queries = Vec::new();
        fn collect<'c>(
            condition: &'c Condition,
            actual: &mut [u16; OWNER_PREDICATE_COUNT],
            queries: &mut Vec<Query<'c>>,
        ) -> Option<()> {
            if let Some(query) = Query::of(condition) {
                queries.push(query);
                return Some(());
            }
            if let Some((hover, query)) = Query::relation(condition) {
                if hover {
                    queries.push(Query::Exact("@media", "(hover: hover)"));
                }
                queries.push(query);
                return Some(());
            }
            let index = match condition {
                // A JS guard (`size === 'sm' && 'px-3'`) decides whether the
                // class is present, not which selector matches: Tailwind's
                // rule is the plain one. Web emits it inside `:where()`, and
                // Native as `guard && style` in array order, so it weighs
                // nothing on either side and asks no query.
                Condition::Always | Condition::Expr(_) => return Some(()),
                Condition::Hover => {
                    queries.push(Query::Exact("@media", "(hover: hover)"));
                    0
                }
                Condition::Focus => 1,
                Condition::FocusVisible => 2,
                Condition::Pressed => 3,
                Condition::Disabled => 4,
                Condition::Aria(state) => aria_owner_index(state)?,
                Condition::Not(inner) => match inner.as_ref() {
                    Condition::Aria(state) => negated_aria_owner_index(state)?,
                    Condition::Hover => negated_interaction_index(0)?,
                    Condition::Focus => negated_interaction_index(1)?,
                    Condition::FocusVisible => negated_interaction_index(2)?,
                    Condition::Pressed => negated_interaction_index(3)?,
                    Condition::Disabled => negated_interaction_index(4)?,
                    _ => return None,
                },
                Condition::All(parts) if !parts.is_empty() => {
                    for part in parts {
                        collect(part, actual, queries)?;
                    }
                    return Some(());
                }
                _ => return None,
            };
            actual[index] = actual[index].checked_add(1)?;
            Some(())
        }
        // `placeholder-*` is an unconditional write whose rule is on
        // `::placeholder`: the same selector `placeholder:` asks for.
        if matches!(property, StyleProperty::PlaceholderColor(_)) {
            queries.push(Query::Selector(Cow::Borrowed("&::placeholder")));
        }
        // `container`: an unconditional write is owned by the rule's own
        // declarations, a `sm:`…`2xl:` one by the branch at that width.
        if let crate::OrderRuleShape::Rule { nodes, .. } = &rule.shape {
            if let Some(branches) = crate::tailwind_assessment::breakpoint_branches(nodes) {
                if priority.owner != [0; OWNER_PREDICATE_COUNT] {
                    return None;
                }
                let body: Vec<&crate::OrderRuleShape> = match condition {
                    Condition::Always => nodes
                        .iter()
                        .filter(|node| matches!(node, crate::OrderRuleShape::Declaration { .. }))
                        .collect(),
                    Condition::Responsive(breakpoint) => {
                        let width = match breakpoint {
                            crate::Breakpoint::Sm => 640.0,
                            crate::Breakpoint::Md => 768.0,
                            crate::Breakpoint::Lg => 1024.0,
                            crate::Breakpoint::Xl => 1280.0,
                            crate::Breakpoint::Xl2 => 1536.0,
                        };
                        let (_, body) =
                            branches.iter().find(|(at, _)| (*at - width).abs() < 0.5)?;
                        body.iter().collect()
                    }
                    _ => return None,
                };
                let owners = body
                    .iter()
                    .filter(|node| match node {
                        crate::OrderRuleShape::Declaration {
                            property: declared, ..
                        } => crate::tailwind_assessment::covers(declared, property),
                        _ => false,
                    })
                    .count();
                return (owners == 1).then_some(priority);
            }
        }
        collect(condition, &mut actual, &mut queries)?;
        if priority.owner != actual || !same_queries(&rule.shape, &queries) {
            return None;
        }
        // The cached assessment already validated this single rule's shape.
        // Count the actual owning declarations without allocating property or
        // selector vectors for every expanded side of a shorthand.
        fn owners(shape: &crate::OrderRuleShape, write: &StyleProperty) -> Option<usize> {
            match shape {
                crate::OrderRuleShape::Declaration { property, .. } => Some(usize::from(
                    crate::tailwind_assessment::covers(property, write),
                )),
                // `not-hover:`'s two branches are one body; count it once.
                crate::OrderRuleShape::Rule { selector, nodes } if selector == "&" => {
                    let branch = crate::tailwind_assessment::not_hover_branch(nodes)?;
                    branch.iter().try_fold(0_usize, |count, node| {
                        count.checked_add(owners(node, write)?)
                    })
                }
                crate::OrderRuleShape::Rule { nodes, .. }
                | crate::OrderRuleShape::AtRule { nodes, .. } => {
                    nodes.iter().try_fold(0_usize, |count, node| {
                        count.checked_add(owners(node, write)?)
                    })
                }
                crate::OrderRuleShape::Comment => Some(0),
                crate::OrderRuleShape::AtRoot { .. }
                    if crate::tailwind_assessment::property_registration(shape) =>
                {
                    Some(0)
                }
                crate::OrderRuleShape::Context { .. } | crate::OrderRuleShape::AtRoot { .. } => {
                    None
                }
            }
        }
        (owners(&rule.shape, property)? == 1).then_some(priority)
    }

    /// Both actual static plans and candidate generation ask this same
    /// boundary. Neither reconstructs selector ownership or priority policy.
    pub fn write_evidence(
        &self,
        name: &str,
        index: usize,
        property: &StyleProperty,
    ) -> TailwindWriteEvidence {
        let Some(candidate) = self.lookup(name) else {
            return TailwindWriteEvidence::unknown(index, "uncollected");
        };
        if candidate.rules.is_empty() {
            return TailwindWriteEvidence::unknown(index, "not-generated");
        }
        match assess_tailwind_write(candidate, property) {
            TailwindWriteOwnership::Unique {
                rule_id,
                css_property,
                specificity,
                ..
            } => {
                let mut result = TailwindWriteEvidence::unknown(index, "uncollected-rule-priority");
                result.rule_id = Some(rule_id);
                result.css_property = Some(css_property.into());
                result.specificity = Some(specificity);
                match self.rule_priority(candidate, rule_id) {
                    Some(Ok(priority)) => {
                        result.priority_rank = Some(priority.rank);
                        result.important = Some(priority.important);
                        result.reason = None;
                    }
                    Some(Err(reason)) => result.reason = Some(reason.reason()),
                    None => {}
                }
                result
            }
            TailwindWriteOwnership::Unknown(reason) => {
                TailwindWriteEvidence::unknown(index, reason)
            }
        }
    }
}

/// A condition a write's own IR asks, to be found among the captured rule's
/// wrappers and nested selectors. Rank still comes from the rule; this only
/// checks that the rule and the write ask the same question (#1230).
#[derive(Debug, Clone)]
enum Query<'c> {
    Exact(&'static str, &'c str),
    /// A width threshold. The value is the theme's, which Tailwind writes
    /// in its own unit (`48rem`) and the IR in another (`768px`), so only
    /// the side is compared. The candidate name ties the two together.
    Width {
        container: bool,
        name: Option<&'c str>,
        at_least: bool,
    },
    Supports,
    /// A condition on the element itself, as Tailwind writes the nested
    /// selector. Compared as text; its weight was read at assessment.
    Selector(Cow<'c, str>),
    /// `not-sm:`, `not-dark:`: Tailwind's `@media not <query>`.
    Not(Box<Query<'c>>),
}

impl<'c> Query<'c> {
    fn of(condition: &'c Condition) -> Option<Self> {
        let selector = |text: &'static str| Self::Selector(Cow::Borrowed(text));
        let suffix = |text: &str| Self::Selector(Cow::Owned(format!("&{text}")));
        Some(match condition {
            // Only the media strategy. A project's own `@custom-variant
            // dark` is a selector or another query, and does not match.
            Condition::Dark => Self::Exact("@media", "(prefers-color-scheme: dark)"),
            // Selectors in Tailwind, wrapped in `:where()`.
            Condition::Environment(Environment::Ltr) => {
                selector("&:where(:dir(ltr), [dir=\"ltr\"], [dir=\"ltr\"] *)")
            }
            Condition::Environment(Environment::Rtl) => {
                selector("&:where(:dir(rtl), [dir=\"rtl\"], [dir=\"rtl\"] *)")
            }
            Condition::Environment(query) => {
                let (name, params) = query.web_at_rule().split_once(' ')?;
                Self::Exact(
                    if name == "@media" {
                        "@media"
                    } else {
                        return None;
                    },
                    params,
                )
            }
            Condition::Responsive(_) => Self::Width {
                container: false,
                name: None,
                at_least: true,
            },
            Condition::Width { at_least, .. } => Self::Width {
                container: false,
                name: None,
                at_least: *at_least,
            },
            Condition::Container { name, at_least, .. } => Self::Width {
                container: true,
                name: name.as_deref(),
                at_least: *at_least,
            },
            Condition::Supports(_) => Self::Supports,
            Condition::FirstChild => selector("&:first-child"),
            Condition::LastChild => selector("&:last-child"),
            Condition::FocusWithin => selector("&:focus-within"),
            Condition::Target => selector("&:target"),
            Condition::Enabled => selector("&:enabled"),
            Condition::Open => selector("&:is([open], :popover-open, :open)"),
            Condition::Inert => selector("&:is([inert], [inert] *)"),
            Condition::Structural(structural) => suffix(&structural.selector()),
            Condition::FormState(state) => suffix(state.selector()),
            Condition::Control(state) => suffix(state.selector()),
            Condition::DataAttribute(attribute) => suffix(attribute),
            Condition::Subtree { direct: true } => selector(":is(& > *)"),
            Condition::Subtree { direct: false } => selector(":is(& *)"),
            Condition::StartingStyle => Self::Exact("@starting-style", ""),
            // `not-<x>:` around a selector is `&:not(*<x>)`, around a media
            // query `@media not <query>`. Anything else is unassessed.
            // Tailwind cancels a double negation, and three of these are one.
            Condition::Not(inner) if inner.is_platform() => match Self::of(inner)? {
                Self::Exact("@media", "all") => Self::Exact("@media", "not all"),
                Self::Exact("@media", "not all") => Self::Exact("@media", "all"),
                _ => return None,
            },
            Condition::Not(inner) => match Self::of(inner)? {
                Self::Selector(text) => {
                    Self::Selector(Cow::Owned(format!("&:not(*{})", text.strip_prefix('&')?)))
                }
                query @ (Self::Exact("@media", _)
                | Self::Width {
                    container: false, ..
                }) => Self::Not(Box::new(query)),
                _ => return None,
            },
            Condition::PseudoElement(crate::PseudoElement::Placeholder) => {
                selector("&::placeholder")
            }
            _ => return None,
        })
    }

    /// `group-`, `peer-`, `in-` and `has-` around one inner condition, as
    /// Tailwind writes the selector. The inner owner states are part of the
    /// selector here, not owner facts of the element, and a hovered relation
    /// keeps `hover:`'s capability query. Anything else is unassessed.
    fn relation(condition: &'c Condition) -> Option<(bool, Self)> {
        let inner = match condition {
            Condition::Group(inner)
            | Condition::Peer(inner)
            | Condition::In(inner)
            | Condition::Has(inner) => inner.as_ref(),
            _ => return None,
        };
        let (hover, rest): (bool, Cow<'c, str>) = match inner {
            Condition::Hover => (true, Cow::Borrowed(":hover")),
            Condition::Focus => (false, Cow::Borrowed(":focus")),
            Condition::FocusVisible => (false, Cow::Borrowed(":focus-visible")),
            Condition::Pressed => (false, Cow::Borrowed(":active")),
            Condition::Disabled => (false, Cow::Borrowed(":disabled")),
            Condition::Aria(state) if aria_owner_index(state).is_some() => {
                (false, Cow::Owned(format!("[aria-{state}=\"true\"]")))
            }
            _ => match Self::of(inner)? {
                Self::Selector(selector) if !selector.starts_with("&:where(") => match selector {
                    Cow::Borrowed(text) => (false, Cow::Borrowed(text.strip_prefix('&')?)),
                    Cow::Owned(text) => (false, Cow::Owned(text.strip_prefix('&')?.to_owned())),
                },
                _ => return None,
            },
        };
        Some((
            hover,
            Self::Selector(Cow::Owned(match condition {
                Condition::Group(_) => format!("&:is(:where(.group){rest} *)"),
                Condition::Peer(_) => format!("&:is(:where(.peer){rest} ~ *)"),
                Condition::In(_) => format!(":where(*{rest}) &"),
                _ => format!("&:has(*{rest})"),
            })),
        ))
    }

    fn matches(&self, wrapper: Wrapper<'_>) -> bool {
        let (name, params) = match (self, wrapper) {
            (Self::Selector(expected), Wrapper::Selector(selector)) => {
                return expected.as_ref() == selector
            }
            (Self::Selector(_), _) | (_, Wrapper::Selector(_)) => return false,
            (_, Wrapper::AtRule(name, params)) => (name, params),
        };
        match self {
            Self::Not(inner) => {
                name == "@media"
                    && params
                        .strip_prefix("not ")
                        .is_some_and(|rest| inner.matches(Wrapper::AtRule(name, rest)))
            }
            Self::Exact(expected, query) => name == *expected && params == *query,
            Self::Width {
                container,
                name: label,
                at_least,
            } => {
                let params = match (container, label) {
                    (false, _) if name == "@media" => params,
                    (true, None) if name == "@container" => params,
                    (true, Some(label)) if name == "@container" => {
                        let Some(rest) = params.strip_prefix(label) else {
                            return false;
                        };
                        let Some(rest) = rest.strip_prefix(' ') else {
                            return false;
                        };
                        rest
                    }
                    _ => return false,
                };
                params.starts_with(if *at_least { "(width >= " } else { "(width < " })
            }
            Self::Supports => name == "@supports",
            Self::Selector(_) => false,
        }
    }
}

#[derive(Clone, Copy)]
enum Wrapper<'a> {
    AtRule(&'a str, &'a str),
    Selector(&'a str),
}

/// Every wrapper and non-owner selector on the rule's single chain is one of
/// the write's queries, and every query is used once. Owner selectors are
/// compared by the owner counts instead. Assessment already refused
/// branching.
fn same_queries(shape: &crate::OrderRuleShape, queries: &[Query<'_>]) -> bool {
    let mut used = 0_u64;
    let mut found = 0;
    let mut node = shape;
    let mut root = true;
    loop {
        let (wrapper, nodes) = match node {
            crate::OrderRuleShape::Rule { selector, nodes } => {
                // The children's scope is a target, not a condition: a write
                // reaches it only through ownership (`child_scoped`).
                let skip = std::mem::take(&mut root)
                    || selector == "&"
                    || crate::tailwind_assessment::owner_selector(selector).is_some()
                    || selector == crate::tailwind_assessment::CHILD_SCOPE;
                ((!skip).then_some(Wrapper::Selector(selector)), nodes)
            }
            crate::OrderRuleShape::AtRule {
                name,
                params,
                nodes,
            } => (Some(Wrapper::AtRule(name, params)), nodes),
            _ => break,
        };
        if let Some(wrapper) = wrapper {
            let Some(index) = (0..queries.len().min(64))
                .find(|&index| used & (1 << index) == 0 && queries[index].matches(wrapper))
            else {
                return false;
            };
            used |= 1 << index;
            found += 1;
        }
        let mut next = nodes.iter().filter(|node| {
            matches!(
                node,
                crate::OrderRuleShape::Rule { .. } | crate::OrderRuleShape::AtRule { .. }
            ) && !crate::tailwind_assessment::supports_refinement(nodes, node)
                && !crate::tailwind_assessment::forced_colors_fallback(nodes, node)
        });
        match next.next() {
            Some(child) => node = child,
            None => break,
        }
    }
    found == queries.len()
}

pub(super) fn prepare(
    context: &TailwindOrderContext,
) -> Vec<Result<TailwindRulePriority, RuleAssessmentError>> {
    // Snapshot rule IDs are validated contiguous in descriptor order. Only
    // successful assessment gets an entry; unknown rules never receive rank 0.
    let mut priorities: Vec<_> = context
        .snapshot()
        .candidates
        .iter()
        .flat_map(|candidate| {
            candidate.rules.iter().map(|rule| {
                assess_tailwind_rule(&candidate.candidate, rule).map(|assessed| {
                    TailwindRulePriority {
                        // Assigned below for every assessed rule before the
                        // completed cache is exposed to any caller.
                        rank: 0,
                        important: rule.important,
                        specificity: assessed.specificity,
                        owner: assessed.owner,
                    }
                })
            })
        })
        .collect();
    let mut order: Vec<_> = context
        .rules_in_emission_order()
        .filter_map(|(_, rule)| {
            priorities[rule.id as usize]
                .is_ok()
                .then_some(rule.id as usize)
        })
        .collect();
    // Stable sorting retains the shared emission order for equal importance
    // and specificity. No JS comparator or utility-family table is needed.
    order.sort_by_key(|&id| {
        let priority = priorities[id].as_ref().unwrap();
        (priority.important, priority.specificity)
    });
    for (rank, id) in order.into_iter().enumerate() {
        priorities[id].as_mut().unwrap().rank = rank;
    }
    priorities
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::portable_tailwind_snapshot;

    fn rank(context: &TailwindOrderContext, name: &str) -> usize {
        let candidate = context.lookup(name).unwrap();
        context
            .rule_priority(candidate, candidate.rules[0].id)
            .unwrap()
            .unwrap()
            .rank
    }

    #[test]
    fn importance_and_assessed_specificity_precede_emission_and_share_one_lazy_index() {
        let context = TailwindOrderContext::new(portable_tailwind_snapshot()).unwrap();
        assert!(context.rule_priorities.get().is_none());
        assert!(rank(&context, "focus:p-4") < rank(&context, "active:p-4"));
        assert!(rank(&context, "active:p-4") < rank(&context, "hover:focus:p-4"));
        assert!(rank(&context, "hover:focus:p-4") < rank(&context, "p-2!"));
        assert!(rank(&context, "p-2!") < rank(&context, "hover:p-2!"));
        let pointer = context.rule_priorities.get().unwrap().as_ptr();
        assert!(rank(&context, "p-2") < rank(&context, "p-4"));
        assert_eq!(pointer, context.rule_priorities.get().unwrap().as_ptr());
    }

    #[test]
    fn unassessed_rules_missing_rules_and_foreign_descriptors_never_receive_priorities() {
        let context = TailwindOrderContext::new(portable_tailwind_snapshot()).unwrap();
        for name in ["[&:where(:hover)]:p-2", "[&>span]:p-2"] {
            let candidate = context.lookup(name).unwrap();
            assert!(context
                .rule_priority(candidate, candidate.rules[0].id)
                .unwrap()
                .is_err());
        }
        let own = context.lookup("p-2").unwrap();
        assert!(context.rule_priority(own, u32::MAX).is_none());
        let other_rule = context.lookup("p-4").unwrap().rules[0].id;
        assert!(context.rule_priority(own, other_rule).is_none());
        let other = TailwindOrderContext::new(portable_tailwind_snapshot()).unwrap();
        let foreign = other.lookup("p-2").unwrap();
        assert!(context
            .rule_priority(foreign, foreign.rules[0].id)
            .is_none());
    }

    #[test]
    fn scalar_priority_requires_exact_owner_guard_multiplicity_and_nonimportant_scalar_writes() {
        let context = TailwindOrderContext::new(portable_tailwind_snapshot()).unwrap();
        let write = StyleProperty::PaddingTop(crate::Dimension::Length(crate::Length::Px(8.0)));
        let both = Condition::All(vec![Condition::Focus, Condition::Hover]);
        assert!(context
            .scalar_write_priority("hover:focus:p-4", &both, &write)
            .is_some());
        for (name, condition) in [
            ("p-2", Condition::Focus),
            ("focus:p-4", Condition::Always),
            ("hover:focus:p-4", Condition::Hover),
            (
                "hover:focus:p-4",
                Condition::All(vec![Condition::Focus, Condition::Hover, Condition::Hover]),
            ),
            ("p-2", Condition::All(vec![])),
            ("p-2!", Condition::Always),
            ("sm:p-2", Condition::Always),
        ] {
            assert!(
                context
                    .scalar_write_priority(name, &condition, &write)
                    .is_none(),
                "{name}: {condition:?}"
            );
        }
        // `gap-2` owns `gap` and both of its axes, and nothing else.
        for write in [
            StyleProperty::Gap(crate::Dimension::Length(crate::Length::Px(8.0))),
            StyleProperty::RowGap(crate::Dimension::Length(crate::Length::Px(8.0))),
            StyleProperty::ColumnGap(crate::Dimension::Length(crate::Length::Px(8.0))),
        ] {
            assert!(context
                .scalar_write_priority("gap-2", &Condition::Always, &write)
                .is_some());
        }
        assert!(context
            .scalar_write_priority(
                "gap-2",
                &Condition::Always,
                &StyleProperty::PaddingInlineStart(crate::Dimension::Length(crate::Length::Px(
                    8.0
                )))
            )
            .is_none());
    }

    #[test]
    fn a_relation_ranks_only_for_tailwinds_own_selector() {
        use crate::tailwind_assessment::element_selector_weight;
        let boxed = |condition: Condition| Box::new(condition);
        for (condition, hover, selector, weight) in [
            (
                Condition::Group(boxed(Condition::Hover)),
                true,
                "&:is(:where(.group):hover *)",
                1,
            ),
            (
                Condition::Group(boxed(Condition::Aria("checked".into()))),
                false,
                "&:is(:where(.group)[aria-checked=\"true\"] *)",
                1,
            ),
            (
                Condition::Group(boxed(Condition::Open)),
                false,
                "&:is(:where(.group):is([open], :popover-open, :open) *)",
                1,
            ),
            (
                Condition::Peer(boxed(Condition::Pressed)),
                false,
                "&:is(:where(.peer):active ~ *)",
                1,
            ),
            (
                Condition::Peer(boxed(Condition::DataAttribute(
                    "[data-state=\"open\"]".into(),
                ))),
                false,
                "&:is(:where(.peer)[data-state=\"open\"] ~ *)",
                1,
            ),
            (
                Condition::In(boxed(Condition::Focus)),
                false,
                ":where(*:focus) &",
                0,
            ),
            (
                Condition::Has(boxed(Condition::FirstChild)),
                false,
                "&:has(*:first-child)",
                1,
            ),
            (
                Condition::Has(boxed(Condition::Hover)),
                true,
                "&:has(*:hover)",
                1,
            ),
        ] {
            let (asks_hover, query) = Query::relation(&condition).unwrap();
            assert_eq!(asks_hover, hover, "{condition:?}");
            assert!(query.matches(Wrapper::Selector(selector)), "{condition:?}");
            assert_eq!(
                element_selector_weight(selector),
                Some(weight),
                "{selector}"
            );
        }
        // Inner conditions with no single Tailwind spelling stay unassessed.
        for inner in [
            Condition::Dark,
            Condition::Environment(Environment::Rtl),
            Condition::Aria("sort=ascending".into()),
            Condition::Group(boxed(Condition::Hover)),
            Condition::All(vec![Condition::Hover, Condition::Focus]),
            Condition::Visited,
        ] {
            assert!(
                Query::relation(&Condition::Group(boxed(inner.clone()))).is_none(),
                "{inner:?}"
            );
        }
    }

    #[test]
    fn a_query_ranks_only_when_the_write_asks_the_same_query() {
        // #1230. `sm:p-2` used to be unassessed, so any input containing
        // it kept its authored order and `sm:p-2 p-4` let the base win.
        let context = TailwindOrderContext::new(portable_tailwind_snapshot()).unwrap();
        let write = StyleProperty::PaddingTop(crate::Dimension::Length(crate::Length::Px(8.0)));
        let sm = Condition::Responsive(crate::Breakpoint::Sm);
        let ranked = context
            .scalar_write_priority("sm:p-2", &sm, &write)
            .unwrap();
        // After both unprefixed utilities, as Tailwind emits it.
        assert!(rank(&context, "p-4") < ranked.rank);
        assert!(rank(&context, "p-2") < ranked.rank);
        // The same question asked by another spelling also matches;
        // `min-sm:` is `sm:` in the IR.
        for other in [
            Condition::Width {
                at_least: true,
                value: "640px".into(),
            },
            Condition::All(vec![sm.clone()]),
        ] {
            assert!(context
                .scalar_write_priority("sm:p-2", &other, &write)
                .is_some());
        }
        // Anything else does not: no query, the other side, a different
        // kind of query, a second query, or a guard the rule lacks.
        for condition in [
            Condition::Always,
            Condition::Width {
                at_least: false,
                value: "640px".into(),
            },
            Condition::Dark,
            Condition::Container {
                name: None,
                at_least: true,
                value: "24rem".into(),
            },
            Condition::Environment(crate::Environment::Print),
            Condition::All(vec![sm.clone(), sm.clone()]),
            Condition::All(vec![sm.clone(), Condition::Hover]),
            Condition::All(vec![sm.clone(), Condition::Focus]),
        ] {
            assert!(
                context
                    .scalar_write_priority("sm:p-2", &condition, &write)
                    .is_none(),
                "{condition:?}"
            );
        }
        // And a query never attaches to a rule that has none.
        assert!(context.scalar_write_priority("p-2", &sm, &write).is_none());
    }

    #[test]
    fn each_query_kind_matches_only_its_own_spelling() {
        use super::{Query, Wrapper};
        let dark = Condition::Dark;
        let print = Condition::Environment(crate::Environment::Print);
        let motion = Condition::Environment(crate::Environment::MotionSafe);
        let ltr = Condition::Environment(crate::Environment::Ltr);
        let max = Condition::Width {
            at_least: false,
            value: "768px".into(),
        };
        let card = Condition::Container {
            name: Some("card".into()),
            at_least: true,
            value: "400px".into(),
        };
        let any = Condition::Container {
            name: None,
            at_least: false,
            value: "28rem".into(),
        };
        let grid = Condition::Supports("display:grid".into());
        for (condition, name, params, expected) in [
            (&dark, "@media", "(prefers-color-scheme: dark)", true),
            (&dark, "@media", "(prefers-color-scheme: light)", false),
            (&print, "@media", "print", true),
            (&print, "@media", "screen", false),
            (
                &motion,
                "@media",
                "(prefers-reduced-motion: no-preference)",
                true,
            ),
            (&max, "@media", "(width < 48rem)", true),
            (&max, "@media", "(width >= 48rem)", false),
            (&max, "@container", "(width < 48rem)", false),
            (&card, "@container", "card (width >= 400px)", true),
            (&card, "@container", "(width >= 400px)", false),
            (&card, "@container", "cards (width >= 400px)", false),
            (&any, "@container", "(width < 28rem)", true),
            (&any, "@container", "card (width < 28rem)", false),
            (&grid, "@supports", "(display:grid)", true),
            (&grid, "@media", "(display:grid)", false),
        ] {
            let query = Query::of(condition).unwrap();
            assert_eq!(
                query.matches(Wrapper::AtRule(name, params)),
                expected,
                "{condition:?} {params}"
            );
        }
        // Direction is a selector in Tailwind, not a query.
        let ltr = Query::of(&ltr).unwrap();
        assert!(!ltr.matches(Wrapper::AtRule("@media", "(dir: ltr)")));
        assert!(ltr.matches(Wrapper::Selector(
            "&:where(:dir(ltr), [dir=\"ltr\"], [dir=\"ltr\"] *)"
        )));
    }

    #[test]
    fn an_element_selector_ranks_only_for_the_same_selector() {
        use super::{Query, Wrapper};
        use crate::{ControlState, FormState, Structural};
        for (condition, selector) in [
            (Condition::FirstChild, "&:first-child"),
            (Condition::LastChild, "&:last-child"),
            (Condition::FocusWithin, "&:focus-within"),
            (Condition::Enabled, "&:enabled"),
            (Condition::Open, "&:is([open], :popover-open, :open)"),
            (Condition::Inert, "&:is([inert], [inert] *)"),
            (
                Condition::Structural(Structural::Nth {
                    of_type: false,
                    from_end: false,
                    formula: "odd".into(),
                }),
                "&:nth-child(odd)",
            ),
            (Condition::FormState(FormState::Required), "&:required"),
            (Condition::Control(ControlState::Checked), "&:checked"),
            (
                Condition::DataAttribute("[data-state=\"open\"]".into()),
                "&[data-state=\"open\"]",
            ),
            (
                Condition::Environment(Environment::Rtl),
                "&:where(:dir(rtl), [dir=\"rtl\"], [dir=\"rtl\"] *)",
            ),
        ] {
            let query = Query::of(&condition).unwrap();
            assert!(query.matches(Wrapper::Selector(selector)), "{condition:?}");
            assert!(
                !query.matches(Wrapper::Selector("&:hover")),
                "{condition:?}"
            );
            assert!(
                !query.matches(Wrapper::AtRule("@media", selector)),
                "{condition:?}"
            );
            // Its weight is read from the selector at assessment, never
            // counted from colons.
            let weight = crate::tailwind_assessment::element_selector_weight(selector);
            let expected = if selector.starts_with("&:where(") {
                0
            } else {
                1
            };
            assert_eq!(weight, Some(expected), "{selector}");
        }
        for unassessed in [
            "&:visited",
            "&::before",
            ":where(:focus) &",
            "&:is(:where(.group):visited *)",
            "&:is(:where(.group):hover)",
            r"&:is(:where(.group\/item):hover *)",
            "&:is(:where(.peer):hover *)",
            "&:is(:where(.group):where(:dir(rtl), [dir=\"rtl\"], [dir=\"rtl\"] *) *)",
            "&:is(:where(.group):is(:where(.group):hover *) *)",
            "&:has(> img)",
            "&:has(*:hover:focus)",
            "&:has(:checked)",
            ":where(*:hover) & > *",
            "&:nth-child(2n + 1)",
            "&:nth-child(odd of .x)",
            "&[data-a][data-b]",
            "&[data-x=\"a\"b\"]",
            "&[aria-sort=\"ascending\"]",
            "& > *",
            "&:first-child:hover",
        ] {
            assert_eq!(
                crate::tailwind_assessment::element_selector_weight(unassessed),
                None,
                "{unassessed}"
            );
        }
    }
}
