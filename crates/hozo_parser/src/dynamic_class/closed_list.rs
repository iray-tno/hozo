//! A class expression that compiles without the module around it.
//!
//! `cx(own, className)` on a built component reaches the compiler with half
//! of it known. What a primitive does there, compile the first half and carry
//! the second (decision 009), needs an element whose shape the compiler knows,
//! and that element is in another file. So the list is compiled on a stand-in
//! for it, and the result put back where the list was written.
//!
//! On React Native the element orders the list itself, where it resolves it.
//! It lacks only where the caller's half begins, which a `CallerMark` adds.

use super::*;

/// What a closed list calls the class joiner: its module imports `cx` by this
/// name, whatever the author's called it.
pub const CLOSED_LIST_JOIN: &str = "__hozoCx";

/// The name before a caller's classes in a string `@hozo/engine` resolves
/// (`class-resolver.ts`).
const CALLER: &str = "hozo-caller";

/// A class expression the compiler reads in part.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClosedList {
    pub source: String,
    /// None where some of the component's comes after some of the caller's.
    pub caller: Option<CallerMark>,
}

/// What to write in the author's expression, and where, to tell that what
/// follows is the caller's.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CallerMark {
    pub at: u32,
    pub text: String,
}

impl CallerMark {
    fn in_text(at: u32) -> Self {
        let text = format!("{CALLER} ");
        Self { at, text }
    }

    fn before_argument(at: u32) -> Self {
        let text = format!("'{CALLER}', ");
        Self { at, text }
    }
}

/// `expression` with its module constants written in place and its joiners
/// renamed, when the compiler reads one part of it and must carry another.
///
/// Conditions and carried parts stay as written. They are evaluated where the
/// list stood, so their names still mean what they did.
pub(crate) fn closed_list(
    expression: &JSXExpression,
    source: &str,
    joiners: &Joiners,
) -> Option<ClosedList> {
    if source.contains(CLOSED_LIST_JOIN) {
        return None;
    }
    if let Some(Appended { own, caller, at }) = appended(expression, joiners) {
        return compiles(&own).then(|| ClosedList {
            source: format!("{CLOSED_LIST_JOIN}({own:?}, {caller})"),
            caller: Some(CallerMark::in_text(at)),
        });
    }
    let decomposed = decompose_class_pieces(expression, joiners)?;
    if decomposed.declarations.is_empty() || decomposed.fallback.is_empty() {
        return None;
    }
    let carried = |span: Span| {
        decomposed
            .fallback
            .iter()
            .any(|part| part.0.start <= span.start && span.end <= part.0.end)
    };
    let mut pieces = Pieces::default();
    pieces.read(classify_jsx_expression(expression), joiners);
    // A string holding a class Hozo cannot compile is carried whole, beside
    // the rules of those it can. They would then weigh what a caller's do.
    if pieces.strings.iter().any(|span| carried(*span)) {
        return None;
    }
    let whole = expression.span();
    let mut out = String::new();
    let mut cursor = whole.start as usize;
    for (span, text) in &pieces.replacements {
        // A joiner inside a carried part is called where the author's is.
        if carried(*span) {
            continue;
        }
        out.push_str(&source[cursor..span.start as usize]);
        out.push_str(text);
        cursor = span.end as usize;
    }
    out.push_str(&source[cursor..whole.end as usize]);
    // Nothing inside a part is both halves': it is carried whole or not at all.
    let first = decomposed.fallback.iter().map(|part| part.0.start).min()?;
    let last = pieces.strings.iter().all(|span| {
        span.start < first
            || source[span.start as usize..span.end as usize]
                .trim()
                .is_empty()
    });
    let mark = pieces.parts.into_iter().find(|(start, _)| *start == first);
    Some(ClosedList {
        source: out,
        caller: mark.filter(|_| last).map(|(_, mark)| mark),
    })
}

/// The class strings of a list, what is written otherwise in a closed one, and
/// where each part starts with how to mark it, in source order.
#[derive(Default)]
struct Pieces {
    strings: Vec<Span>,
    replacements: Vec<(Span, String)>,
    parts: Vec<(u32, CallerMark)>,
}

