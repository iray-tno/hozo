use super::*;
use crate::{PropSet, SourceSpan, StyleDeclaration, StyleSource, ThemeColor};
use std::collections::HashMap;

fn close(actual: f64, expected: f64) {
    assert!((actual - expected).abs() < 1e-6, "{actual} != {expected}");
}

#[test]
fn wcag_reference_pairs_and_symmetry() {
    close(opaque_contrast_ratio("#000", "#fff").unwrap(), 21.0);
    close(opaque_contrast_ratio("#abc", "#aabbcc").unwrap(), 1.0);
    close(
        opaque_contrast_ratio("#777777", "#ffffff").unwrap(),
        4.478089453577214,
    );
    close(
        opaque_contrast_ratio("#ffffff", "#777777").unwrap(),
        4.478089453577214,
    );
    close(
        opaque_contrast_ratio("#0a0a0a", "#000").unwrap(),
        1.0607053967097675,
    );
    close(
        opaque_contrast_ratio("#0b0b0b", "#000").unwrap(),
        1.0669307152779832,
    );
}

#[test]
fn oklch_neutral_has_the_cube_of_its_lightness_as_luminance() {
    close(
        opaque_contrast_ratio("oklch(50% 0 0)", "#fff").unwrap(),
        6.0,
    );
    close(
        opaque_contrast_ratio("oklch(0.5 0 240deg)", "#000").unwrap(),
        3.5,
    );
    close(
        opaque_contrast_ratio("oklch(100% 0 0)", "#fff").unwrap(),
        1.0,
    );
}

#[test]
fn primary_colours_match_the_srgb_wcag_reference() {
    for (oklch, hex) in [
        (
            "oklch(0.6279553606145516 0.2576833077361567 29.233885192342633)",
            "#ff0000",
        ),
        (
            "oklch(0.8664396115356694 0.2948272403370166 142.49533888780996)",
            "#00ff00",
        ),
        (
            "oklch(0.4520137183853429 0.31321437166460114 264.052020638055)",
            "#0000ff",
        ),
    ] {
        close(
            opaque_contrast_ratio(oklch, "#fff").unwrap(),
            opaque_contrast_ratio(hex, "#fff").unwrap(),
        );
    }
}

#[test]
fn unsupported_or_unpaintable_colours_are_not_approximated() {
    for value in [
        "#",
        "#fffa",
        "#ffffff00",
        "#💩",
        "#12g",
        "red",
        "currentcolor",
        "transparent",
        "var(--colour)",
        "rgb(0 0 0 / .5)",
        "oklch(50% .8 30)",
        "oklch(NaN 0 0)",
        "oklch(.5 -1 20)",
        "oklch(.5 0 20 / 1)",
        "oklch(1. 0 0)",
        "oklch(1.e0 0 0)",
        "oklch(100.% 0 0)",
        "oklch(1 0. 0)",
        "oklch(1 0 0.deg)",
    ] {
        assert_eq!(opaque_contrast_ratio(value, "#000"), None, "{value}");
    }
}

fn declaration(property: StyleProperty) -> StyleDeclaration {
    StyleDeclaration {
        property,
        condition: Condition::Always,
        source: StyleSource::default(),
    }
}

fn text() -> Node {
    Node {
        primitive: Primitive::Text,
        style: vec![
            declaration(StyleProperty::TextColor(Color::Css("#fff".into()))),
            declaration(StyleProperty::BackgroundColor(Color::Css("#fff".into()))),
        ],
        props: PropSet::default(),
        children: vec![Child::Text("Read me".into())],
        class_name_fallback: vec![],
        carried_classes: vec![],
        span: SourceSpan { start: 1, end: 30 },
        opening_tag_span: SourceSpan { start: 1, end: 20 },
        closing_tag_span: None,
    }
}

fn audit(node: &Node) -> StaticContrastAudit {
    audit_static_text_contrast(node, &Theme::default(), ContrastTarget::Web)
}

#[test]
fn a_proven_pair_warns_without_changing_the_tree() {
    let node = text();
    let before = node.clone();
    let result = audit(&node);
    assert_eq!(
        (result.checked, result.unknown, result.diagnostics.len()),
        (1, 0, 1)
    );
    assert_eq!(result.diagnostics[0].span, node.opening_tag_span);
    assert_eq!(node, before);
}

#[test]
fn passing_pair_is_checked_but_not_a_complete_wcag_pass() {
    let mut node = text();
    node.style[0].property = StyleProperty::TextColor(Color::Css("#777".into()));
    let result = audit(&node);
    assert_eq!(result.checked, 1);
    assert!(result.diagnostics.is_empty()); // 4.478 needs normal-text analysis, outside this slice.
}

