//! Which classes in a module's class props React Native cannot draw (#1165).
//!
//! The static backend reports a Web-only class on an element it lowers. A
//! class list handed to a pattern -- `sheetClassName={sheet}` on a
//! `BottomSheet`, which is an ordinary component to the compiler -- went to
//! the runtime resolver unexamined, so a `before:` grabber or a `backdrop:`
//! scrim was missing on Native and nothing said so.
//!
//! The verdict is deliberately narrow: only what no route can supply.
//! `hover:`, `aria-*:`, `data-*:` and `disabled:` are left alone, because a
//! pattern's Native half may hand its resolver exactly that state (#886,
//! `hozoClasses(rowClassName, { 'aria-selected': ... })`); calling them
//! missing would be wrong for the components that do. What is reported is
//! a pseudo-element (but `placeholder:`, which a `TextInput` carries as
//! a prop), a relation to another element (`peer-`, `has-`, `focus-within:`),
//! a question only a browser can answer (`supports-`, `visited:`, `target:`,
//! form validation, an arbitrary selector or at-rule), and a property
//! React Native has no style for.

use std::collections::HashMap;

use hozo_ir::{
    Child, Condition, Diagnostic, DiagnosticCode, FormState, Node, PseudoElement, Severity,
    StyleDeclaration, StyleProperty,
};

/// How much a class's absence matters on Native.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NativeClassKind {
    /// Something the Web draws and Native does not: a marker, a scrim, a
    /// position.
    Missing,
    /// Something with no meaning on a touch screen or no declarative form
    /// on Native: a cursor shape, a CSS transition. Nothing is missing that
    /// the reader would see as broken.
    Cosmetic,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NativeClassVerdict {
    pub kind: NativeClassKind,
    pub reason: String,
}

/// Why a condition can never be true on React Native, whatever renders it.
fn never_on_native(condition: &Condition) -> Option<String> {
    match condition {
        Condition::PseudoElement(PseudoElement::Placeholder) => None,
        Condition::PseudoElement(pseudo) => Some(format!(
            "`{}:` styles a pseudo-element, which React Native does not have",
            pseudo.variant_name()
        )),
        Condition::Peer(_) => {
            Some("`peer-…:` is a sibling selector, and React Native has none".into())
        }
        Condition::In(_) => {
            Some("`in-…:` asks about any ancestor, and React Native has no selector to ask".into())
        }
        Condition::Inert => {
            Some("`inert:` needs the `inert` attribute, which React Native does not have".into())
        }
        Condition::Has(_) | Condition::HasSelector(_) => {
            Some("`has-…:` asks about descendants, which React Native cannot".into())
        }
        Condition::FocusWithin => Some(
            "`focus-within:` asks about focus inside an element, which React Native cannot".into(),
        ),
        Condition::Supports(_) => Some("`supports-…:` is a CSS feature query".into()),
        Condition::Visited => Some("`visited:` needs a browsing history".into()),
        Condition::Target => Some("`target:` needs a document URL fragment".into()),
        Condition::Open => Some("`open:` needs an open state Details does not share".into()),
        Condition::Control(state) => Some(format!(
            "`{}:` needs a checkbox, a radio or a default button, which React Native does not have",
            state.variant_name()
        )),
        Condition::FormState(FormState::ReadOnly) => None,
        Condition::FormState(state) => Some(format!(
            "`{}:` is the DOM's constraint validation, which React Native does not have",
            state.variant_name()
        )),
        Condition::ArbitrarySelector(selector) => Some(format!(
            "`[{selector}]:` is a CSS selector, and React Native has none"
        )),
        Condition::ArbitraryAtRule(rule) => Some(format!("`[{rule}]:` is a CSS at-rule")),
        Condition::All(conditions) => conditions.iter().find_map(never_on_native),
        Condition::Not(inner) | Condition::Group(inner) => never_on_native(inner),
        _ => None,
    }
}

