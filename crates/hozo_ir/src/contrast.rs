//! A deliberately conservative compile-time contrast proof, not a second
//! cascade or colour engine.
//!
//! WCAG's minimum for even large text is 3:1. Using that floor avoids guessing
//! inherited font sizes, root rems or font scaling while still catching
//! unreadable text/surface collisions (such as paired dark-mode text rendered
//! on a hardcoded light ancestor background).
//! https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html

use crate::{
    split_color_alpha, Child, Color, Condition, Diagnostic, DiagnosticCode, Dimension, Display,
    Length, Node, Primitive, Severity, SourceSpan, StyleProperty, Theme,
};
use std::collections::HashMap;

#[derive(Clone, Copy)]
pub enum ContrastTarget {
    Web,
    Native,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Scheme {
    Light,
    Dark,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct SchemeColors {
    pub light: Option<String>,
    pub dark: Option<String>,
}

impl SchemeColors {
    pub fn unknown() -> Self {
        Self::default()
    }
}

pub fn resolve_scheme_color(
    color: &Color,
    theme: &Theme,
    target: ContrastTarget,
    dark: bool,
) -> Option<String> {
    resolve_color(
        color,
        theme,
        target,
        if dark { Scheme::Dark } else { Scheme::Light },
    )
}

pub fn resolve_color_pair(color: &Color, theme: &Theme, target: ContrastTarget) -> SchemeColors {
    SchemeColors {
        light: resolve_color(color, theme, target, Scheme::Light),
        dark: resolve_color(color, theme, target, Scheme::Dark),
    }
}

#[derive(Default)]
pub struct StaticContrastAudit {
    pub checked: usize,
    pub unknown: usize,
    pub diagnostics: Vec<Diagnostic>,
}

pub fn audit_static_text_contrast(
    root: &Node,
    theme: &Theme,
    target: ContrastTarget,
) -> StaticContrastAudit {
    audit_static_text_contrast_with_context(root, theme, target, true)
}

/// A parsed root may have opaque authored ancestors outside its Node tree.
pub fn audit_static_text_contrast_with_context(
    root: &Node,
    theme: &Theme,
    target: ContrastTarget,
    known_ancestors: bool,
) -> StaticContrastAudit {
    audit_static_text_contrast_with_reasons(root, theme, target, known_ancestors, |_| {})
}

/// The corpus can count the first failed proof without allocating a report
/// in ordinary compiler calls. Reasons are per text node, not per scheme.
pub fn audit_static_text_contrast_with_reasons(
    root: &Node,
    theme: &Theme,
    target: ContrastTarget,
    known_ancestors: bool,
    mut on_unknown: impl FnMut(&'static str),
) -> StaticContrastAudit {
    let mut audit = StaticContrastAudit::default();
    walk(
        root,
        theme,
        target,
        (!known_ancestors).then_some("opaque-root"),
        &SchemeColors::unknown(),
        &mut audit,
        &mut on_unknown,
    );
    audit
}

fn walk(
    node: &Node,
    theme: &Theme,
    target: ContrastTarget,
    ancestor_blocker: Option<&'static str>,
    inherited_bg: &SchemeColors,
    audit: &mut StaticContrastAudit,
    on_unknown: &mut impl FnMut(&'static str),
) {
    let blocker = ancestor_blocker.or_else(|| context_blocker(node));
    let effective_bg = if blocker.is_none() {
        compose_background(inherited_bg, node, theme, target)
    } else {
        SchemeColors::unknown()
    };

    if matches!(
        node.primitive,
        Primitive::Text | Primitive::Paragraph | Primitive::Heading
    ) && !node.children.is_empty()
    {
        if let Some(reason) = blocker.or_else(|| text_blocker(node)).or_else(|| {
            let fg = extract_foreground(node, theme, target);
            assess_text_node(node, &fg, &effective_bg, audit)
        }) {
            audit.unknown += 1;
            on_unknown(reason);
        }
    }

    for child in &node.children {
        match child {
            Child::Node(child) => walk(
                child,
                theme,
                target,
                blocker,
                &effective_bg,
                audit,
                on_unknown,
            ),
            Child::Verbatim { nested, .. } => {
                for nested in nested {
                    walk(
                        &nested.node,
                        theme,
                        target,
                        blocker.or(Some("verbatim-boundary")),
                        &SchemeColors::unknown(),
                        audit,
                        on_unknown,
                    );
                }
            }
            Child::Text(_) => {}
        }
    }
}

/// Evaluates a foreground/background scheme pair against the 3:1 floor.
/// Returns `None` when neither scheme can be proven from opaque colours.
pub fn diagnose_scheme_contrast(
    span: SourceSpan,
    subject: Option<&str>,
    fg: &SchemeColors,
    bg: &SchemeColors,
) -> Option<Vec<Diagnostic>> {
    let light_pair = match (&fg.light, &bg.light) {
        (Some(f), Some(b)) => opaque_contrast_ratio(f, b).map(|r| (f.as_str(), b.as_str(), r)),
        _ => None,
    };
    let dark_pair = match (&fg.dark, &bg.dark) {
        (Some(f), Some(b)) => opaque_contrast_ratio(f, b).map(|r| (f.as_str(), b.as_str(), r)),
        _ => None,
    };

    let mut diagnostics = Vec::new();
    let label = |prefix: &str| match subject {
        Some(name) => format!("{prefix}{name}'s text colour"),
        None if prefix.is_empty() => "The explicit text colour".to_string(),
        None => format!("{prefix}the text colour"),
    };

    // Identical light and dark pairs represent a single scheme-invariant proof.
    let same_pair = fg.light == fg.dark && bg.light == bg.dark;
    if same_pair {
        let (foreground, background, ratio) = light_pair?;
        if ratio < 3.0 - 0.0001 {
            let who = label("");
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::LowContrastTextOnSurface,
                severity: Severity::Warning,
                span,
                message: format!(
                    "{who} `{foreground}` on `{background}` has contrast {ratio:.3}:1, below the 3:1 minimum even for large text. Choose a more contrasting pair. Inherited, dynamic and normal-text 4.5:1 requirements are not assessed."
                ),
            });
        }
        return Some(diagnostics);
    }

    if light_pair.is_none() && dark_pair.is_none() {
        return None;
    }

    if let Some((foreground, background, ratio)) = light_pair {
        if ratio < 3.0 - 0.0001 {
            let who = label("In light mode, ");
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::LowContrastTextOnSurface,
                severity: Severity::Warning,
                span,
                message: format!(
                    "{who} `{foreground}` on `{background}` has contrast {ratio:.3}:1, below the 3:1 minimum even for large text. Choose a more contrasting pair. Inherited, dynamic and normal-text 4.5:1 requirements are not assessed."
                ),
            });
        }
    }
    if let Some((foreground, background, ratio)) = dark_pair {
        if ratio < 3.0 - 0.0001 {
            let static_bg_hint = if bg.light == bg.dark && fg.light != fg.dark {
                " The background does not adapt to dark mode; use a paired surface token (such as `bg-hozo-surface`) or a `dark:bg-*` override."
            } else {
                ""
            };
            let who = label("In dark mode, ");
            diagnostics.push(Diagnostic {
                code: DiagnosticCode::LowContrastTextOnSurface,
                severity: Severity::Warning,
                span,
                message: format!(
                    "{who} `{foreground}` on `{background}` has contrast {ratio:.3}:1, below the 3:1 minimum even for large text.{static_bg_hint} Choose a more contrasting pair. Inherited, dynamic and normal-text 4.5:1 requirements are not assessed."
                ),
            });
        }
    }
    Some(diagnostics)
}

