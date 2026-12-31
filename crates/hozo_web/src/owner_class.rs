//! Explicit class-only preparation. Capture the real renderer's class name,
//! not a generated JSX attribute parsed back into a second representation.
use super::*;
use hozo_ir::{ClassSlot, Condition, DiagnosticCode, PropSet, Severity};

fn needs_capture(condition: &Condition) -> bool {
    match condition {
        Condition::Expr(_) => true,
        Condition::All(parts) => parts.iter().any(needs_capture),
        Condition::Not(inner) => needs_capture(inner),
        _ => false,
    }
}

/// Tailwind's `group` and `peer`, and their named forms. They write no style
/// of their own and exist to be selected against, so carrying one is safe:
/// it goes on the carrier as written. Any other carried class may be the
/// project's own CSS and still refuses the element. A name that could read
/// as a Hozo class would be renamed by the namespacer, so it refuses too.
fn is_relation_marker(class: &str) -> bool {
    let name = match class.split_once('/') {
        None => return class == "group" || class == "peer",
        Some(("group" | "peer", name)) => name,
        Some(_) => return false,
    };
    !name.is_empty()
        && !name.contains("hozo-")
        && name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
}

/// Says that a part of a class list is carried to the element as written.
fn reports_a_carried_part(code: DiagnosticCode) -> bool {
    matches!(
        code,
        DiagnosticCode::DynamicClassNameNotResolved
            | DiagnosticCode::ClassNamePassedThrough
            | DiagnosticCode::ClassNameAssembled
    )
}

/// What the renderer writes on a scroll container beside its style: a tab
/// stop, where a keyboard has no other way in. It is the primitive's. A built
/// component has only ever been given the class, and answers for its own
/// element, so compiling the class takes nothing away.
const TAB_STOP: &str = "hozoScrollable";

/// Internal preparation only. A caller still owns real host/fact delivery,
/// class namespacing, authored composition and the independent owner audit.
/// Unsupported input retains ordinary output plus an error, never a partial
/// carrier. In particular an unknown class is not deleted from an author.
///
/// A list with parts only the program knows becomes an expression: the
/// compiled classes, then those parts with the mark the candidate stylesheet
/// looks for, as on a primitive's root. What the parts themselves come to is
/// not reported here, because it is not where the author wrote them.
#[doc(hidden)]
pub fn lower_owner_class(root: &Node, source: &str, theme: &Theme, evidence: bool) -> LowerOutput {
    lower_owner_class_with_state(root, source, theme, evidence, false)
}