#[test]
fn reasons_count_each_unknown_once_and_keep_the_outermost_blocker() {
    let mut parent = text();
    parent.primitive = Primitive::View;
    parent.style.clear();
    let mut hover = text();
    hover.style[0].condition = Condition::Hover;
    let mut emoji = text();
    emoji.children = vec![Child::Text("🎉".into())];
    let mut missing = text();
    missing.style.remove(0);
    let mut nested = text();
    nested.children = vec![Child::Node(text())];
    parent.children = vec![hover, emoji, missing, nested]
        .into_iter()
        .map(Child::Node)
        .collect();

    let observe = |node: &Node| {
        let mut reasons = Vec::new();
        let result = audit_static_text_contrast_with_reasons(
            node,
            &Theme::default(),
            ContrastTarget::Web,
            true,
            |r| reasons.push(r),
        );
        assert_eq!(result.unknown, reasons.len());
        (result.checked, result.diagnostics.len(), reasons)
    };
    let baseline = observe(&parent);
    assert_eq!(
        baseline,
        (
            1,
            1,
            vec![
                "conditional-color",
                "non-ascii-text",
                "missing-foreground",
                "dynamic-or-nested-text"
            ]
        )
    );
    // Sibling spacing only writes child margins; it must not suppress the
    // contrast proof on the children it separates.
    parent.style.push(declaration(StyleProperty::SpaceY(
        crate::Dimension::Length(Length::Spacing(4.0)),
    )));
    assert_eq!(observe(&parent), baseline);
}

#[test]
fn sibling_spacing_does_not_suppress_a_proven_low_contrast_child() {
    let mut bad = text();
    // Rely on the ancestor white surface rather than an opaque own background.
    bad.style.retain(|d| matches!(d.property, StyleProperty::TextColor(_)));
    let mut good = text();
    good.style[0].property = StyleProperty::TextColor(Color::Css("#000".into()));

    let container = Node {
        primitive: Primitive::View,
        style: vec![
            declaration(StyleProperty::BackgroundColor(Color::Css("#fff".into()))),
            declaration(StyleProperty::SpaceY(crate::Dimension::Length(Length::Spacing(4.0)))),
        ],
        props: PropSet::default(),
        children: vec![bad, good]
            .into_iter()
            .map(Child::Node)
            .collect(),
        class_name_fallback: vec![],
        carried_classes: vec![],
        span: SourceSpan { start: 0, end: 40 },
        opening_tag_span: SourceSpan { start: 0, end: 20 },
        closing_tag_span: None,
    };

    for target in [ContrastTarget::Web, ContrastTarget::Native] {
        let res = audit_static_text_contrast(&container, &Theme::default(), target);
        assert_eq!(res.diagnostics.len(), 1, "one low-contrast child warned");
        assert_eq!(res.diagnostics[0].code, crate::DiagnosticCode::LowContrastTextOnSurface);
    }
}

#[test]
fn unknown_paint_contexts_are_counted_not_accepted() {
    let mut node = text();
    node.style.push(declaration(StyleProperty::Opacity(0.5)));
    assert_eq!((audit(&node).checked, audit(&node).unknown), (0, 1));
    let mut parent = node.clone();
    parent.primitive = Primitive::View;
    parent.children = vec![Child::Node(text())];
    assert_eq!(audit(&parent).unknown, 1);
    let mut node = text();
    node.style[0].condition = Condition::Hover;
    assert_eq!(audit(&node).unknown, 1);
    let mut node = text();
    node.style.push(node.style[0].clone());
    assert_eq!(audit(&node).unknown, 1);
    let mut node = text();
    node.children = vec![Child::Text("🎉".into())];
    assert_eq!(audit(&node).unknown, 1);
}

