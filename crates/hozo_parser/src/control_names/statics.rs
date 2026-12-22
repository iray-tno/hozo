//! The components a file hangs on another as statics, `Form.Field = Field`,
//! so an app's `<Form.Field>` is known by what `Field` shows (#2852).
//!
//! Read where the file says it once and at its top level:
//!
//! ```tsx
//! Form.Field = Field
//! Object.assign(Form, { Field })
//! export const Form = Object.assign(Root, { Field })
//! export const Form = { Field }
//! ```
//!
//! A static written twice, inside a function or a branch, or out of an
//! object this file does not spell out, could be another component by the
//! time it is drawn, so it is left out.

use std::collections::{BTreeMap, HashMap, HashSet};

use oxc_ast::ast::{AssignmentTarget, Expression, ObjectExpression, ObjectPropertyKind};
use oxc_ast::ast::{CallExpression, PropertyKind};
use oxc_ast::AstKind;
use oxc_semantic::{AstNodes, Scoping};
use oxc_span::{GetSpan, Span};
use oxc_syntax::symbol::SymbolId;

/// What a static is, as far as the file says.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum StaticValue {
    /// A function written in place.
    Inline(Span),
    /// A top-level binding: a component of this file, or an import.
    Binding(SymbolId),
}

pub(super) struct Static {
    /// The local name of the component it hangs on.
    pub owner: String,
    pub member: String,
    pub value: StaticValue,
}

/// Every write seen to one owner's statics.
#[derive(Default)]
struct Writes {
    /// `None` for a write whose value cannot be told.
    members: BTreeMap<String, Vec<Option<StaticValue>>>,
    /// Something wrote members that are not listed here.
    open: bool,
}

pub(super) fn read_statics(nodes: &AstNodes<'_>, scoping: &Scoping) -> Vec<Static> {
    let mut writes: HashMap<SymbolId, Writes> = HashMap::new();
    // The call in `const Form = Object.assign(Root, {...})`, read there.
    let mut initializers: HashSet<Span> = HashSet::new();
    for node in nodes.iter() {
        let AstKind::VariableDeclarator(declarator) = node.kind() else {
            continue;
        };
        let (Some(id), Some(init)) = (declarator.id.get_binding_identifier(), &declarator.init)
        else {
            continue;
        };
        let Some(owner) = id.symbol_id.get().filter(|id| is_stable(*id, scoping)) else {
            continue;
        };
        match init.get_inner_expression() {
            Expression::ObjectExpression(object) => {
                write_object(writes.entry(owner).or_default(), object, true, scoping);
            }
            Expression::CallExpression(call) if is_object_assign(call, scoping) => {
                initializers.insert(call.span);
                write_sources(writes.entry(owner).or_default(), call, true, scoping);
            }
            _ => {}
        }
    }
    for node in nodes.iter() {
        let top_level = || {
            let parent = nodes.parent_node(node.id());
            matches!(parent.kind(), AstKind::ExpressionStatement(_))
                && matches!(nodes.parent_kind(parent.id()), AstKind::Program(_))
        };
        match node.kind() {
            AstKind::AssignmentExpression(assignment) => match &assignment.left {
                AssignmentTarget::StaticMemberExpression(target) => {
                    let Some(owner) = root_binding(&target.object, scoping) else {
                        continue;
                    };
                    let value = (assignment.operator.is_assign() && top_level())
                        .then(|| value_of(&assignment.right, scoping))
                        .flatten();
                    let row = writes.entry(owner).or_default();
                    row.members
                        .entry(target.property.name.to_string())
                        .or_default()
                        .push(value);
                }
                AssignmentTarget::ComputedMemberExpression(target) => {
                    if let Some(owner) = root_binding(&target.object, scoping) {
                        writes.entry(owner).or_default().open = true;
                    }
                }
                _ => {}
            },
            AstKind::CallExpression(call) if is_object_assign(call, scoping) => {
                let Some(owner) = call
                    .arguments
                    .first()
                    .and_then(|argument| argument.as_expression())
                    .and_then(|target| root_binding(target, scoping))
                else {
                    continue;
                };
                let certain = top_level() || initializers.contains(&call.span);
                write_sources(writes.entry(owner).or_default(), call, certain, scoping);
            }
            _ => {}
        }
    }

    let mut out = Vec::new();
    for (owner, writes) in writes {
        if writes.open {
            continue;
        }
        for (member, values) in writes.members {
            if let [Some(value)] = values[..] {
                if is_member_name(&member) {
                    out.push(Static {
                        owner: scoping.symbol_name(owner).to_string(),
                        member,
                        value,
                    });
                }
            }
        }
    }
    out
}

/// The sources of an `Object.assign(target, ...sources)`.
fn write_sources(row: &mut Writes, call: &CallExpression<'_>, certain: bool, scoping: &Scoping) {
    for argument in call.arguments.iter().skip(1) {
        match argument
            .as_expression()
            .map(|source| source.get_inner_expression())
        {
            Some(Expression::ObjectExpression(object)) => {
                write_object(row, object, certain, scoping);
            }
            _ => row.open = true,
        }
    }
}