#[doc(hidden)]
pub fn lower_owner_class_with_state(
    root: &Node,
    source: &str,
    theme: &Theme,
    evidence: bool,
    state: bool,
) -> LowerOutput {
    let mut props = root.props.clone();
    props.class_slots.clear();
    props.theme_classes.clear();
    let evaluation = root.root_class_evaluation();
    let expression = evaluation.is_some() || !root.class_name_fallback.is_empty();
    let eligible = matches!(
        root.primitive,
        Primitive::View | Primitive::Pressable | Primitive::Text | Primitive::TextInput
    ) && root.children.is_empty()
        && props == PropSet::default()
        && root
            .props
            .class_slots
            .iter()
            .all(|slot| slot.slot == ClassSlot::ROOT)
        // A radius or an animation the theme lacks leaves the project's own
        // class on the element, and this carries none.
        && !(expression && mentions_unresolved_animation(root, theme))
        && root
            .carried_classes
            .iter()
            .all(|class| is_relation_marker(class))
        && (evaluation.is_some()
            || root
                .style
                .iter()
                .all(|declaration| !needs_capture(&declaration.condition)));
    let mut carrier = None;
    let mut output = lower_capturing(
        root,
        source,
        theme,
        evidence,
        eligible.then_some(&mut carrier),
        state,
    );
    // A synthetic leaf TextInput prepares styles only; the real owner
    // component owns its accessible name.
    if eligible && root.primitive == Primitive::TextInput {
        output
            .diagnostics
            .retain(|d| d.code != DiagnosticCode::A11yMissingAccessibleName);
    }
    if eligible {
        output
            .diagnostics
            .retain(|d| !reports_a_carried_part(d.code));
    }
    let has_effects = output.runtime_imports.iter().any(|name| *name != TAB_STOP);
    if has_effects || !output.diagnostics.is_empty() {
        carrier = None;
    }
    if carrier.is_none() {
        output.diagnostics.push(Diagnostic {
            code: DiagnosticCode::NotWiredOnWeb,
            severity: Severity::Error,
            message: "Internal ownerClass requires a leaf View/Pressable/Text/TextInput with only class input the compiler reads, no project classes, other props or runtime effects. Ordinary output is retained; no partial class carrier is certified.".into(),
            span: root.span,
        });
    }
    output.owner_class = carrier.map(|class_name| {
        // After the class Hozo generated, in the order the renderer puts
        // them on the element.
        let classes = std::iter::once(class_name.as_str())
            .chain(root.carried_classes.iter().map(String::as_str))
            .filter(|class| !class.is_empty())
            .collect::<Vec<_>>()
            .join(" ");
        OwnerClass {
            class_name: if expression {
                class_slots::runtime_list(
                    class_slots::KnownClasses {
                        fixed: &classes,
                        missing: Vec::new(),
                    },
                    &root.style,
                    &root.class_name_fallback,
                    evaluation,
                    "hozo-candidate-owner",
                    state,
                    source,
                )
            } else {
                classes
            },
            expression,
            // Remove the renderer's own synthetic-host defaults while keeping
            // required theme/content/leading/keyframe globals from the same emit.
            css: output.css.replacen(VIEW_BASE_CSS, "", 1),
        }
    });
    output
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn captures_the_existing_class_without_synthetic_base_or_host_changes() {
        for tag in ["View", "Pressable", "Text", "TextInput"] {
            let source = format!("const el=<{tag} className=\"p-2 hover:opacity-50 aria-selected:bg-red-500 disabled:font-bold\"/>");
            let parsed = hozo_parser::parse_tsx(&source);
            let root = &parsed.roots[0].node;
            let ordinary = lower(root, &source, &Theme::default());
            let prepared = lower_owner_class(root, &source, &Theme::default(), false);
            assert_eq!(prepared.jsx, ordinary.jsx);
            assert_eq!(prepared.css, ordinary.css);
            let carrier = prepared.owner_class.as_ref().unwrap();
            assert_eq!(carrier.class_name, "hozo-0");
            assert!(carrier.css.starts_with(".hozo-0"));
            assert!(ordinary.css.ends_with(&carrier.css));
            assert!(!carrier.css.contains("hozo-view"));
            assert!(ordinary.owner_class.is_none());
            assert!(
                prepared.diagnostics.is_empty(),
                "{:?}",
                prepared.diagnostics
            );
            assert!(prepared.runtime_imports.is_empty());
        }
    }

    #[test]
    fn class_owned_css_matches_across_synthetic_host_shapes_and_keeps_required_globals() {
        let source = |tag| {
            format!("const el=<{tag} className=\"p-2 hover:opacity-50 leading-[24px] animate-pulse before:content-['x']\"/>")
        };
        let carrier = |source: &str| {
            let parsed = hozo_parser::parse_tsx(source);
            lower_owner_class(&parsed.roots[0].node, source, &Theme::default(), false)
                .owner_class
                .unwrap()
        };
        let view = carrier(&source("View"));
        let pressable = carrier(&source("Pressable"));
        assert_eq!(view.class_name, pressable.class_name);
        assert_eq!(view.css, pressable.css);
        assert!(view.css.contains("--hozo-content"));
        assert!(view.css.contains("@keyframes"));
        assert!(view.css.contains("24px"));
    }

    #[test]
    fn rejects_children_host_effects_and_project_classes_whole() {
        for source in [
            "const el=<View className=\"p-2 my-class\"/>",
            // The class is the project's own when the theme lacks the name.
            "const el=<View className={`p-2 rounded-card ${value}`}/>",
            "const el=<View className=\"p-2 group my-class\"/>",
            "const el=<View className=\"p-2 group/hozo-1\"/>",
            "const el=<View className=\"p-2 groupy\"/>",
            "const el=<View className=\"p-2\" style={style}/>",
            "const el=<View className=\"p-2\" {...rest}/>",
            "const el=<Pressable className=\"p-2\" disabled/>",
            "const el=<Pressable className=\"p-2\" onPress={act}/>",
            "const el=<View className=\"p-2\"><Text>Label</Text></View>",
            "const el=<ScrollView className=\"p-2\"/>",
        ] {
            let parsed = hozo_parser::parse_tsx(source);
            let root = &parsed.roots[0].node;
            let ordinary = lower(root, source, &Theme::default());
            let prepared = lower_owner_class(root, source, &Theme::default(), false);
            assert!(prepared.owner_class.is_none(), "{source}");
            assert_eq!(prepared.jsx, ordinary.jsx);
            assert_eq!(prepared.css, ordinary.css);
            assert!(prepared
                .diagnostics
                .iter()
                .any(|d| d.severity == Severity::Error));
        }
    }

    fn list(source: &str) -> OwnerClass {
        let parsed = hozo_parser::parse_tsx(source);
        let root = &parsed.roots[0].node;
        let output = lower_owner_class(root, source, &Theme::default(), false);
        assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
        output.owner_class.expect(source)
    }

    #[test]
    fn a_list_the_program_completes_is_an_expression_that_marks_its_other_half() {
        let carrier = list("const el=<View className={`p-2 hover:opacity-50 ${value}`}/>");
        assert!(carrier.expression);
        // The mark is what lets the caller's rule in the candidate stylesheet
        // weigh more than `.hozo-0` and less than `.hozo-0:hover`.
        assert_eq!(
            carrier.class_name,
            "[\"hozo-0\", value].filter(Boolean).join(' ').replace(/\\S/, 'hozo-candidate-owner $&')"
        );
        assert!(carrier.css.starts_with(".hozo-0 {"));
        assert!(carrier.css.contains(".hozo-0:hover"));
        assert!(!carrier.css.contains("hozo-view"));
        assert!(!list("const el=<View className=\"p-2\"/>").expression);
    }

    #[test]
    fn a_list_that_scrolls_is_compiled_without_the_primitive_s_tab_stop() {
        for class in ["overflow-y-auto", "overflow-auto", "md:overflow-x-scroll"] {
            let source = format!("const el=<View className={{`max-h-60 {class} ${{value}}`}}/>");
            let carrier = list(&source);
            assert!(carrier.css.contains("overflow"), "{class}");
            assert!(!carrier.class_name.contains("hozoScrollable"), "{class}");
        }
    }

    #[test]
    fn a_branch_of_a_list_keeps_its_weight_and_the_author_s_calls_run_once() {
        let carrier = list(
            "import {cx} from '@hozo/core'; const el=<View className={cx('p-2', next() ? 'm-2' : 'm-4', pick())}/>",
        );
        assert!(carrier.expression);
        for call in ["next()", "pick()"] {
            assert_eq!(carrier.class_name.matches(call).count(), 1, "{call}");
        }
        assert!(carrier.class_name.find("next()") < carrier.class_name.find("pick()"));
        // Without weight, so that the branch is below the caller's too.
        assert!(carrier.css.contains(".hozo-0:where(.hozo-cond-"));
    }

    #[test]
    fn a_state_owner_class_emits_state_specificity_and_marks_caller_tokens() {
        let source = "const el=<View className={`bg-indigo-600 ${value}`}/>";
        let parsed = hozo_parser::parse_tsx(source);
        let output = lower_owner_class_with_state(
            &parsed.roots[0].node,
            source,
            &Theme::default(),
            false,
            true,
        );
        assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
        let carrier = output.owner_class.expect("carrier");
        assert!(carrier.expression);
        assert!(carrier.css.contains(".hozo-0.hozo-0 {"), "{}", carrier.css);
        assert!(
            carrier.class_name.contains("hozo-s:"),
            "{}",
            carrier.class_name
        );
        assert!(
            carrier.class_name.contains("hozo-candidate-owner"),
            "{}",
            carrier.class_name
        );
    }
}

