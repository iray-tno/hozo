//! Compiled styles and a caller's spread, composed instead of replaced (#1054).
//!
//! The renderer emits what it compiled from a class (`style`, a pattern's
//! `optionStyle`) before everything it re-emits from source, so JSX's
//! last-wins resolution let a spread's `style` replace the compiled one
//! outright. A wrapper written the ordinary way --
//!
//! ```tsx
//! function UiListbox({ className, ...rest }) {
//!   return <Listbox {...rest} className={cx(box, className)} />
//! }
//! ```
//!
//! -- lost every class the moment a caller passed `style`. The owner itself
//! composes class styles first and the caller's style after, so that is the
//! order to keep.
//!
//! The composition has to happen at run time: what a spread carries is not
//! known here. So a style attribute a spread might carry is held back, and
//! the spreads, with any props between them, go through `hozoSpreadStyles`
//! in their source order. It reads each spread once, exactly as the spread
//! itself would, and never goes back to `rest.style` -- a getter runs once.
//! An element with no spread, or whose spreads provably leave the key out
//! (`({ style, ...rest })`), is emitted as before: nothing is held back and
//! no helper is imported.

use crate::source_evidence::Rendered;
use hozo_ir::PassthroughProp;

/// Whether an attribute the renderer emits carries a style. `style`, and
/// the slot and pattern props named after it (`optionStyle`,
/// `contentContainerStyle`). A class prop handed on for the owner to
/// resolve is not one: it is not a style to compose. Nor is a pattern's
/// private `hozo…Style` callback: it is generated-code ABI that no caller
/// writes, so no spread carries it, and it stays a plain attribute.
fn is_style_attribute(name: &str) -> bool {
    !name.starts_with("hozo") && (name == "style" || name.ends_with("Style"))
}

/// Style attributes held back because a spread might carry them.
pub(crate) struct HeldStyles<'a> {
    /// `spread_excludes` of each spread on the element.
    spreads: Vec<&'a [String]>,
    pub(crate) held: Vec<(String, String)>,
}

impl<'a> HeldStyles<'a> {
    pub(crate) fn new(passthrough: &'a [PassthroughProp]) -> Self {
        HeldStyles {
            spreads: passthrough
                .iter()
                .filter(|prop| prop.is_spread)
                .map(|prop| prop.spread_excludes.as_slice())
                .collect(),
            held: Vec::new(),
        }
    }

    /// Emits ` name={value}`, or holds it back when a spread could carry
    /// `name`. `attribute` is the text the renderer would have pushed.
    pub(crate) fn emit(&mut self, props_text: &mut String, attribute: &str) {
        match split_attribute(attribute) {
            Some((name, value))
                if is_style_attribute(name)
                    && self
                        .spreads
                        .iter()
                        .any(|excludes| !excludes.iter().any(|key| key == name)) =>
            {
                self.held.push((name.to_string(), value.to_string()));
            }
            _ => props_text.push_str(attribute),
        }
    }
}

/// ` name={value}` as the renderer writes it.
fn split_attribute(attribute: &str) -> Option<(&str, &str)> {
    let (name, value) = attribute.trim_start().split_once("={")?;
    let value = value.strip_suffix('}')?;
    (!name.is_empty() && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_'))
        .then_some((name, value))
}

/// `{...expr}` to `expr`, past any comment written before the dots.
pub(crate) fn spread_expression(raw: &str) -> Option<&str> {
    let mut inside = raw.trim().strip_prefix('{')?.strip_suffix('}')?.trim();
    loop {
        inside = if let Some(comment) = inside.strip_prefix("/*") {
            comment.split_once("*/")?.1
        } else if let Some(comment) = inside.strip_prefix("//") {
            comment.split_once('\n')?.1
        } else {
            return inside.strip_prefix("...").map(str::trim);
        }
        .trim_start();
    }
}

pub(crate) fn spread_argument(raw: &Rendered) -> Option<Rendered> {
    let expression = spread_expression(&raw.text)?;
    let start = expression.as_ptr() as usize - raw.text.as_ptr() as usize;
    let mut text = expression.to_string();
    // More is written after it on the line, which a comment would take in.
    if expression
        .lines()
        .last()
        .is_some_and(|line| line.contains("//"))
    {
        text.push('\n');
    }
    Some(raw.project(text, start..start + expression.len(), 0))
}

/// A non-spread attribute between two spreads, as a one-entry object, so
/// it keeps its place among them. `None` for a shape this does not take
/// apart (an entity in a string, a value that is an element); the caller
/// then falls back to emitting the styles as before.
pub(crate) fn attribute_object(raw: &Rendered) -> Option<Rendered> {
    let trimmed = raw.text.trim();
    let Some((name, value)) = trimmed.split_once('=') else {
        return Some(Rendered {
            text: format!("{{ {}: true }}", quote(trimmed)),
            copies: raw.copies.as_ref().map(|_| Vec::new()),
        });
    };
    let value = value.trim();
    let (value, text, suffix) =
        if let Some(inner) = value.strip_prefix('{').and_then(|v| v.strip_suffix('}')) {
            let value = inner.trim();
            (value, format!("{{ {}: ({value}) }}", quote(name.trim())), 3)
        } else if (value.starts_with('"') && value.ends_with('"'))
            || (value.starts_with('\'') && value.ends_with('\''))
        {
            // A JSX string is not a JS string: it has entities and no escapes.
            // The plain ones mean the same either way.
            if value.len() < 2 || value[1..value.len() - 1].contains(['&', '\\', '\n']) {
                return None;
            }
            (value, format!("{{ {}: {value} }}", quote(name.trim())), 2)
        } else {
            return None;
        };
    // `value` is a borrowed range selected by this existing prop conversion.
    // Parentheses/object keys add syntax, not a lexical binder or a new read.
    let start = value.as_ptr() as usize - raw.text.as_ptr() as usize;
    let offset = text.len() - value.len() - suffix;
    Some(raw.project(text, start..start + value.len(), offset))
}

fn quote(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\\\""))
}

