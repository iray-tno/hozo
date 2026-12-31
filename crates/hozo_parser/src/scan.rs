//! Finds Tailwind-class-looking strings anywhere in a source file.
//!
//! This is deliberately *imprecise*, and that's the point. Everywhere else
//! Hozo reads `className` exactly, from the JSX AST -- which is why it can
//! compile those away completely. The cost of that precision is that it
//! can't see a class it never reads, so `className={getDynamic()}` has no
//! CSS behind it (proposal §7's third tier).
//!
//! Scanning is what closes that gap, and it's how Tailwind itself works:
//! its `oxide` crate byte-scans source files for candidate strings rather
//! than understanding the code. A candidate found here isn't known to be
//! used -- `getDynamic()` might never return it -- so this only feeds the
//! fallback path, never the precise one. False positives cost unused CSS
//! rules; a missed candidate costs a silently unstyled element, so the
//! scan errs toward including too much.
//!
//! With one subtraction: ranges the compiler *did* read exactly are
//! skipped. Without that, `className="p-4"` would both compile into a
//! scoped rule and reappear as `.p-4` in the candidate stylesheet -- which
//! would grow with the app's entire static utility surface and give back
//! the bloat precise reading exists to avoid. The subtraction is
//! per-occurrence, not global: the same class written statically in one
//! file and produced dynamically in another is still covered by the
//! second file's scan.

use hozo_ir::{Condition, SourceSpan, StyleProperty};

use crate::tailwind;

/// A candidate class name that resolves to real style properties.
#[derive(Debug, Clone, PartialEq)]
pub struct ScannedUtility {
    /// The class exactly as written, e.g. `hover:bg-blue-500`. Emitted as
    /// the CSS selector so a runtime-produced string matches it.
    pub class_name: String,
    /// Recognized syntax/value facts, NOT permission to emit a normal style.
    pub important: bool,
    /// The condition/properties groups the class produces.
    ///
    /// A list rather than one pair because `container` is six of them --
    /// see `tailwind::expand_class`. Everything else has exactly one.
    pub groups: Vec<(Condition, Vec<StyleProperty>)>,
}

impl ScannedUtility {
    /// The class as one platform sees it, or `None` when it is only for the
    /// other one (`ios:p-4` on the Web).
    pub fn on(mut self, target: hozo_ir::CompileTarget) -> Option<Self> {
        hozo_ir::retain_target_groups(&mut self.groups, target);
        (!self.groups.is_empty()).then_some(self)
    }
}

/// Bytes that can appear inside a Tailwind class, *outside* an arbitrary
/// value. Anything else ends a candidate.
///
/// Byte-wise rather than char-wise so token boundaries are also byte
/// offsets, which is what the consumed-span subtraction compares against.
/// Safe for UTF-8: every class byte is ASCII, so a multi-byte character's
/// continuation bytes always end a token rather than splitting one.
fn is_class_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric()
        || matches!(
            b,
            b'-' | b'_' | b':' | b'/' | b'.' | b'[' | b']' | b'%' | b'!'
        )
}

/// Whether a byte can appear inside `[…]`.
///
/// Everything but whitespace, because an arbitrary value is the one place in
/// a class name where any byte is legal: `data-[hozo-state=checked]:`,
/// `text-[#fff]`, `bg-[url(/a.png)]`, `content-['']`, `[&[data-x=y]]:`. The
/// list above this one has none of `= # ( ) ' " ,` in it, and adding them
/// unconditionally would be much worse than the bug -- a scanner that treats
/// `"` as a class byte turns `className="a b"` into a token that starts with
/// a quote, and loses every class in the project.
///
/// Inside brackets the greed is bounded instead: the value is delimited, so
/// the run ends at the matching `]` or at the first space, and an unbalanced
/// `[` can swallow at most one whitespace-free run -- which then fails to
/// resolve, exactly as it does today.
///
/// This is how Tailwind's own extractor reads them, and #676 is what not
/// doing it cost: no `[data-x="y"]` selector existed anywhere in a 54-story
/// build, so three components' state styling was absent from the output with
/// nothing to say so.
fn is_bracket_byte(b: u8) -> bool {
    !b.is_ascii_whitespace()
}

