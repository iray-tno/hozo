use std::collections::HashMap;

use crate::{lower, render_candidate_stylesheet, LowerOutput};
use hozo_ir::Theme;

fn theme() -> Theme {
    let mut animations = HashMap::new();
    animations.insert(
        "wiggle".to_string(),
        hozo_ir::ThemeAnimation {
            shorthand: "wiggle 1s ease-in-out infinite".to_string(),
            keyframes_css: Some(
                "@keyframes wiggle {\n  50% {\n    opacity: .5;\n  }\n}\n".to_string(),
            ),
            keyframes: None,
            unread: Vec::new(),
        },
    );
    Theme::default().with_animations(animations)
}

fn compile(class_name: &str, theme: &Theme) -> LowerOutput {
    let source = format!(
        "import {{ View }} from '@hozo/core'\nconst el = <View className=\"{class_name}\" />\n"
    );
    let parsed = hozo_parser::parse_tsx(&source);
    lower(&parsed.roots[0].node, &source, theme)
}

#[test]
fn a_theme_animation_is_its_shorthand_and_its_keyframes() {
    let out = compile("animate-wiggle", &theme());
    assert!(
        out.css
            .contains("animation: wiggle 1s ease-in-out infinite;"),
        "{}",
        out.css
    );
    assert_eq!(
        out.css.matches("@keyframes wiggle").count(),
        1,
        "{}",
        out.css
    );
    // Still carried, as Tailwind's own CSS would also select on it.
    assert!(out.jsx.contains("animate-wiggle"), "{}", out.jsx);
}

#[test]
fn a_name_the_theme_lacks_is_only_carried() {
    let out = compile("animate-unknown", &theme());
    assert!(!out.css.contains("animation"), "{}", out.css);
    assert!(!out.css.contains("hozo-0"), "{}", out.css);
    assert!(out.jsx.contains("animate-unknown"), "{}", out.jsx);
}

#[test]
fn the_dynamic_path_brings_the_keyframes_too() {
    let sheet = render_candidate_stylesheet(&["animate-wiggle".to_string()], &theme());
    assert!(sheet.contains("@keyframes wiggle"), "{sheet}");
    assert!(
        sheet.contains("animation: wiggle 1s ease-in-out infinite;"),
        "{sheet}"
    );
    assert!(render_candidate_stylesheet(&["animate-unknown".to_string()], &theme()).is_empty());
}

#[test]
fn and_so_does_it_for_tailwinds_own() {
    let sheet = render_candidate_stylesheet(&["animate-spin".to_string()], &Theme::default());
    assert!(sheet.contains("@keyframes spin"), "{sheet}");
    assert!(
        sheet.contains("animation: spin 1s linear infinite;"),
        "{sheet}"
    );
    assert!(
        !render_candidate_stylesheet(&["animate-none".to_string()], &Theme::default())
            .contains("@keyframes")
    );
}

/// A name the theme lacks is the project's own class, and an expression keeps
/// it as a string does: under the guard it was written under.
#[test]
fn an_expression_keeps_a_name_the_theme_lacks() {
    let lowered = |class: &str| {
        let source = format!(
            "import {{ cx, View }} from '@hozo/core'\nconst A = ({{ on, off }}) => <View className={{{class}}} />;"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        lower(&parsed.roots[0].node, &source, &theme())
    };
    let always = lowered("cx('p-4', 'rounded-card hover:animate-unknown')");
    assert!(
        always
            .jsx
            .contains(r#"className="hozo-view hozo-0 rounded-card hover:animate-unknown""#),
        "{}",
        always.jsx
    );
    let guarded = lowered("cx('p-4', on && 'rounded-card')");
    assert!(
        guarded
            .jsx
            .contains(r#"[0]) ? "hozo-view hozo-0 rounded-card" : "hozo-view hozo-0""#),
        "{}",
        guarded.jsx
    );
    assert!(!guarded.css.contains("border-radius"), "{}", guarded.css);
    // Both corners of `rounded-t-card`, and each branch, once.
    let branches = lowered("on ? 'rounded-t-card' : off ? 'animate-unknown' : 'p-2'");
    assert_eq!(
        branches.jsx.matches("rounded-t-card").count(),
        1,
        "{}",
        branches.jsx
    );
    assert!(branches.jsx.contains("animate-unknown"), "{}", branches.jsx);
    // One the theme has is its style, with no class beside it.
    let known = lowered("cx('p-4', on && 'animate-wiggle')");
    assert!(!known.jsx.contains("animate-wiggle"), "{}", known.jsx);
    assert!(known.css.contains("animation: wiggle"), "{}", known.css);
}

#[test]
fn a_second_class_list_keeps_a_name_the_theme_lacks() {
    for (value, expected) in [
        (
            r#""p-2 rounded-card""#,
            r#"removeClassName="hozo-1 rounded-card""#,
        ),
        ("{cx('p-2', 'rounded-card')}", "rounded-card"),
        ("{cx('p-2', on && 'rounded-card')}", "&& 'rounded-card'"),
    ] {
        let source = format!(
            "import {{ Chip, cx }} from '@hozo/core'\nconst A = ({{ on }}) => <Chip removeClassName={value}>x</Chip>;"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let out = lower(&parsed.roots[0].node, &source, &theme());
        assert!(out.jsx.contains(expected), "{value}: {}", out.jsx);
    }
}
