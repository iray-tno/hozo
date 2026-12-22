//! Components that name the control their render prop draws (#2852).
//!
//! `@hozo/form`'s `Field` renders a label and calls `children(control)`; the
//! control is the caller's, and it is named by the props of `control` it
//! puts on itself. Which props those are differs by platform: on the Web a
//! `<label htmlFor={id}>` names whatever carries `id`, and on Native a
//! `<Text nativeID={labelId}>` names whatever carries
//! `accessibilityLabelledBy: labelId`, beside an `accessibilityLabel`.
//!
//! This reads that from one file, so a package can publish it in its
//! manifest and a caller's compile can tell a wired control from one that
//! is not, without the component's source. Only what the file shows is
//! claimed: an object literal passed to `children(...)`, whose properties
//! either point at a label element in the same component or are naming
//! props themselves -- or that the component passes its children on to an
//! imported component, whose own manifest then says the rest.
//!
//! A component hung on an exported one (`Form.Field = Field`) is listed under
//! its path, `Form.Field`; see `statics`.

use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};

use oxc_allocator::Allocator;
use oxc_ast::ast::{
    Expression, JSXAttributeName, JSXAttributeValue, JSXExpression, ObjectPropertyKind,
};
use oxc_ast::AstKind;
use oxc_parser::Parser;
use oxc_semantic::{Scoping, SemanticBuilder};
use oxc_span::{GetSpan, SourceType, Span};
use oxc_syntax::module_record::{ExportExportName, ImportImportName};
use oxc_syntax::symbol::SymbolId;

use statics::{read_statics, StaticValue};

mod statics;

/// One exported component and the props of its render prop's argument
/// that name the control.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NamedControl {
    /// The exported name, not the local one; `Form.Field` for a static.
    pub name: String,
    /// Sorted, without repeats. Empty when `forwards` is set.
    pub keys: Vec<String>,
    /// The component hands its children, unread, to an imported one:
    /// `(module, imported name)`. `@hozo/ui`'s `Field` passes its props on to
    /// `@hozo/form`'s, so its control is named however that one names it,
    /// which the package's manifest says and this file does not. Also set
    /// for a static that is an imported component.
    pub forwards: Option<(String, String)>,
}

/// Props that name an element by themselves.
const NAMING: [&str; 2] = ["accessibilityLabel", "aria-label"];

/// Attributes on a label element that point it at the control.
const LABEL_FOR: [&str; 2] = ["htmlFor", "for"];

pub fn summarize_control_names(source: &str) -> Vec<NamedControl> {
    let allocator = Allocator::default();
    let source_type = SourceType::from_extension("tsx").expect("\"tsx\" is a known extension");
    let ret = Parser::new(&allocator, source, source_type).parse();
    if !ret.diagnostics.is_empty() {
        return Vec::new();
    }
    let built = SemanticBuilder::new()
        .with_build_nodes(true)
        .build(&ret.program);
    if !built.diagnostics.is_empty() {
        return Vec::new();
    }
    let semantic = built.semantic;
    let nodes = semantic.nodes();
    let scoping = semantic.scoping();

    let mut exported_as: BTreeMap<String, Vec<String>> = BTreeMap::new();
    for entry in &ret.module_record.local_export_entries {
        if entry.is_type {
            continue;
        }
        let (Some(local), ExportExportName::Name(name)) =
            (entry.local_name.name(), &entry.export_name)
        else {
            continue;
        };
        exported_as
            .entry(local.to_string())
            .or_default()
            .push(name.name.to_string());
    }

    // Local binding -> (module, imported name), for named imports.
    let mut imports: BTreeMap<String, (String, String)> = BTreeMap::new();
    for entry in &ret.module_record.import_entries {
        if entry.is_type {
            continue;
        }
        if let ImportImportName::Name(imported) = &entry.import_name {
            imports.insert(
                entry.local_name.name.to_string(),
                (
                    entry.module_request.name.to_string(),
                    imported.name.to_string(),
                ),
            );
        }
    }

    // Each top-level function an export names, with the span it covers.
    let mut components: Vec<(String, Span)> = Vec::new();
    // Every named function, exported or not: a static may be either.
    let mut functions: HashMap<SymbolId, Span> = HashMap::new();
    for node in nodes.iter() {
        let (id, span) = match node.kind() {
            AstKind::Function(function) => match &function.id {
                Some(id) => (id, function.span),
                None => continue,
            },
            AstKind::VariableDeclarator(declarator) => {
                let (Some(id), Some(init)) =
                    (declarator.id.get_binding_identifier(), &declarator.init)
                else {
                    continue;
                };
                match init.without_parentheses() {
                    Expression::ArrowFunctionExpression(_) | Expression::FunctionExpression(_) => {
                        (id, init.span())
                    }
                    _ => continue,
                }
            }
            _ => continue,
        };
        if let Some(symbol) = id.symbol_id.get() {
            functions.insert(symbol, span);
        }
        if exported_as.contains_key(id.name.as_str()) {
            components.push((id.name.to_string(), span));
        }
    }

    let mut out = Vec::new();
    for (local, span) in components {
        let Some((keys, forwards)) = read_component(span, &imports, scoping, nodes) else {
            continue;
        };
        for name in &exported_as[&local] {
            out.push(NamedControl {
                name: name.clone(),
                keys: keys.clone(),
                forwards: forwards.clone(),
            });
        }
    }
    for found in read_statics(nodes, scoping) {
        let Some(owners) = exported_as.get(&found.owner) else {
            continue;
        };
        let function = match found.value {
            StaticValue::Inline(span) => Some(span),
            StaticValue::Binding(symbol) => functions.get(&symbol).copied(),
        };
        let read = match (function, found.value) {
            (Some(span), _) => read_component(span, &imports, scoping, nodes),
            (None, StaticValue::Binding(symbol)) => imports
                .get(scoping.symbol_name(symbol))
                .map(|target| (Vec::new(), Some(target.clone()))),
            (None, StaticValue::Inline(_)) => None,
        };
        let Some((keys, forwards)) = read else {
            continue;
        };
        for owner in owners {
            out.push(NamedControl {
                name: format!("{owner}.{}", found.member),
                keys: keys.clone(),
                forwards: forwards.clone(),
            });
        }
    }
    out.sort_by(|a, b| a.name.cmp(&b.name));
    out
}