/// Resolves one class name, or `None` if it isn't a utility Hozo knows.
pub fn resolve_class_name(class_name: &str) -> Option<ScannedUtility> {
    // A template literal's hole is not a class. `console.warn(
    // `[hozo:${code}] ${message}`)` in `@hozo/rn-compat` reads as the
    // arbitrary property `[hozo:${code}]` once the scan keeps a `$` and a
    // brace (#676), and it emits `hozo: ${code}` -- which is not CSS, and
    // lightningcss refuses the whole stylesheet rather than that one rule.
    //
    // Caught in CI and not locally, because a warm `candidates.json` had the
    // old, split tokens: the cache is keyed by mtime, and nothing in
    // `rn-compat` had changed.
    //
    // Narrow on purpose. `$` stays a legal byte -- `[&[href$='.pdf']]:` is a
    // real Tailwind variant -- and an arbitrary property whose value happens
    // to parse as CSS is still admitted, as it was before this. What is
    // refused is the one marker that says "this text is not finished yet".
    if class_name.contains("${") {
        return None;
    }
    // Source scans also see CSS declarations such as `border-bottom:12px`,
    // which is not a Tailwind utility however much it looks like one.
    if tailwind::has_unstripped_variant(class_name) {
        return None;
    }
    let normalized = crate::important::normalized(class_name);
    let groups: Vec<_> = tailwind::expand_class(normalized.as_deref().unwrap_or(class_name))
        .into_iter()
        .filter(|(_, properties)| !properties.is_empty())
        .collect();
    if groups.is_empty() {
        return None;
    }
    Some(ScannedUtility {
        class_name: class_name.to_string(),
        important: normalized.is_some(),
        groups,
    })
}

/// Class names in `source` that resolve to real styles and that the
/// compiler did *not* already read exactly.
///
/// Returns names rather than resolved utilities because that's what the
/// build cache stores: a name is a durable fact about the source, while
/// the properties behind it are derived from Hozo's utility table and
/// would go stale the moment that table changed.
///
/// Deduplicated, in first-appearance order.
/// Whether `source` names any Tailwind utility at all.
///
/// Deliberately *not* `!scan_class_candidates(source).is_empty()`. That
/// function answers a narrower question -- which classes the compiler did
/// not already read -- and a file whose Tailwind usage is entirely static
/// `className="p-4"` answers it with nothing. Most files are that file.
///
/// The distinction matters because the Web integrations decide whether to
/// emit Tailwind's base layer from this: Preflight is what the utilities
/// were authored against, and inferring "no Tailwind here" from an empty
/// candidate set would withhold it from exactly the ordinary project.
///
/// No parse, unlike the scan above: consumed spans are the thing being
/// ignored, so there is nothing to ask the AST.
pub fn source_uses_tailwind(source: &str) -> bool {
    scan_outside(source, &[])
        .iter()
        .any(|name| resolve_class_name(name).is_some())
}

/// Build-time ordering seed, including statically compiled utilities.
/// No AST parse or consumed-span subtraction; false positives describe an
/// extra name, never add rules to the runtime candidate stylesheet. Actual
/// parsed units must still check completeness before emitting.
pub fn scan_tailwind_order_candidates(source: &str) -> Vec<String> {
    scan_outside(source, &[])
}

pub fn scan_class_candidates(source: &str) -> Vec<String> {
    scan_class_candidates_with(source, None)
}

/// The same scan, subtracting only what the compiler will read under the
/// project's `sources` -- the list it lowers primitives from.
///
/// Without the list the subtraction trusted every module: a `<Skeleton>` or
/// `<Button>` imported from `@hozo/ui` -- a component, not the primitive of
/// the same name -- had its `className` subtracted as already compiled,
/// while the compile itself, which has the list, carried it untouched. The
/// class then had CSS from neither path. The scan has to ask the question
/// the compile asks.
pub fn scan_class_candidates_with(source: &str, sources: Option<&[String]>) -> Vec<String> {
    // A source that doesn't parse yields no spans of either kind, so it
    // degrades to a plain scan -- more candidates than necessary, never
    // fewer.
    let parsed = crate::parse_tsx_with(source, sources);
    let mut skip = parsed.consumed_class_spans;
    skip.extend(parsed.non_class_spans);
    scan_outside(source, &skip)
}