fn cosmetic(property: &StyleProperty) -> bool {
    matches!(
        property,
        StyleProperty::Cursor(..)
            | StyleProperty::TransitionProperty(..)
            | StyleProperty::TransitionDuration(..)
            | StyleProperty::TransitionDelay(..)
            | StyleProperty::TransitionTimingFunction(..)
    )
}

/// What React Native makes of one class: `None` when it can draw it, or
/// when it may, given state its owner supplies.
pub fn native_class_verdict(class_name: &str) -> Option<NativeClassVerdict> {
    let utility =
        hozo_parser::resolve_class_name(class_name)?.on(hozo_ir::CompileTarget::Native)?;
    if utility.important {
        return Some(NativeClassVerdict {
            kind: NativeClassKind::Missing,
            reason: hozo_parser::IMPORTANT_NOT_LOWERED.into(),
        });
    }
    let mut found: Option<NativeClassVerdict> = None;
    for (condition, properties) in &utility.groups {
        if let Some(reason) = never_on_native(condition) {
            return Some(NativeClassVerdict {
                kind: NativeClassKind::Missing,
                reason,
            });
        }
        for property in properties {
            let Some(reason) = property.unsupported_on_native() else {
                continue;
            };
            let kind = if cosmetic(property) {
                NativeClassKind::Cosmetic
            } else {
                NativeClassKind::Missing
            };
            if kind == NativeClassKind::Missing {
                return Some(NativeClassVerdict { kind, reason });
            }
            found.get_or_insert(NativeClassVerdict { kind, reason });
        }
    }
    found
}

/// A class in a module's class prop that React Native cannot draw.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NativeClassFinding {
    pub element: String,
    pub prop: String,
    pub class_name: String,
    pub kind: NativeClassKind,
    pub reason: String,
    pub span: hozo_ir::SourceSpan,
    /// The element's name; see `RuntimeClassList::element_span`.
    pub element_span: hozo_ir::SourceSpan,
}

/// Every class in the module's class props that React Native cannot draw,
/// once per element, prop and class.
///
/// A class the verdict calls missing is left out when the element is one the
/// static backend lowers and the backend draws it there: `max-h-[85vh]` on a
/// Dialog becomes a runtime viewport size, `backdrop:bg-*` its scrim. The
/// verdict cannot know that; it answers for a class string resolved on
/// device, where neither works (#1313).
pub fn native_class_report(source: &str) -> Vec<NativeClassFinding> {
    let parsed = hozo_parser::parse_tsx(source);
    let lowered = lowered_by_span(&parsed);
    native_class_findings(&parsed.runtime_class_lists)
        .into_iter()
        .filter(|finding| !drawn_where_written(&lowered, finding, source))
        .collect()
}

/// The classes the verdict calls missing that the static backend draws on
/// the element they are written on: what `native_class_report` leaves out.
///
/// For a reader that also checks loose string literals with the verdict,
/// such as the /docs Native status, so a class the report cleared is not
/// reported again from the literal it came from.
pub fn native_classes_drawn_statically(source: &str) -> Vec<String> {
    let parsed = hozo_parser::parse_tsx(source);
    let lowered = lowered_by_span(&parsed);
    let mut out: Vec<String> = native_class_findings(&parsed.runtime_class_lists)
        .into_iter()
        .filter(|finding| drawn_where_written(&lowered, finding, source))
        .map(|finding| finding.class_name)
        .collect();
    out.sort();
    out.dedup();
    out
}

/// The class props written on an element the compiler does not lower: a
/// component, which is handed the class list as a prop and resolves it
/// itself, in its own file's compile or on device. Inspection evidence
/// (`hozo show`), from the parse the backend lowered: whether an element is
/// a primitive depends on what it was imported from.
pub fn component_class_lists(
    parsed: &hozo_parser::ParseOutput,
) -> Vec<&hozo_parser::RuntimeClassList> {
    let mut lowered = std::collections::HashSet::new();
    for root in &parsed.roots {
        every_lowered(&root.node, &mut lowered);
    }
    parsed
        .runtime_class_lists
        .iter()
        .filter(|list| !lowered.contains(&list.element_span.start))
        .collect()
}

