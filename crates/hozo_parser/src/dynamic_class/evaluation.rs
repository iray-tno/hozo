//! Adds evaluation order to an already-decomposed class list. It does not
//! parse utilities or decide which helpers/expressions are compilable again.

use super::*;
use hozo_ir::{ClassEvaluation, ClassEvaluationStep as Step};

/// Retry only through the same decomposer. The caller must install this
/// replacement together with its plan, or keep its unchanged legacy result.
pub(crate) fn capture_template_parts(
    expression: &JSXExpression,
    joiners: &Joiners,
) -> Option<(Decomposed, ClassEvaluation)> {
    let mut decomposed = Decomposed::default();
    decompose(
        classify_jsx_expression(expression),
        None,
        None,
        &mut decomposed,
        joiners,
        true,
    );
    let evaluation = capture_evaluation(expression, &decomposed)?;
    Some((decomposed, evaluation))
}

fn collect_guards(expression: &ConditionExpr, out: &mut Vec<ExprRef>) {
    match expression {
        ConditionExpr::Ref(reference) => out.push(*reference),
        ConditionExpr::Not(inner) => collect_guards(inner, out),
        ConditionExpr::And(a, b) | ConditionExpr::Or(a, b) => {
            collect_guards(a, out);
            collect_guards(b, out);
        }
        ConditionExpr::Static(_)
        | ConditionExpr::Captured(_)
        | ConditionExpr::StateDisabled(_)
        | ConditionExpr::RawJs(_) => {}
    }
}

fn collect_guards_from_condition(condition: &Condition, out: &mut Vec<ExprRef>) {
    match condition {
        Condition::Expr(expression) => collect_guards(expression, out),
        Condition::All(conditions) => {
            for inner in conditions {
                collect_guards_from_condition(inner, out);
            }
        }
        _ => {}
    }
}

pub(crate) fn capture_evaluation(
    expression: &JSXExpression,
    decomposed: &Decomposed,
) -> Option<ClassEvaluation> {
    let mut references = decomposed.fallback.clone();
    references.extend(&decomposed.evaluation_refs);
    for declaration in &decomposed.declarations {
        collect_guards_from_condition(&declaration.condition, &mut references);
    }
    references.sort_by_key(|reference| (reference.0.start, reference.0.end));
    references.dedup();
    // A fallback containing a guard would evaluate it again alongside that
    // guard's AOT declarations. Keep the original expression whole instead.
    if references
        .windows(2)
        .any(|pair| pair[0].0.end > pair[1].0.start)
    {
        return None;
    }
    let steps = capture(classify_jsx_expression(expression), &references)?;
    let evaluation = ClassEvaluation {
        span: to_expr_ref(expression.span()).0,
        steps,
        scope: hozo_ir::ClassCaptureScope::Prop,
    };
    // No dependency may silently disappear through an unfamiliar AST shape.
    let mut captured = evaluation.references();
    captured.sort_by_key(|reference| (reference.0.start, reference.0.end));
    (captured == references).then_some(evaluation)
}

fn capture(target: Target, references: &[ExprRef]) -> Option<Vec<Step>> {
    let span = match &target {
        Target::StringLiteral(value) => value.span,
        Target::Logical(value) => value.span,
        Target::Conditional(value) => value.span,
        Target::Call(value) => value.span,
        Target::Template(value) => value.span,
        Target::Identifier(span) | Target::Other(span) => *span,
        // A spread invokes iteration rather than evaluating one class value.
        // Neither dropping iteration nor capturing `...xs` as a value is safe.
        Target::Spread(_) => return None,
    };
    if references.contains(&to_expr_ref(span)) {
        return Some(vec![Step::Value(to_expr_ref(span))]);
    }
    if !references
        .iter()
        .any(|reference| reference.0.start >= span.start && reference.0.end <= span.end)
    {
        return Some(Vec::new());
    }
    match target {
        Target::Logical(logical) => Some(vec![Step::Branch {
            test: to_expr_ref(logical.left.span()),
            consequent: capture(classify_expression(&logical.right), references)?,
            alternate: Vec::new(),
        }]),
        Target::Conditional(conditional) => Some(vec![Step::Branch {
            test: to_expr_ref(conditional.test.span()),
            consequent: capture(classify_expression(&conditional.consequent), references)?,
            alternate: capture(classify_expression(&conditional.alternate), references)?,
        }]),
        Target::Call(call) => {
            let mut out = Vec::new();
            for argument in &call.arguments {
                out.extend(capture(classify_argument(argument), references)?);
            }
            Some(out)
        }
        Target::Template(template) => {
            let mut out = Vec::new();
            for expression in &template.expressions {
                // Preserve conversion immediately after each expression,
                // before evaluating the next one. Complex partial expressions
                // remain legacy rather than guessing their conversion order.
                let part = capture(classify_expression(expression), references)?;
                match part.as_slice() {
                    [] => (),
                    [Step::Value(reference)] if *reference == to_expr_ref(expression.span()) => {
                        out.push(Step::TemplateValue(*reference));
                    }
                    _ => return None,
                }
            }
            Some(out)
        }
        _ => None,
    }
}

