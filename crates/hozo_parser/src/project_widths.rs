//! The widths a project names that the parser cannot know by itself.
//!
//! `md` is a name the IR keeps and a backend resolves with its `Theme`, and
//! a project may only move it. `--breakpoint-3xl` and `--container-page` add
//! names, and `--container-md: 60ch` gives a known one a width that is not a
//! number of pixels. Each is read as the arbitrary value it stands for:
//! `3xl:` as `min-[1920px]:`, `max-w-page` as `max-w-[720px]`. The backends
//! then need nothing new, including to refuse a unit React Native lacks.
//!
//! Scoped to the thread for the length of a compile, as
//! `hozo_ir::attribute_capture` is, because a class is expanded in some
//! forty places that have no theme to pass.

use std::cell::RefCell;
use std::collections::HashMap;
use std::sync::Arc;

use hozo_ir::{Condition, ProjectWidths, StyleProperty, Theme};

type Expanded = (Condition, Vec<StyleProperty>);

#[derive(Default)]
struct Active {
    widths: Arc<ProjectWidths>,
    /// What each token expanded to under `memo_for`. Apart from the memo
    /// for no project, whose answers these are not.
    memo: HashMap<String, Expanded>,
    memo_for: Arc<ProjectWidths>,
}

thread_local! {
    static ACTIVE: RefCell<Active> = RefCell::default();
}

/// Restores the widths that were active before when dropped.
#[must_use]
pub struct ProjectWidthScope(Arc<ProjectWidths>);

impl Drop for ProjectWidthScope {
    fn drop(&mut self) {
        ACTIVE.with(|active| active.borrow_mut().widths = std::mem::take(&mut self.0));
    }
}

/// Reads classes with `theme`'s widths until the returned scope is dropped.
///
/// Whatever parses, orders or renders one module has to hold the same scope.
pub fn enter_project_widths(theme: &Theme) -> ProjectWidthScope {
    ACTIVE.with(|active| {
        let mut active = active.borrow_mut();
        let widths = theme.project_widths().clone();
        if !widths.is_empty() && active.memo_for != widths {
            active.memo.clear();
            active.memo_for = widths.clone();
        }
        ProjectWidthScope(std::mem::replace(&mut active.widths, widths))
    })
}

/// `None` when no project's widths are active, so the ordinary memo answers.
pub(crate) fn memoized(
    token: &str,
    limit: usize,
    expand: impl FnOnce() -> Expanded,
) -> Option<Expanded> {
    let remembered = ACTIVE.with(|active| {
        let active = active.borrow();
        (!active.widths.is_empty()).then(|| {
            // An inner scope may have taken the memo for another project.
            (active.memo_for == active.widths)
                .then(|| active.memo.get(token).cloned())
                .flatten()
        })
    })?;
    if remembered.is_some() {
        return remembered;
    }
    let expanded = expand();
    ACTIVE.with(|active| {
        let mut active = active.borrow_mut();
        if active.memo_for == active.widths {
            if active.memo.len() >= limit {
                active.memo.clear();
            }
            active.memo.insert(token.to_string(), expanded.clone());
        }
    });
    Some(expanded)
}

/// The CSS width a breakpoint name stands for, when the parser must read it.
pub(crate) fn breakpoint(name: &str) -> Option<String> {
    ACTIVE.with(|active| active.borrow().widths.breakpoint(name).map(str::to_string))
}

/// The same for a name on the container scale.
pub(crate) fn container(name: &str) -> Option<String> {
    ACTIVE.with(|active| active.borrow().widths.container(name).map(str::to_string))
}

/// Every breakpoint `container` stops at, narrowest first.
pub(crate) fn container_steps() -> Option<Vec<String>> {
    ACTIVE.with(|active| active.borrow().widths.steps().map(<[String]>::to_vec))
}