/// Every lowered element's opening tag, including the primitives nested in
/// a carried expression or a carried prop, which `lowered_nodes` skips.
fn every_lowered(node: &Node, out: &mut std::collections::HashSet<u32>) {
    out.insert(node.opening_tag_span.start);
    for prop in &node.props.passthrough {
        for nested in &prop.nested {
            every_lowered(&nested.node, out);
        }
    }
    for child in &node.children {
        match child {
            Child::Node(child) => every_lowered(child, out),
            Child::Verbatim { nested, .. } => {
                for entry in nested {
                    every_lowered(&entry.node, out);
                }
            }
            Child::Text(_) => {}
        }
    }
}

fn lowered_by_span(parsed: &hozo_parser::ParseOutput) -> HashMap<u32, &Node> {
    let mut lowered = HashMap::new();
    for root in &parsed.roots {
        lowered_nodes(&root.node, &mut lowered);
    }
    lowered
}

/// Whether the static backend draws `finding`'s class on the element it is
/// written on.
///
/// Answered by the backend itself rather than a second list of exceptions:
/// the element is lowered again with that one class in the prop, and the
/// class is drawn unless the backend refuses it. It only ever clears a
/// finding the verdict made: a class alone on an element can draw an
/// unrelated warning, such as text styles on a box with no text yet.
fn drawn_where_written(
    lowered: &HashMap<u32, &Node>,
    finding: &NativeClassFinding,
    source: &str,
) -> bool {
    let Some(node) = lowered.get(&finding.element_span.start) else {
        return false;
    };
    let Some(utility) = hozo_parser::resolve_class_name(&finding.class_name) else {
        return false;
    };
    let declarations: Vec<StyleDeclaration> = utility
        .groups
        .iter()
        .flat_map(|(condition, properties)| {
            properties.iter().map(|property| StyleDeclaration {
                property: property.clone(),
                condition: condition.clone(),
                source: Default::default(),
            })
        })
        .collect();
    if declarations.is_empty() {
        return false;
    }
    // Read at build time at all: a class that only reaches the runtime
    // resolver -- `cx(panel, className)` left whole -- is dropped there even
    // on a Dialog, whatever the backend would have made of it.
    let compiled = if finding.prop == "className" {
        Some(&node.style)
    } else {
        node.props
            .class_slots
            .iter()
            .find(|slot| slot.slot.class_prop == finding.prop)
            .map(|slot| &slot.style)
    };
    let read_statically = compiled.is_some_and(|compiled| {
        declarations.iter().all(|declaration| {
            compiled.iter().any(|written| {
                written.property == declaration.property
                    && written.condition == declaration.condition
            })
        })
    });
    if !read_statically {
        return false;
    }
    let mut probe = (*node).clone();
    probe.children.clear();
    probe.class_name_fallback.clear();
    probe.carried_classes.clear();
    if finding.prop == "className" {
        probe.style = declarations;
    } else {
        probe.style.clear();
        let Some(slot) = probe
            .props
            .class_slots
            .iter_mut()
            .find(|slot| slot.slot.class_prop == finding.prop)
        else {
            return false;
        };
        slot.style = declarations;
        slot.fallback.clear();
        slot.carried.clear();
    }
    let out = crate::lower(&probe, source, &hozo_ir::Theme::default());
    !out.diagnostics.iter().any(|diagnostic| {
        matches!(
            diagnostic.code,
            DiagnosticCode::NotWiredOnNative
                | DiagnosticCode::WebOnlyPropertyOnNative
                | DiagnosticCode::TailwindVariantNotSupported
                | DiagnosticCode::TailwindVariantCannotMatch
                | DiagnosticCode::UnreadableArbitraryValue
        )
    })
}