#[cfg(test)]
mod marker_tests {
    use super::*;

    fn prepared(class_name: &str) -> (LowerOutput, LowerOutput) {
        let source = format!("const el=<View className=\"{class_name}\"/>");
        let parsed = hozo_parser::parse_tsx(&source);
        let root = &parsed.roots[0].node;
        (
            lower(root, &source, &Theme::default()),
            lower_owner_class(root, &source, &Theme::default(), false),
        )
    }

    #[test]
    fn a_group_or_peer_marker_rides_on_the_carrier_as_written() {
        // Carried, these used to refuse the element whole, so a `View`
        // marked `group` or `peer` never reached this path. They write no
        // style; a descendant's `group-hover:` or a sibling's
        // `peer-checked:` selects against them, so they stay on it.
        for (class_name, carried) in [
            ("p-2 group", "hozo-0 group"),
            ("peer p-2", "hozo-0 peer"),
            ("p-2 group/item peer/field", "hozo-0 group/item peer/field"),
            ("group", "group"),
        ] {
            let (ordinary, prepared) = prepared(class_name);
            assert!(
                prepared.diagnostics.is_empty(),
                "{class_name}: {:?}",
                prepared.diagnostics
            );
            let carrier = prepared.owner_class.expect(class_name);
            assert_eq!(carrier.class_name, carried);
            // The same classes the ordinary renderer puts on the element,
            // without its synthetic host class.
            assert!(
                ordinary
                    .jsx
                    .contains(&format!("className=\"hozo-view {carried}\"")),
                "{class_name}: {}",
                ordinary.jsx
            );
            assert!(ordinary.css.ends_with(&carrier.css));
        }
    }
}