impl Pieces {
    fn read(&mut self, target: Target, joiners: &Joiners) {
        match target {
            Target::StringLiteral(literal) => self.strings.push(literal.span),
            Target::Identifier(span) => {
                if let Some((value, _)) = joiners.constants.get(&span.start) {
                    self.strings.push(span);
                    self.replacements.push((span, format!("{value:?}")));
                }
            }
            Target::Logical(logical) => self.read(classify_expression(&logical.right), joiners),
            Target::Conditional(conditional) => {
                self.read(classify_expression(&conditional.consequent), joiners);
                self.read(classify_expression(&conditional.alternate), joiners);
            }
            Target::Template(template) => {
                self.strings
                    .extend(template.quasis.iter().map(|quasi| quasi.span));
                for (text, expression) in template.quasis.iter().zip(&template.expressions) {
                    let mark = CallerMark::in_text(text.span.end);
                    self.parts.push((expression.span().start, mark));
                    self.read(classify_expression(expression), joiners);
                }
            }
            Target::Call(call)
                if is_recognized_cx_call(&call.callee, joiners) == Some(HelperKind::Join) =>
            {
                self.replacements
                    .push((call.callee.span(), CLOSED_LIST_JOIN.to_string()));
                for argument in &call.arguments {
                    let start = argument.span().start;
                    self.parts.push((start, CallerMark::before_argument(start)));
                    self.read(classify_argument(argument), joiners);
                }
            }
            Target::Call(_) | Target::Spread(_) | Target::Other(_) => {}
        }
    }
}

struct Appended {
    own: String,
    caller: String,
    /// Where the text before the caller's class ends.
    at: u32,
}

/// The two halves of ``className ? `${own} ${className}` : own``, which is how
/// `cx(own, className)` is written without a helper. As a condition it would
/// hold the component's list twice, and a condition carries a list that has a
/// `hover:` in it.
fn appended(expression: &JSXExpression, joiners: &Joiners) -> Option<Appended> {
    let JSXExpression::ConditionalExpression(conditional) = expression else {
        return None;
    };
    let (Expression::Identifier(test), Expression::TemplateLiteral(with)) =
        (&conditional.test, &conditional.consequent)
    else {
        return None;
    };
    let (Expression::Identifier(caller), own) = with.expressions.split_last()? else {
        return None;
    };
    let (after, before) = with.quasis.split_last()?;
    let last = before.last()?;
    let apart = last.value.cooked.as_ref()?;
    if caller.name != test.name
        || joiners.constants.contains_key(&caller.span.start)
        || !after.value.raw.trim().is_empty()
        || !apart.ends_with(char::is_whitespace)
    {
        return None;
    }
    let mut own_with = String::new();
    for (index, quasi) in before.iter().enumerate() {
        own_with.push_str(quasi.value.cooked.as_ref()?);
        if let Some(part) = own.get(index) {
            own_with.push_str(&string_value(part, joiners)?);
        }
    }
    let own_alone = string_value(&conditional.alternate, joiners)?;
    own_with
        .split_whitespace()
        .eq(own_alone.split_whitespace())
        .then(|| Appended {
            own: own_alone,
            caller: caller.name.to_string(),
            at: last.span.end,
        })
}

fn string_value(expression: &Expression, joiners: &Joiners) -> Option<String> {
    match expression {
        Expression::StringLiteral(literal) => Some(literal.value.to_string()),
        Expression::Identifier(identifier) => joiners
            .constants
            .get(&identifier.span.start)
            .map(|(value, _)| value.clone()),
        _ => None,
    }
}

/// Whether a string has classes, and Hozo writes rules for every one.
fn compiles(classes: &str) -> bool {
    !classes.trim().is_empty()
        && classes.split_whitespace().all(|token| {
            !tailwind::has_unstripped_variant(token)
                && !tailwind::expand_utility(token).1.is_empty()
        })
}
