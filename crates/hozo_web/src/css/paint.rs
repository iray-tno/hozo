//! A colour-only parent needs a writer even when its own shadow is folded
//! into a literal or it has nothing to draw. A child can ask for that colour
//! with `inherit` (#3101). Run after split/candidate composition: registers
//! those passes already wrote are no longer colour properties here.

use super::registers::ensure_paint;
use super::shadow::register_paint;
use hozo_ir::{Condition, GradientStop, MaskStop, StyleProperty as P, Theme};

pub(crate) fn register_paints(
    groups: &mut [(Condition, Vec<P>)],
    theme: &Theme,
    sheet: &mut String,
) {
    for (_, props) in groups {
        for index in 0..props.len() {
            let (name, colour, fallback) = match &mut props[index] {
                // Shadow defaults differ by layer. repaint_shadow reads the
                // register with the original colour of each layer.
                P::ShadowColor(c) => ("shadow-color", c, None),
                P::InsetShadowColor(c) => ("inset-shadow-color", c, None),
                P::TextShadowColor(c) => ("text-shadow-color", c, None),
                P::DropShadowColor(c) => ("drop-shadow-color", c, None),
                P::RingColor(c) => ("ring-color", c, Some("currentcolor")),
                P::InsetRingColor(c) => ("inset-ring-color", c, Some("currentcolor")),
                P::RingOffsetColor(c) => ("ring-offset-color", c, Some("#fff")),
                P::GradientStopColor(stop, c) => (
                    match stop {
                        GradientStop::From => "gradient-from",
                        GradientStop::Via => "gradient-via",
                        GradientStop::To => "gradient-to",
                    },
                    c,
                    Some("#0000"),
                ),
                P::ScrollbarThumbColor(c) => ("scrollbar-thumb", c, Some("#0000")),
                P::ScrollbarTrackColor(c) => ("scrollbar-track", c, Some("#0000")),
                P::MaskStopColor(slot, stop, c) => {
                    let name = format!("mask-{slot:?}-{stop:?}").to_ascii_lowercase();
                    let fallback = if *stop == MaskStop::From {
                        "black"
                    } else {
                        "transparent"
                    };
                    let writer = write(&name, c, Some(fallback), theme, sheet);
                    props.push(writer);
                    continue;
                }
                _ => continue,
            };
            let writer = write(name, colour, fallback, theme, sheet);
            props.push(writer);
        }
    }
}

fn write(
    name: &str,
    colour: &mut hozo_ir::Color,
    fallback: Option<&str>,
    theme: &Theme,
    sheet: &mut String,
) -> P {
    let value = register_paint(colour, theme);
    if colour.is_inherit() {
        // Without a non-inheriting registration an unstyled parent would
        // pass a grandparent's paint through. Only readers need this rule.
        ensure_paint(sheet, name);
        if let Some(default) = fallback {
            *colour = hozo_ir::Color::Css(format!("var(--hozo-{name}, {default})"));
        }
    }
    P::Arbitrary(format!("--hozo-{name}"), value)
}

// Candidates arrive one utility at a time. Reading both registers lets the
// other colour survive regardless of the order of thumb and track rules.
pub(crate) fn candidate_paints(
    groups: &mut [(Condition, Vec<P>)],
    theme: &Theme,
    sheet: &mut String,
) {
    register_paints(groups, theme, sheet);
    for (_, props) in groups {
        for property in props {
            if matches!(
                property,
                P::ScrollbarThumbColor(_) | P::ScrollbarTrackColor(_)
            ) {
                ensure_paint(sheet, "scrollbar-thumb");
                ensure_paint(sheet, "scrollbar-track");
                *property = P::Arbitrary(
                    "scrollbar-color".into(),
                    "var(--hozo-scrollbar-thumb, #0000) var(--hozo-scrollbar-track, #0000)".into(),
                );
            }
        }
    }
}
