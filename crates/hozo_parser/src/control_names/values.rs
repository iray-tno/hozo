//! What a component's binding stands for: a function in this file or an
//! import, through `memo`, `forwardRef` and plain aliases (#2852).

use std::collections::{BTreeMap, HashMap};

use oxc_ast::ast::{CallExpression, Expression};
use oxc_ast::AstKind;
use oxc_semantic::{AstNodes, Scoping};
use oxc_span::{GetSpan, Span};
use oxc_syntax::module_record::ModuleRecord;
use oxc_syntax::symbol::SymbolId;

use crate::text_forwarding::react_wrapper;

/// How many names and wrappers a component is followed through. Also what
/// ends `const A = B, B = A`.
const MAX_STEPS: usize = 8;

/// A component as written where it is given a name.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum ComponentValue {
    /// A function written in place.
    Inline(Span),
    /// A module-level binding of this file, or an import.
    Binding(SymbolId),
}

/// Where a component's code is.
pub(super) enum Definition<'a> {
    /// In this file, over this span.
    Here(Span),
    /// `(module, imported name)`.
    Imported(&'a (String, String)),
}

/// Every module-level binding whose value is a component as far as its
/// declaration says.
pub(super) fn read_bindings(
    nodes: &AstNodes<'_>,
    scoping: &Scoping,
    module: &ModuleRecord,
) -> HashMap<SymbolId, ComponentValue> {
    let mut out = HashMap::new();
    for node in nodes.iter() {
        let (id, value) = match node.kind() {
            AstKind::Function(function) if function.is_declaration() => (
                function.id.as_ref(),
                Some(ComponentValue::Inline(function.span)),
            ),
            AstKind::VariableDeclarator(declarator) => (
                declarator.id.get_binding_identifier(),
                declarator
                    .init
                    .as_ref()
                    .and_then(|init| read_value(init, scoping, module)),
            ),
            _ => continue,
        };
        if let (Some(symbol), Some(value)) = (id.and_then(|id| id.symbol_id.get()), value) {
            if is_stable(symbol, scoping) {
                out.insert(symbol, value);
            }
        }
    }
    out
}

/// The component an expression is, if it is a function, a name, or either
/// inside React's own `memo` or `forwardRef`. Another higher-order
/// component may draw anything, so it is not looked into.
pub(super) fn read_value(
    expression: &Expression<'_>,
    scoping: &Scoping,
    module: &ModuleRecord,
) -> Option<ComponentValue> {
    let mut expression = expression.get_inner_expression();
    for _ in 0..MAX_STEPS {
        match expression {
            Expression::ArrowFunctionExpression(_) | Expression::FunctionExpression(_) => {
                return Some(ComponentValue::Inline(expression.span()));
            }
            Expression::CallExpression(call) => {
                // `Object.assign(Root, {...})` is `Root`.
                if !is_object_assign(call, scoping) {
                    react_wrapper(&call.callee, module)?;
                }
                expression = call
                    .arguments
                    .first()?
                    .as_expression()?
                    .get_inner_expression();
            }
            _ => return root_binding(expression, scoping).map(ComponentValue::Binding),
        }
    }
    None
}

pub(super) fn define<'a>(
    mut value: ComponentValue,
    bindings: &HashMap<SymbolId, ComponentValue>,
    imports: &'a BTreeMap<String, (String, String)>,
    scoping: &Scoping,
) -> Option<Definition<'a>> {
    for _ in 0..MAX_STEPS {
        match value {
            ComponentValue::Inline(span) => return Some(Definition::Here(span)),
            ComponentValue::Binding(symbol) => match bindings.get(&symbol) {
                Some(next) => value = *next,
                // Module-level, so its name is the import's or nothing's.
                None => {
                    return imports
                        .get(scoping.symbol_name(symbol))
                        .map(Definition::Imported)
                }
            },
        }
    }
    None
}

/// `Object.assign(...)` on the global, not a local `Object`.
pub(super) fn is_object_assign(call: &CallExpression<'_>, scoping: &Scoping) -> bool {
    let Expression::StaticMemberExpression(callee) = call.callee.get_inner_expression() else {
        return false;
    };
    let Expression::Identifier(object) = callee.object.get_inner_expression() else {
        return false;
    };
    object.name == "Object"
        && callee.property.name == "assign"
        && object
            .reference_id
            .get()
            .is_some_and(|id| scoping.get_reference(id).symbol_id().is_none())
}

/// The module-level binding an identifier reads, if nothing reassigns it.
pub(super) fn root_binding(expression: &Expression<'_>, scoping: &Scoping) -> Option<SymbolId> {
    let symbol = super::expression_symbol(expression.get_inner_expression(), scoping)?;
    is_stable(symbol, scoping).then_some(symbol)
}

pub(super) fn is_stable(symbol: SymbolId, scoping: &Scoping) -> bool {
    scoping.symbol_scope_id(symbol) == scoping.root_scope_id() && !scoping.symbol_is_mutated(symbol)
}

#[cfg(test)]
mod tests {
    use crate::summarize_control_names;

    const BODY: &str = "({ label, children }) => {
        const id = useId()
        return <div><label htmlFor={id}>{label}</label>{children({ id })}</div>
    }";

    fn names(source: &str) -> Vec<(String, Vec<String>)> {
        summarize_control_names(&source.replace("BODY", BODY))
            .into_iter()
            .map(|control| (control.name, control.keys))
            .collect()
    }

    #[test]
    fn a_wrapped_or_renamed_component_is_read() {
        let field = vec![("Field".to_string(), vec!["id".to_string()])];
        for source in [
            "import { memo } from 'react'\nexport const Field = memo(BODY)",
            "import { memo } from 'react'\nexport const Field = memo(BODY, same)",
            "import { forwardRef as ref } from 'react'\nexport const Field = ref(BODY)",
            "import * as React from 'react'\nexport const Field = React.memo(React.forwardRef(BODY))",
            "import { memo } from 'react'\nconst Base = BODY\nexport const Field = memo(Base) as typeof Base",
            "const Base = BODY\nconst Other = Base\nexport { Other as Field }",
            "const Base = BODY\nexport const Field = Object.assign(Base, { displayName: 'Field' })",
        ] {
            assert_eq!(names(source), field, "{source}");
        }
    }

    #[test]
    fn a_wrapped_static_is_read() {
        assert_eq!(
            names(
                "import { memo } from 'react'\nconst Base = BODY\nexport function Form() {}\nForm.Field = memo(Base)"
            ),
            [("Form.Field".to_string(), vec!["id".to_string()])]
        );
    }

    #[test]
    fn a_wrapped_import_names_where_it_comes_from() {
        let found = summarize_control_names(
            "import { memo } from 'react'\nimport { Row } from './row'\nexport const Field = memo(Row)",
        );
        assert_eq!(found.len(), 1);
        assert_eq!(
            found[0].forwards,
            Some(("./row".to_string(), "Row".to_string()))
        );
    }

    #[test]
    fn what_may_draw_something_else_is_left_out() {
        for source in [
            // Not React's.
            "import { memo } from './memo'\nexport const Field = memo(BODY)",
            "const memo = wrap\nexport const Field = memo(BODY)",
            "import { observer } from 'mobx-react-lite'\nexport const Field = observer(BODY)",
            // Reassigned.
            "import { memo } from 'react'\nlet Base = BODY\nBase = other\nexport const Field = memo(Base)",
            // Never defined.
            "const A = B\nconst B = A\nexport { A as Field }",
        ] {
            assert_eq!(names(source), [], "{source}");
        }
    }
}
