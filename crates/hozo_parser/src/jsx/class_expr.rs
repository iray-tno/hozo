//! A `className` expression lowered to conditional style declarations.

use hozo_ir::{Condition, ConditionExpr, Diagnostic, DiagnosticCode, Severity};
use oxc_ast::ast::JSXExpression;

use super::messages::{loses_to, unsupported_variant_message};
use super::scope::Scope;
use crate::dynamic_class;

fn joiners<'r, 'a>(scope: &'r Scope<'r, 'a>) -> dynamic_class::Joiners<'r, 'a> {
    dynamic_class::Joiners {
        module_record: scope.module_record,
        helpers: scope.class_helpers,
        import_refs: scope.helper_import_refs,
        constants: scope.constants,
        units: &scope.tailwind_units,
    }
}

/// Both root and secondary expressions use the same classifier and reports;
/// neither backend reparses a joiner to recover its static pieces.
pub(super) fn class_expression(
    expression: &JSXExpression,
    scope: &Scope,
    diagnostics: &mut Vec<Diagnostic>,
    skip_opaque: bool,
) -> Option<dynamic_class::Decomposed> {
    let joiners = joiners(scope);
    let decomposed = if skip_opaque {
        dynamic_class::decompose_class_pieces(expression, &joiners)?
    } else {
        dynamic_class::decompose_class_name(expression, &joiners)
    };
    // A helper call must not make an unsupported variant disappear without
    // the diagnostic its literal spelling would have produced.
    for report in &decomposed.unsupported_variants {
        let compiled = decomposed
            .compiled
            .iter()
            .filter(|compiled| {
                report.unconditional || compiled.unconditional || compiled.span == report.span
            })
            .map(|compiled| (compiled.token.as_str(), compiled.properties.as_slice()));
        diagnostics.push(Diagnostic {
            code: DiagnosticCode::TailwindVariantNotSupported,
            severity: Severity::Warning,
            message: unsupported_variant_message(
                &report.variant,
                &report.token,
                loses_to(&report.token, compiled),
            ),
            span: report.span,
        });
    }
    Some(decomposed)
}

pub(super) fn capture_condition_in_place(
    condition: &mut Condition,
    evaluation: &hozo_ir::ClassEvaluation,
) {
    match condition {
        Condition::Expr(expression) => evaluation.capture_condition(expression),
        Condition::All(conditions) => {
            for inner in conditions {
                capture_condition_in_place(inner, evaluation);
            }
        }
        _ => {}
    }
}

pub(super) fn has_authored_guard_expr(expression: &ConditionExpr) -> bool {
    match expression {
        ConditionExpr::Ref(_) | ConditionExpr::Captured(_) => true,
        ConditionExpr::Not(inner) => has_authored_guard_expr(inner),
        ConditionExpr::And(a, b) | ConditionExpr::Or(a, b) => {
            has_authored_guard_expr(a) || has_authored_guard_expr(b)
        }
        ConditionExpr::Static(_) | ConditionExpr::StateDisabled(_) | ConditionExpr::RawJs(_) => {
            false
        }
    }
}

pub(super) fn has_authored_guard(condition: &Condition) -> bool {
    match condition {
        Condition::Expr(expression) => has_authored_guard_expr(expression),
        Condition::All(conditions) => conditions.iter().any(has_authored_guard),
        _ => false,
    }
}

/// What goes wrong when no plan evaluates a guarded list's conditions, and the
/// backends write each one out at every class and part that reads it.
#[derive(Default)]
pub(super) struct Unplanned {
    /// A condition runs twice, or runs although its branch is not taken.
    pub wrong: bool,
    /// One runs twice on React Native only, which writes it out more often.
    pub wrong_on_native: bool,
    /// A condition, or a part it chooses, runs code in another order with
    /// other values than written.
    pub disordered: bool,
}

impl Unplanned {
    /// `beside_values` when the element has other values that run code.
    pub fn read(
        expression: &JSXExpression,
        scope: &Scope,
        decomposed: &dynamic_class::Decomposed,
        beside_values: bool,
    ) -> Self {
        let written = dynamic_class::Conditions::read(expression, &joiners(scope));
        let (mut twice, mut twice_on_native) = (false, false);
        for test in &written.run_code {
            let (web, native) =
                dynamic_class::copies(*test, &decomposed.fallback, &decomposed.declarations);
            twice |= web > 1;
            twice_on_native |= native > 1;
        }
        // The backends write the compiled classes' conditions first, then the
        // parts, then the element's other values.
        let moved = !written.run_code.is_empty()
            || (written.parts_run_code > 0
                && dynamic_class::repeats_a_condition(
                    &decomposed.fallback,
                    &decomposed.declarations,
                ));
        let values = written.run_code.len() + written.parts_run_code;
        Self {
            wrong: written.nested || twice,
            wrong_on_native: twice_on_native,
            disordered: moved && (beside_values || values > 1),
        }
    }

    pub fn needs_plan(&self) -> bool {
        self.wrong || self.wrong_on_native || self.disordered
    }
}

/// The plan that evaluates a guarded list's conditions once. `None` when it
/// can have none, or has none now and none is `needed`.
pub(super) fn capture_class_expression(
    expression: &JSXExpression,
    scope: &Scope,
    decomposed: &mut dynamic_class::Decomposed,
    needed: bool,
) -> Option<hozo_ir::ClassEvaluation> {
    if let Some(evaluation) = dynamic_class::capture_evaluation(expression, decomposed) {
        return Some(evaluation);
    }
    let joiners = joiners(scope);
    if decomposed.guarded_template {
        if let Some((replacement, evaluation)) =
            dynamic_class::capture_template_parts(expression, &joiners)
        {
            *decomposed = replacement;
            return Some(evaluation);
        }
    }
    needed
        .then(|| dynamic_class::outline(expression, &joiners))
        .flatten()
}
