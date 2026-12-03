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
fn unknown_paint_contexts_are_counted_not_accepted() {
    let mut node = text();
    node.style.push(declaration(StyleProperty::Opacity(0.5)));
    assert_eq!((audit(&node).checked, audit(&node).unknown), (0, 1));
    let mut parent = node.clone();
    parent.primitive = Primitive::View;
    parent.children = vec![Child::Node(text())];
    assert_eq!(audit(&parent).unknown, 1);
    let mut node = text();
    node.style[0].condition = Condition::Dark;
    assert_eq!(audit(&node).unknown, 1);
    let mut node = text();
    node.style.push(node.style[0].clone());
    assert_eq!(audit(&node).unknown, 1);
    let mut node = text();
    node.children = vec![Child::Text("🎉".into())];
    assert_eq!(audit(&node).unknown, 1);
}

#[test]
fn each_target_uses_its_actual_theme_value_and_paired_themes_abstain() {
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
    let theme = Theme::with_dark(colors.clone(), colors, None, true);
    assert_eq!(
        audit_static_text_contrast(&node, &theme, ContrastTarget::Web).unknown,
        1
    );
    let theme = Theme::default()
        .with_web_colors(HashMap::from([("ink".into(), ("var(--ink)".into(), None))]));
    assert_eq!(
        audit_static_text_contrast(&node, &theme, ContrastTarget::Web).unknown,
        1
    );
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