/// A plan for a list whose parts stay as they are written: it evaluates each
/// condition, and each value that runs code, in the branch it stands in. A
/// part that holds some of them reads their slots (`ClassEvaluation::value`).
///
/// So the list ends in the classes it would without a plan. Carrying only what
/// the compiler cannot read, as `capture_template_parts` does, would let that
/// win over a class beside it which the whole part resolves it against.
pub(crate) fn outline(expression: &JSXExpression, joiners: &Joiners) -> Option<ClassEvaluation> {
    Some(ClassEvaluation {
        span: to_expr_ref(expression.span()).0,
        steps: outline_steps(expression.as_expression()?, false, joiners)?,
        scope: hozo_ir::ClassCaptureScope::Prop,
    })
}

/// `interpolated` when a template converts the value: right after evaluating
/// it, before the next interpolation.
fn outline_steps(
    expression: &Expression,
    interpolated: bool,
    joiners: &Joiners,
) -> Option<Vec<Step>> {
    let branch = |expression| outline_steps(expression, interpolated, joiners);
    match classify_expression(expression) {
        Target::Logical(logical) => Some(vec![Step::Branch {
            test: to_expr_ref(logical.left.span()),
            consequent: branch(&logical.right)?,
            alternate: Vec::new(),
        }]),
        Target::Conditional(conditional) => Some(vec![Step::Branch {
            test: to_expr_ref(conditional.test.span()),
            consequent: branch(&conditional.consequent)?,
            alternate: branch(&conditional.alternate)?,
        }]),
        Target::Call(call) if is_recognized_cx_call(&call.callee, joiners).is_some() => {
            let mut out = Vec::new();
            for argument in &call.arguments {
                // A spread runs its iterator, which no slot can stand for.
                out.extend(outline_steps(argument.as_expression()?, false, joiners)?);
            }
            Some(out)
        }
        Target::Template(template) => {
            let mut out = Vec::new();
            for expression in &template.expressions {
                out.extend(outline_steps(expression, true, joiners)?);
            }
            Some(out)
        }
        _ if crate::jsx::pure(expression) => Some(Vec::new()),
        _ => {
            let value = to_expr_ref(expression.span());
            Some(vec![if interpolated {
                Step::TemplateValue(value)
            } else {
                Step::Value(value)
            }])
        }
    }
}

/// Whether a part carried as written holds a condition that a compiled class
/// reads as well.
pub(crate) fn repeats_a_condition(fallback: &[ExprRef], style: &[StyleDeclaration]) -> bool {
    let mut guards = Vec::new();
    for declaration in style {
        collect_guards_from_condition(&declaration.condition, &mut guards);
    }
    guards.iter().any(|guard| {
        fallback
            .iter()
            .any(|part| part.0.start <= guard.0.start && guard.0.end <= part.0.end)
    })
}

/// How often `test` is written out without a plan, on the Web and on React
/// Native: once in each part that holds it, and once more for the compiled
/// classes. React Native writes it at each run of declarations under one
/// condition, and cannot tell here how many a cascade makes of them.
pub(crate) fn copies(
    test: ExprRef,
    fallback: &[ExprRef],
    style: &[StyleDeclaration],
) -> (usize, usize) {
    let parts = fallback
        .iter()
        .filter(|part| part.0.start <= test.0.start && test.0.end <= part.0.end)
        .count();
    let reading: Vec<&Condition> = style
        .iter()
        .map(|declaration| &declaration.condition)
        .filter(|condition| {
            let mut guards = Vec::new();
            collect_guards_from_condition(condition, &mut guards);
            guards.contains(&test)
        })
        .collect();
    let one_run = reading.len() == style.len() && reading.windows(2).all(|pair| pair[0] == pair[1]);
    let once = reading.len().min(1);
    (
        parts + once,
        parts + if one_run { once } else { reading.len() },
    )
}

