//! Explicit RFC010 caller inspection, never an ordinary parse pass or a style
//! resolver. Sites are tied to import symbols, not tag spelling or regexes.
use std::cell::OnceCell;
use std::collections::HashMap;

use crate::{dynamic_class, rest, source_type_for_file, ClosedList, ParseSyntaxError};
use hozo_ir::SourceSpan;
use oxc_allocator::Allocator;
use oxc_ast::{ast::*, AstKind};
use oxc_parser::Parser;
use oxc_semantic::SemanticBuilder;
use oxc_span::GetSpan;

pub struct OwnerSlotBinding {
    pub source: String,
    pub imported: String,
    pub class_prop: String,
    pub prepared_prop: Option<String>,
}

pub struct OwnerSlotSite {
    pub target: usize,
    pub span: SourceSpan,
    pub classes: Option<String>,
    /// A `nonliteral` value the compiler reads in part, written to compile
    /// without this module (`CLOSED_LIST_JOIN`).
    pub list: Option<ClosedList>,
    /// A spread stands before the class prop. The prop replaces the spread's
    /// value of the same name, and no other.
    pub after_spread: bool,
    pub reason: Option<&'static str>,
}

pub struct OwnerSlotInspection {
    pub insertion_offset: u32,
    pub sites: Vec<OwnerSlotSite>,
    pub diagnostics: Vec<ParseSyntaxError>,
}

