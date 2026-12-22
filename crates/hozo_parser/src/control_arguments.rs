//! What a children function reads of the argument it is handed (#2852).
//!
//! `<Field label="Name">{(control) => <TextInput nativeID={control.id} />}</Field>`
//! is named on the Web only if `Field` points its label at `id`, which is the
//! component's to say, in its manifest. What this file can say is the other
//! half: which of the argument's props the function reads. Every element the
//! function draws carries that, so the backend that diagnoses a nameless field
//! can tell "wired", "not wired" and "the argument was ignored" apart once the
//! manifest's half is filled in.

use std::collections::HashMap;

use hozo_ir::{ControlArgument, ControlReads};
use oxc_ast::ast::{
    BindingPattern, Expression, FormalParameters, JSXAttributeItem, JSXAttributeName,
    JSXAttributeValue, JSXChild, JSXElement, JSXElementName, JSXExpression,
    JSXMemberExpressionObject, Program,
};
use oxc_ast::AstKind;
use oxc_ast_visit::Visit;
use oxc_semantic::{AstNodes, Scoping, SemanticBuilder};
use oxc_span::Span;

/// By the start offset of each JSX element drawn inside a children function.
pub type ControlArguments = HashMap<u32, ControlArgument>;

struct Probe {
    found: bool,
}

impl<'a> Visit<'a> for Probe {
    fn visit_jsx_element(&mut self, element: &JSXElement<'a>) {
        if !children_functions(element).is_empty() {
            self.found = true;
            return;
        }
        oxc_ast_visit::walk::walk_jsx_element(self, element);
    }
}

pub fn analyze(program: &Program<'_>) -> ControlArguments {
    let mut probe = Probe { found: false };
    probe.visit_program(program);
    if !probe.found {
        return ControlArguments::default();
    }
    let built = SemanticBuilder::new().with_build_nodes(true).build(program);
    if !built.diagnostics.is_empty() {
        return ControlArguments::default();
    }
    let semantic = built.semantic;
    let nodes = semantic.nodes();
    let scoping = semantic.scoping();

    let mut sites: Vec<(Span, ControlArgument)> = Vec::new();
    for node in nodes.iter() {
        let AstKind::JSXElement(element) = node.kind() else {
            continue;
        };
        let Some(component) = component_path(&element.opening_element.name) else {
            continue;
        };
        for (span, params) in children_functions(element) {
            sites.push((
                span,
                ControlArgument {
                    component: component.clone(),
                    reads: reads(params, scoping, nodes),
                    names: None,
                },
            ));
        }
    }
    if sites.is_empty() {
        return ControlArguments::default();
    }
    // The innermost function wins: an element under two render props is
    // drawn with the nearer one's argument.
    sites.sort_by_key(|(span, _)| span.end - span.start);

    let mut out = ControlArguments::new();
    for node in nodes.iter() {
        let AstKind::JSXElement(element) = node.kind() else {
            continue;
        };
        let at = element.span;
        if let Some((_, argument)) = sites
            .iter()
            .find(|(span, _)| span.start < at.start && at.end <= span.end)
        {
            out.insert(at.start, argument.clone());
        }
    }
    out
}

/// The component a tag names, as a dotted path from the binding: `Field`,
/// or `Form.Field` for a namespace import or a compound component's
/// static. A lowercase tag is a host element, and `this.X` no import.
fn component_path(name: &JSXElementName<'_>) -> Option<String> {
    match name {
        JSXElementName::IdentifierReference(tag) => Some(tag.name.to_string()),
        JSXElementName::MemberExpression(member) => {
            let mut path = vec![member.property.name.as_str()];
            let mut object = &member.object;
            loop {
                match object {
                    JSXMemberExpressionObject::IdentifierReference(root) => {
                        path.push(root.name.as_str());
                        break;
                    }
                    JSXMemberExpressionObject::MemberExpression(inner) => {
                        path.push(inner.property.name.as_str());
                        object = &inner.object;
                    }
                    JSXMemberExpressionObject::ThisExpression(_) => return None,
                }
            }
            path.reverse();
            Some(path.join("."))
        }
        _ => None,
    }
}

/// `{(control) => ...}` as a child, or `children={(control) => ...}`.
fn children_functions<'e, 'a>(
    element: &'e JSXElement<'a>,
) -> Vec<(Span, &'e FormalParameters<'a>)> {
    let mut out = Vec::new();
    for child in &element.children {
        if let JSXChild::ExpressionContainer(container) = child {
            if let Some(found) = function_of(&container.expression) {
                out.push(found);
            }
        }
    }
    for item in &element.opening_element.attributes {
        let JSXAttributeItem::Attribute(attr) = item else {
            continue;
        };
        if !matches!(&attr.name, JSXAttributeName::Identifier(name) if name.name == "children") {
            continue;
        }
        if let Some(JSXAttributeValue::ExpressionContainer(container)) = &attr.value {
            if let Some(found) = function_of(&container.expression) {
                out.push(found);
            }
        }
    }
    out
}