#[test]
fn static_ancestor_background_and_paired_dark_tokens_are_checked() {
    let light = HashMap::from([
        (
            "hozo-text".into(),
            ThemeColor {
                oklch: "#0f172a".into(),
                hex: "#0f172a".into(),
            },
        ),
        (
            "hozo-surface".into(),
            ThemeColor {
                oklch: "#ffffff".into(),
                hex: "#ffffff".into(),
            },
        ),
    ]);
    let dark = HashMap::from([
        (
            "hozo-text".into(),
            ThemeColor {
                oklch: "#f8fafc".into(),
                hex: "#f8fafc".into(),
            },
        ),
        (
            "hozo-surface".into(),
            ThemeColor {
                oklch: "#0f172a".into(),
                hex: "#0f172a".into(),
            },
        ),
    ]);
    let theme = Theme::with_dark(light, dark, None, true);

    let mut heading = text();
    heading.primitive = Primitive::Heading;
    heading.style = vec![declaration(StyleProperty::TextColor(Color::Token(
        "hozo-text".into(),
    )))];

    // Hardcoded light ancestor + paired dark-aware text => white-on-white in dark mode.
    let broken_container = Node {
        primitive: Primitive::View,
        style: vec![declaration(StyleProperty::BackgroundColor(Color::Css(
            "#f6f8fc".into(),
        )))],
        props: PropSet::default(),
        children: vec![Child::Node(heading.clone())],
        class_name_fallback: vec![],
        carried_classes: vec![],
        span: SourceSpan { start: 0, end: 60 },
        opening_tag_span: SourceSpan { start: 0, end: 30 },
        closing_tag_span: None,
    };
    for target in [ContrastTarget::Web, ContrastTarget::Native] {
        let res = audit_static_text_contrast(&broken_container, &theme, target);
        assert_eq!(res.checked, 1);
        assert_eq!(res.diagnostics.len(), 1);
        assert!(res.diagnostics[0].message.contains("In dark mode"));
        assert!(res.diagnostics[0].message.contains("bg-hozo-surface"));
    }

    // Paired ancestor surface + paired text => passes both light and dark with 0 diagnostics.
    let good_container = Node {
        style: vec![declaration(StyleProperty::BackgroundColor(Color::Token(
            "hozo-surface".into(),
        )))],
        children: vec![Child::Node(heading.clone())],
        ..broken_container.clone()
    };
    for target in [ContrastTarget::Web, ContrastTarget::Native] {
        let res = audit_static_text_contrast(&good_container, &theme, target);
        assert_eq!(res.checked, 1);
        assert!(res.diagnostics.is_empty());
    }

    // Hardcoded light ancestor + explicit dark:bg-* override => passes both light and dark.
    let dark_override_container = Node {
        style: vec![
            declaration(StyleProperty::BackgroundColor(Color::Css("#f6f8fc".into()))),
            StyleDeclaration {
                property: StyleProperty::BackgroundColor(Color::Css("#0f172a".into())),
                condition: Condition::Dark,
                source: StyleSource::default(),
            },
        ],
        children: vec![Child::Node(heading)],
        ..broken_container
    };
    for target in [ContrastTarget::Web, ContrastTarget::Native] {
        let res = audit_static_text_contrast(&dark_override_container, &theme, target);
        assert_eq!(res.checked, 1);
        assert!(res.diagnostics.is_empty());
    }
}

#[test]
fn each_target_uses_its_actual_theme_value_and_web_vars_dereference_safely() {
    let mut node = text();
    node.style[0].property = StyleProperty::TextColor(Color::Token("ink".into()));
    let colors = HashMap::from([(
        "ink".into(),
        ThemeColor {
            oklch: "#000".into(),
            hex: "#fff".into(),
        },
    )]);
    let theme = Theme::new(colors.clone(), None, true);
    let web = audit_static_text_contrast(&node, &theme, ContrastTarget::Web);
    let native = audit_static_text_contrast(&node, &theme, ContrastTarget::Native);
    assert!(web.diagnostics.is_empty());
    assert_eq!(native.diagnostics.len(), 1);
    // Undeclared CSS var on Web still abstains cleanly.
    let theme = Theme::default()
        .with_web_colors(HashMap::from([("ink".into(), ("var(--ink)".into(), None))]));
    assert_eq!(
        audit_static_text_contrast(&node, &theme, ContrastTarget::Web).unknown,
        1
    );
    // Declared @theme web_variables dereference cleanly for both light and dark.
    let theme = Theme::with_dark(
        HashMap::from([(
            "ink".into(),
            ThemeColor {
                oklch: "#000".into(),
                hex: "#000".into(),
            },
        )]),
        HashMap::from([(
            "ink".into(),
            ThemeColor {
                oklch: "#fff".into(),
                hex: "#fff".into(),
            },
        )]),
        None,
        true,
    )
    .with_web_colors(HashMap::from([(
        "ink".into(),
        (
            "var(--color-ink)".into(),
            Some("var(--color-ink--dark)".into()),
        ),
    )]))
    .with_web_variables(HashMap::from([
        ("--color-ink".into(), "#000".into()),
        ("--color-ink--dark".into(), "#fff".into()),
    ]));
    let web_paired = audit_static_text_contrast(&node, &theme, ContrastTarget::Web);
    assert_eq!(web_paired.checked, 1);
    assert_eq!(web_paired.diagnostics.len(), 1);
    assert!(web_paired.diagnostics[0].message.contains("In dark mode"));
}