pub fn inspect_owner_class_slots(
    source: &str,
    targets: &[OwnerSlotBinding],
    file: Option<&str>,
) -> OwnerSlotInspection {
    let allocator = Allocator::default();
    let parsed = Parser::new(&allocator, source, source_type_for_file(file)).parse();
    let mut out = OwnerSlotInspection {
        insertion_offset: parsed
            .program
            .directives
            .last()
            .map(|directive| directive.span.end)
            .or_else(|| {
                parsed
                    .program
                    .hashbang
                    .as_ref()
                    .map(|hashbang| hashbang.span.end)
            })
            .unwrap_or(0),
        sites: Vec::new(),
        diagnostics: Vec::new(),
    };
    let built = SemanticBuilder::new_compiler()
        .with_build_nodes(true)
        .build(&parsed.program);
    for error in parsed.diagnostics.iter().chain(built.diagnostics.iter()) {
        out.diagnostics.push(ParseSyntaxError {
            message: error.message.to_string(),
            span: error
                .labels
                .first()
                .map_or(SourceSpan { start: 0, end: 0 }, |label| SourceSpan {
                    start: label.offset(),
                    end: label.offset() + label.len(),
                }),
        });
    }
    if !out.diagnostics.is_empty() {
        return out;
    }
    let bindings = OnceCell::new();
    let units = Default::default();
    let closed_list = |expression: &JSXExpression| {
        let bindings = bindings.get_or_init(|| {
            let imports = dynamic_class::helper_import_offsets(&parsed.module_record, &[]);
            rest::analyze_with_imports(&parsed.program, &imports)
        });
        dynamic_class::closed_list(
            expression,
            source,
            &dynamic_class::Joiners {
                module_record: &parsed.module_record,
                helpers: &[],
                import_refs: &bindings.imports,
                constants: &bindings.constants,
                units: &units,
            },
        )
    };
    let semantic = built.semantic;
    let scoping = semantic.scoping();
    let mut uses: HashMap<u32, Vec<(usize, bool)>> = HashMap::new();
    for statement in &parsed.program.body {
        let Statement::ImportDeclaration(import) = statement else {
            continue;
        };
        if import.import_kind == ImportOrExportKind::Type {
            continue;
        }
        for specifier in import.specifiers.iter().flatten() {
            let (local, named) = match specifier {
                ImportDeclarationSpecifier::ImportSpecifier(specifier)
                    if specifier.import_kind != ImportOrExportKind::Type =>
                {
                    (&specifier.local, Some(specifier.imported.name()))
                }
                ImportDeclarationSpecifier::ImportNamespaceSpecifier(specifier) => {
                    (&specifier.local, None)
                }
                _ => continue,
            };
            for (index, target) in targets.iter().enumerate() {
                if import.source.value != target.source
                    || named
                        .as_ref()
                        .is_some_and(|name| name.as_str() != target.imported)
                {
                    continue;
                }
                let symbol = local.symbol_id.get().filter(|symbol| {
                    scoping.symbol_redeclarations(*symbol).is_empty()
                        && !scoping
                            .get_resolved_references(*symbol)
                            .any(|r| r.is_write())
                });
                let Some(symbol) = symbol else {
                    out.sites.clear();
                    out.diagnostics.push(ParseSyntaxError {
                        message: format!("Owner import `{}` is unresolved, redeclared or reassigned; caller sites are not assessed.", local.name),
                        span: SourceSpan { start: local.span.start, end: local.span.end },
                    });
                    return out;
                };
                for reference in scoping.get_resolved_references(symbol) {
                    let start = semantic.nodes().get_node(reference.node_id()).span().start;
                    uses.entry(start)
                        .or_default()
                        .push((index, named.is_none()));
                }
            }
        }
    }
    for node in semantic.nodes().iter() {
        let AstKind::JSXOpeningElement(opening) = node.kind() else {
            continue;
        };
        let (start, member) = match &opening.name {
            JSXElementName::IdentifierReference(id) => (id.span.start, None),
            JSXElementName::MemberExpression(member) => {
                let Some(object) = member.object.get_identifier() else {
                    continue;
                };
                (object.span.start, Some(member.property.name.as_str()))
            }
            _ => continue,
        };
        let Some(bindings) = uses.get(&start) else {
            continue;
        };
        for &(index, namespace) in bindings {
            let binding = &targets[index];
            if namespace != member.is_some() || member.is_some_and(|name| name != binding.imported)
            {
                continue;
            }
            let attributes: Vec<_> = opening
                .attributes
                .iter()
                .filter_map(|item| match item {
                    JSXAttributeItem::Attribute(attribute) => Some(attribute),
                    _ => None,
                })
                .collect();
            let named = |attribute: &&oxc_allocator::Box<'_, JSXAttribute<'_>>, name: &str| matches!(&attribute.name, JSXAttributeName::Identifier(id) if id.name == name);
            let classes: Vec<_> = attributes
                .iter()
                .filter(|attr| named(attr, &binding.class_prop))
                .collect();
            if classes.is_empty() {
                continue;
            }
            let spreads = || {
                opening.attributes.iter().filter_map(|item| match item {
                    JSXAttributeItem::SpreadAttribute(spread) => Some(spread.span.start),
                    _ => None,
                })
            };
            let class_at = classes[0].span.start;
            let after_spread = spreads().any(|at| at < class_at);
            let reason = if namespace {
                Some("namespace-import")
            } else if spreads().any(|at| at > class_at) {
                Some("spread")
            } else if classes.len() != 1 {
                Some("duplicate-class")
            } else if binding
                .prepared_prop
                .as_deref()
                .is_some_and(|prop| attributes.iter().any(|attr| named(attr, prop)))
            {
                Some("prepared-present")
            } else {
                None
            };
            for attribute in classes {
                let literal = match &attribute.value {
                    Some(JSXAttributeValue::StringLiteral(literal)) => {
                        Some(literal.value.to_string())
                    }
                    Some(JSXAttributeValue::ExpressionContainer(container)) => match &container
                        .expression
                    {
                        JSXExpression::StringLiteral(literal) => Some(literal.value.to_string()),
                        _ => None,
                    },
                    _ => None,
                };
                let list = match &attribute.value {
                    Some(JSXAttributeValue::ExpressionContainer(container))
                        if reason.is_none() && literal.is_none() =>
                    {
                        closed_list(&container.expression)
                    }
                    _ => None,
                };
                let reason = reason.or_else(|| literal.is_none().then_some("nonliteral"));
                let span = attribute.span();
                out.sites.push(OwnerSlotSite {
                    target: index,
                    span: SourceSpan {
                        start: span.start,
                        end: span.end,
                    },
                    classes: reason.is_none().then_some(literal).flatten(),
                    list,
                    after_spread,
                    reason,
                });
            }
        }
    }
    out.sites.sort_by_key(|site| (site.span.start, site.target));
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    fn inspect(source: &str) -> OwnerSlotInspection {
        inspect_owner_class_slots(
            source,
            &[OwnerSlotBinding {
                source: "@hozo/patterns".into(),
                imported: "BottomSheet".into(),
                class_prop: "handleClassName".into(),
                prepared_prop: Some("hozoHandleStyle".into()),
            }],
            None,
        )
    }
    #[test]
    fn import_symbols_distinguish_aliases_shadowing_foreign_modules_and_type_imports() {
        let source = r#"import {BottomSheet as Sheet} from '@hozo/patterns';
          import {BottomSheet} from 'other'; import type {BottomSheet as Type} from '@hozo/patterns';
          const a=<Sheet handleClassName="p-2"/>;
          function X(Sheet){return <Sheet handleClassName="p-3"/>}
          const b=<BottomSheet handleClassName="p-4"/>; const c=<Type handleClassName="p-5"/>;"#;
        let result = inspect(source);
        assert!(result.diagnostics.is_empty());
        assert_eq!(result.sites.len(), 1);
        let site = &result.sites[0];
        assert_eq!(site.classes.as_deref(), Some("p-2"));
        assert_eq!(
            &source[site.span.start as usize..site.span.end as usize],
            "handleClassName=\"p-2\""
        );
    }
    #[test]
    fn unsafe_attribute_shapes_and_namespace_imports_remain_explicit() {
        for (props, reason) in [
            ("handleClassName=\"p-2\" {...props}", "spread"),
            ("{...first} handleClassName=\"p-2\" {...props}", "spread"),
            (
                "handleClassName=\"p-2\" handleClassName=\"p-3\"",
                "duplicate-class",
            ),
            (
                "handleClassName=\"p-2\" hozoHandleStyle={mine}",
                "prepared-present",
            ),
            ("handleClassName={input.value}", "nonliteral"),
        ] {
            let result = inspect(&format!(
                "import {{BottomSheet}} from '@hozo/patterns'; const a=<BottomSheet {props}/>"
            ));
            assert!(!result.sites.is_empty());
            assert!(result.sites.iter().all(|site| site.reason == Some(reason)
                && site.classes.is_none()
                && site.list.is_none()));
        }
        let result = inspect("import * as UI from '@hozo/patterns'; const a=<UI.BottomSheet handleClassName=\"p-2\"/>");
        assert_eq!(result.sites[0].reason, Some("namespace-import"));
        let reassigned = inspect("import {BottomSheet} from '@hozo/patterns'; BottomSheet=Other; const a=<BottomSheet handleClassName=\"p-2\"/>");
        assert!(reassigned.sites.is_empty());
        assert!(!reassigned.diagnostics.is_empty());
        assert!(
            !inspect("import {BottomSheet} from '@hozo/patterns'; const broken = ;")
                .diagnostics
                .is_empty()
        );
    }

    #[test]
    fn a_spread_before_the_class_prop_is_told_and_does_not_hide_the_value() {
        for (props, after_spread) in [
            ("handleClassName=\"p-2\"", false),
            ("{...props} open handleClassName=\"p-2\"", true),
        ] {
            let result = inspect(&format!(
                "import {{BottomSheet}} from '@hozo/patterns'; const a=<BottomSheet {props}/>"
            ));
            let [site] = result.sites.as_slice() else {
                panic!("{props}: {} sites", result.sites.len());
            };
            assert_eq!(site.reason, None, "{props}");
            assert_eq!(site.classes.as_deref(), Some("p-2"));
            assert_eq!(site.after_spread, after_spread);
        }
    }

    /// The closed list of `handleClassName={value}` in a module that has two
    /// class constants, a joiner by another name, and a function's parameters.
    fn closed(value: &str) -> Option<String> {
        read(value).map(|(list, _)| list)
    }

    /// `value` with the mark for its caller's half written in it.
    fn marked(value: &str) -> Option<String> {
        read(value)?.1
    }

    fn read(value: &str) -> Option<(String, Option<String>)> {
        let source = format!(
            "import {{BottomSheet}} from '@hozo/patterns';
             import {{cx as join}} from '@hozo/core';
             import clsx from 'clsx';
             import {{twMerge}} from 'tailwind-merge';
             const own = 'p-2 hover:bg-red-500';
             const other = 'm-2';
             const card = 'card p-2';
             export const F = ({{className, on, next, shadow}}) =>
               <BottomSheet {{...on}} handleClassName={{{value}}}/>;"
        );
        let result = inspect(&source);
        assert!(result.diagnostics.is_empty(), "{value}");
        let [site] = result.sites.as_slice() else {
            panic!("{value}: {} sites", result.sites.len());
        };
        assert_eq!(site.reason, Some("nonliteral"), "{value}");
        assert!(site.classes.is_none());
        let list = site.list.clone()?;
        let marked = list.caller.map(|mark| {
            let mut value = value.to_string();
            let start = site.span.start as usize + "handleClassName={".len();
            value.insert_str(mark.at as usize - start, &mark.text);
            value
        });
        Some((list.source, marked))
    }

    #[test]
    fn a_list_with_a_caller_s_part_is_closed_over_its_constants_and_joiners() {
        const OWN: &str = "\"p-2 hover:bg-red-500\"";
        for (value, list) in [
            (
                "join(own, className)",
                format!("__hozoCx({OWN}, className)"),
            ),
            (
                "clsx('p-4', className)",
                "__hozoCx('p-4', className)".into(),
            ),
            // A condition is asked where it stands, once, as written.
            (
                "join(own, next() ? other : 'm-4', className)",
                format!("__hozoCx({OWN}, next() ? \"m-2\" : 'm-4', className)"),
            ),
            (
                "join(on && other, className)",
                "__hozoCx(on && \"m-2\", className)".into(),
            ),
            (
                "`${own} ${className}`",
                format!("`${{{OWN}}} ${{className}}`"),
            ),
            // What is carried keeps the author's names, a joiner's too.
            (
                "join(own, on && join(className, on.name))",
                format!("__hozoCx({OWN}, on && join(className, on.name))"),
            ),
            ("join(own, ...on)", format!("__hozoCx({OWN}, ...on)")),
        ] {
            assert_eq!(closed(value).as_deref(), Some(list.as_str()), "{value}");
        }
    }

    #[test]
    fn a_list_tells_where_its_caller_s_half_begins() {
        for (value, with_mark) in [
            (
                "join(own, className)",
                "join(own, 'hozo-caller', className)",
            ),
            (
                "join(own, on && other, className, next())",
                "join(own, on && other, 'hozo-caller', className, next())",
            ),
            (
                "join(own, on && join(className, on.name))",
                "join(own, 'hozo-caller', on && join(className, on.name))",
            ),
            (
                "join(own, join(other, className))",
                "join(own, join(other, 'hozo-caller', className))",
            ),
            ("join(own, ...on)", "join(own, 'hozo-caller', ...on)"),
            (
                "`${own} ${className} `",
                "`${own} hozo-caller ${className} `",
            ),
            (
                "`p-4 ${on ? other : 'm-4'} ${className}`",
                "`p-4 ${on ? other : 'm-4'} hozo-caller ${className}`",
            ),
            (
                "className ? `${own} ${className}` : own",
                "className ? `${own} hozo-caller ${className}` : own",
            ),
        ] {
            assert_eq!(marked(value).as_deref(), Some(with_mark), "{value}");
        }
        // What follows the mark would not all be the caller's.
        for value in [
            "join(className, own)",
            "join(own, className, on && other)",
            "`${className} p-4`",
        ] {
            assert!(closed(value).is_some(), "{value}");
            assert_eq!(marked(value), None, "{value}");
        }
    }

    #[test]
    fn the_same_list_written_as_a_condition_is_closed_once() {
        const LIST: &str = "__hozoCx(\"p-2 hover:bg-red-500\", className)";
        for value in [
            "className ? `${own} ${className}` : own",
            "className ? `p-2 hover:bg-red-500 ${className}` : own",
            "className ? `${own}  ${className} ` : 'p-2 hover:bg-red-500'",
        ] {
            assert_eq!(closed(value).as_deref(), Some(LIST), "{value}");
        }
        // These say something else, and the branch that has the `hover:` is
        // one the compiler carries.
        for value in [
            // Another list without a caller's.
            "className ? `${own} ${className}` : other",
            // Asked of one value, added from another.
            "on ? `${own} ${className}` : own",
            // No space: the two make one class.
            "className ? `${own}${className}` : own",
            "className ? `${own} ${className}-x` : own",
        ] {
            assert_eq!(closed(value), None, "{value}");
        }
    }

    #[test]
    fn a_list_the_compiler_cannot_split_stays_the_author_s() {
        for value in [
            // Nothing of the caller's, and nothing of the component's.
            "join(own, on && other)",
            "join(className)",
            "className",
            "className ? ` ${className}` : ''",
            // A project's class is in the string, so the whole string would
            // weigh what a caller's does.
            "join(card, className)",
            "`card p-2 ${className}`",
            "className ? `${card} ${className}` : card",
            // A merge reads both halves by name.
            "twMerge(own, className)",
            // A parameter is not the constant it hides.
            "join(shadow, className)",
        ] {
            assert_eq!(closed(value), None, "{value}");
        }
        // The name the closed list uses is the author's here.
        assert_eq!(closed("join('p-2', __hozoCx)"), None);
    }
}