fn function_of<'e, 'a>(
    expression: &'e JSXExpression<'a>,
) -> Option<(Span, &'e FormalParameters<'a>)> {
    match expression.as_expression()?.without_parentheses() {
        Expression::ArrowFunctionExpression(function) => Some((function.span, &function.params)),
        Expression::FunctionExpression(function) => Some((function.span, &function.params)),
        _ => None,
    }
}

/// What the function reads of its first argument.
fn reads(params: &FormalParameters<'_>, scoping: &Scoping, nodes: &AstNodes<'_>) -> ControlReads {
    if params.rest.is_some() {
        return ControlReads::Opaque;
    }
    let Some(first) = params.items.first() else {
        return ControlReads::Ignored;
    };
    match &first.pattern {
        BindingPattern::BindingIdentifier(id) => {
            let Some(symbol) = id.symbol_id.get() else {
                return ControlReads::Opaque;
            };
            let mut props = Vec::new();
            for reference in scoping.get_resolved_references(symbol) {
                let parent = nodes.parent_kind(reference.node_id());
                match parent {
                    AstKind::StaticMemberExpression(member) => {
                        props.push(member.property.name.to_string());
                    }
                    _ => return ControlReads::Opaque,
                }
            }
            settle(props)
        }
        BindingPattern::ObjectPattern(pattern) => {
            if pattern.rest.is_some() {
                return ControlReads::Opaque;
            }
            let mut props = Vec::new();
            for property in &pattern.properties {
                match property.key.static_name() {
                    Some(name) if !property.computed => props.push(name.to_string()),
                    _ => return ControlReads::Opaque,
                }
            }
            settle(props)
        }
        _ => ControlReads::Opaque,
    }
}

fn settle(mut props: Vec<String>) -> ControlReads {
    if props.is_empty() {
        return ControlReads::Ignored;
    }
    props.sort();
    props.dedup();
    ControlReads::Props(props)
}

/// The platform a compile is for, which decides the manifest's half.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ControlPlatform {
    Web,
    Native,
}

/// A component's naming props on the Web and on Native.
type PlatformNames = (Option<Vec<String>>, Option<Vec<String>>);

/// Manifests' control names, keyed by the module a caller imports from and
/// the name it imports.
#[derive(Debug, Default, Clone)]
pub struct ControlNameTable {
    entries: HashMap<(String, String), PlatformNames>,
}

