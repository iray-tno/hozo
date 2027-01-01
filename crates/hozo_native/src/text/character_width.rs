//! `max-w-prose` and `max-w-[60ch]`: a size counted in characters.
//!
//! A `ch` is the width of the font's `0`. The build does not know the font
//! file and React Native has no such unit, but CSS says what to assume when
//! the glyph cannot be measured: half the font size. A line a few characters
//! off is what the author meant; no limit at all is not.

use super::DEFAULT_FONT_SIZE;
use crate::*;
use hozo_ir::Dimension;

/// `0` is this much of the font size wide (css-values-4, `ch`).
const ZERO_WIDTH: f64 = 0.5;

/// What the element's font size is known from, nearest last.
pub(crate) struct FontSizes<'a> {
    pub(crate) inherited: &'a [StyleDeclaration],
    /// The enclosing text's own size, nearer than `inherited`.
    pub(crate) parent: Option<f64>,
    /// What the primitive is before any class: a heading's size.
    pub(crate) defaults: &'a [StyleDeclaration],
}

fn sized(property: &StyleProperty) -> Option<&Dimension> {
    use StyleProperty::*;
    match property {
        Width(size) | MinWidth(size) | MaxWidth(size) | Height(size) | MinHeight(size)
        | MaxHeight(size) | FlexBasis(size) | InlineSize(size) | MinInlineSize(size)
        | MaxInlineSize(size) | BlockSize(size) | MinBlockSize(size) | MaxBlockSize(size) => {
            Some(size)
        }
        _ => None,
    }
}

fn with_px(property: &StyleProperty, px: f64) -> StyleProperty {
    use StyleProperty::*;
    let size = Dimension::Length(Length::Px(px));
    match property {
        Width(_) => Width(size),
        MinWidth(_) => MinWidth(size),
        MaxWidth(_) => MaxWidth(size),
        Height(_) => Height(size),
        MinHeight(_) => MinHeight(size),
        MaxHeight(_) => MaxHeight(size),
        FlexBasis(_) => FlexBasis(size),
        InlineSize(_) => InlineSize(size),
        MinInlineSize(_) => MinInlineSize(size),
        MaxInlineSize(_) => MaxInlineSize(size),
        BlockSize(_) => BlockSize(size),
        MinBlockSize(_) => MinBlockSize(size),
        MaxBlockSize(_) => MaxBlockSize(size),
        other => other.clone(),
    }
}

fn characters(property: &StyleProperty) -> Option<f64> {
    let count = match sized(property)? {
        Dimension::Length(Length::Unit(count, hozo_ir::LengthUnit::Ch)) => *count,
        // `max-w-prose` keeps its CSS text.
        Dimension::Css(css) => css.strip_suffix("ch")?.parse().ok()?,
        _ => return None,
    };
    count.is_finite().then_some(count)
}

fn font_size<'a>(
    declaration: &'a StyleDeclaration,
    theme: &Theme,
) -> Option<(&'a Condition, Option<f64>)> {
    let StyleProperty::FontSize(length) = &declaration.property else {
        return None;
    };
    let known = length.css_expression().is_none() && length.unresolved_unit().is_none();
    Some((
        &declaration.condition,
        known
            .then(|| length.px(theme))
            .filter(|size| size.is_finite()),
    ))
}

/// Rewrites every size in `ch` as pixels, and says so once for each.
///
/// A size set under a condition gives a width under that condition too, put
/// right after the one it recomputes so that a width written for a condition
/// still wins. Where the size is written in a unit nothing here resolves,
/// the width is left to be refused.
pub(crate) fn fold_character_widths(
    style: Vec<StyleDeclaration>,
    known: FontSizes<'_>,
    span: hozo_ir::SourceSpan,
    theme: &Theme,
    diagnostics: &mut Vec<Diagnostic>,
) -> Vec<StyleDeclaration> {
    if !style
        .iter()
        .any(|declaration| characters(&declaration.property).is_some())
    {
        return style;
    }
    let sizes = |list: &[StyleDeclaration]| -> Vec<(Condition, Option<f64>)> {
        list.iter()
            .filter_map(|declaration| font_size(declaration, theme))
            .map(|(condition, size)| (condition.clone(), size))
            .collect()
    };
    let mut own = sizes(known.defaults);
    own.extend(sizes(&style));
    let base = |list: &[(Condition, Option<f64>)]| {
        list.iter()
            .rposition(|(condition, _)| *condition == Condition::Always)
    };
    // (the unconditional size, the conditional ones that can replace it)
    let inherited = sizes(known.inherited);
    let (always, conditional) = match base(&own) {
        Some(at) => (Some(own[at].1), own.split_off(at + 1)),
        None => {
            let at = base(&inherited);
            let mut conditional = inherited[at.map_or(0, |at| at + 1)..].to_vec();
            conditional.extend(own);
            let always = known.parent.map(Some).or(at.map(|at| inherited[at].1));
            (always, conditional)
        }
    };
    let assumed = always.is_none();
    let Some(always) = always.unwrap_or(Some(DEFAULT_FONT_SIZE)) else {
        return style;
    };
    let mut folded = Vec::with_capacity(style.len());
    for declaration in style {
        let Some(count) = characters(&declaration.property) else {
            folded.push(declaration);
            continue;
        };
        let at = |size: f64, condition: Condition| StyleDeclaration {
            source: declaration.source,
            property: with_px(&declaration.property, count * size * ZERO_WIDTH),
            condition,
        };
        let size = conditional
            .iter()
            .rev()
            .find(|(condition, _)| {
                *condition == declaration.condition && *condition != Condition::Always
            })
            .and_then(|(_, size)| *size)
            .unwrap_or(always);
        diagnostics.push(Diagnostic {
            code: DiagnosticCode::CharacterWidthEstimated,
            severity: Severity::Info,
            message: format!(
                "`{count}ch` is {}px on React Native. A `ch` is the width of the font's `0`, which the build cannot measure, so it is taken as half the font size ({size}px{}). Write the width in `px` or `rem` to set it exactly.",
                count * size * ZERO_WIDTH,
                if assumed && size == always {
                    ", React Native's own: no text size is set here"
                } else {
                    ""
                },
            ),
            span,
        });
        folded.push(at(size, declaration.condition.clone()));
        for (condition, size) in &conditional {
            let Some(size) = size else { continue };
            if *condition == declaration.condition {
                continue;
            }
            let condition = if declaration.condition == Condition::Always {
                condition.clone()
            } else {
                Condition::all(vec![declaration.condition.clone(), condition.clone()])
            };
            folded.push(at(*size, condition));
        }
    }
    folded
}