fn is_consumed(consumed: &[SourceSpan], start: usize, end: usize) -> bool {
    consumed
        .iter()
        .any(|span| start < span.end as usize && end > span.start as usize)
}

// A bracket at a token boundary followed by a string (possibly through
// nested array openings) is source syntax, not an arbitrary property or
// selector. Brackets inside an existing utility such as content-['x'] are
// deliberately not classified here.
fn quoted_array_content_start(bytes: &[u8], opening: usize) -> Option<usize> {
    let mut next = opening + 1;
    while bytes
        .get(next)
        .is_some_and(|byte| *byte == b'[' || byte.is_ascii_whitespace())
    {
        next += 1;
    }
    bytes
        .get(next)
        .filter(|byte| matches!(**byte, b'\'' | b'"' | b'`'))
        .map(|_| next)
}

/// Whether the `(` at `at` opens v4's variable shorthand: `h-(--panel)`,
/// or `bg-(color:--brand)` with a type hint.
///
/// Narrower than a bracket, which opens an arbitrary value wherever it
/// stands. A parenthesis is ordinary code -- `cx(`, `a-(b)` -- so it opens
/// one only straight after a `-` and before `--` or a hint's letter. What
/// that still admits from code fails to resolve and is dropped, as an
/// unknown bracket is; without it, `h-(--x)` was cut at the `(` and the
/// class never reached the parser that already understood it (#1477).
fn opens_variable_shorthand(bytes: &[u8], at: usize) -> bool {
    bytes[at] == b'('
        && at > 0
        && bytes[at - 1] == b'-'
        && bytes
            .get(at + 1)
            .is_some_and(|next| *next == b'-' || next.is_ascii_lowercase())
}

/// Whether the `*` at `at` is in `*:` or `**:`, the variants that style an
/// element's children, or everything inside it, rather than the element.
///
/// Not a class byte, for the reason `(` is not: a `*` in a source file is
/// mostly multiplication or a glob. It belongs to a name only where a variant
/// can begin -- at the start of a token, or after the `:` of the variant
/// before it -- and only with a `:` of its own behind it.
fn in_inside_variant(bytes: &[u8], at: usize, within_token: bool) -> bool {
    let rest = &bytes[at..];
    (rest.starts_with(b"*:") || rest.starts_with(b"**:"))
        && (!within_token || matches!(bytes[at - 1], b':' | b'*'))
}

/// Whether the `@` at `at` begins a container query variant (`@md:`,
/// `@max-[400px]/main:`) or the `@container` they ask.
///
/// Not a class byte either: inside a run it is an address or a package's
/// version. Without it `@md:p-4` was read as `md:p-4`, another class, so the
/// one that was written had no rule and one nobody wrote did (#3249).
/// `@hozo/core` and `@media` start the same way and resolve to nothing.
fn opens_container_name(bytes: &[u8], at: usize, within_token: bool) -> bool {
    bytes[at] == b'@'
        && (!within_token || bytes[at - 1] == b':')
        && bytes
            .get(at + 1)
            .is_some_and(|next| *next == b'[' || next.is_ascii_alphanumeric())
}

/// Whether `token` is a class if the project names a width in it: `3xl:p-4`,
/// `max-w-page`, `@page:p-4`.
///
/// The scan has no theme and its answers outlive one, so it keeps the name
/// for a backend that has one, as it does `rounded-page`. What the project
/// does not name resolves to nothing there and is dropped.
fn may_name_a_project_width(token: &str) -> bool {
    let named = |name: &str| {
        name.starts_with(|first: char| first.is_ascii_alphanumeric())
            && name
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'))
    };
    let mut rest = token;
    let mut found = false;
    loop {
        rest = tailwind::parse_variant_prefix(rest).1;
        let Some((variant, tail)) = rest.split_once(':') else {
            break;
        };
        let name = match variant.strip_prefix('@') {
            Some(query) => query.split_once('/').map_or(query, |(name, _)| name),
            None => variant,
        };
        let name = name
            .strip_prefix("min-")
            .or_else(|| name.strip_prefix("max-"))
            .unwrap_or(name);
        if !named(name) || crate::tailwind_variants::is_variant(name) {
            return false;
        }
        found = true;
        rest = tail;
    }
    let base = rest.trim_matches('!');
    if resolve_class_name(base).is_some() {
        return found;
    }
    tailwind::CONTAINER_SCALE_FAMILIES
        .iter()
        .chain(&["max-w-screen-"])
        .any(|family| base.strip_prefix(family).is_some_and(named))
}