#[test]
fn native_does_not_measure_an_authored_css_colour_it_cannot_draw() {
    let mut node = text();
    node.style[0].property = StyleProperty::TextColor(Color::Css("oklch(100% 0 0)".into()));
    assert_eq!(
        audit_static_text_contrast(&node, &Theme::default(), ContrastTarget::Native).unknown,
        1
    );
}

#[test]
fn native_does_not_assume_the_public_theme_hex_field_is_renderable() {
    for value in ["oklch(100% 0 0)", " #fff ", "#bad-hex"] {
        let mut node = text();
        node.style[0].property = StyleProperty::TextColor(Color::Token("ink".into()));
        let theme = Theme::new(
            HashMap::from([(
                "ink".into(),
                ThemeColor {
                    oklch: "#fff".into(),
                    hex: value.into(),
                },
            )]),
            None,
            true,
        );
        assert_eq!(
            audit_static_text_contrast(&node, &theme, ContrastTarget::Web)
                .diagnostics
                .len(),
            1
        );
        assert_eq!(
            audit_static_text_contrast(&node, &theme, ContrastTarget::Native).unknown,
            1
        );
    }
}

#[test]
fn nested_landmark_ancestors_propagate_and_translucent_child_abstains() {
    let theme = Theme::with_dark(
        HashMap::from([(
            "hozo-text".into(),
            ThemeColor {
                oklch: "#0f172a".into(),
                hex: "#0f172a".into(),
            },
        )]),
        HashMap::from([(
            "hozo-text".into(),
            ThemeColor {
                oklch: "#f8fafc".into(),
                hex: "#f8fafc".into(),
            },
        )]),
        None,
        true,
    );

    let heading = Node {
        primitive: Primitive::Heading,
        style: vec![declaration(StyleProperty::TextColor(Color::Token(
            "hozo-text".into(),
        )))],
        props: PropSet::default(),
        children: vec![Child::Text("Account settings".into())],
        class_name_fallback: vec![],
        carried_classes: vec![],
        span: SourceSpan { start: 20, end: 50 },
        opening_tag_span: SourceSpan { start: 20, end: 35 },
        closing_tag_span: None,
    };

    // Main(bg-white) -> Section(flex-wrap) -> Heading(text-hozo-text):
    // propagates opaque white through safe landmark + layout keywords.
    let nested = Node {
        primitive: Primitive::Main,
        style: vec![declaration(StyleProperty::BackgroundColor(Color::Css(
            "#ffffff".into(),
        )))],
        props: PropSet::default(),
        children: vec![Child::Node(Node {
            primitive: Primitive::Section,
            style: vec![declaration(StyleProperty::Keyword("flex-wrap", "wrap"))],
            props: PropSet::default(),
            children: vec![Child::Node(heading.clone())],
            class_name_fallback: vec![],
            carried_classes: vec![],
            span: SourceSpan { start: 10, end: 55 },
            opening_tag_span: SourceSpan { start: 10, end: 20 },
            closing_tag_span: None,
        })],
        class_name_fallback: vec![],
        carried_classes: vec![],
        span: SourceSpan { start: 0, end: 60 },
        opening_tag_span: SourceSpan { start: 0, end: 10 },
        closing_tag_span: None,
    };
    for target in [ContrastTarget::Web, ContrastTarget::Native] {
        let res = audit_static_text_contrast(&nested, &theme, target);
        assert_eq!(res.checked, 1);
        assert_eq!(res.diagnostics.len(), 1);
        assert!(res.diagnostics[0].message.contains("In dark mode"));
    }

    // Translucent child background must abstain rather than reusing the parent's bg.
    let translucent_child = Node {
        primitive: Primitive::Main,
        style: vec![declaration(StyleProperty::BackgroundColor(Color::Css(
            "#ffffff".into(),
        )))],
        props: PropSet::default(),
        children: vec![Child::Node(Node {
            primitive: Primitive::View,
            style: vec![declaration(StyleProperty::BackgroundColor(Color::Token(
                "black/10".into(),
            )))],
            props: PropSet::default(),
            children: vec![Child::Node(heading)],
            class_name_fallback: vec![],
            carried_classes: vec![],
            span: SourceSpan { start: 10, end: 55 },
            opening_tag_span: SourceSpan { start: 10, end: 20 },
            closing_tag_span: None,
        })],
        class_name_fallback: vec![],
        carried_classes: vec![],
        span: SourceSpan { start: 0, end: 60 },
        opening_tag_span: SourceSpan { start: 0, end: 10 },
        closing_tag_span: None,
    };
    for target in [ContrastTarget::Web, ContrastTarget::Native] {
        let res = audit_static_text_contrast(&translucent_child, &theme, target);
        assert_eq!(res.checked, 0);
        assert_eq!(res.unknown, 1);
        assert!(res.diagnostics.is_empty());
    }
}