/// ` {...hozoSpreadStyles({ style: … }, ["style"], a, { "x": 1 }, b)}`.
/// `last` lists the keys whose held value already ends with a style the
/// author wrote after every spread: in source that one wins, so a spread's
/// copy of the key is dropped rather than composed.
pub(crate) fn helper_call(
    held: &[(String, String)],
    last: &[String],
    args: Vec<Rendered>,
    helper: &str,
    evidence: bool,
) -> Rendered {
    let styles = held
        .iter()
        .map(|(name, value)| format!("{name}: {value}"))
        .collect::<Vec<_>>()
        .join(", ");
    let last = last
        .iter()
        .map(|name| quote(name))
        .collect::<Vec<_>>()
        .join(", ");
    let mut arguments = Rendered::new(evidence);
    arguments.text.reserve(
        args.iter().map(|arg| arg.text.len()).sum::<usize>() + args.len().saturating_sub(1) * 2,
    );
    for (index, arg) in args.into_iter().enumerate() {
        if index > 0 {
            arguments.text.push_str(", ");
        }
        arguments.append(arg);
    }
    let text = format!(
        " {{...{helper}({{ {styles} }}, [{last}], {})}}",
        arguments.text
    );
    arguments.wrap(text, 2)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn object(raw: &str) -> Option<String> {
        attribute_object(&Rendered {
            text: raw.to_string(),
            copies: None,
        })
        .map(|value| value.text)
    }

    #[test]
    fn only_style_attributes_split() {
        assert_eq!(
            split_attribute(" style={[hozoStyles.hozo0, s]}"),
            Some(("style", "[hozoStyles.hozo0, s]"))
        );
        assert_eq!(
            split_attribute(" optionStyle={hozoStyles.hozo1}"),
            Some(("optionStyle", "hozoStyles.hozo1"))
        );
        assert_eq!(split_attribute(" style=\"x\""), None);
        assert!(!is_style_attribute("className"));
        assert!(!is_style_attribute("hozoOptionStyle"));
    }

    #[test]
    fn attributes_between_spreads_keep_their_meaning_or_refuse() {
        assert_eq!(
            object("disabled").as_deref(),
            Some("{ \"disabled\": true }")
        );
        assert_eq!(
            object("aria-label=\"Go\"").as_deref(),
            Some("{ \"aria-label\": \"Go\" }")
        );
        assert_eq!(
            object("onPress={() => go({ a: 1 })}").as_deref(),
            Some("{ \"onPress\": (() => go({ a: 1 })) }")
        );
        assert_eq!(object("title=\"a &amp; b\""), None);
        assert_eq!(object("icon=<X />"), None);
    }

    #[test]
    fn spread_text_is_unwrapped() {
        assert_eq!(spread_expression("{...rest}"), Some("rest"));
        assert_eq!(spread_expression("{ ...props.a }"), Some("props.a"));
        assert_eq!(spread_expression("style={s}"), None);
        assert_eq!(spread_expression("{/* a */ ...rest}"), Some("rest"));
        assert_eq!(
            spread_expression("{\n// a\n/* b */\n...rest}"),
            Some("rest")
        );
    }
}
