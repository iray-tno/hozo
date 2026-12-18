//! Whether an expression, read on its own, can be a function.

use oxc_allocator::Allocator;
use oxc_ast::ast::{Expression, Statement};
use oxc_parser::Parser;
use oxc_span::SourceType;

/// Whether `expression` is a function written out, or picks one: both arms of
/// a conditional and both sides of `&&`, `||` and `??` count.
///
/// A name or a call answers `false`. What it holds is not in the text, and the
/// caller decides what to do about that.
pub fn writes_a_function(expression: &str) -> bool {
    // Nearly every value has neither, and is not worth a parse.
    if !expression.contains("=>") && !expression.contains("function") {
        return false;
    }
    let allocator = Allocator::default();
    let text = format!("({expression});");
    let source_type = SourceType::from_extension("tsx").expect("\"tsx\" is a known extension");
    let parsed = Parser::new(&allocator, &text, source_type).parse();
    if !parsed.diagnostics.is_empty() || parsed.panicked {
        return false;
    }
    matches!(parsed.program.body.first(), Some(Statement::ExpressionStatement(statement))
        if is_function(&statement.expression))
}

fn is_function(expression: &Expression<'_>) -> bool {
    match expression.get_inner_expression() {
        Expression::ArrowFunctionExpression(_) | Expression::FunctionExpression(_) => true,
        Expression::ConditionalExpression(value) => {
            is_function(&value.consequent) || is_function(&value.alternate)
        }
        Expression::LogicalExpression(value) => {
            is_function(&value.left) || is_function(&value.right)
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::writes_a_function;

    #[test]
    fn finds_a_function_the_value_is_or_picks() {
        for value in [
            "({ pressed }) => pressed && s.b",
            "function (state) { return s.a }",
            "(state => s.a) as Style",
            "on ? ({ pressed }) => s.a : s.b",
            "own ?? (() => s.a)",
        ] {
            assert!(writes_a_function(value), "{value}");
        }
        for value in [
            "s.a",
            "[s.a, () => s.b]",
            "useMemo(() => s.a, [])",
            "items.map((item) => item.name)",
            "{ a: () => 1 }",
            "functionStyle",
        ] {
            assert!(!writes_a_function(value), "{value}");
        }
    }
}