fn assess_text_node(
    node: &Node,
    fg: &SchemeColors,
    bg: &SchemeColors,
    audit: &mut StaticContrastAudit,
) -> Option<&'static str> {
    match diagnose_scheme_contrast(node.opening_tag_span, None, fg, bg) {
        Some(diags) => {
            audit.checked += 1;
            audit.diagnostics.extend(diags);
            None
        }
        None if fg.light.is_none() && fg.dark.is_none() => {
            if node
                .style
                .iter()
                .any(|d| matches!(d.property, StyleProperty::TextColor(_)))
            {
                Some("unresolved-foreground")
            } else {
                Some("missing-foreground")
            }
        }
        None if bg.light.is_none() && bg.dark.is_none() => Some("unknown-background"),
        None => Some("no-opaque-scheme-pair"),
    }
}

fn text_blocker(node: &Node) -> Option<&'static str> {
    // Dynamic/nested glyph runs and color-font text are not evidence that
    // every glyph is painted with this foreground. Keep this proof to
    // ordinary literal ASCII text rather than guessing their ink.
    let mut alphanumeric = false;
    for child in &node.children {
        let Child::Text(text) = child else {
            return Some("dynamic-or-nested-text");
        };
        if !text.is_ascii() {
            return Some("non-ascii-text");
        }
        alphanumeric |= text.bytes().any(|c| c.is_ascii_alphanumeric());
    }
    (!alphanumeric).then_some("no-alphanumeric-text")
}

