//! What a notch, a home indicator and a status bar take out of the screen,
//! as a style value both platforms can hold.
//!
//! The one CSS function React Native can answer. What differs is how the
//! number arrives -- `env()` on the Web, a hook on Native -- and that is a
//! difference this compiler exists to absorb.

use super::*;

/// How a length joins an inset.
#[derive(Debug, Clone, PartialEq)]
pub enum SafeAreaWith {
    /// The inset as it is.
    Nothing,
    /// At least this much: `max(env(...), 1rem)`.
    AtLeast(Length),
    /// The inset and this much more: `calc(env(...) + 1rem)`.
    Plus(Length),
}

/// What `js` reads the numbers from. An expression a renderer cannot supply is
/// `None`, and a value that needs it is refused there.
#[derive(Debug, Clone, Copy)]
pub struct SafeAreaBindings<'a> {
    pub insets: &'a str,
    pub rtl: Option<&'a str>,
    pub viewport: Option<&'a str>,
}

/// The height between the top and bottom insets, as `h-screen-safe` holds it.
pub const SAFE_SCREEN_HEIGHT: &str =
    "calc(100vh - (env(safe-area-inset-top) + env(safe-area-inset-bottom)))";

/// `env(safe-area-inset-top)`, alone or with one length.
///
/// `start` and `end` are sides too, though no browser has them:
/// `ps-safe` is held as `env(safe-area-inset-start)` and each backend turns
/// it into the side the line starts on. `screen` is `SAFE_SCREEN_HEIGHT`.
#[derive(Debug, Clone, PartialEq)]
pub struct SafeAreaInset {
    pub side: &'static str,
    pub with: SafeAreaWith,
}

impl SafeAreaInset {
    /// Reads the forms `css` writes, with the two operands either way round.
    ///
    /// Anything else is `None`, and so refused on Native. That includes a
    /// fallback, `env(safe-area-inset-top, 20px)`: the hook always has a
    /// value, and what a non-zero fallback would mean there is a question
    /// nobody has asked yet.
    pub fn parse(css: &str) -> Option<Self> {
        fn side(css: &str) -> Option<&'static str> {
            match css
                .strip_prefix("env(safe-area-inset-")?
                .strip_suffix(')')?
            {
                "top" => Some("top"),
                "right" => Some("right"),
                "bottom" => Some("bottom"),
                "left" => Some("left"),
                "start" => Some("start"),
                "end" => Some("end"),
                _ => None,
            }
        }
        let css = css.trim();
        if css == SAFE_SCREEN_HEIGHT {
            return Some(Self {
                side: "screen",
                with: SafeAreaWith::Nothing,
            });
        }
        if let Some(side) = side(css) {
            return Some(Self {
                side,
                with: SafeAreaWith::Nothing,
            });
        }
        let pair = |body: &str, separator: &str| {
            let (first, second) = body.split_once(separator)?;
            let (first, second) = (first.trim(), second.trim());
            side(first)
                .map(|side| (side, second))
                .or_else(|| side(second).map(|side| (side, first)))
                .and_then(|(side, length)| Some((side, plain_length(length)?)))
        };
        if let Some(body) = css.strip_prefix("max(").and_then(|b| b.strip_suffix(')')) {
            let (side, length) = pair(body, ",")?;
            return Some(Self {
                side,
                with: SafeAreaWith::AtLeast(length),
            });
        }
        let body = css.strip_prefix("calc(")?.strip_suffix(')')?;
        let (side, length) = pair(body, " + ")?;
        Some(Self {
            side,
            with: SafeAreaWith::Plus(length),
        })
    }

    /// Whether the side depends on the direction the text runs.
    pub fn follows_direction(&self) -> bool {
        matches!(self.side, "start" | "end")
    }

    /// The JavaScript that computes it, or `None` when `from` lacks
    /// something it needs.
    pub fn js(&self, from: &SafeAreaBindings<'_>, theme: &Theme) -> Option<String> {
        let insets = from.insets;
        let inset = match self.side {
            "start" => format!("({} ? {insets}.right : {insets}.left)", from.rtl?),
            "end" => format!("({} ? {insets}.left : {insets}.right)", from.rtl?),
            "screen" => format!("{}.height - {insets}.top - {insets}.bottom", from.viewport?),
            side => format!("{insets}.{side}"),
        };
        Some(match &self.with {
            SafeAreaWith::Nothing => inset,
            SafeAreaWith::AtLeast(least) => format!("Math.max({inset}, {})", least.px(theme)),
            SafeAreaWith::Plus(more) => format!("{inset} + {}", more.px(theme)),
        })
    }
}