/// A component's `NamedControl::keys` and `NamedControl::forwards`.
type Shown = (Vec<String>, Option<(String, String)>);

/// What the component covering `span` shows: the naming props of its render
/// prop's argument, or the imported component it hands its children to.
fn read_component(
    span: Span,
    imports: &BTreeMap<String, (String, String)>,
    scoping: &Scoping,
    nodes: &oxc_semantic::AstNodes<'_>,
) -> Option<Shown> {
    let inside = |at: Span| at.start >= span.start && at.end <= span.end;
    // What a label element in this component points at, by binding.
    let mut label_for: HashSet<SymbolId> = HashSet::new();
    let mut label_ids: HashSet<SymbolId> = HashSet::new();
    let mut keys: BTreeSet<String> = BTreeSet::new();
    for node in nodes.iter() {
        let AstKind::JSXAttribute(attr) = node.kind() else {
            continue;
        };
        if !inside(attr.span) {
            continue;
        }
        let JSXAttributeName::Identifier(name) = &attr.name else {
            continue;
        };
        let Some(symbol) = attribute_symbol(&attr.value, scoping) else {
            continue;
        };
        if LABEL_FOR.contains(&name.name.as_str()) {
            label_for.insert(symbol);
        } else if name.name == "nativeID" {
            label_ids.insert(symbol);
        }
    }
    for node in nodes.iter() {
        let AstKind::CallExpression(call) = node.kind() else {
            continue;
        };
        if !inside(call.span) || !calls_children(&call.callee) {
            continue;
        }
        let Some(Expression::ObjectExpression(object)) = call
            .arguments
            .first()
            .and_then(|argument| argument.as_expression())
            .map(|expression| expression.without_parentheses())
        else {
            continue;
        };
        for property in &object.properties {
            let ObjectPropertyKind::ObjectProperty(property) = property else {
                continue;
            };
            if property.computed {
                continue;
            }
            let Some(key) = property.key.static_name() else {
                continue;
            };
            let key = key.to_string();
            if NAMING.contains(&key.as_str()) {
                keys.insert(key);
                continue;
            }
            let Some(symbol) = expression_symbol(&property.value, scoping) else {
                continue;
            };
            let names = match key.as_str() {
                "accessibilityLabelledBy" | "aria-labelledby" => label_ids.contains(&symbol),
                _ => label_for.contains(&symbol),
            };
            if names {
                keys.insert(key);
            }
        }
    }
    // A naming prop alone is not this: any component may pass one on.
    // There has to be a label element the control is wired to.
    if keys.iter().all(|key| NAMING.contains(&key.as_str())) {
        let target = forwarded_to(span, imports, scoping, nodes)?;
        Some((Vec::new(), Some(target)))
    } else {
        Some((keys.into_iter().collect(), None))
    }
}

/// The imported component this one hands its children to, unread.
///
/// Either `children={children}`, or a spread of the props' rest when the
/// destructuring did not take `children` out of it.
fn forwarded_to(
    span: Span,
    imports: &BTreeMap<String, (String, String)>,
    scoping: &Scoping,
    nodes: &oxc_semantic::AstNodes<'_>,
) -> Option<(String, String)> {
    let inside = |at: Span| at.start >= span.start && at.end <= span.end;
    let mut found = None;
    for node in nodes.iter() {
        let AstKind::JSXOpeningElement(element) = node.kind() else {
            continue;
        };
        if !inside(element.span) {
            continue;
        }
        let oxc_ast::ast::JSXElementName::IdentifierReference(tag) = &element.name else {
            continue;
        };
        let Some(target) = imports.get(tag.name.as_str()) else {
            continue;
        };
        let carries = element.attributes.iter().any(|item| match item {
            oxc_ast::ast::JSXAttributeItem::Attribute(attr) => {
                matches!(&attr.name, JSXAttributeName::Identifier(name) if name.name == "children")
            }
            oxc_ast::ast::JSXAttributeItem::SpreadAttribute(spread) => {
                expression_symbol(&spread.argument, scoping)
                    .is_some_and(|symbol| rest_keeps_children(symbol, nodes))
            }
        });
        if carries {
            // Two candidates is a component this cannot read.
            if found.is_some() {
                return None;
            }
            found = Some(target.clone());
        }
    }
    found
}

