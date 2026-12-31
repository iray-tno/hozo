//! Breakpoint, width and container query variants.

use hozo_ir::{Breakpoint, Condition, ContainerSize, ContainerWidth};

/// The named breakpoints. Their widths are the theme's, so not here.
pub(super) const BREAKPOINTS: &[(&str, Breakpoint)] = &[
    ("sm", Breakpoint::Sm),
    ("md", Breakpoint::Md),
    ("lg", Breakpoint::Lg),
    ("xl", Breakpoint::Xl),
    ("2xl", Breakpoint::Xl2),
];

/// `min-…:` and `max-…:`, either named or an arbitrary length.
///
/// `min-<bp>:` returns the plain `Responsive` rather than a `Width`,
/// because Tailwind emits exactly what the bare breakpoint emits -- the
/// two are one condition spelled twice, and keeping them as one is what
/// lets React Native reuse its cheap bucketed hook for both.
///
/// Ordered so `2xl` is tried before `xl`: `max-2xl:` starts with neither
/// prefix cleanly, and a shorter name matching first would leave a `2`
/// where the colon should be. Handled by requiring the colon, which is
/// also what keeps `min-w-0` and `max-h-[50px]` out of here -- neither has
/// one after the prefix.
pub(super) fn width_variant(token: &str) -> Option<(Condition, &str)> {
    if let Some((name, rest)) = token.split_once(':') {
        let (at_least, name) = match name.strip_prefix("max-") {
            Some(name) => (false, name),
            None => (true, name.strip_prefix("min-").unwrap_or(name)),
        };
        if let Some(value) = crate::project_widths::breakpoint(name) {
            return Some((Condition::Width { at_least, value }, rest));
        }
    }
    for (prefix, at_least) in [("min-", true), ("max-", false)] {
        let Some(after) = token.strip_prefix(prefix) else {
            continue;
        };
        if let Some((value, rest)) = crate::arbitrary::split_variant(after) {
            return Some((Condition::Width { at_least, value }, rest));
        }
        for (name, breakpoint) in BREAKPOINTS {
            let Some(rest) = after.strip_prefix(name).and_then(|r| r.strip_prefix(':')) else {
                continue;
            };
            return Some(if at_least {
                (Condition::Responsive(*breakpoint), rest)
            } else {
                (Condition::BelowBreakpoint(*breakpoint), rest)
            });
        }
    }
    None
}

/// `@sm:`, `@min-md:`, `@max-[400px]:`, and the `/name` forms.
pub(super) fn container_variant(token: &str) -> Option<(Condition, &str)> {
    let after = token.strip_prefix('@')?;
    // `@container` is a utility, not a variant, and it has no colon.
    for (prefix, at_least) in [("min-", true), ("max-", false), ("", true)] {
        let Some(rest) = after.strip_prefix(prefix) else {
            continue;
        };
        if let Some((value, tail)) = container_argument(rest) {
            let (name, tail) = container_name(tail)?;
            return Some((
                Condition::Container {
                    name,
                    at_least,
                    value,
                },
                tail,
            ));
        }
    }
    None
}

/// A container variant's size: a bracketed length, or one of the names.
///
/// The bracket is split here rather than by `arbitrary::split_variant`,
/// which consumes the colon after it. A container variant may carry a
/// `/name` between the two -- `@min-[400px]/main:` -- so what follows the
/// bracket has to be handed back intact.
pub(super) fn container_argument(rest: &str) -> Option<(ContainerWidth, &str)> {
    if rest.starts_with('[') {
        let end = rest.find(']')?;
        let inner = crate::arbitrary::normalize(&rest[1..end]);
        if inner.is_empty() {
            return None;
        }
        return Some((ContainerWidth::Written(inner), &rest[end + 1..]));
    }
    // Up to the colon, or the `/name` before it.
    let (name, tail) = rest.split_at(rest.find([':', '/'])?);
    if let Some(value) = crate::project_widths::container(name) {
        return Some((ContainerWidth::Written(value), tail));
    }
    ContainerSize::from_name(name).map(|size| (ContainerWidth::Named(size), tail))
}

/// The `/name` a container variant may carry, and what follows the colon.
pub(super) fn container_name(tail: &str) -> Option<(Option<String>, &str)> {
    let Some(named) = tail.strip_prefix('/') else {
        return tail.strip_prefix(':').map(|rest| (None, rest));
    };
    let (name, rest) = named.split_once(':')?;
    if name.is_empty() {
        return None;
    }
    Some((Some(name.to_string()), rest))
}