impl ControlNameTable {
    pub fn insert(
        &mut self,
        module: &str,
        name: &str,
        web: Option<Vec<String>>,
        native: Option<Vec<String>>,
    ) {
        self.entries
            .insert((module.to_string(), name.to_string()), (web, native));
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    /// `component` is the tag's dotted path. Its first segment is the import;
    /// the rest is a member of a namespace (`import * as Form`, so
    /// `Form.Field` is the package's `Field`) or a static of the imported
    /// component, which the manifest lists under the dotted name.
    fn names(
        &self,
        component: &str,
        imports: &[crate::ImportBinding],
        platform: ControlPlatform,
    ) -> Option<Vec<String>> {
        let (local, member) = match component.split_once('.') {
            Some((local, member)) => (local, Some(member)),
            None => (component, None),
        };
        let import = imports.iter().find(|import| import.local == local)?;
        let name = match (import.imported.as_str(), member) {
            ("*", None) => return None,
            ("*", Some(member)) => member.to_string(),
            (imported, None) => imported.to_string(),
            (imported, Some(member)) => format!("{imported}.{member}"),
        };
        let (web, native) = self.entries.get(&(import.source.clone(), name))?;
        match platform {
            ControlPlatform::Web => web.clone(),
            ControlPlatform::Native => native.clone(),
        }
    }
}

/// Fills in, for each element drawn under a render prop, which of the
/// argument's props name the control on `platform` (#2852).
pub fn apply_control_names(
    output: &mut crate::ParseOutput,
    table: &ControlNameTable,
    platform: ControlPlatform,
) {
    if table.is_empty() {
        return;
    }
    let imports = &output.imports;
    for root in &mut output.roots {
        resolve_node(&mut root.node, imports, table, platform);
    }
}

fn resolve_node(
    node: &mut hozo_ir::Node,
    imports: &[crate::ImportBinding],
    table: &ControlNameTable,
    platform: ControlPlatform,
) {
    if let Some(argument) = &mut node.props.control {
        argument.names = table.names(&argument.component, imports, platform);
    }
    for prop in &mut node.props.passthrough {
        for nested in &mut prop.nested {
            resolve_node(&mut nested.node, imports, table, platform);
        }
    }
    for child in &mut node.children {
        match child {
            hozo_ir::Child::Node(inner) => resolve_node(inner, imports, table, platform),
            hozo_ir::Child::Verbatim { nested, .. } => {
                for entry in nested {
                    resolve_node(&mut entry.node, imports, table, platform);
                }
            }
            hozo_ir::Child::Text(_) => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use oxc_allocator::Allocator;
    use oxc_parser::Parser;
    use oxc_span::SourceType;

    /// What the element whose tag is `TextInput` is drawn with.
    fn argument_of_text_input(source: &str) -> Option<ControlArgument> {
        let allocator = Allocator::default();
        let ret = Parser::new(&allocator, source, SourceType::tsx()).parse();
        let found = analyze(&ret.program);
        let at = source.find("<TextInput").expect("a TextInput") as u32;
        found.get(&at).cloned()
    }

    fn reads_of(body: &str) -> ControlReads {
        let source = format!("<Field label=\"Name\">{{{body}}}</Field>");
        argument_of_text_input(&source)
            .expect("drawn under Field")
            .reads
    }

    #[test]
    fn member_reads_are_listed() {
        assert_eq!(
            reads_of("(control) => <TextInput nativeID={control.id} />"),
            ControlReads::Props(vec!["id".to_string()])
        );
    }

    #[test]
    fn a_destructured_argument_lists_its_keys() {
        assert_eq!(
            reads_of("({ id, accessibilityLabel }) => <TextInput nativeID={id} />"),
            ControlReads::Props(vec!["accessibilityLabel".to_string(), "id".to_string()])
        );
    }

    #[test]
    fn no_argument_or_an_unread_one_is_ignored() {
        assert_eq!(reads_of("() => <TextInput />"), ControlReads::Ignored);
        assert_eq!(
            reads_of("(control) => <TextInput />"),
            ControlReads::Ignored
        );
    }

    #[test]
    fn a_spread_or_a_hand_off_cannot_be_followed() {
        assert_eq!(
            reads_of("(control) => <TextInput {...control} />"),
            ControlReads::Opaque
        );
        assert_eq!(
            reads_of("(control) => <TextInput {...wire(control)} />"),
            ControlReads::Opaque
        );
        assert_eq!(
            reads_of("({ id, ...rest }) => <TextInput nativeID={id} {...rest} />"),
            ControlReads::Opaque
        );
    }

    #[test]
    fn children_as_a_prop_counts() {
        let found =
            argument_of_text_input("<Field children={() => <TextInput />} />").expect("drawn");
        assert_eq!(found.component, "Field");
        assert_eq!(found.reads, ControlReads::Ignored);
    }

    #[test]
    fn the_nearest_render_prop_wins() {
        let found = argument_of_text_input(
            "<Field>{(c) => <Other>{(d) => <TextInput nativeID={d.id} />}</Other>}</Field>",
        )
        .expect("drawn");
        assert_eq!(found.component, "Other");
    }

    #[test]
    fn a_member_tag_is_recorded_as_its_path() {
        let found = argument_of_text_input(
            "<UI.Form.Field>{(c) => <TextInput nativeID={c.id} />}</UI.Form.Field>",
        )
        .expect("drawn");
        assert_eq!(found.component, "UI.Form.Field");
    }

    #[test]
    fn a_member_tag_resolves_through_a_namespace_or_a_static() {
        let mut table = ControlNameTable::default();
        table.insert("acme", "Field", Some(vec!["id".into()]), None);
        table.insert("acme", "Form.Field", Some(vec!["inputId".into()]), None);
        let import = |imported: &str, local: &str| crate::ImportBinding {
            source: "acme".into(),
            imported: imported.into(),
            local: local.into(),
        };
        let web = |component: &str, imports: &[crate::ImportBinding]| {
            table.names(component, imports, ControlPlatform::Web)
        };
        let namespace = [import("*", "A")];
        assert_eq!(web("A.Field", &namespace), Some(vec!["id".to_string()]));
        assert_eq!(
            web("A.Form.Field", &namespace),
            Some(vec!["inputId".to_string()])
        );
        assert_eq!(web("A", &namespace), None);
        let named = [import("Form", "F")];
        assert_eq!(web("F.Field", &named), Some(vec!["inputId".to_string()]));
        assert_eq!(web("F.Other", &named), None);
        assert_eq!(web("Other.Field", &named), None);
    }

    #[test]
    fn an_element_outside_any_render_prop_has_none() {
        assert_eq!(argument_of_text_input("<Field><TextInput /></Field>"), None);
    }
}