fn context_blocker(node: &Node) -> Option<&'static str> {
    if !(matches!(
        node.primitive,
        Primitive::Text | Primitive::Paragraph | Primitive::Heading
    ) || (node.primitive.is_view_box()
        && !matches!(
            node.primitive,
            Primitive::AnimatedView | Primitive::Skeleton
        )))
    {
        return Some("unsupported-host");
    }
    if !node.class_name_fallback.is_empty() || !node.carried_classes.is_empty() {
        return Some("unresolved-classes");
    }
    if !node.props.passthrough.is_empty() {
        return Some("passthrough-props");
    }
    if !node.props.stylex_residuals.is_empty() || !node.props.class_slots.is_empty() {
        return Some("residual-styles");
    }
    if node.props.disabled.is_some()
        || node.props.accessibility_state.is_some()
        || node.props.has_handler()
    {
        return Some("state-or-handler");
    }
    node.style
        .iter()
        .find(|d| {
            // Both backends emit only child margins for these steps. Keep this
            // exception local to known boxes, where we can see the children.
            match &d.property {
                StyleProperty::SpaceX(Dimension::Length(Length::Spacing(n)))
                | StyleProperty::SpaceY(Dimension::Length(Length::Spacing(n))) => {
                    !(node.primitive.is_view_box()
                        && d.condition == Condition::Always
                        && n.is_finite()
                        && *n >= 0.0)
                }
                _ => !is_safe_contrast_property(&d.condition, &d.property),
            }
        })
        .map(|d| match d.property {
            StyleProperty::TextColor(_) | StyleProperty::BackgroundColor(_) => "conditional-color",
            StyleProperty::SpaceX(_) | StyleProperty::SpaceY(_) => "sibling-spacing",
            StyleProperty::Display(_) => "display",
            StyleProperty::Position(_) => "position",
            _ => "unsupported-style",
        })
}