const SPACING_STEP: &str = "calc(var(--spacing) * ";

/// `css` with every spacing step in it written as pixels, as `p-4` is: Hozo
/// does not put `--spacing` on the page, and nothing says Tailwind did.
pub fn resolve_spacing_steps<'a>(css: &'a str, theme: &Theme) -> std::borrow::Cow<'a, str> {
    if !css.contains(SPACING_STEP) {
        return css.into();
    }
    let mut out = String::new();
    let mut rest = css;
    while let Some(at) = rest.find(SPACING_STEP) {
        let (before, step) = rest.split_at(at);
        out.push_str(before);
        let step = &step[SPACING_STEP.len()..];
        let steps = step
            .split_once(')')
            .and_then(|(steps, after)| Some((steps.parse().ok()?, after)));
        match steps {
            Some((steps, after)) => {
                out.push_str(&format!("{}px", Length::Spacing(steps).px(theme)));
                rest = after;
            }
            None => {
                out.push_str(SPACING_STEP);
                rest = step;
            }
        }
    }
    out.push_str(rest);
    out.into()
}

/// A length with a fixed size on both platforms.
fn plain_length(css: &str) -> Option<Length> {
    if let Some(steps) = css
        .strip_prefix(SPACING_STEP)
        .and_then(|rest| rest.strip_suffix(')'))
    {
        return steps.parse().ok().map(Length::Spacing);
    }
    let split = css.find(|c: char| c.is_ascii_alphabetic())?;
    let (number, unit) = css.split_at(split);
    let value: f64 = number.parse().ok()?;
    if unit == "px" {
        return Some(Length::Px(value));
    }
    let unit = LengthUnit::parse(unit)?;
    unit.px().map(|_| Length::Unit(value, unit))
}

impl StyleProperty {
    /// The React Native style key and the inset this asks for, if it asks
    /// for one.
    ///
    /// The properties are the ones an inset is written on: padding, margin
    /// and the offsets. Not width or height -- `w-[env(safe-area-inset-left)]`
    /// parses and means nothing.
    pub fn safe_area(&self) -> Option<(&'static str, SafeAreaInset)> {
        use StyleProperty::*;
        let key = match self {
            PaddingTop(_) => "paddingTop",
            PaddingRight(_) => "paddingRight",
            PaddingBottom(_) => "paddingBottom",
            PaddingLeft(_) => "paddingLeft",
            PaddingInlineStart(_) => "paddingStart",
            PaddingInlineEnd(_) => "paddingEnd",
            MarginTop(_) => "marginTop",
            MarginRight(_) => "marginRight",
            MarginBottom(_) => "marginBottom",
            MarginLeft(_) => "marginLeft",
            MarginInlineStart(_) => "marginStart",
            MarginInlineEnd(_) => "marginEnd",
            InsetTop(_) => "top",
            InsetRight(_) => "right",
            InsetBottom(_) => "bottom",
            InsetLeft(_) => "left",
            InsetInlineStart(_) => "start",
            InsetInlineEnd(_) => "end",
            Height(_) => "height",
            MinHeight(_) => "minHeight",
            MaxHeight(_) => "maxHeight",
            _ => return None,
        };
        let css = match self.dimension()? {
            Dimension::Css(css) | Dimension::Length(Length::Css(css)) => css,
            _ => return None,
        };
        let inset = SafeAreaInset::parse(css)?;
        // A height takes the screen's, and an edge takes a side's.
        let is_height = matches!(self, Height(_) | MinHeight(_) | MaxHeight(_));
        ((inset.side == "screen") == is_height).then_some((key, inset))
    }

    /// Whether this writes one edge of the box: padding, margin or offset.
    fn is_box_edge(&self) -> bool {
        use StyleProperty::*;
        matches!(
            self,
            PaddingTop(_)
                | PaddingRight(_)
                | PaddingBottom(_)
                | PaddingLeft(_)
                | PaddingInlineStart(_)
                | PaddingInlineEnd(_)
                | MarginTop(_)
                | MarginRight(_)
                | MarginBottom(_)
                | MarginLeft(_)
                | MarginInlineStart(_)
                | MarginInlineEnd(_)
                | InsetTop(_)
                | InsetRight(_)
                | InsetBottom(_)
                | InsetLeft(_)
                | InsetInlineStart(_)
                | InsetInlineEnd(_)
                | InsetInline(_)
        )
    }

