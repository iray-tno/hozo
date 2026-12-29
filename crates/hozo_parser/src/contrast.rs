use crate::Root;
use hozo_ir::contrast::{self, ContrastTarget, StaticContrastAudit};
use hozo_ir::Theme;

/// The Node alone omits unmodelled components wrapped around a parser root.
/// Neither a manifest's forwarded text styles nor an opaque wrapper proves
/// its opacity, filters or disabled state, so that boundary stays unknown.
pub fn audit_static_text_contrast(
    root: &Root,
    theme: &Theme,
    target: ContrastTarget,
) -> StaticContrastAudit {
    audit_static_text_contrast_with_reasons(root, theme, target, |_| {})
}

/// Reports the same unknowns as the compiler, including opaque root boundaries.
pub fn audit_static_text_contrast_with_reasons(
    root: &Root,
    theme: &Theme,
    target: ContrastTarget,
    on_unknown: impl FnMut(&'static str),
) -> StaticContrastAudit {
    contrast::audit_static_text_contrast_with_reasons(
        &root.node,
        theme,
        target,
        !root.has_unmodelled_ancestor && root.enclosing.is_empty() && root.forwarded.is_empty(),
        on_unknown,
    )
}