/// Whether a single style declaration cannot hide text or alter opaque
/// foreground/background compositing.
pub fn is_safe_contrast_property(condition: &Condition, property: &StyleProperty) -> bool {
    match property {
        StyleProperty::TextColor(_) | StyleProperty::BackgroundColor(_) => {
            matches!(condition, Condition::Always | Condition::Dark)
        }
        StyleProperty::Display(Display::None) => false,
        StyleProperty::Display(_) => *condition == Condition::Always,
        // Effects, clipping, images, positioning and unknown writes can
        // change pixels or hide text. Non-colour layout and decoration
        // properties cannot alter opaque text/surface contrast.
        StyleProperty::FontFamily(_)
        | StyleProperty::FontVariant(_)
        | StyleProperty::FontWeight(_)
        | StyleProperty::TextAlign(_)
        | StyleProperty::TextTransform(_)
        | StyleProperty::TextDecorationLine(_)
        | StyleProperty::TextUnderlineOffset(_)
        | StyleProperty::LetterSpacing(_)
        | StyleProperty::LineHeight(_)
        | StyleProperty::LeadingRegister(_)
        | StyleProperty::LineClamp(_)
        | StyleProperty::TextOverflow(_)
        | StyleProperty::WhiteSpace(_)
        | StyleProperty::Overflow(_)
        | StyleProperty::OverflowX(_)
        | StyleProperty::OverflowY(_)
        | StyleProperty::FlexDirection(_)
        | StyleProperty::Flex(_)
        | StyleProperty::FlexGrow(_)
        | StyleProperty::FlexShrink(_)
        | StyleProperty::Order(_)
        | StyleProperty::AlignItems(_)
        | StyleProperty::AlignSelf(_)
        | StyleProperty::AlignContent(_)
        | StyleProperty::JustifyContent(_)
        | StyleProperty::Gap(_)
        | StyleProperty::RowGap(_)
        | StyleProperty::ColumnGap(_)
        | StyleProperty::GridTemplateColumns(_)
        | StyleProperty::GridTemplateRows(_)
        | StyleProperty::GridColumn(_)
        | StyleProperty::GridRow(_)
        | StyleProperty::GridColumnStart(_)
        | StyleProperty::GridColumnEnd(_)
        | StyleProperty::GridRowStart(_)
        | StyleProperty::GridRowEnd(_)
        | StyleProperty::Width(_)
        | StyleProperty::Height(_)
        | StyleProperty::MinWidth(_)
        | StyleProperty::MinHeight(_)
        | StyleProperty::MaxWidth(_)
        | StyleProperty::MaxHeight(_)
        | StyleProperty::AspectRatio(_)
        | StyleProperty::PaddingTop(_)
        | StyleProperty::PaddingRight(_)
        | StyleProperty::PaddingBottom(_)
        | StyleProperty::PaddingLeft(_)
        | StyleProperty::PaddingInlineStart(_)
        | StyleProperty::PaddingInlineEnd(_)
        | StyleProperty::MarginTop(_)
        | StyleProperty::MarginRight(_)
        | StyleProperty::MarginBottom(_)
        | StyleProperty::MarginLeft(_)
        | StyleProperty::MarginInlineStart(_)
        | StyleProperty::MarginInlineEnd(_)
        | StyleProperty::BorderRadius(_)
        | StyleProperty::BorderTopLeftRadius(_)
        | StyleProperty::BorderTopRightRadius(_)
        | StyleProperty::BorderBottomRightRadius(_)
        | StyleProperty::BorderBottomLeftRadius(_)
        | StyleProperty::BorderStartStartRadius(_)
        | StyleProperty::BorderStartEndRadius(_)
        | StyleProperty::BorderEndStartRadius(_)
        | StyleProperty::BorderEndEndRadius(_)
        | StyleProperty::BorderColor(_)
        | StyleProperty::BorderTopColor(_)
        | StyleProperty::BorderRightColor(_)
        | StyleProperty::BorderBottomColor(_)
        | StyleProperty::BorderLeftColor(_)
        | StyleProperty::BorderInlineColor(_)
        | StyleProperty::BorderBlockColor(_)
        | StyleProperty::BorderInlineStartColor(_)
        | StyleProperty::BorderInlineEndColor(_)
        | StyleProperty::BorderBlockStartColor(_)
        | StyleProperty::BorderBlockEndColor(_)
        | StyleProperty::BorderTopWidth(_)
        | StyleProperty::BorderRightWidth(_)
        | StyleProperty::BorderBottomWidth(_)
        | StyleProperty::BorderLeftWidth(_)
        | StyleProperty::BorderLogicalWidth(_, _)
        | StyleProperty::BorderTopStyle(_)
        | StyleProperty::BorderRightStyle(_)
        | StyleProperty::BorderBottomStyle(_)
        | StyleProperty::BorderLeftStyle(_)
        | StyleProperty::BorderLogicalStyle(_, _)
        | StyleProperty::BoxShadow(_)
        | StyleProperty::ShadowColor(_)
        | StyleProperty::RingWidth(_)
        | StyleProperty::RingColor(_)
        | StyleProperty::RingOffsetWidth(_)
        | StyleProperty::RingOffsetColor(_)
        | StyleProperty::Cursor(_)
        | StyleProperty::UserSelect(_) => {
            matches!(
                condition,
                Condition::Always | Condition::Dark | Condition::Responsive(_)
            )
        }
        StyleProperty::Keyword(prop, _)
            if matches!(
                *prop,
                "flex-wrap"
                    | "font-style"
                    | "justify-items"
                    | "justify-self"
                    | "place-items"
                    | "place-content"
                    | "place-self"
                    | "grid-auto-flow"
                    | "word-break"
                    | "overflow-wrap"
                    | "text-wrap"
                    | "hyphens"
                    | "list-style-type"
                    | "list-style-position"
                    | "box-sizing"
            ) =>
        {
            matches!(
                condition,
                Condition::Always | Condition::Dark | Condition::Responsive(_)
            )
        }
        StyleProperty::FontSize(Length::Px(value) | Length::Unit(value, _)) => {
            matches!(
                condition,
                Condition::Always | Condition::Dark | Condition::Responsive(_)
            ) && value.is_finite()
                && *value > 0.0
        }
        _ => false,
    }
}

enum ExtractedColor<'a> {
    None,
    Invalid,
    Branches {
        always: Option<&'a Color>,
        dark: Option<&'a Color>,
    },
}