    /// This with a `start` or `end` inset written as the side it is.
    fn with_line_side(&self, rtl: bool) -> Option<StyleProperty> {
        use StyleProperty::*;
        if !self.safe_area()?.1.follows_direction() {
            return None;
        }
        let (start, end) = if rtl {
            ("inset-right)", "inset-left)")
        } else {
            ("inset-left)", "inset-right)")
        };
        let Some(Dimension::Css(css)) = self.dimension() else {
            return None;
        };
        let value = Dimension::Css(
            css.replace("inset-start)", start)
                .replace("inset-end)", end),
        );
        Some(match self {
            PaddingInlineStart(_) => PaddingInlineStart(value),
            PaddingInlineEnd(_) => PaddingInlineEnd(value),
            MarginInlineStart(_) => MarginInlineStart(value),
            MarginInlineEnd(_) => MarginInlineEnd(value),
            InsetInlineStart(_) => InsetInlineStart(value),
            InsetInlineEnd(_) => InsetInlineEnd(value),
            _ => return None,
        })
    }
}

/// A rule's writes as a stylesheet needs them when `ps-safe` or one like it is
/// among them: the rule left-to-right, and what a second one right-to-left has
/// to say. `None` for every other rule.
///
/// The second repeats the edges written after the inset, not the inset alone.
/// `ps-safe pr-4` is 16px on the right in both directions, and a second rule
/// with only the inset would come after `pr-4` and win.
pub fn split_line_insets(
    props: &[StyleProperty],
) -> Option<(Vec<StyleProperty>, Vec<StyleProperty>)> {
    let first = props
        .iter()
        .position(|prop| prop.with_line_side(false).is_some())?;
    let side = |prop: &StyleProperty, rtl| prop.with_line_side(rtl).unwrap_or_else(|| prop.clone());
    Some((
        props.iter().map(|prop| side(prop, false)).collect(),
        props[first..]
            .iter()
            .filter(|prop| prop.is_box_edge())
            .map(|prop| side(prop, true))
            .collect(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_inset_is_read_alone_or_with_one_length() {
        let theme = Theme::default();
        for (css, js) in [
            ("env(safe-area-inset-top)", "i.top"),
            (
                "max(env(safe-area-inset-bottom), 1rem)",
                "Math.max(i.bottom, 16)",
            ),
            (
                "max(12px, env(safe-area-inset-left))",
                "Math.max(i.left, 12)",
            ),
            (
                "calc(env(safe-area-inset-right) + calc(var(--spacing) * 4))",
                "i.right + 16",
            ),
        ] {
            let inset = SafeAreaInset::parse(css).expect(css);
            let from = SafeAreaBindings {
                insets: "i",
                rtl: None,
                viewport: None,
            };
            assert_eq!(inset.js(&from, &theme).as_deref(), Some(js));
        }
    }

    #[test]
    fn a_spacing_step_is_written_as_the_pixels_it_is() {
        let theme = Theme::default();
        assert_eq!(
            resolve_spacing_steps(
                "max(env(safe-area-inset-top), calc(var(--spacing) * 2.5))",
                &theme
            ),
            "max(env(safe-area-inset-top), 10px)"
        );
        for css in ["calc(100% - 2rem)", "calc(var(--spacing) * var(--n))"] {
            assert_eq!(resolve_spacing_steps(css, &theme), css);
        }
    }

    #[test]
    fn what_a_device_cannot_compute_is_not_an_inset() {
        for css in [
            "env(safe-area-inset-top, 20px)",
            "env(keyboard-inset-height)",
            "max(env(safe-area-inset-top), 5vh)",
            "max(env(safe-area-inset-top), 10%)",
            "calc(env(safe-area-inset-top) - 4px)",
            "calc(env(safe-area-inset-top) * 2)",
            "min(env(safe-area-inset-top), 4px)",
            "max(env(safe-area-inset-top), 4px, 8px)",
        ] {
            assert_eq!(SafeAreaInset::parse(css), None, "{css}");
        }
    }
}
