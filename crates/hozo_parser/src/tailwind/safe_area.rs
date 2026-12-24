//! `p-safe`, `pt-safe-or-4` and `bottom-safe-offset-2`: the space a notch, a
//! home indicator and a status bar take, by the name NativeWind and the
//! `tailwindcss-safe-area` plugin give it. Tailwind has no name for it.

use hozo_ir::{Dimension, StyleProperty};

/// The class's writes, or `None` for any other class.
///
/// `ps-safe` is the inset on whichever side the line starts. `env()` has no
/// word for that, so it is held as one it does not have and each backend
/// writes the real side; see `SafeAreaInset`.
pub(super) fn expand_safe_area(token: &str) -> Option<Vec<StyleProperty>> {
    use StyleProperty::*;
    // Every class passes through here, and almost none are these.
    if !token.contains("safe") {
        return None;
    }
    let (family, rest) = token.split_once("-safe")?;
    let css: Box<dyn Fn(&str) -> String> = if rest.is_empty() {
        Box::new(|side| format!("env(safe-area-inset-{side})"))
    } else if let Some(value) = rest.strip_prefix("-or-") {
        let length = length(value)?;
        Box::new(move |side| format!("max(env(safe-area-inset-{side}), {length})"))
    } else {
        let length = length(rest.strip_prefix("-offset-")?)?;
        Box::new(move |side| format!("calc(env(safe-area-inset-{side}) + {length})"))
    };
    let top = || Dimension::Css(css("top"));
    let right = || Dimension::Css(css("right"));
    let bottom = || Dimension::Css(css("bottom"));
    let left = || Dimension::Css(css("left"));
    let start = || Dimension::Css(css("start"));
    let end = || Dimension::Css(css("end"));
    let screen = || Dimension::Css(hozo_ir::SAFE_SCREEN_HEIGHT.to_string());
    Some(match family {
        "p" => vec![
            PaddingTop(top()),
            PaddingRight(right()),
            PaddingBottom(bottom()),
            PaddingLeft(left()),
        ],
        "px" => vec![PaddingRight(right()), PaddingLeft(left())],
        "py" => vec![PaddingTop(top()), PaddingBottom(bottom())],
        "pt" => vec![PaddingTop(top())],
        "pr" => vec![PaddingRight(right())],
        "pb" => vec![PaddingBottom(bottom())],
        "pl" => vec![PaddingLeft(left())],
        "ps" => vec![PaddingInlineStart(start())],
        "pe" => vec![PaddingInlineEnd(end())],
        "m" => vec![
            MarginTop(top()),
            MarginRight(right()),
            MarginBottom(bottom()),
            MarginLeft(left()),
        ],
        "mx" => vec![MarginRight(right()), MarginLeft(left())],
        "my" => vec![MarginTop(top()), MarginBottom(bottom())],
        "mt" => vec![MarginTop(top())],
        "mr" => vec![MarginRight(right())],
        "mb" => vec![MarginBottom(bottom())],
        "ml" => vec![MarginLeft(left())],
        "ms" => vec![MarginInlineStart(start())],
        "me" => vec![MarginInlineEnd(end())],
        "inset" => vec![
            InsetTop(top()),
            InsetRight(right()),
            InsetBottom(bottom()),
            InsetLeft(left()),
        ],
        "inset-x" => vec![InsetRight(right()), InsetLeft(left())],
        "inset-y" => vec![InsetTop(top()), InsetBottom(bottom())],
        "top" => vec![InsetTop(top())],
        "right" => vec![InsetRight(right())],
        "bottom" => vec![InsetBottom(bottom())],
        "left" => vec![InsetLeft(left())],
        "start" => vec![InsetInlineStart(start())],
        "end" => vec![InsetInlineEnd(end())],
        "h-screen" if rest.is_empty() => vec![Height(screen())],
        "min-h-screen" if rest.is_empty() => vec![MinHeight(screen())],
        "max-h-screen" if rest.is_empty() => vec![MaxHeight(screen())],
        _ => return None,
    })
}

/// `4`, `2.5`, `px` or `[12px]`, as the CSS `p-4` and `p-[12px]` hold.
fn length(value: &str) -> Option<String> {
    if value == "px" {
        return Some("1px".to_string());
    }
    if let Some(arbitrary) = value.strip_prefix('[').and_then(|v| v.strip_suffix(']')) {
        // One length. Arithmetic belongs in `pt-[max(...)]`, which says it all.
        return (arbitrary.starts_with(|c: char| c.is_ascii_digit() || c == '.')
            && !arbitrary.contains(['_', '(', ',']))
        .then(|| arbitrary.to_string());
    }
    let steps: f64 = value.parse().ok()?;
    // Tailwind's own steps: quarters, and never negative.
    (steps >= 0.0 && (steps * 4.0).fract() == 0.0)
        .then(|| format!("calc(var(--spacing) * {steps})"))
}

#[cfg(test)]
mod tests {
    use super::super::expand_utility;

    #[test]
    fn only_a_length_joins_an_inset() {
        for class in [
            "pt-safe",
            "pt-safe-or-4",
            "pt-safe-offset-px",
            "m-safe-or-[12px]",
        ] {
            assert!(!expand_utility(class).1.is_empty(), "{class}");
        }
        for class in [
            "pt-safe-or-",
            "pt-safe-or-foo",
            "pt-safe-or-0.3",
            "pt-safe-offset--4",
            "pt-safe-or-[calc(1rem_+_2px)]",
            "h-screen-safe-or-4",
            "gap-safe",
            "-mt-safe",
        ] {
            assert!(expand_utility(class).1.is_empty(), "{class}");
        }
        // Tailwind's own word: aligned, but never off the edge.
        assert_eq!(expand_utility("justify-center-safe").1.len(), 1);
    }
}