fn extract_color_branches<'a>(
    node: &'a Node,
    pick: fn(&StyleProperty) -> Option<&Color>,
) -> ExtractedColor<'a> {
    let mut always = None;
    let mut dark = None;
    let mut seen = false;
    for declaration in &node.style {
        let Some(color) = pick(&declaration.property) else {
            continue;
        };
        seen = true;
        match declaration.condition {
            Condition::Always => {
                // A duplicate requires a cascade proof this pass does not own.
                if always.replace(color).is_some() {
                    return ExtractedColor::Invalid;
                }
            }
            Condition::Dark => {
                if dark.replace(color).is_some() {
                    return ExtractedColor::Invalid;
                }
            }
            _ => return ExtractedColor::Invalid,
        }
    }
    if !seen {
        ExtractedColor::None
    } else {
        ExtractedColor::Branches { always, dark }
    }
}

fn compose_background(
    inherited: &SchemeColors,
    node: &Node,
    theme: &Theme,
    target: ContrastTarget,
) -> SchemeColors {
    match extract_color_branches(node, |prop| match prop {
        StyleProperty::BackgroundColor(color) => Some(color),
        _ => None,
    }) {
        ExtractedColor::None => inherited.clone(),
        ExtractedColor::Invalid => SchemeColors::unknown(),
        ExtractedColor::Branches { always, dark } => {
            if let Some(base) = always {
                let light = resolve_color(base, theme, target, Scheme::Light);
                let dark_val = match dark {
                    Some(d) => resolve_color(d, theme, target, Scheme::Dark),
                    None => resolve_color(base, theme, target, Scheme::Dark),
                };
                SchemeColors {
                    light,
                    dark: dark_val,
                }
            } else if let Some(d) = dark {
                SchemeColors {
                    light: inherited.light.clone(),
                    dark: resolve_color(d, theme, target, Scheme::Dark),
                }
            } else {
                inherited.clone()
            }
        }
    }
}

fn extract_foreground(node: &Node, theme: &Theme, target: ContrastTarget) -> SchemeColors {
    match extract_color_branches(node, |prop| match prop {
        StyleProperty::TextColor(color) => Some(color),
        _ => None,
    }) {
        ExtractedColor::None | ExtractedColor::Invalid => SchemeColors::unknown(),
        ExtractedColor::Branches { always, dark } => {
            if let Some(base) = always {
                let light = resolve_color(base, theme, target, Scheme::Light);
                let dark_val = match dark {
                    Some(d) => resolve_color(d, theme, target, Scheme::Dark),
                    None => resolve_color(base, theme, target, Scheme::Dark),
                };
                SchemeColors {
                    light,
                    dark: dark_val,
                }
            } else if let Some(d) = dark {
                SchemeColors {
                    light: None,
                    dark: resolve_color(d, theme, target, Scheme::Dark),
                }
            } else {
                SchemeColors::unknown()
            }
        }
    }
}

fn dereference_web_var<'a>(value: &'a str, vars: &'a HashMap<String, String>) -> Option<&'a str> {
    let mut current = value.trim();
    for _ in 0..8 {
        let Some(inner) = current
            .strip_prefix("var(")
            .and_then(|s| s.strip_suffix(')'))
        else {
            return Some(current);
        };
        let name = inner.trim();
        // Do not guess fallbacks or complex CSS expressions inside var().
        if !name.starts_with("--") || name.contains([',', '(', ')']) {
            return None;
        }
        current = vars.get(name)?.trim();
    }
    None
}

fn resolve_color(
    color: &Color,
    theme: &Theme,
    target: ContrastTarget,
    scheme: Scheme,
) -> Option<String> {
    let value = match color {
        Color::Css(value) => match target {
            ContrastTarget::Web => Some(value.clone()),
            // Native does not render authored Oklch CSS literals. Its palette
            // path below has the actual backend's converted hex instead.
            ContrastTarget::Native if value.trim().starts_with('#') => Some(value.clone()),
            ContrastTarget::Native => None,
        },
        Color::Token(token) => {
            let (base, alpha) = split_color_alpha(token);
            if alpha.is_some_and(|alpha| alpha != 1.0) {
                return None;
            }
            match target {
                ContrastTarget::Web => {
                    if let Some((light_web, dark_web)) = theme.web_color_entry(base) {
                        match scheme {
                            Scheme::Light => dereference_web_var(light_web, theme.web_variables())
                                .map(str::to_owned),
                            Scheme::Dark => {
                                if let Some(dark_web) = dark_web {
                                    dereference_web_var(dark_web, theme.web_variables())
                                        .map(str::to_owned)
                                } else if theme.dark_color(base).is_some() {
                                    // A Web variable switched by an external dark selector has no
                                    // separate dark web_color entry; abstain rather than reading light.
                                    None
                                } else {
                                    dereference_web_var(light_web, theme.web_variables())
                                        .map(str::to_owned)
                                }
                            }
                        }
                    } else {
                        let resolved = match scheme {
                            Scheme::Light => theme.color(base)?,
                            Scheme::Dark => theme.dark_color(base).or_else(|| theme.color(base))?,
                        };
                        Some(resolved.oklch)
                    }
                }
                ContrastTarget::Native => {
                    let resolved = match scheme {
                        Scheme::Light => theme.color(base)?,
                        Scheme::Dark => theme.dark_color(base).or_else(|| theme.color(base))?,
                    };
                    Some(resolved.hex)
                }
            }
        }
        Color::Keyword(_) | Color::CssAlpha(_, _) => None,
    }?;

    // `ThemeColor.hex` is public input too. Do not measure a CSS-only or
    // malformed value that Native's actual palette renderer cannot paint.
    if matches!(target, ContrastTarget::Native) && crate::hex_rgb_channels(&value).is_none() {
        return None;
    }
    Some(value)
}

