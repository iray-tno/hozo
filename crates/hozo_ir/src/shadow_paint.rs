//! Where a shadow keeps its colour.
//!
//! A colour utility repaints a shadow that another utility wrote
//! (`shadow-lg shadow-red-500`), so each backend has to find the colour
//! inside the shadow's text. They read it here, so that both repaint the
//! same part.

use crate::native_values::{split_top_level, split_top_level_whitespace};

/// A layer's text on each side of its colour.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ShadowPaint<'a> {
    before: &'a str,
    /// `None` where the layer names no colour. CSS paints that one in
    /// `currentcolor`.
    pub color: Option<&'a str>,
    after: &'a str,
}

impl ShadowPaint<'_> {
    /// The text in front of a colour. A layer without one takes it at its end.
    pub fn head(&self) -> String {
        match self.color {
            Some(_) => self.before.to_string(),
            None => format!("{} ", self.before),
        }
    }

    pub fn tail(&self) -> &str {
        self.after
    }
}

/// Finds the colour of one `box-shadow` or `text-shadow` layer, or of one
/// `drop-shadow()` function.
///
/// It is the first part that is neither a keyword nor a length, as Tailwind's
/// own `replaceShadowColors` reads it. A layer without two offsets has none to
/// find: it may be a variable that holds several parts at once.
pub fn shadow_paint(layer: &str) -> Option<ShadowPaint<'_>> {
    let layer = layer.trim();
    let (open, close) = if is_drop_shadow(layer) {
        (DROP_SHADOW.len(), layer.len() - 1)
    } else {
        (0, layer.len())
    };
    let mut lengths = 0;
    let mut color = None;
    for part in split_top_level_whitespace(&layer[open..close]) {
        if is_keyword(part) {
            continue;
        }
        if is_length(part) {
            lengths += 1;
        } else if color.is_none() {
            color = Some(part);
        }
    }
    if lengths < 2 {
        return None;
    }
    Some(match color {
        Some(part) => {
            // `part` is a slice of `layer`, so its address says where it is.
            let start = part.as_ptr() as usize - layer.as_ptr() as usize;
            ShadowPaint {
                before: &layer[..start],
                color,
                after: &layer[start + part.len()..],
            }
        }
        None => ShadowPaint {
            before: layer[..close].trim_end(),
            color,
            after: &layer[close..],
        },
    })
}

/// The layers of a list with commas. Those inside `rgb(0, 0, 0)` do not count.
pub fn shadow_layers(value: &str) -> impl Iterator<Item = &str> {
    split_top_level(value, ',').into_iter().map(str::trim)
}

/// Rewrites the colour of every layer of a shadow. `paint` is given the one
/// that is there.
pub fn repaint_shadow(value: &str, paint: impl Fn(Option<&str>) -> String) -> String {
    // `box-shadow` and `text-shadow` take a list with commas. `filter` takes
    // one function after another.
    let (layers, between) = if is_drop_shadow(value.trim()) {
        (split_top_level_whitespace(value), " ")
    } else {
        (shadow_layers(value).collect(), ", ")
    };
    layers
        .into_iter()
        .map(|layer| match shadow_paint(layer) {
            Some(found) => format!("{}{}{}", found.head(), paint(found.color), found.tail()),
            None => layer.trim().to_string(),
        })
        .collect::<Vec<_>>()
        .join(between)
}

const DROP_SHADOW: &str = "drop-shadow(";

fn is_drop_shadow(value: &str) -> bool {
    value.starts_with(DROP_SHADOW) && value.ends_with(')')
}

fn is_keyword(part: &str) -> bool {
    ["inset", "inherit", "initial", "revert", "unset"]
        .iter()
        .any(|keyword| part.eq_ignore_ascii_case(keyword))
}

/// Tailwind takes only what starts with a digit, so it reads the `calc()` of
/// `0 0 calc(1px + 2px) red` as the colour. That one is not copied.
fn is_length(part: &str) -> bool {
    let digits = part.strip_prefix(['-', '+']).unwrap_or(part);
    digits.starts_with(|c: char| c.is_ascii_digit() || c == '.')
        || ["calc(", "min(", "max(", "clamp("]
            .iter()
            .any(|name| digits.starts_with(name))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn red(value: &str) -> String {
        repaint_shadow(value, |_| "red".to_string())
    }

    #[test]
    fn the_colour_is_found_however_it_is_written() {
        for (value, painted) in [
            ("0 1px 2px 0 rgb(0 0 0 / 0.1)", "0 1px 2px 0 red"),
            ("0 0 4px #000", "0 0 4px red"),
            ("0 0 4px rebeccapurple", "0 0 4px red"),
            ("0 0 4px var(--glow)", "0 0 4px red"),
            ("#000 0 0 4px", "red 0 0 4px"),
            (
                "inset 0 -1px .5px hsl(0 0% 0% / 50%)",
                "inset 0 -1px .5px red",
            ),
            ("0 0 calc(1px + 2px) #000", "0 0 calc(1px + 2px) red"),
        ] {
            assert_eq!(red(value), painted);
        }
    }

    #[test]
    fn a_layer_without_a_colour_takes_one() {
        assert_eq!(red("0 0 4px"), "0 0 4px red");
        assert_eq!(red("drop-shadow(0 0 4px)"), "drop-shadow(0 0 4px red)");
        assert_eq!(
            repaint_shadow("0 0 4px", |color| format!("{color:?}")),
            "0 0 4px None"
        );
    }

    #[test]
    fn a_value_that_is_not_a_layer_stays() {
        for value in ["none", "", "var(--shadow)", "10px", "inset var(--shadow)"] {
            assert_eq!(red(value), value);
        }
    }

    #[test]
    fn every_layer_is_repainted() {
        assert_eq!(
            red("0 1px 2px rgb(0 0 0 / 0.1), inset 0 0 4px color-mix(in oklab, #000 50%, #fff)"),
            "0 1px 2px red, inset 0 0 4px red"
        );
        assert_eq!(
            red("drop-shadow(0 1px 2px #000) drop-shadow(0 0 4px rgb(0 0 0 / 0.1))"),
            "drop-shadow(0 1px 2px red) drop-shadow(0 0 4px red)"
        );
    }
}
