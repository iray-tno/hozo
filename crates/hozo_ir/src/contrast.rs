//! A deliberately local contrast proof, not a second cascade or colour engine.
//!
//! WCAG's minimum for even large text is 3:1. Using that floor lets this
//! first slice avoid guessing inherited font sizes, root rems or font scaling.
//! https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html

use crate::{
    split_color_alpha, Child, Color, Condition, Diagnostic, DiagnosticCode, Length, Node,
    Primitive, Severity, StyleProperty, Theme,
};

#[derive(Clone, Copy)]
pub enum ContrastTarget {
    Web,
    Native,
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
    let mut audit = StaticContrastAudit::default();
    walk(root, theme, target, known_ancestors, &mut audit);
    audit
}

fn walk(
    node: &Node,
    theme: &Theme,
    target: ContrastTarget,
    known_ancestors: bool,
    audit: &mut StaticContrastAudit,
) {
    let known = known_ancestors && local_context(node);
    if matches!(
        node.primitive,
        Primitive::Text | Primitive::Paragraph | Primitive::Heading
    ) && !node.children.is_empty()
    {
        let pair = known.then(|| own_pair(node, theme, target)).flatten();
        if let Some((foreground, background, ratio)) = pair {
            audit.checked += 1;
            // Leave a numerical margin, rather than rounding a near-boundary
            // value into a failure after Oklab matrix conversion.
            if ratio < 3.0 - 0.0001 {
                audit.diagnostics.push(Diagnostic {
                    code: DiagnosticCode::LowContrastTextOnSurface,
                    severity: Severity::Warning,
                    span: node.opening_tag_span,
                    message: format!("The explicit text colour `{foreground}` on `{background}` has contrast {ratio:.3}:1, below the 3:1 minimum even for large text. Choose a more contrasting pair. Inherited, dynamic and normal-text 4.5:1 requirements are not assessed."),
                });
            }
        } else {
            audit.unknown += 1;
        }
    }
    for child in &node.children {
        match child {
            Child::Node(child) => walk(child, theme, target, known, audit),
            Child::Verbatim { nested, .. } => {
                for nested in nested {
                    walk(&nested.node, theme, target, false, audit);
                }
            }
            Child::Text(_) => {}
        }
    }
}

fn local_context(node: &Node) -> bool {
    (matches!(
        node.primitive,
        Primitive::Text | Primitive::Paragraph | Primitive::Heading
    ) || (node.primitive.is_view_box()
        && !matches!(
            node.primitive,
            Primitive::AnimatedView | Primitive::Skeleton
        )))
        && node.class_name_fallback.is_empty()
        && node.carried_classes.is_empty()
        && node.props.passthrough.is_empty()
        && node.props.stylex_residuals.is_empty()
        && node.props.class_slots.is_empty()
        && node.props.disabled.is_none()
        && node.props.accessibility_state.is_none()
        && !node.props.has_handler()
        && node.style.iter().all(|declaration| {
            declaration.condition == Condition::Always
                && match &declaration.property {
                    // Effects, clipping, images and unknown writes can change the
                    // pixels or hide the text. New properties stay unknown by default.
                    StyleProperty::TextColor(_)
                    | StyleProperty::BackgroundColor(_)
                    | StyleProperty::FontWeight(_)
                    | StyleProperty::TextAlign(_)
                    | StyleProperty::TextTransform(_)
                    | StyleProperty::LineHeight(_)
                    | StyleProperty::LeadingRegister(_)
                    | StyleProperty::FlexDirection(_)
                    | StyleProperty::AlignItems(_)
                    | StyleProperty::AlignSelf(_)
                    | StyleProperty::JustifyContent(_)
                    | StyleProperty::Gap(_)
                    | StyleProperty::RowGap(_)
                    | StyleProperty::ColumnGap(_)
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
                    | StyleProperty::MarginInlineEnd(_) => true,
                    StyleProperty::FontSize(Length::Px(value) | Length::Unit(value, _)) => {
                        value.is_finite() && *value > 0.0
                    }
                    _ => false,
                }
        })
}

fn own_pair(node: &Node, theme: &Theme, target: ContrastTarget) -> Option<(String, String, f64)> {
    // Dynamic/nested glyph runs and color-font text are not evidence that
    // every glyph is painted with this foreground. Keep this first proof
    // to ordinary literal ASCII text, rather than guessing their ink.
    if !node.children.iter().any(|child| matches!(child, Child::Text(text) if text.bytes().any(|c| c.is_ascii_alphanumeric()))) {
        return None;
    }
    if node
        .children
        .iter()
        .any(|child| !matches!(child, Child::Text(text) if text.is_ascii()))
    {
        return None;
    }
    let mut foreground = None;
    let mut background = None;
    for declaration in &node.style {
        match &declaration.property {
            // A duplicate requires a cascade proof this pass does not own.
            StyleProperty::TextColor(color) => {
                if foreground.replace(color).is_some() {
                    return None;
                }
            }
            StyleProperty::BackgroundColor(color) => {
                if background.replace(color).is_some() {
                    return None;
                }
            }
            _ => {}
        }
    }
    let foreground = resolved(foreground?, theme, target)?;
    let background = resolved(background?, theme, target)?;
    // `ThemeColor.hex` is public input too. Do not measure a CSS-only or
    // malformed value that Native's actual palette renderer cannot paint.
    if matches!(target, ContrastTarget::Native)
        && (crate::hex_rgb_channels(&foreground).is_none()
            || crate::hex_rgb_channels(&background).is_none())
    {
        return None;
    }
    let ratio = opaque_contrast_ratio(&foreground, &background)?;
    Some((foreground, background, ratio))
}

fn resolved(color: &Color, theme: &Theme, target: ContrastTarget) -> Option<String> {
    match color {
        Color::Css(value) => match target {
            ContrastTarget::Web => Some(value.clone()),
            // Native does not render authored Oklch CSS literals. Its palette
            // path below has the actual backend's converted hex instead.
            ContrastTarget::Native if value.trim().starts_with('#') => Some(value.clone()),
            ContrastTarget::Native => None,
        },
        Color::Token(token) => {
            // Paired themes and opacity need branch/compositing evidence.
            let (token, alpha) = split_color_alpha(token);
            if theme.color_is_paired(token) {
                return None;
            }
            if alpha.is_some_and(|alpha| alpha != 1.0) {
                return None;
            }
            if matches!(target, ContrastTarget::Web) {
                if let Some(value) = theme.web_color(token) {
                    return Some(value.to_owned());
                }
            }
            let color = theme.color(token)?;
            Some(match target {
                ContrastTarget::Web => color.oklch,
                ContrastTarget::Native => color.hex,
            })
        }
        Color::Keyword(_) | Color::CssAlpha(_, _) => None,
    }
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
