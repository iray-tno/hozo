//! A lowered element in an expression need not be its result. A render
//! prop, a portal argument and a JSX value in the condition all get
//! lowered too. Record only direct results of the child expression.
use std::collections::HashSet;

use oxc_ast::ast::{Argument, Expression, JSXChild};
use oxc_syntax::operator::LogicalOperator;

#[derive(Default)]
pub(crate) struct Branches {
    // Pair the result with its own container. A nested expression below
    // an unmodelled wrapper must not inherit the wrapper's parent.
    results: HashSet<(u32, u32)>,
}

impl Branches {
    pub fn record(&mut self, child: &JSXChild<'_>) {
        if let JSXChild::ExpressionContainer(container) = child {
            if let Some(expr) = container.expression.as_expression() {
                self.result(container.span.start, expr);
            }
        }
    }

    pub fn contains(&self, container: u32, element: u32) -> bool {
        self.results.contains(&(container, element))
    }

    fn result(&mut self, container: u32, expr: &Expression<'_>) {
        match expr.without_parentheses() {
            Expression::JSXElement(element) => {
                self.results.insert((container, element.span.start));
            }
            Expression::LogicalExpression(logical) if logical.operator == LogicalOperator::And => {
                self.result(container, &logical.right);
            }
            Expression::ConditionalExpression(branch) => {
                self.result(container, &branch.consequent);
                self.result(container, &branch.alternate);
            }
            Expression::CallExpression(call) if matches!(&call.callee, Expression::StaticMemberExpression(m) if m.property.name == "map") => {
                if let [Argument::ArrowFunctionExpression(f)] = call.arguments.as_slice() {
                    if let Some(value) = f.get_expression() {
                        self.result(container, value);
                    }
                }
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use hozo_ir::DiagnosticCode::*;

    fn codes(jsx: &str) -> Vec<hozo_ir::DiagnosticCode> {
        let source = format!(
            "import {{ useId }} from 'react'
             import {{ View, Text, Heading, Button }} from '@hozo/core'
             function C() {{ const id = useId(); return ({jsx}); }}"
        );
        crate::parse_tsx(&source)
            .diagnostics
            .into_iter()
            .map(|d| d.code)
            .collect()
    }

    #[test]
    fn alternative_results_do_not_share_ids_or_heading_order() {
        let jsx = r#"<View>{ok
            ? <View nativeID="item"><Heading level={1}>First</Heading><Text nativeID={id}>A</Text></View>
            : <View nativeID="item"><Heading level={3}>Second</Heading><Text nativeID={id}>B</Text></View>
        }</View>"#;
        assert_eq!(codes(jsx), []);
        let jsx = r#"<View>{ok ? <View /> : <View><Text nativeID="item"/><Text nativeID="item"/></View>}</View>"#;
        assert_eq!(codes(jsx), [A11yDuplicateId]);
    }

    #[test]
    fn direct_results_keep_ancestors_through_nested_conditions() {
        let jsx = r#"<View role="tablist">{items.map(x => x.enabled && (x.active
            ? <View role="tab" />
            : <View role="tab" />))}</View>"#;
        assert_eq!(codes(jsx), []);
        assert_eq!(
            codes(&jsx.replace(" role=\"tablist\"", "")),
            [AriaIncompletePattern, AriaIncompletePattern]
        );
        let jsx = r#"<Button onPress={go}>{ok && <View>{items.map(x => <Button onPress={go}>Go</Button>)}</View>}</Button>"#;
        assert_eq!(codes(jsx), [A11yInteractiveNesting]);
    }

    #[test]
    fn jsx_that_is_not_the_child_result_does_not_inherit_the_parent() {
        for expr in [
            "portal(<Button onPress={go}>Go</Button>)",
            "render(() => <Button onPress={go}>Go</Button>)",
            "ok && <Other>{more && <Button onPress={go}>Go</Button>}</Other>",
            "items.map(x => { save(<Button onPress={go}>Go</Button>); return null })",
            "<Button onPress={go}>Go</Button> ? null : null",
        ] {
            let jsx = format!("<Button onPress={{go}}>Outer{{{expr}}}</Button>");
            assert_eq!(codes(&jsx), [], "{expr}");
        }
    }
}
