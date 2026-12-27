//! `ios:`, `android:`, `native:` and `web:`, settled for the platform being
//! compiled for.
//!
//! Before a backend reads the tree, because a declaration for the other
//! platform is not a gap in this one: `web:cursor-pointer` must not make the
//! Native backend say that React Native has no cursor.

use super::*;

/// What a compile writes. iOS and Android share one output, so which of the
/// two it runs on is asked on the device.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CompileTarget {
    Web,
    Native,
}

impl Condition {
    /// Whether this is one of the four platform variants, or its negation.
    pub fn is_platform(&self) -> bool {
        match self {
            Condition::Environment(query) => query.is_platform(),
            Condition::Not(inner) => inner.is_platform(),
            _ => false,
        }
    }

    /// This condition as `target` sees it, or `None` when it cannot hold
    /// there.
    ///
    /// One that always holds stays a condition (`web:` on the Web) rather
    /// than becoming `Always`: a class with a variant wins over the same
    /// class without one, and that is decided from the condition.
    pub fn on(&self, target: CompileTarget) -> Option<Condition> {
        use CompileTarget::{Native, Web};
        let here = Condition::Environment(match target {
            Web => Environment::Web,
            Native => Environment::Native,
        });
        match self {
            Condition::Environment(query) if query.is_platform() => match (target, query) {
                (Web, Environment::Web) | (Native, Environment::Native) => Some(here),
                (Web, _) | (Native, Environment::Web) => None,
                (Native, _) => Some(self.clone()),
            },
            Condition::Not(inner) if inner.is_platform() => match inner.on(target) {
                None => Some(here),
                Some(always) if always == here => None,
                Some(asked) => Some(Condition::Not(Box::new(asked))),
            },
            Condition::All(conditions) => conditions
                .iter()
                .map(|condition| condition.on(target))
                .collect::<Option<Vec<_>>>()
                .map(Condition::All),
            other => Some(other.clone()),
        }
    }

    fn mentions_platform(&self) -> bool {
        match self {
            Condition::All(conditions) => conditions.iter().any(Condition::mentions_platform),
            other => other.is_platform(),
        }
    }
}

/// Takes out the declarations `target` never applies.
pub fn retain_target(style: &mut Vec<StyleDeclaration>, target: CompileTarget) {
    if !style.iter().any(|d| d.condition.mentions_platform()) {
        return;
    }
    style.retain_mut(|declaration| match declaration.condition.on(target) {
        Some(condition) => {
            declaration.condition = condition;
            true
        }
        None => false,
    });
}

/// `retain_target` for a resolved class's groups, on the paths that read a
/// class name rather than an element.
pub fn retain_target_groups(
    groups: &mut Vec<(Condition, Vec<StyleProperty>)>,
    target: CompileTarget,
) {
    groups.retain_mut(|(condition, _)| match condition.on(target) {
        Some(settled) => {
            *condition = settled;
            true
        }
        None => false,
    });
}

impl Node {
    /// `retain_target` for every class list in this element and below it.
    /// The list of an element that only the Web draws leaves React Native
    /// whole: compiled there, it would ask for styles nothing wears.
    pub fn retain_target(&mut self, target: CompileTarget) {
        retain_target(&mut self.style, target);
        if target == CompileTarget::Native {
            self.props
                .class_slots
                .retain(|written| written.slot.style_prop.is_some());
        }
        for slot in &mut self.props.class_slots {
            retain_target(&mut slot.style, target);
        }
        for prop in &mut self.props.passthrough {
            for nested in &mut prop.nested {
                nested.retain_target(target);
            }
        }
        for child in &mut self.children {
            match child {
                Child::Node(node) => node.retain_target(target),
                Child::Verbatim { nested, .. } => {
                    for entry in nested {
                        entry.retain_target(target);
                    }
                }
                Child::Text(_) => {}
            }
        }
    }
}

impl NestedNode {
    fn retain_target(&mut self, target: CompileTarget) {
        retain_target(&mut self.forwarded, target);
        self.node.retain_target(target);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn is(query: Environment) -> Condition {
        Condition::Environment(query)
    }

    fn not(condition: Condition) -> Condition {
        Condition::Not(Box::new(condition))
    }

    #[test]
    fn each_target_keeps_its_own_and_drops_the_rest() {
        use CompileTarget::{Native, Web};
        use Environment::{Android, Ios, Native as OnNative, Web as OnWeb};
        for (condition, web, native) in [
            (is(OnWeb), Some(is(OnWeb)), None),
            (is(OnNative), None, Some(is(OnNative))),
            (is(Ios), None, Some(is(Ios))),
            (is(Android), None, Some(is(Android))),
            (not(is(OnWeb)), None, Some(is(OnNative))),
            (not(is(OnNative)), Some(is(OnWeb)), None),
            (not(is(Ios)), Some(is(OnWeb)), Some(not(is(Ios)))),
        ] {
            assert_eq!(condition.on(Web), web, "{condition:?} on Web");
            assert_eq!(condition.on(Native), native, "{condition:?} on Native");
        }
    }

    #[test]
    fn a_stacked_variant_goes_with_the_platform_it_names() {
        let dark = Condition::All(vec![Condition::Dark, is(Environment::Ios)]);
        assert_eq!(dark.on(CompileTarget::Web), None);
        assert_eq!(dark.on(CompileTarget::Native), Some(dark));
    }
}