fn native_class_findings(lists: &[hozo_parser::RuntimeClassList]) -> Vec<NativeClassFinding> {
    let mut out: Vec<NativeClassFinding> = Vec::new();
    for list in lists {
        for literal in &list.literals {
            for class_name in literal.split_whitespace() {
                let Some(verdict) = native_class_verdict(class_name) else {
                    continue;
                };
                let seen = out.iter().any(|finding| {
                    finding.element == list.element
                        && finding.prop == list.prop
                        && finding.class_name == class_name
                });
                if !seen {
                    out.push(NativeClassFinding {
                        element: list.element.clone(),
                        prop: list.prop.clone(),
                        class_name: class_name.to_string(),
                        kind: verdict.kind,
                        reason: verdict.reason,
                        span: list.span,
                        element_span: list.element_span,
                    });
                }
            }
        }
    }
    out
}

/// The build's half of the report (#1166): a warning per class React
/// Native cannot draw, in a class prop the Native backend did not read.
///
/// A prop the compiler read whole is left out: anything Native cannot do
/// with its classes was already said, as an error where there is no correct
/// output, and saying it twice would teach a reader to skim. What is left
/// is a class list that reaches the runtime resolver and is dropped there
/// without a word -- a pattern's prop, which the compiler only carries, or
/// a lowered element's `cx(look, className)` it could not take apart.
pub fn native_class_diagnostics(
    parsed: &hozo_parser::ParseOutput,
    source: &str,
) -> Vec<Diagnostic> {
    let lowered = lowered_by_span(parsed);
    // A `Canvas.*` element's classes belong to the Canvas pass, which runs
    // first and says what it cannot paint (`CANVAS_CLASS_NOT_LOWERED`).
    let canvas: Vec<&str> = parsed
        .imports
        .iter()
        .filter(|entry| entry.source == "@hozo/canvas")
        .map(|entry| entry.local.as_str())
        .collect();
    native_class_findings(&parsed.runtime_class_lists)
        .into_iter()
        .filter(|finding| {
            let important_reported = finding.reason == hozo_parser::IMPORTANT_NOT_LOWERED
                && parsed.diagnostics.iter().any(|diagnostic| {
                    diagnostic.code == DiagnosticCode::TailwindImportantNotLowered
                        && diagnostic.span == finding.span
                });
            finding.kind == NativeClassKind::Missing
                && !important_reported
                && !canvas.contains(&finding.element.split('.').next().unwrap_or_default())
                && !lowered
                    .get(&finding.element_span.start)
                    .is_some_and(|node| read_whole(node, &finding.prop))
                && !drawn_where_written(&lowered, finding, source)
        })
        .map(|finding| Diagnostic {
            code: DiagnosticCode::ClassNotDrawnOnNative,
            severity: Severity::Warning,
            message: format!(
                "`{}` in {} on <{}> is not drawn on React Native: {}.",
                finding.class_name,
                finding.prop,
                finding.element,
                finding.reason.trim_end_matches('.')
            ),
            span: finding.span,
        })
        .collect()
}

fn lowered_nodes<'n>(node: &'n Node, out: &mut HashMap<u32, &'n Node>) {
    out.insert(node.opening_tag_span.start, node);
    for child in &node.children {
        if let Child::Node(child) = child {
            lowered_nodes(child, out);
        }
    }
}