fn scan_outside(source: &str, consumed: &[SourceSpan]) -> Vec<String> {
    let bytes = source.as_bytes();
    let mut found: Vec<String> = Vec::new();
    let mut start: Option<usize> = None;
    // How deep inside an arbitrary value the scan is. Counted rather than a
    // boolean because a variant can hold another one: `[&[data-x=y]]:p-4` is
    // two levels and ends at the second closing bracket.
    let mut depth: usize = 0;
    // The same for v4's `(--var)` shorthand, `h-(--panel)`, counted apart
    // from brackets because a bracket inside it is just a byte.
    let mut parens: usize = 0;
    let mut array_opening_end = 0;

    for i in 0..=bytes.len() {
        // Skip the whole recognized opening once. Re-peeking at each '['
        // in a deeply nested array would turn the scan quadratic.
        if i < array_opening_end {
            continue;
        }
        let byte = if i < bytes.len() {
            Some(bytes[i])
        } else {
            None
        };
        let inside = depth > 0;
        if !inside && start.is_none() && byte == Some(b'[') {
            if let Some(end) = quoted_array_content_start(bytes, i) {
                array_opening_end = end;
                continue;
            }
        }
        if let Some(b) = byte {
            if parens > 0 && is_bracket_byte(b) {
                if b == b'(' {
                    parens += 1;
                } else if b == b')' {
                    parens -= 1;
                }
                continue;
            }
            if !inside && start.is_some() && opens_variable_shorthand(bytes, i) {
                parens = 1;
                continue;
            }
            if inside && is_bracket_byte(b) {
                if b == b'[' {
                    depth += 1;
                } else if b == b']' {
                    depth -= 1;
                }
                continue;
            }
            if !inside
                && (is_class_byte(b)
                    || in_inside_variant(bytes, i, start.is_some())
                    || opens_container_name(bytes, i, start.is_some()))
            {
                if b == b'[' {
                    depth += 1;
                }
                start.get_or_insert(i);
                continue;
            }
        }
        // A token ends here, so whatever bracket it left open is closed with
        // it: the next run starts outside, rather than inheriting a depth
        // from a line that never balanced.
        depth = 0;
        parens = 0;
        let Some(token_start) = start.take() else {
            continue;
        };
        if is_consumed(consumed, token_start, i) {
            continue;
        }
        let token = &source[token_start..i];
        if found.iter().any(|name| name == token) {
            continue;
        }
        if resolve_class_name(token).is_some() || may_name_a_project_width(token) {
            found.push(token.to_string());
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ordering_seed_keeps_static_classes_without_growing_runtime_candidates() {
        let source = r#"import { View } from '@hozo/core';
            const el = <View className="p-4 hover:p-2" />;"#;
        assert!(scan_class_candidates(source).is_empty());
        assert_eq!(
            scan_tailwind_order_candidates(source),
            vec!["p-4", "hover:p-2"]
        );
    }

    #[test]
    fn ordering_seed_is_lexical_not_a_completeness_or_expression_verdict() {
        assert_eq!(
            scan_tailwind_order_candidates("function ( 'p-4'"),
            vec!["p-4"]
        );
        assert!(scan_tailwind_order_candidates("const c = 'p-' + '4'").is_empty());
    }

    #[test]
    fn a_component_named_like_a_primitive_keeps_its_classes() {
        // `@hozo/ui`'s `Skeleton` is a component, not the primitive: the
        // compile carries it, so its classes need the candidate sheet.
        let source = "import { Skeleton } from '@hozo/ui'
import { View } from '@hozo/core'
export const C = () => <View className=\"p-4\"><Skeleton className=\"h-4 w-48\" /></View>
";
        let sources = ["@hozo/core".to_string()];
        let names = scan_class_candidates_with(source, Some(&sources));
        assert!(names.contains(&"h-4".to_string()), "{names:?}");
        assert!(names.contains(&"w-48".to_string()), "{names:?}");
        // What the compile reads exactly is still left to it.
        assert!(!names.contains(&"p-4".to_string()), "{names:?}");
    }

    #[test]
    fn finds_classes_the_ast_never_sees() {
        // The whole reason this exists: `p-4` here is inside a function
        // body, not a className the parser reads.
        let source = r#"
            function getDynamic() {
              return isWide ? 'p-4' : 'p-8'
            }
        "#;
        let names = scan_class_candidates(source);
        assert!(names.contains(&"p-4".to_string()));
        assert!(names.contains(&"p-8".to_string()));
    }

    #[test]
    fn the_variable_shorthand_is_read_to_its_closing_parenthesis() {
        // #1477. `(` was not a class byte, so `h-(--x)` was cut at it: `h-`
        // resolves to nothing and the rest was never a token. The parser
        // already read the shorthand as `h-[var(--x)]`; nothing gave it one.
        let source = r#"
            const a = 'h-(--x) md:w-(--y) bg-(color:--b) text-(length:--s) h-[var(--z)] p-4'
            const b = cx('p-8', n-(1))
        "#;
        assert_eq!(
            scan_class_candidates(source),
            vec![
                "h-(--x)",
                "md:w-(--y)",
                "bg-(color:--b)",
                "text-(length:--s)",
                "h-[var(--z)]",
                "p-4",
                "p-8"
            ]
        );
    }

    #[test]
    fn a_variant_for_what_is_inside_an_element_is_part_of_the_name() {
        // `*` was not a class byte, so `hover:**:p-2` was cut into `hover:`
        // and `:p-2`, and a class the parser reads had no rule anywhere.
        let source = r#"
            const a = '*:p-1 **:p-2 hover:**:p-3 md:*:hover:p-4 **:[&_a]:p-5'
            const b = 2 * p-6
            const c = x**p-8, glob = 'src/**/p-9'
        "#;
        assert_eq!(
            scan_class_candidates(source),
            vec![
                "*:p-1",
                "**:p-2",
                "hover:**:p-3",
                "md:*:hover:p-4",
                "**:[&_a]:p-5",
                "p-6",
                "p-8"
            ]
        );
    }

    #[test]
    fn an_arbitrary_value_may_contain_the_bytes_an_arbitrary_value_contains() {
        // #676. `=` was not a class byte, so this token was cut in two --
        // `data-[hozo-state` and `checked]:before:bg-red-500` -- and neither
        // half resolves. An unresolved candidate is skipped without a
        // diagnostic, by design, so the cost was three components in
        // `@hozo/ui` whose state styling was absent from the output and
        // nothing anywhere saying so.
        let source = r#"
            const item = 'data-[hozo-state=checked]:before:bg-red-500'
        "#;
        assert_eq!(
            scan_class_candidates(source),
            vec!["data-[hozo-state=checked]:before:bg-red-500"]
        );
    }

    #[test]
    fn quoted_class_arrays_keep_their_first_and_subsequent_candidates() {
        for source in [
            r#"const c = ["p-4","hover:opacity-50"]"#,
            "const c = ['p-4', 'hover:opacity-50']",
            r#"const c = [["p-4"],["hover:opacity-50"]]"#,
            "const c = [ ['p-4'], ['hover:opacity-50'] ]",
            "const c = [`p-4`,`hover:opacity-50`]",
            "const c = [\n'p-4',\n'hover:opacity-50'\n]",
        ] {
            let found = scan_class_candidates(source);
            assert_eq!(
                found,
                vec!["p-4", "hover:opacity-50"],
                "{source}: {found:?}"
            );
        }
    }

    #[test]
    fn quoted_arrays_do_not_change_arbitrary_quotes_or_consumed_span_subtraction() {
        let source = r#"import { View } from '@hozo/core'
            const el = <View className="p-4" />
            const c = ["hover:opacity-50", "content-['x']", `[&[data-x="y"]]:p-8`]
        "#;
        let found = scan_class_candidates(source);
        assert!(!found.contains(&"p-4".to_string()), "{found:?}");
        assert!(found.contains(&"hover:opacity-50".to_string()), "{found:?}");
        assert!(found.contains(&"content-['x']".to_string()), "{found:?}");
        assert!(
            found.contains(&"[&[data-x=\"y\"]]:p-8".to_string()),
            "{found:?}"
        );
        for candidate in [
            "content-['x']",
            "[&[data-x=\"y\"]]:p-8",
            "[font-family:'Arial']",
            "data-[state='busy']:opacity-50",
        ] {
            let found = scan_class_candidates(&format!("const c = `{candidate}`"));
            assert!(
                found.contains(&candidate.to_string()),
                "{candidate}: {found:?}"
            );
        }
    }

    #[test]
    fn deeply_nested_quoted_array_openings_do_not_swallow_the_literal() {
        let source = format!("const c = {}\"p-4\"{}", "[".repeat(512), "]".repeat(512));
        // The byte scan needs no recursion or repeated lookahead for this
        // deep opening, independently of how the AST handles its nesting.
        assert_eq!(scan_class_candidates(&source), vec!["p-4"]);
    }

    #[test]
    fn the_other_bytes_an_arbitrary_value_holds() {
        // A colour, a URL, a generated content string and a nested variant.
        // Every one of these contains a byte the outside-brackets list ends a
        // token on, which is the whole point of counting depth instead of
        // widening that list: `"` and `'` are in here, and a scanner that
        // treated a quote as a class byte outside brackets would turn
        // `className="a b"` into a token beginning with a quote.
        for candidate in [
            "text-[#fff]",
            "bg-[url(/a.png)]",
            "grid-cols-[1fr,2fr]",
            "[&[data-x=y]]:p-4",
        ] {
            let source = format!("const c = '{candidate}'");
            let found = scan_class_candidates(&source);
            assert!(
                found.contains(&candidate.to_string()),
                "{candidate}: {found:?}"
            );
        }
    }

    #[test]
    fn a_variant_hozo_does_not_compile_survives_the_scan_and_resolves_to_nothing() {
        // `aria-[sort=ascending]:` is a spelling Hozo does not implement --
        // `ARIA_VARIANT_STATES` is the boolean states, and `aria-sort` takes
        // four words. The scan now hands the whole token over, and
        // `resolve_class_name` refuses it, which is the right division of
        // labour: the scan decides what a token *is*, not whether it works.
        //
        // What the author gets is a diagnostic rather than silence. See
        // `unsupported_variant_name`, which had to learn the bracket form to
        // say so.
        let found = scan_class_candidates("const c = 'aria-[sort=ascending]:underline'");
        assert!(found.is_empty(), "{found:?}");
    }

    #[test]
    fn a_template_literals_hole_is_not_a_class() {
        // Verbatim from `@hozo/rn-compat`, which is where this broke a CI
        // build the greedier scan had just made possible: `[hozo:${code}]`
        // reads as an arbitrary property and emits `hozo: ${code}`, which is
        // not CSS, and lightningcss refuses the sheet rather than the rule.
        let source = r#"
            console.warn(`[hozo:${code}] ${message}`)
            const c = 'p-4'
        "#;
        assert_eq!(scan_class_candidates(source), vec!["p-4"]);
    }

    #[test]
    fn an_unbalanced_bracket_swallows_one_run_and_no_more() {
        // The bound that makes the greed safe. `[p-4` never closes, so the
        // token runs to the first space and fails to resolve -- and `p-8` on
        // the far side of that space is still found, rather than being eaten
        // by a bracket somebody left open.
        let found = scan_class_candidates("const c = '[p-4 p-8'");
        assert_eq!(found, vec!["p-8"], "{found:?}");
    }

    #[test]
    fn code_that_is_not_a_class_still_resolves_to_nothing() {
        // Subscripts and comparisons are what `=` and `[` mostly are in a
        // source file. None of these is a utility, so none survives
        // `resolve_class_name` -- the scan being greedier costs unresolved
        // candidates, which cost nothing.
        let source = r#"
            const first = rows[index] === 'p-4'
            if (a[i] == b[j]) return
        "#;
        assert_eq!(scan_class_candidates(source), vec!["p-4"]);
    }

    #[test]
    fn prose_in_a_comment_is_not_a_candidate() {
        // A byte scan cannot tell a sentence from a class list, and this
        // sentence is six utilities: `block`, `table`, `visible`,
        // `border`, `grid`, `hidden`. Tailwind's own scanner extracts all
        // six from exactly this text -- it scans `.rs` and `.erb` too, so
        // it cannot afford to parse. Hozo already parses the file.
        let source = r#"
            // The block layout puts the table behind a visible border, and
            // the grid stays hidden until it scrolls.
            const c = 'p-4'
        "#;
        assert_eq!(scan_class_candidates(source), vec!["p-4"]);
    }

    #[test]
    fn a_string_literal_is_still_read() {
        // The line this draws. An app's copy lives in string literals, and
        // so does every dynamically composed class name -- which is what
        // the scan is for. `visible` here is prose and survives, and that
        // is the correct trade: a missed candidate is a silently unstyled
        // element, an extra one is a rule nobody matches.
        let found = scan_class_candidates("const label = 'the table is visible'");
        assert!(found.contains(&"table".to_string()), "{found:?}");
    }

    #[test]
    fn a_string_literal_child_is_text_in_the_other_spelling() {
        // What every MDX compiler emits. `@mdx-js/mdx` with `jsx: true`
        // writes a paragraph as `<p>{"..."}</p>` rather than as bare JSX
        // text, so subtracting `JSXText` alone left a documentation page
        // contributing eight candidates -- `block border grid hidden
        // inline isolate table visible` -- from two sentences.
        let source = r#"
            const el = <p>{"The block layout puts the table behind a visible border."}</p>
        "#;
        let found = scan_class_candidates(source);
        assert!(found.is_empty(), "unexpected: {found:?}");
    }

    #[test]
    fn a_string_literal_attribute_is_not_text() {
        // The line that makes the rule above safe. An attribute value is a
        // different node from a child -- `JSXAttributeValue`, never
        // `JSXChild` -- and `div` is not lowered, so nothing else covers
        // this class either.
        let found = scan_class_candidates(r#"const el = <div className={"p-4"} />"#);
        assert_eq!(found, vec!["p-4"]);
    }

    #[test]
    fn an_expression_child_is_still_read() {
        // Only a literal standing alone as a child is text. A call is a
        // call, and its arguments are exactly the dynamically composed
        // class names the scan exists to catch.
        let found = scan_class_candidates(r#"const el = <div>{cx('p-4')}</div>"#);
        assert_eq!(found, vec!["p-4"]);
    }

    #[test]
    fn jsx_text_is_the_page_not_a_class_list() {
        // `<div>` rather than a Hozo primitive on purpose: the prose the
        // scan must not read is mostly in elements Hozo never lowers, and
        // in MDX it is nearly all of them.
        //
        // `p-4` stays, and has to: Hozo does not lower a `div`, so that
        // class never compiled into a scoped rule and the candidate sheet
        // is the only thing that can style it. Only the sentence goes.
        let source = r#"
            const el = <div className="p-4">A visible table, block by block.</div>
        "#;
        assert_eq!(scan_class_candidates(source), vec!["p-4"]);
    }

    #[test]
    fn a_file_that_does_not_parse_still_scans() {
        // No spans of either kind, so it degrades to a plain byte scan.
        // More candidates than necessary, never fewer.
        let found = scan_class_candidates("function ( { { 'p-4'");
        assert!(found.contains(&"p-4".to_string()), "{found:?}");
    }

    #[test]
    fn keeps_variant_prefixes_intact() {
        let found = scan_class_candidates("const c = 'hover:bg-blue-500'");
        assert_eq!(found, vec!["hover:bg-blue-500"]);
        assert_eq!(
            resolve_class_name("hover:bg-blue-500").unwrap().groups[0].0,
            Condition::Hover
        );
    }

    #[test]
    fn ignores_tokens_that_are_not_utilities() {
        // Ordinary identifiers and paths shouldn't produce rules.
        let found = scan_class_candidates("import { useState } from 'react'");
        assert!(found.is_empty(), "unexpected: {found:?}");
    }

    #[test]
    fn ignores_css_property_names_ending_in_a_colon() {
        let found = scan_class_candidates(".card{border-bottom:12px solid;background:red}");
        assert!(found.is_empty(), "unexpected: {found:?}");
        assert!(resolve_class_name("border-bottom:").is_none());
        assert!(resolve_class_name("border-bottom:12px").is_none());
        assert!(resolve_class_name("hover:bg-[color:red]").is_some());
    }

    #[test]
    fn reads_a_container_query_with_its_at_sign() {
        for name in [
            "@container",
            "@container/main",
            "@md:p-4",
            "@max-md/main:p-4",
            "@[400px]:p-4",
            "@min-[400px]:p-4",
            "hover:@md:p-4",
            "@md:hover:p-4",
        ] {
            // Alone: the class without its `@` is a different one.
            assert_eq!(
                scan_class_candidates(&format!("const c = cn('m-1 {name}')")),
                ["m-1", name]
            );
        }
    }

    #[test]
    fn an_at_sign_elsewhere_is_not_a_class() {
        let found = scan_class_candidates(
            "import '@hozo/core'; const css = `@media print {}`; const to = 'me@flex-1.dev'
@Component({}) class A {}",
        );
        assert!(found.is_empty(), "{found:?}");
    }

    #[test]
    fn deduplicates() {
        let found = scan_class_candidates("const a = 'p-4', b = 'p-4', c = 'p-4'");
        assert_eq!(found, vec!["p-4"]);
    }

    #[test]
    fn skips_classes_the_compiler_already_compiled_away() {
        // The whole point of reading `className` precisely: `p-4` becomes
        // a scoped rule, so shipping `.p-4` as well would put the app's
        // entire static utility surface back into the bundle.
        let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="p-4 text-xl" />
        "#;
        assert!(
            scan_class_candidates(source).is_empty(),
            "{:?}",
            scan_class_candidates(source)
        );
    }

    #[test]
    fn stylex_values_are_not_mistaken_for_tailwind_candidates() {
        let source = r#"
            import * as stylex from '@stylexjs/stylex'
            const styles = stylex.create({ root: { display: 'flex', color: 'red' } })
        "#;
        assert!(
            scan_class_candidates(source).is_empty(),
            "{:?}",
            scan_class_candidates(source)
        );
    }

    #[test]
    fn keeps_the_unreadable_half_of_a_mixed_class_name() {
        // `p-4` compiled away; `bg-blue-500` only exists as a call's
        // return value, so it still needs a rule under its own name.
        let source = r#"
            import { View } from '@hozo/core'
            import { cn } from 'clsx'
            function accent() { return 'bg-blue-500' }
            const el = <View className={cn('p-4', accent())} />
        "#;
        assert_eq!(scan_class_candidates(source), vec!["bg-blue-500"]);
    }

    #[test]
    fn a_class_compiled_away_here_is_still_found_where_it_is_dynamic() {
        // The subtraction is per-occurrence. Writing `p-4` statically in
        // one place must not hide the copy another module produces.
        let source = r#"
            import { View } from '@hozo/core'
            function pick() { return 'p-4' }
            const a = <View className="p-4" />
            const b = <View className={pick()} />
        "#;
        assert_eq!(scan_class_candidates(source), vec!["p-4"]);
    }

    #[test]
    fn a_file_can_use_tailwind_and_contribute_no_candidates() {
        // The two questions the base layer forced apart. `p-4` here is a
        // static attribute the compiler reads exactly, so it is not a
        // candidate -- and a project made entirely of files like this one
        // still needs Preflight, which is what the utilities assume.
        let source = r#"export const App = () => <View className="p-4" />;"#;
        assert!(scan_class_candidates(source).is_empty());
        assert!(source_uses_tailwind(source));
    }

    #[test]
    fn a_file_with_no_utility_anywhere_uses_no_tailwind() {
        let source = r#"export const App = () => <View style={{ padding: 16 }} />;"#;
        assert!(!source_uses_tailwind(source));
    }
}

#[cfg(test)]
mod project_width_tests {
    use super::scan_class_candidates;

    #[test]
    fn keeps_a_name_only_the_project_can_resolve() {
        let source =
            "const c = cn('3xl:p-4 hover:max-3xl:p-2 max-w-page @page/main:p-1 max-w-screen-3xl')";
        assert_eq!(
            scan_class_candidates(source),
            [
                "3xl:p-4",
                "hover:max-3xl:p-2",
                "max-w-page",
                "@page/main:p-1",
                "max-w-screen-3xl"
            ]
        );
        // Nothing here is a class whatever a project names.
        for source in [
            "const c = '3xl:my-card'",
            "const c = 'https://hozo.dev/p-4'",
            "import x from '@hozo/core'",
        ] {
            assert!(scan_class_candidates(source).is_empty(), "{source}");
        }
    }

    #[test]
    fn does_not_say_a_file_uses_tailwind_for_one() {
        assert!(!super::source_uses_tailwind("const c = 'max-w-page'"));
    }
}
