//! Where a generated React hook can go for JSX found inside some function.
//!
//! Not every function that returns JSX is a component. A `renderItem`, a
//! `.map` callback and a `useMemo` body all run while *something else*
//! renders, so a hook declared in one is called once per row, or from inside
//! `FlatList`'s class component, and React stops the app (#2550). The hook
//! belongs to the component around them, which the callback can read it from.

use oxc_ast::ast::{BindingPattern, Expression};

/// What the source says a function is, from its name or from what it is
/// handed to.
#[derive(Clone, Copy, Default, PartialEq, Eq)]
pub(super) enum FunctionRole {
    /// Nothing says. A callback when a component is around it; otherwise
    /// assumed to be a component, because many are written without a telling
    /// name (`export const index = () => {...}`, `{ component: () => {...} }`)
    /// and refusing those would break apps that work.
    #[default]
    Unknown,
    /// A component or a hook: the two places React allows a hook.
    Component,
    /// Called while something else renders.
    Callback,
    /// A class's method, where any hook is an invalid call (#1183).
    Method,
}

#[derive(Clone, Default)]
pub(super) struct HookSite {
    /// See `Root::hook_slot`.
    pub slot: Option<u32>,
    /// See `Root::hook_deps`.
    pub deps: Vec<u32>,
    /// Inside a known component, hook or class, so a function nothing else is
    /// known about is a callback.
    inside_known: bool,
}

impl HookSite {
    /// The site inside a nested function. `body` is the offset just past its
    /// `{`, or `None` for a concise arrow.
    pub fn enter(&self, role: FunctionRole, body: Option<u32>) -> Self {
        let own = |slot, inside_known| Self {
            slot,
            deps: Vec::new(),
            inside_known,
        };
        match role {
            FunctionRole::Component => own(body, true),
            FunctionRole::Method => own(None, true),
            FunctionRole::Unknown if !self.inside_known => own(body, false),
            FunctionRole::Unknown | FunctionRole::Callback => self.clone(),
        }
    }
}

fn starts_upper_after(name: &str, prefix: &str) -> bool {
    name.strip_prefix(prefix)
        .is_some_and(|rest| rest.starts_with(|c: char| c.is_ascii_uppercase()))
}

pub(super) fn role_of_name(name: &str) -> FunctionRole {
    if starts_upper_after(name, "") || starts_upper_after(name, "use") {
        FunctionRole::Component
    } else if starts_upper_after(name, "render") {
        FunctionRole::Callback
    } else {
        FunctionRole::Unknown
    }
}

pub(super) fn role_of_binding(pattern: &BindingPattern) -> FunctionRole {
    pattern
        .get_identifier_name()
        .map_or(FunctionRole::Unknown, |name| role_of_name(name.as_str()))
}

/// The role a callee gives the functions passed to it, or `inherited` -- the
/// role of the call's own result, so `const Row = observer(() => {...})` is a
/// component whichever library `observer` comes from.
pub(super) fn role_of_argument(callee: &Expression, inherited: FunctionRole) -> FunctionRole {
    let (name, member) = match callee.get_inner_expression() {
        Expression::Identifier(id) => (id.name.as_str(), false),
        Expression::StaticMemberExpression(it) => (it.property.name.as_str(), true),
        _ => return inherited,
    };
    match name {
        "memo" | "forwardRef" => FunctionRole::Component,
        "useMemo" | "useCallback" => FunctionRole::Callback,
        "map" | "flatMap" | "forEach" if member => FunctionRole::Callback,
        _ => inherited,
    }
}

/// Whether a call keeps the function it is given until its dependencies
/// change. Such a function would go on reading the hook's first value.
pub(super) fn is_memoizing(callee: &Expression) -> bool {
    matches!(
        match callee.get_inner_expression() {
            Expression::Identifier(id) => id.name.as_str(),
            Expression::StaticMemberExpression(it) => it.property.name.as_str(),
            _ => "",
        },
        "useMemo" | "useCallback"
    )
}

/// Whether a role given to `expression` is for a function it is, or passes on
/// to one it wraps.
pub(super) fn takes_role(expression: &Expression) -> bool {
    let inner = expression.get_inner_expression();
    inner.is_function() || matches!(inner, Expression::CallExpression(_))
}
