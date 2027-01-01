//! The widths in a theme that a name alone does not carry to a backend.

use std::collections::HashMap;

use crate::{Breakpoint, ContainerSize};

/// The breakpoints and container sizes the parser has to read as values:
/// names the project adds, and names whose width is not a pixel count.
///
/// A name of Tailwind's own that the project moves to another pixel width is
/// not here. The IR keeps that name, and `Theme::breakpoint_px` answers it.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct ProjectWidths {
    breakpoints: HashMap<String, String>,
    containers: HashMap<String, String>,
    steps: Vec<String>,
}

const BREAKPOINTS: [Breakpoint; 5] = [
    Breakpoint::Sm,
    Breakpoint::Md,
    Breakpoint::Lg,
    Breakpoint::Xl,
    Breakpoint::Xl2,
];

impl ProjectWidths {
    pub(crate) fn new(
        breakpoint_px: &HashMap<String, f64>,
        container_px: &HashMap<String, f64>,
        mut breakpoints: HashMap<String, String>,
        mut containers: HashMap<String, String>,
    ) -> Self {
        for (name, px) in breakpoint_px {
            if !BREAKPOINTS.iter().any(|known| known.name() == name) {
                breakpoints.insert(name.clone(), format!("{px}px"));
            }
        }
        for (name, px) in container_px {
            if ContainerSize::from_name(name).is_none() {
                containers.insert(name.clone(), format!("{px}px"));
            }
        }
        let mut steps = Vec::new();
        if !breakpoints.is_empty() {
            let known = BREAKPOINTS.iter().map(|known| known.name());
            let mut added: Vec<&str> = breakpoints
                .keys()
                .map(String::as_str)
                .filter(|name| BREAKPOINTS.iter().all(|known| known.name() != *name))
                .collect();
            added.sort_unstable();
            let width = |name: &str| {
                if let Some(px) = breakpoint_px.get(name) {
                    return *px;
                }
                // In a unit nothing here can compare, so after the rest.
                if breakpoints.contains_key(name) {
                    return f64::INFINITY;
                }
                BREAKPOINTS
                    .iter()
                    .find(|known| known.name() == name)
                    .map_or(f64::INFINITY, |known| known.default_px())
            };
            steps = known.chain(added).map(String::from).collect::<Vec<_>>();
            steps.sort_by(|a, b| width(a).total_cmp(&width(b)));
        }
        Self {
            breakpoints,
            containers,
            steps,
        }
    }

    pub fn is_empty(&self) -> bool {
        self.breakpoints.is_empty() && self.containers.is_empty()
    }

    pub fn breakpoint(&self, name: &str) -> Option<&str> {
        self.breakpoints.get(name).map(String::as_str)
    }

    pub fn container(&self, name: &str) -> Option<&str> {
        self.containers.get(name).map(String::as_str)
    }

    /// Every breakpoint `container` stops at, narrowest first, or `None`
    /// when they are Tailwind's five.
    pub fn steps(&self) -> Option<&[String]> {
        (!self.steps.is_empty()).then_some(self.steps.as_slice())
    }
}