/// `{ a, b, ...rest }` where none of the named keys is `children`.
fn rest_keeps_children(symbol: SymbolId, nodes: &oxc_semantic::AstNodes<'_>) -> bool {
    nodes.iter().any(|node| {
        let AstKind::ObjectPattern(pattern) = node.kind() else {
            return false;
        };
        let Some(rest) = &pattern.rest else {
            return false;
        };
        let oxc_ast::ast::BindingPattern::BindingIdentifier(id) = &rest.argument else {
            return false;
        };
        id.symbol_id.get() == Some(symbol)
            && !pattern
                .properties
                .iter()
                .any(|property| property.key.static_name().as_deref() == Some("children"))
    })
}

/// `children(...)` or `props.children(...)`.
fn calls_children(callee: &Expression<'_>) -> bool {
    match callee.without_parentheses() {
        Expression::Identifier(ident) => ident.name == "children",
        Expression::StaticMemberExpression(member) => member.property.name == "children",
        _ => false,
    }
}

fn attribute_symbol(value: &Option<JSXAttributeValue<'_>>, scoping: &Scoping) -> Option<SymbolId> {
    let Some(JSXAttributeValue::ExpressionContainer(container)) = value else {
        return None;
    };
    match &container.expression {
        JSXExpression::EmptyExpression(_) => None,
        expression => expression_symbol(expression.as_expression()?, scoping),
    }
}

fn expression_symbol(expression: &Expression<'_>, scoping: &Scoping) -> Option<SymbolId> {
    let Expression::Identifier(ident) = expression.without_parentheses() else {
        return None;
    };
    scoping.get_reference(ident.reference_id.get()?).symbol_id()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_wrapper_that_passes_its_children_on_forwards() {
        let source = r#"
            import { Field as FieldPattern } from '@hozo/form'
            export function HozoField({ className, ...rest }) {
              return <FieldPattern {...rest} className={className} />
            }
            export { HozoField as Field }
        "#;
        let found = summarize_control_names(source);
        assert_eq!(found.len(), 2);
        for control in found {
            assert!(control.keys.is_empty());
            assert_eq!(
                control.forwards,
                Some(("@hozo/form".to_string(), "Field".to_string()))
            );
        }
        // `children` taken out of the rest: not forwarded.
        assert!(summarize_control_names(
            r#"import { Field as F } from '@hozo/form'
            export function W({ children, ...rest }) { return <F {...rest}>{() => null}</F> }"#
        )
        .is_empty());
    }

    fn keys(source: &str) -> Vec<(String, Vec<String>)> {
        summarize_control_names(source)
            .into_iter()
            .map(|control| (control.name, control.keys))
            .collect()
    }

    #[test]
    fn a_web_label_names_the_id_it_points_at() {
        let source = r#"
            import { useId } from 'react'
            export function HozoField({ label, children }) {
              const id = useId()
              return <div><label htmlFor={id}>{label}</label>{children({ id, 'aria-invalid': undefined })}</div>
            }
            export { HozoField as Field }
        "#;
        let found = keys(source);
        assert_eq!(
            found,
            vec![
                ("Field".to_string(), vec!["id".to_string()]),
                ("HozoField".to_string(), vec!["id".to_string()]),
            ]
        );
    }

    #[test]
    fn a_native_label_names_through_labelled_by_and_label() {
        let source = r#"
            export function Field({ label, children }) {
              const labelId = `${useId()}-label`
              return <View><Text nativeID={labelId}>{label}</Text>{children({ accessibilityLabel: label, accessibilityLabelledBy: labelId, accessibilityHint: 'x' })}</View>
            }
        "#;
        assert_eq!(
            keys(source),
            vec![(
                "Field".to_string(),
                vec![
                    "accessibilityLabel".to_string(),
                    "accessibilityLabelledBy".to_string()
                ]
            )]
        );
    }

    #[test]
    fn nothing_is_claimed_without_a_label_element() {
        // A naming prop handed on, with no label wired to the control.
        assert!(keys(
            r#"export function Tip({ children }) { return children({ accessibilityLabel: 'x' }) }"#
        )
        .is_empty());
        // An id handed on that no label points at.
        assert!(keys(
            r#"export function Box({ children }) { const id = useId(); return children({ id }) }"#
        )
        .is_empty());
        // Not exported.
        assert!(keys(
            r#"function F({ children }) { const id = useId(); return <><label htmlFor={id} />{children({ id })}</> }"#
        )
        .is_empty());
    }
}