/// Whether the static backend read every class `prop` can hold, and so
/// has already said what Native makes of them.
fn read_whole(node: &Node, prop: &str) -> bool {
    if node
        .props
        .passthrough
        .iter()
        .any(|carried| carried.name.as_deref() == Some(prop))
    {
        return false;
    }
    if prop == "className" {
        return node.class_name_fallback.is_empty();
    }
    node.props
        .class_slots
        .iter()
        .find(|slot| slot.slot.class_prop == prop)
        .is_some_and(|slot| slot.fallback.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn kind(class_name: &str) -> Option<NativeClassKind> {
        native_class_verdict(class_name).map(|verdict| verdict.kind)
    }

    #[test]
    fn what_no_route_can_draw_is_missing_and_a_cursor_or_transition_is_cosmetic() {
        assert_eq!(kind("before:block"), Some(NativeClassKind::Missing));
        assert_eq!(kind("after:content-['']"), Some(NativeClassKind::Missing));
        assert_eq!(kind("backdrop:bg-black/50"), Some(NativeClassKind::Missing));
        assert_eq!(
            kind("peer-hover:bg-red-500"),
            Some(NativeClassKind::Missing)
        );
        assert_eq!(kind("[&>*]:p-2"), Some(NativeClassKind::Missing));
        assert_eq!(kind("cursor-not-allowed"), Some(NativeClassKind::Cosmetic));
        assert_eq!(kind("transition-colors"), Some(NativeClassKind::Cosmetic));
        assert_eq!(
            kind("aria-disabled:cursor-not-allowed"),
            Some(NativeClassKind::Cosmetic)
        );
    }

    #[test]
    fn state_an_owner_may_supply_and_ordinary_classes_are_not_reported() {
        for class_name in [
            "p-4",
            "bg-red-500",
            "cursor-pointer",
            "hover:bg-red-500",
            "aria-selected:font-semibold",
            "data-[state=closed]:opacity-0",
            "disabled:opacity-50",
            "placeholder:text-red-500",
            "starting:opacity-0",
            "not-a-class",
        ] {
            assert_eq!(kind(class_name), None, "{class_name}");
        }
    }

    #[test]
    fn a_pattern_class_prop_is_read_through_module_constants_and_ternaries() {
        // `BottomSheet` is an ordinary component to the compiler, so this
        // class list went to React Native's resolver unexamined (#1165).
        let source = r#"
            import { BottomSheet } from '@hozo/patterns'
            const handle = 'flex h-6 before:block before:h-1 cursor-grab'
            const open = 'p-4'
            export function Sheet({ wide }) {
              return <BottomSheet handleClassName={handle} className={wide ? `${open} backdrop:bg-black` : open} />
            }
        "#;
        let report = native_class_report(source);
        let found: Vec<(&str, &str, NativeClassKind)> = report
            .iter()
            .map(|f| (f.prop.as_str(), f.class_name.as_str(), f.kind))
            .collect();
        assert_eq!(
            found,
            vec![
                ("handleClassName", "before:block", NativeClassKind::Missing),
                ("handleClassName", "before:h-1", NativeClassKind::Missing),
                ("handleClassName", "cursor-grab", NativeClassKind::Cosmetic),
                ("className", "backdrop:bg-black", NativeClassKind::Missing),
            ]
        );
        assert!(report.iter().all(|f| f.element == "BottomSheet"));
    }

    #[test]
    fn the_build_warns_only_where_nothing_lowered_the_prop_and_only_about_what_is_missing() {
        // The View is lowered, and its `before:block` was already refused
        // by the static backend; the pattern's was not looked at, and its
        // cursor is cosmetic.
        let source = r#"import { BottomSheet } from '@hozo/patterns'
import { View } from '@hozo/core'
export function Sheet() {
  return (
    <View className="before:block">
      <BottomSheet handleClassName="h-6 before:block cursor-grab" />
    </View>
  )
}"#;
        let parsed = hozo_parser::parse_tsx(source);
        let diagnostics = native_class_diagnostics(&parsed, source);
        assert_eq!(diagnostics.len(), 1, "{diagnostics:?}");
        assert!(!diagnostics[0].message.ends_with(".."));
        let diagnostic = &diagnostics[0];
        assert_eq!(diagnostic.code, DiagnosticCode::ClassNotDrawnOnNative);
        assert_eq!(diagnostic.severity, Severity::Warning);
        assert!(
            diagnostic
                .message
                .starts_with("`before:block` in handleClassName on <BottomSheet>"),
            "{}",
            diagnostic.message
        );
        let attribute = &source[diagnostic.span.start as usize..diagnostic.span.end as usize];
        assert!(attribute.starts_with("handleClassName="), "{attribute}");
    }

    #[test]
    fn a_lowered_element_whose_class_list_went_to_the_resolver_is_still_reported() {
        // `cx(panel, className)` with a prop in it is resolved on device, so
        // nothing read `backdrop:` at build time.
        let source = r#"import { cx, View } from '@hozo/core'
const panel = 'p-4 backdrop:bg-black/50'
export function Panel({ className }) {
  return <View className={cx(panel, className)} />
}"#;
        let parsed = hozo_parser::parse_tsx(source);
        let diagnostics = native_class_diagnostics(&parsed, source);
        assert_eq!(diagnostics.len(), 1, "{diagnostics:?}");
        assert!(diagnostics[0]
            .message
            .starts_with("`backdrop:bg-black/50` in className on <View>"));
    }

    #[test]
    fn a_class_the_backend_draws_where_it_is_written_is_not_reported() {
        // @hozo/ui's Dialog: a static panel plus the caller's class. The
        // backend draws `max-h-[85vh]` as a runtime viewport size and
        // `backdrop:` as the scrim, so neither is "not drawn" (#1313).
        let source = r#"import { cx, Dialog } from '@hozo/core'
const panel = 'p-4 max-h-[85vh] backdrop:bg-black/50 before:block'
export function Panel({ className, open, onClose }) {
  return <Dialog open={open} onClose={onClose} accessibilityLabel="x" className={cx(panel, className)} />
}"#;
        let parsed = hozo_parser::parse_tsx(source);
        let reported: Vec<String> = native_class_diagnostics(&parsed, source)
            .into_iter()
            .map(|diagnostic| diagnostic.message)
            .collect();
        assert!(
            reported
                .iter()
                .all(|message| !message.contains("max-h-[85vh]")
                    && !message.contains("backdrop:bg-black/50")),
            "{reported:?}"
        );
        assert_eq!(
            native_classes_drawn_statically(source),
            vec!["backdrop:bg-black/50", "max-h-[85vh]"]
        );
        // What it really cannot draw is still said, by the report as well.
        let report: Vec<String> = native_class_report(source)
            .into_iter()
            .map(|finding| finding.class_name)
            .collect();
        assert!(report.contains(&"before:block".to_string()), "{report:?}");
        assert!(!report.contains(&"max-h-[85vh]".to_string()), "{report:?}");
    }

    #[test]
    fn a_class_prop_on_an_element_the_compiler_carries_is_a_components() {
        let parsed = hozo_parser::parse_tsx(
            r#"import { View } from '@hozo/core'
export const A = () => (
  <View className="p-4">
    <Card className="mt-2" />
    {open && <View className="p-2" />}
  </View>
)"#,
        );
        let lists: Vec<_> = component_class_lists(&parsed)
            .into_iter()
            .map(|list| (list.element.as_str(), list.prop.as_str()))
            .collect();
        // The nested View is lowered inside the carried expression.
        assert_eq!(lists, [("Card", "className")]);
    }

    #[test]
    fn a_pattern_owners_callback_is_recorded_and_a_plain_style_is_not() {
        let source = r#"import { View, Chip } from '@hozo/core'
export const A = () => (
  <View className="p-4 hover:p-2">
    <Chip className="bg-white hover:bg-black" label="a" />
    <Chip className="bg-white" label="b" />
  </View>
)"#;
        let parsed = hozo_parser::parse_tsx(source);
        let output = crate::lower(&parsed.roots[0].node, source, &hozo_ir::Theme::default());
        let starts: Vec<_> = output
            .owner_callbacks
            .iter()
            .map(|callback| {
                (
                    &source[callback.span.start as usize..][..10],
                    callback.class_prop,
                )
            })
            .collect();
        assert_eq!(starts, [("<Chip clas", "className")]);
    }
}
