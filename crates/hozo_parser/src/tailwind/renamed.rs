//! Names Tailwind 4 still compiles but no longer lists.
//!
//! The keyword and order tables are generated from the class list Tailwind
//! offers for completion. Tailwind kept some of version 3's names working and
//! took them off that list, so the tables never had them: `flex-grow` was
//! read as nothing, and a class that is read as nothing is dropped on React
//! Native without a word. An app that came from version 3 is full of them.
//!
//! `max-w-screen-*` is hidden in the same way and has no listed name to be
//! read as; `utility.rs` reads it.

use std::borrow::Cow;

/// The name Tailwind lists for the same declaration, or the token itself.
///
/// `decoration-slice` has to be caught before the colours: everything after
/// `decoration-` that is not a style or a width is read as a colour's name.
pub(super) fn listed_name(token: &str) -> Cow<'_, str> {
    let listed = match token {
        "break-words" => "wrap-break-word",
        "overflow-ellipsis" => "text-ellipsis",
        "decoration-clone" => "box-decoration-clone",
        "decoration-slice" => "box-decoration-slice",
        "bg-left-top" => "bg-top-left",
        "bg-right-top" => "bg-top-right",
        "bg-left-bottom" => "bg-bottom-left",
        "bg-right-bottom" => "bg-bottom-right",
        "object-left-top" => "object-top-left",
        "object-right-top" => "object-top-right",
        "object-left-bottom" => "object-bottom-left",
        "object-right-bottom" => "object-bottom-right",
        _ => {
            return match token.strip_prefix("flex-") {
                Some(rest)
                    if ["grow", "shrink"].iter().any(|name| {
                        rest.strip_prefix(name)
                            .is_some_and(|value| value.is_empty() || value.starts_with('-'))
                    }) =>
                {
                    Cow::Borrowed(rest)
                }
                _ => Cow::Borrowed(token),
            }
        }
    };
    Cow::Borrowed(listed)
}

#[cfg(test)]
mod tests {
    use crate::tailwind::expand_class;

    #[test]
    fn a_hidden_name_is_read_as_the_listed_one() {
        for (hidden, listed) in [
            ("break-words", "wrap-break-word"),
            ("overflow-ellipsis", "text-ellipsis"),
            ("decoration-clone", "box-decoration-clone"),
            ("decoration-slice", "box-decoration-slice"),
            ("bg-left-top", "bg-top-left"),
            ("bg-right-top", "bg-top-right"),
            ("bg-left-bottom", "bg-bottom-left"),
            ("bg-right-bottom", "bg-bottom-right"),
            ("object-left-top", "object-top-left"),
            ("object-right-top", "object-top-right"),
            ("object-left-bottom", "object-bottom-left"),
            ("object-right-bottom", "object-bottom-right"),
            ("flex-grow", "grow"),
            ("flex-grow-0", "grow-0"),
            ("flex-grow-3", "grow-3"),
            ("flex-grow-[2]", "grow-[2]"),
            ("flex-shrink", "shrink"),
            ("flex-shrink-0", "shrink-0"),
            ("hover:flex-shrink-0", "hover:shrink-0"),
        ] {
            let read = expand_class(hidden);
            assert!(
                read.iter().any(|(_, writes)| !writes.is_empty()),
                "{hidden}"
            );
            assert_eq!(read, expand_class(listed), "{hidden}");
        }
    }

    #[test]
    fn a_whole_number_or_a_ratio_is_read_whatever_it_is() {
        use hozo_ir::StyleProperty::{AspectRatio, FlexGrow, FlexShrink};
        for (token, write) in [
            ("grow-3", FlexGrow(3.0)),
            ("shrink-2", FlexShrink(2.0)),
            ("aspect-4/3", AspectRatio("4 / 3".into())),
        ] {
            assert_eq!(expand_class(token)[0].1, [write], "{token}");
        }
        for token in [
            "grow-1.5",
            "shrink--1",
            "aspect-4",
            "aspect-4/",
            "aspect-1.5/1",
        ] {
            assert!(expand_class(token)[0].1.is_empty(), "{token}");
        }
    }

    #[test]
    fn a_screen_width_keeps_the_breakpoints_name() {
        use hozo_ir::{Breakpoint, Dimension, Length, StyleProperty::MaxWidth};
        for (token, breakpoint) in [
            ("max-w-screen-sm", Breakpoint::Sm),
            ("max-w-screen-2xl", Breakpoint::Xl2),
        ] {
            let write = MaxWidth(Dimension::Length(Length::Screen(breakpoint)));
            assert_eq!(expand_class(token)[0].1, [write], "{token}");
        }
        assert!(expand_class("max-w-screen-3xl")[0].1.is_empty());
    }

    #[test]
    fn a_name_that_only_starts_like_one_is_left_alone() {
        for token in ["flex-grown", "flex-shrinking-2", "break-wordsy"] {
            assert!(
                expand_class(token)
                    .iter()
                    .all(|(_, writes)| writes.is_empty()),
                "{token}"
            );
        }
    }
}