/// Only opaque hex and in-sRGB-gamut Oklch literals are accepted. In particular,
/// no gamut clipping, CSS variable fallback, alpha or named-colour guessing.
pub fn opaque_contrast_ratio(foreground: &str, background: &str) -> Option<f64> {
    let a = luminance(foreground)?;
    let b = luminance(background)?;
    Some((a.max(b) + 0.05) / (a.min(b) + 0.05))
}

fn css_number(value: &str) -> Option<f64> {
    // Rust accepts `1.` and `1.e2`; CSS number tokens require a digit after
    // the decimal point. Invalid CSS could fall back to a different paint.
    if value.split(['e', 'E']).next()?.ends_with('.') {
        return None;
    }
    value.parse().ok()
}

fn luminance(value: &str) -> Option<f64> {
    let value = value.trim();
    let linear = if let Some(hex) = value.strip_prefix('#') {
        if !hex.is_ascii() || !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
            return None;
        }
        let rgb = match hex.len() {
            3 => [0, 1, 2].map(|i| u8::from_str_radix(&hex[i..i + 1], 16).unwrap() * 17),
            6 => [0, 2, 4].map(|i| u8::from_str_radix(&hex[i..i + 2], 16).unwrap()),
            _ => return None,
        };
        rgb.map(|channel| {
            let c = f64::from(channel) / 255.0;
            if c <= 0.04045 {
                c / 12.92
            } else {
                ((c + 0.055) / 1.055).powf(2.4)
            }
        })
    } else {
        let mut parts = value
            .strip_prefix("oklch(")?
            .strip_suffix(')')?
            .split_ascii_whitespace();
        let lightness = parts.next()?;
        let l = if let Some(percent) = lightness.strip_suffix('%') {
            css_number(percent)? / 100.0
        } else {
            css_number(lightness)?
        };
        let c = css_number(parts.next()?)?;
        let hue = parts.next()?;
        let h = css_number(hue.strip_suffix("deg").unwrap_or(hue))?.to_radians();
        if parts.next().is_some()
            || !l.is_finite()
            || !c.is_finite()
            || !h.is_finite()
            || !(0.0..=1.0).contains(&l)
            || c < 0.0
        {
            return None;
        }
        let a = c * h.cos();
        let b = c * h.sin();
        // Oklab to linear sRGB, CSS Color 4's conversion matrices.
        // https://www.w3.org/TR/css-color-4/#color-conversion-code
        let x = (l + 0.3963377774 * a + 0.2158037573 * b).powi(3);
        let y = (l - 0.1055613458 * a - 0.0638541728 * b).powi(3);
        let z = (l - 0.0894841775 * a - 1.2914855480 * b).powi(3);
        let rgb = [
            4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
            -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
            -0.0041960863 * x - 0.7034186147 * y + 1.7076147010 * z,
        ];
        // Rounded conversion matrices can put an exact sRGB primary just
        // outside a boundary (green's blue channel is about -1.0005e-7).
        // This tolerance handles roundoff only; it is not gamut mapping.
        if rgb
            .iter()
            .any(|c| !c.is_finite() || *c < -2e-7 || *c > 1.0 + 2e-7)
        {
            return None;
        }
        rgb.map(|c| c.clamp(0.0, 1.0))
    };
    Some(0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2])
}

#[cfg(test)]
mod tests;
