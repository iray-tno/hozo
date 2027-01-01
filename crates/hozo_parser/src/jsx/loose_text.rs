//! Whether a child the compiler carries may render text of its own.
//!
//! React Native draws text only inside a `Text`, so the Native backend has to
//! know which expressions to look at when they run. Asking all of them would
//! put a call around every `{open && <Panel />}` and `{rows.map(..)}`, which
//! the syntax already answers.

use oxc_ast::ast::{
    ArrayExpressionElement, ArrowFunctionBody, BinaryOperator, CallExpression, Expression,
    FunctionBody, JSXChild, JSXExpression, LogicalOperator, Statement,
};

/// Whether `child` may put a string or a number directly into its parent.
/// Yes unless the syntax rules it out. What an element renders is its own.
pub(super) fn may_render_text(child: &JSXChild) -> bool {
    match child {
        JSXChild::Text(text) => !super::text::clean_jsx_text(text.value.as_str()).is_empty(),
        JSXChild::ExpressionContainer(container) => match &container.expression {
            JSXExpression::EmptyExpression(_) => false,
            expression => expression.as_expression().is_some_and(may_be_text),
        },
        JSXChild::Fragment(fragment) => fragment.children.iter().any(may_render_text),
        JSXChild::Element(_) | JSXChild::Spread(_) => false,
    }
}

fn may_be_text(expression: &Expression) -> bool {
    match expression.get_inner_expression() {
        Expression::JSXElement(_)
        | Expression::NullLiteral(_)
        | Expression::BooleanLiteral(_)
        // An object is no child React draws.
        | Expression::ObjectExpression(_) => false,
        // A `Pressable` calls one with its state and draws what it returns.
        Expression::ArrowFunctionExpression(_) | Expression::FunctionExpression(_) => {
            result(expression).unwrap_or(true)
        }
        Expression::Identifier(name) => name.name != "undefined",
        // `{' '}` between two boxes is dropped, as a browser does.
        Expression::StringLiteral(text) => text.value.chars().any(|c| !" \t\r\n".contains(c)),
        Expression::JSXFragment(fragment) => fragment.children.iter().any(may_render_text),
        Expression::ConditionalExpression(choice) => {
            may_be_text(&choice.consequent) || may_be_text(&choice.alternate)
        }
        // The left of `&&` renders only when falsy. A `0` there is a slip the
        // Web shows, and no reason to look at each `{open && <Panel />}`.
        Expression::LogicalExpression(logical) => {
            may_be_text(&logical.right)
                || (logical.operator != LogicalOperator::And && may_be_text(&logical.left))
        }
        Expression::BinaryExpression(binary) => !matches!(
            binary.operator,
            BinaryOperator::Equality
                | BinaryOperator::Inequality
                | BinaryOperator::StrictEquality
                | BinaryOperator::StrictInequality
                | BinaryOperator::LessThan
                | BinaryOperator::LessEqualThan
                | BinaryOperator::GreaterThan
                | BinaryOperator::GreaterEqualThan
                | BinaryOperator::In
                | BinaryOperator::Instanceof
        ),
        Expression::ArrayExpression(array) => array.elements.iter().any(|element| match element {
            ArrayExpressionElement::SpreadElement(_) => true,
            ArrayExpressionElement::Elision(_) => false,
            element => element.as_expression().is_some_and(may_be_text),
        }),
        Expression::CallExpression(call) => mapped(call).unwrap_or(true),
        // A comma would become a second argument where this is written out.
        Expression::SequenceExpression(_) => false,
        _ => true,
    }
}

/// What the callback of `rows.map(..)` returns, when that can be read.
fn mapped(call: &CallExpression) -> Option<bool> {
    let Expression::StaticMemberExpression(callee) = call.callee.get_inner_expression() else {
        return None;
    };
    if !matches!(callee.property.name.as_str(), "map" | "flatMap") {
        return None;
    }
    result(call.arguments.first()?.as_expression()?)
}

/// Whether what a function written here returns may be text, when that can be
/// read.
fn result(function: &Expression) -> Option<bool> {
    match function.get_inner_expression() {
        Expression::ArrowFunctionExpression(arrow) => match &arrow.body {
            ArrowFunctionBody::FunctionBody(body) => returned(body),
            body => body.as_expression().map(may_be_text),
        },
        Expression::FunctionExpression(function) => returned(function.body.as_ref()?),
        _ => None,
    }
}

/// A body that declares and then returns. One with a branch in it is not
/// followed.
fn returned(body: &FunctionBody) -> Option<bool> {
    let (last, before) = body.statements.split_last()?;
    if !before
        .iter()
        .all(|statement| matches!(statement, Statement::VariableDeclaration(_)))
    {
        return None;
    }
    match last {
        Statement::ReturnStatement(statement) => {
            Some(statement.argument.as_ref().is_some_and(may_be_text))
        }
        _ => None,
    }
}
