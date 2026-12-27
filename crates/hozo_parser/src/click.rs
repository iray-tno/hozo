//! A click that only keeps the event inside a container offers no action.
//! Keep the callback in the output. This proof is only for diagnostics.

use std::collections::HashSet;

use oxc_ast::ast::{
    ArrowFunctionBody, BindingPattern, Expression, FormalParameters, Function, FunctionBody,
    Statement,
};

pub(crate) fn expression_stops_propagation(
    expr: &Expression,
    local_stop_refs: &HashSet<u32>,
) -> bool {
    if only_stops_propagation(expr) {
        return true;
    }
    matches!(
        expr.get_inner_expression(),
        Expression::Identifier(id) if local_stop_refs.contains(&id.span.start)
    )
}

pub(crate) fn only_stops_propagation(expr: &Expression) -> bool {
    match expr.get_inner_expression() {
        Expression::ArrowFunctionExpression(arrow) if !arrow.r#async => match &arrow.body {
            ArrowFunctionBody::FunctionBody(body) => block(&arrow.params, body),
            concise => concise
                .as_expression()
                .is_some_and(|e| call(&arrow.params, e)),
        },
        Expression::FunctionExpression(function) => function_stops_propagation(function),
        _ => false,
    }
}

pub(crate) fn function_stops_propagation(function: &Function) -> bool {
    !function.generator
        && !function.r#async
        && function
            .body
            .as_ref()
            .is_some_and(|body| block(&function.params, body))
}

fn block(params: &FormalParameters, body: &FunctionBody) -> bool {
    match body.statements.as_slice() {
        [Statement::ExpressionStatement(stmt)] => call(params, &stmt.expression),
        [Statement::ReturnStatement(stmt)] => {
            stmt.argument.as_ref().is_some_and(|e| call(params, e))
        }
        _ => false,
    }
}

// With one plain parameter and one expression there is no inner binding
// that could shadow the event in the direct receiver position.
fn call(params: &FormalParameters, expr: &Expression) -> bool {
    let [param] = params.items.as_slice() else {
        return false;
    };
    let BindingPattern::BindingIdentifier(event) = &param.pattern else {
        return false;
    };
    let Expression::CallExpression(call) = expr.get_inner_expression() else {
        return false;
    };
    let Expression::StaticMemberExpression(member) = &call.callee else {
        return false;
    };
    params.rest.is_none()
        && param.initializer.is_none()
        && call.arguments.is_empty()
        && !call.optional
        && !member.optional
        && member.property.name == "stopPropagation"
        && matches!(member.object.get_inner_expression(), Expression::Identifier(id) if id.name == event.name)
}