fn write_object(row: &mut Writes, object: &ObjectExpression<'_>, certain: bool, scoping: &Scoping) {
    for property in &object.properties {
        let ObjectPropertyKind::ObjectProperty(property) = property else {
            row.open = true;
            continue;
        };
        let Some(key) = property.key.static_name() else {
            row.open = true;
            continue;
        };
        let value = (certain && property.kind == PropertyKind::Init)
            .then(|| value_of(&property.value, scoping))
            .flatten();
        row.members.entry(key.to_string()).or_default().push(value);
    }
}

fn value_of(value: &Expression<'_>, scoping: &Scoping) -> Option<StaticValue> {
    match value.get_inner_expression() {
        value @ (Expression::ArrowFunctionExpression(_) | Expression::FunctionExpression(_)) => {
            Some(StaticValue::Inline(value.span()))
        }
        value => root_binding(value, scoping).map(StaticValue::Binding),
    }
}

/// `Object.assign(...)` on the global, not a local `Object`.
fn is_object_assign(call: &CallExpression<'_>, scoping: &Scoping) -> bool {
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
fn root_binding(expression: &Expression<'_>, scoping: &Scoping) -> Option<SymbolId> {
    let symbol = super::expression_symbol(expression.get_inner_expression(), scoping)?;
    is_stable(symbol, scoping).then_some(symbol)
}

fn is_stable(symbol: SymbolId, scoping: &Scoping) -> bool {
    scoping.symbol_scope_id(symbol) == scoping.root_scope_id() && !scoping.symbol_is_mutated(symbol)
}

/// A name `<Form.Field>` can be written with, and the manifest's reader takes.
fn is_member_name(name: &str) -> bool {
    let mut chars = name.chars();
    chars
        .next()
        .is_some_and(|c| c.is_ascii_alphabetic() || c == '_' || c == '$')
        && chars.all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '$')
        && !matches!(name, "__proto__" | "constructor" | "prototype")
}

#[cfg(test)]
mod tests {
    use crate::summarize_control_names;

    const FIELD: &str = "function Field({ label, children }) {
        const id = useId()
        return <div><label htmlFor={id}>{label}</label>{children({ id })}</div>
    }\n";

    /// `(name, keys, forwarded to)`.
    type Row = (String, Vec<String>, Option<(String, String)>);

    /// What the file says of `Form`.
    fn statics(rest: &str) -> Vec<Row> {
        summarize_control_names(&format!("{FIELD}{rest}"))
            .into_iter()
            .map(|control| (control.name, control.keys, control.forwards))
            .collect()
    }

    #[test]
    fn a_static_is_what_its_component_shows() {
        let field = vec![("Form.Field".to_string(), vec!["id".to_string()], None)];
        for source in [
            "export function Form() {}\nForm.Field = Field",
            "export function Form() {}\nObject.assign(Form, { Field })",
            "function Root() {}\nexport const Form = Object.assign(Root, { Field })",
            "export const Form = { Field }",
            "export const Form = { Field: Field as any } as const",
            "function F() {}\nF.Field = Field\nexport { F as Form }",
        ] {
            assert_eq!(statics(source), field, "{source}");
        }
    }

    #[test]
    fn a_function_written_in_place_is_read() {
        assert_eq!(
            statics(
                "export function Form() {}\nForm.Item = ({ children }) => {
                    const at = useId()
                    return <><label htmlFor={at} />{children({ inputId: at })}</>
                }"
            ),
            [("Form.Item".to_string(), vec!["inputId".to_string()], None)]
        );
    }

    #[test]
    fn an_imported_static_names_where_it_comes_from() {
        assert_eq!(
            statics("import { Row as R } from './row'\nexport function Form() {}\nForm.Row = R"),
            [(
                "Form.Row".to_string(),
                vec![],
                Some(("./row".to_string(), "Row".to_string()))
            )]
        );
    }

    #[test]
    fn a_static_that_may_be_another_component_is_left_out() {
        for source in [
            // Not exported.
            "function Form() {}\nForm.Field = Field",
            // Written twice, or where it may not run.
            "export function Form() {}\nForm.Field = Field\nForm.Field = Other",
            "export function Form() {}\nif (x) Form.Field = Field",
            "export function Form() {}\nForm.Field = Field\nfunction f() { Form.Field = Other }",
            // Something the file does not spell out may replace it.
            "export const Form = { Field, ...more }",
            "export function Form() {}\nForm.Field = Field\nObject.assign(Form, more)",
            "export function Form() {}\nForm.Field = Field\nForm[key] = Other",
            // Not the binding it looks like.
            "export let Form = { Field }\nForm = other",
            "const Object = mine\nexport const Form = Object.assign(Root, { Field })",
            // No tag can be written with it, or the manifest refuses it.
            "export const Form = { 'a-field': Field }",
            "export function Form() {}\nForm.prototype = Field",
        ] {
            assert_eq!(statics(source), [], "{source}");
        }
    }
}