/// What it changes to write a list's conditions out at each class and part
/// that depends on them, instead of evaluating them once in a plan.
#[derive(Default)]
pub(crate) struct Conditions {
    /// One that may throw or run code stands in another's branch. On the Web
    /// each is a class of its own, so it runs although its branch is not
    /// taken: `user ? \`p-2 ${user.admin ? 'p-4' : 'p-8'}\` : 'p-2'` threw
    /// without a user.
    pub nested: bool,
    /// Those that run code, which would run once for each copy.
    pub run_code: Vec<ExprRef>,
    /// How many parts do. Each stands in one place, but among other values.
    pub parts_run_code: usize,
}

impl Conditions {
    pub fn read(expression: &JSXExpression, joiners: &Joiners) -> Self {
        let mut out = Self::default();
        match expression.as_expression() {
            Some(expression) => out.list(expression, None, joiners),
            None => out.parts_run_code += 1,
        }
        out
    }

    /// `within` a branch, the objects that are there whichever is taken.
    fn list(&mut self, expression: &Expression, within: Option<&[String]>, joiners: &Joiners) {
        match classify_expression(expression) {
            Target::Logical(logical) => {
                let known = self.condition(&logical.left, within);
                self.list(&logical.right, Some(&known), joiners);
            }
            Target::Conditional(conditional) => {
                let known = self.condition(&conditional.test, within);
                self.list(&conditional.consequent, Some(&known), joiners);
                self.list(&conditional.alternate, Some(&known), joiners);
            }
            Target::Call(call) if is_recognized_cx_call(&call.callee, joiners).is_some() => {
                for argument in &call.arguments {
                    match argument.as_expression() {
                        Some(argument) => self.list(argument, within, joiners),
                        None => self.parts_run_code += 1,
                    }
                }
            }
            Target::Template(template) => {
                for expression in &template.expressions {
                    self.list(expression, within, joiners);
                }
            }
            _ => self.parts_run_code += usize::from(!crate::jsx::pure(expression)),
        }
    }

    /// Returns the objects that are there once `test` has run.
    fn condition(&mut self, test: &Expression, within: Option<&[String]>) -> Vec<String> {
        let mut known = within.unwrap_or_default().to_vec();
        if crate::jsx::pure(test) {
            self.nested |= within.is_some() && may_throw(test, &known);
            objects_read(test, &mut known);
        } else {
            self.nested |= within.is_some();
            self.run_code.push(to_expr_ref(test.span()));
        }
        known
    }
}

/// `user.address`, to know an object by.
fn path(expression: &Expression) -> Option<String> {
    match expression.without_parentheses() {
        Expression::Identifier(identifier) => Some(identifier.name.to_string()),
        Expression::ThisExpression(_) => Some("this".to_string()),
        Expression::StaticMemberExpression(member) => Some(format!(
            "{}.{}",
            path(&member.object)?,
            member.property.name
        )),
        _ => None,
    }
}

/// The objects a condition reads a member of whatever they hold. One that is
/// missing would have thrown.
fn objects_read(expression: &Expression, out: &mut Vec<String>) {
    match expression.without_parentheses() {
        Expression::StaticMemberExpression(member) => {
            out.extend(path(&member.object));
            objects_read(&member.object, out);
        }
        Expression::LogicalExpression(logical) => objects_read(&logical.left, out),
        Expression::BinaryExpression(binary) => {
            objects_read(&binary.left, out);
            objects_read(&binary.right, out);
        }
        Expression::UnaryExpression(unary) => objects_read(&unary.argument, out),
        _ => {}
    }
}

/// Whether a condition that runs no code may throw where its branch is not
/// taken: it reads a member of an object not `known` to be there, or asks
/// `in` or `instanceof`.
fn may_throw(expression: &Expression, known: &[String]) -> bool {
    use oxc_syntax::operator::BinaryOperator;
    match expression.without_parentheses() {
        Expression::BooleanLiteral(_)
        | Expression::NullLiteral(_)
        | Expression::NumericLiteral(_)
        | Expression::StringLiteral(_)
        | Expression::Identifier(_) => false,
        Expression::StaticMemberExpression(member) => {
            !path(&member.object).is_some_and(|object| known.contains(&object))
        }
        Expression::LogicalExpression(logical) => {
            may_throw(&logical.left, known) || may_throw(&logical.right, known)
        }
        Expression::BinaryExpression(binary) => {
            matches!(
                binary.operator,
                BinaryOperator::In | BinaryOperator::Instanceof
            ) || may_throw(&binary.left, known)
                || may_throw(&binary.right, known)
        }
        Expression::UnaryExpression(unary) => may_throw(&unary.argument, known),
        _ => true,
    }
}
