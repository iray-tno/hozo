//! Canvas-specific TSX analysis.
//!
//! Canvas is intentionally not represented as `hozo_ir::Node`: pixels do
//! not have DOM semantics, and the retained scene has different composition
//! and interaction rules from SVG. This small side channel recognizes only
//! paint classes on `@hozo/canvas` shape members and returns source edits to
//! the JS integration. Layout and semantic lowering remain untouched.

use std::collections::HashSet;

use hozo_ir::{dedupe_last_wins, Condition, SourceSpan, StyleProperty};
use oxc_allocator::Allocator;
use oxc_ast::ast::{
    JSXAttributeItem, JSXAttributeName, JSXAttributeValue, JSXElement, JSXElementName,
    JSXExpression,
};
use oxc_ast_visit::{walk::walk_jsx_element, Visit};
use oxc_parser::Parser;
use oxc_span::{GetSpan, SourceType};

use crate::tailwind;

const CANVAS_MODULE: &str = "@hozo/canvas";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CanvasShapeKind {
    Rect,
    RoundedRect,
    Circle,
    Ellipse,
    Line,
    Path,
    Text,
    Group,
}

impl CanvasShapeKind {
    fn from_member(name: &str) -> Option<Self> {
        Some(match name {
            "Rect" => Self::Rect,
            "RoundedRect" => Self::RoundedRect,
            "Circle" => Self::Circle,
            "Ellipse" => Self::Ellipse,
            "Line" => Self::Line,
            "Path" => Self::Path,
            "Text" => Self::Text,
            "Group" => Self::Group,
            _ => return None,
        })
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct CanvasClassPaint {
    /// The complete `className=...` attribute, ready to replace in source.
    pub span: SourceSpan,
    /// Which `@hozo/canvas` member element carried the `className`.
    pub shape: CanvasShapeKind,
    /// `None` means the value is dynamic and cannot be compiled safely.
    pub static_classes: Option<Vec<String>>,
    pub paint: Vec<StyleProperty>,
    /// Static classes that do not map to a Canvas prop on this shape.
    pub remaining: Vec<String>,
}

fn supports_canvas_color(color: &hozo_ir::Color, theme: &hozo_ir::Theme) -> bool {
    hozo_ir::resolve_canvas_color(color, theme, false).is_some()
        && hozo_ir::resolve_canvas_color(color, theme, true).is_some()
}

/// Rejects non-finite and odd-multiples-of-90° skew angles where `tan(θ)` is
/// singular.
fn supports_canvas_skew_degrees(degrees: f64) -> bool {
    degrees.is_finite() && (degrees - 90.0).rem_euclid(180.0).abs() > 1e-6
}

/// Portable W3C Compositing & Blending Level 1 modes supported by both HTML5
/// Canvas 2D `globalCompositeOperation` and Skia `BlendMode`. `plus-darker`
/// and `plus-lighter` are intentionally excluded because `plus-darker` is not
/// a portable Canvas 2D mode.
fn supports_canvas_blend_mode(mode: &str) -> bool {
    matches!(
        mode,
        "normal"
            | "multiply"
            | "screen"
            | "overlay"
            | "darken"
            | "lighten"
            | "color-dodge"
            | "color-burn"
            | "hard-light"
            | "soft-light"
            | "difference"
            | "exclusion"
            | "hue"
            | "saturation"
            | "color"
            | "luminosity"
    )
}

/// Extracts a uniform all-sides border style (`border-solid`, `border-dashed`,
/// `border-dotted`, `border-none`). `border-double` and `border-hidden` are
/// refused because Canvas strokes do not model double borders.
fn uniform_border_style(properties: &[StyleProperty]) -> Option<hozo_ir::BorderStyle> {
    if properties.len() != 4 {
        return None;
    }
    let mut top = None;
    let mut right = None;
    let mut bottom = None;
    let mut left = None;
    for property in properties {
        match property {
            StyleProperty::BorderTopStyle(s) => top = Some(*s),
            StyleProperty::BorderRightStyle(s) => right = Some(*s),
            StyleProperty::BorderBottomStyle(s) => bottom = Some(*s),
            StyleProperty::BorderLeftStyle(s) => left = Some(*s),
            _ => return None,
        }
    }
    let (top, right, bottom, left) = (top?, right?, bottom?, left?);
    if top != right || top != bottom || top != left {
        return None;
    }
    matches!(
        top,
        hozo_ir::BorderStyle::Solid
            | hozo_ir::BorderStyle::Dashed
            | hozo_ir::BorderStyle::Dotted
            | hozo_ir::BorderStyle::None
    )
    .then_some(top)
}

/// Extracts a uniform all-sides border width (`border`, `border-2`, `border-[3px]`)
/// whose styles are all `Default` or `Solid`. Per-side widths (`border-t-2`)
/// return `None` because Canvas shapes have only one uniform stroke.
fn uniform_border_width(
    properties: &[StyleProperty],
    theme: &hozo_ir::Theme,
) -> Option<hozo_ir::Length> {
    if properties.len() != 8 {
        return None;
    }
    let mut top = None;
    let mut right = None;
    let mut bottom = None;
    let mut left = None;
    let mut styles = [false; 4];
    for property in properties {
        match property {
            StyleProperty::BorderTopWidth(w) => top = Some(w),
            StyleProperty::BorderRightWidth(w) => right = Some(w),
            StyleProperty::BorderBottomWidth(w) => bottom = Some(w),
            StyleProperty::BorderLeftWidth(w) => left = Some(w),
            StyleProperty::BorderTopStyle(
                hozo_ir::BorderStyle::Default | hozo_ir::BorderStyle::Solid,
            ) => styles[0] = true,
            StyleProperty::BorderRightStyle(
                hozo_ir::BorderStyle::Default | hozo_ir::BorderStyle::Solid,
            ) => styles[1] = true,
            StyleProperty::BorderBottomStyle(
                hozo_ir::BorderStyle::Default | hozo_ir::BorderStyle::Solid,
            ) => styles[2] = true,
            StyleProperty::BorderLeftStyle(
                hozo_ir::BorderStyle::Default | hozo_ir::BorderStyle::Solid,
            ) => styles[3] = true,
            _ => return None,
        }
    }
    if !styles.into_iter().all(|ok| ok) {
        return None;
    }
    let (top, right, bottom, left) = (top?, right?, bottom?, left?);
    if top != right || top != bottom || top != left {
        return None;
    }
    hozo_ir::resolve_canvas_length_px(top, theme)
        .filter(|px| *px >= 0.0)
        .map(|_| top.clone())
}

fn accept_shape_properties(
    shape: CanvasShapeKind,
    properties: Vec<StyleProperty>,
    theme: &hozo_ir::Theme,
    text_has_font_size: bool,
) -> Option<Vec<StyleProperty>> {
    if properties.is_empty() {
        return None;
    }
    match shape {
        CanvasShapeKind::Group => {
            // Reject 3D scale utilities (`scale-z-*`, `scale-3d`), while keeping
            // uniform `scale-*` (`[ScaleX, ScaleY, ScaleZ]` without `Scale3d`)
            // as its 2D `scaleX`/`scaleY` pair.
            if properties
                .iter()
                .any(|property| matches!(property, StyleProperty::Scale3d))
            {
                return None;
            }
            if let [StyleProperty::ScaleX(sx), StyleProperty::ScaleY(sy), StyleProperty::ScaleZ(_)] =
                properties.as_slice()
            {
                return (sx.ratio().is_some() && sy.ratio().is_some()).then(|| {
                    vec![
                        StyleProperty::ScaleX(sx.clone()),
                        StyleProperty::ScaleY(sy.clone()),
                    ]
                });
            }
            let supported = properties.iter().all(|property| match property {
                StyleProperty::Opacity(_) => true,
                StyleProperty::MixBlendMode(mode) => supports_canvas_blend_mode(mode),
                StyleProperty::Filter(hozo_ir::FilterFunction::Blur, css) => {
                    hozo_ir::resolve_canvas_blur_px(css).is_some()
                }
                StyleProperty::Filter(hozo_ir::FilterFunction::DropShadow, css) => {
                    hozo_ir::resolve_canvas_shadows_css(css).is_some()
                }
                StyleProperty::DropShadowColor(color) | StyleProperty::ShadowColor(color) => {
                    supports_canvas_color(color, theme)
                }
                StyleProperty::BoxShadow(css) => hozo_ir::resolve_canvas_shadows_css(css).is_some(),
                StyleProperty::TranslateX(dim) | StyleProperty::TranslateY(dim) => {
                    hozo_ir::resolve_canvas_dimension_px(dim, theme).is_some()
                }
                StyleProperty::Translate(values) => {
                    matches!(values.len(), 1 | 2)
                        && values
                            .iter()
                            .all(|dim| hozo_ir::resolve_canvas_dimension_px(dim, theme).is_some())
                }
                StyleProperty::ScaleX(scale) | StyleProperty::ScaleY(scale) => {
                    scale.ratio().is_some()
                }
                StyleProperty::Scale(values) => {
                    matches!(values.len(), 1 | 2)
                        && values.iter().all(|scale| scale.ratio().is_some())
                }
                StyleProperty::Rotate(angle) => angle.degrees().is_some(),
                StyleProperty::SkewX(angle) | StyleProperty::SkewY(angle) => {
                    angle.degrees().is_some_and(supports_canvas_skew_degrees)
                }
                StyleProperty::TranslateNone
                | StyleProperty::ScaleNone
                | StyleProperty::RotateNone
                | StyleProperty::TransformNone => true,
                _ => false,
            });
            supported.then_some(properties)
        }
        CanvasShapeKind::Text => {
            let mut normalized = Vec::with_capacity(properties.len());
            for property in properties {
                match property {
                    StyleProperty::Fill(color) | StyleProperty::TextColor(color)
                        if supports_canvas_color(&color, theme) =>
                    {
                        normalized.push(StyleProperty::Fill(color));
                    }
                    StyleProperty::Stroke(color) if supports_canvas_color(&color, theme) => {
                        normalized.push(StyleProperty::Stroke(color));
                    }
                    StyleProperty::Opacity(value) => {
                        normalized.push(StyleProperty::Opacity(value));
                    }
                    StyleProperty::MixBlendMode(mode) if supports_canvas_blend_mode(mode) => {
                        normalized.push(StyleProperty::MixBlendMode(mode));
                    }
                    StyleProperty::Filter(hozo_ir::FilterFunction::Blur, css)
                        if hozo_ir::resolve_canvas_blur_px(&css).is_some() =>
                    {
                        normalized.push(StyleProperty::Filter(hozo_ir::FilterFunction::Blur, css));
                    }
                    StyleProperty::Filter(hozo_ir::FilterFunction::DropShadow, css)
                        if hozo_ir::resolve_canvas_shadows_css(&css).is_some() =>
                    {
                        normalized.push(StyleProperty::Filter(
                            hozo_ir::FilterFunction::DropShadow,
                            css,
                        ));
                    }
                    StyleProperty::DropShadowColor(color)
                        if supports_canvas_color(&color, theme) =>
                    {
                        normalized.push(StyleProperty::DropShadowColor(color));
                    }
                    StyleProperty::TextShadow(hozo_ir::TextShadowValue::Web(css))
                        if hozo_ir::resolve_canvas_shadows_css(&css).is_some() =>
                    {
                        normalized.push(StyleProperty::TextShadow(hozo_ir::TextShadowValue::Web(
                            css,
                        )));
                    }
                    StyleProperty::TextShadowColor(color)
                        if supports_canvas_color(&color, theme) =>
                    {
                        normalized.push(StyleProperty::TextShadowColor(color));
                    }
                    StyleProperty::StrokeWidth(width) if width.px(theme).is_some() => {
                        normalized.push(StyleProperty::StrokeWidth(width));
                    }
                    StyleProperty::FontSize(length)
                        if hozo_ir::resolve_canvas_length_px(&length, theme)
                            .is_some_and(|px| px > 0.0) =>
                    {
                        normalized.push(StyleProperty::FontSize(length));
                    }
                    StyleProperty::FontFamily(family)
                        if hozo_ir::resolve_canvas_font_family(&family, theme, false).is_some()
                            && hozo_ir::resolve_canvas_font_family(&family, theme, true)
                                .is_some() =>
                    {
                        normalized.push(StyleProperty::FontFamily(family));
                    }
                    StyleProperty::FontWeight(weight) if weight.native(theme).is_some() => {
                        normalized.push(StyleProperty::FontWeight(weight));
                    }
                    StyleProperty::Arbitrary(ref name, ref value) if name == "font-weight" => {
                        let weight = hozo_ir::resolve_canvas_font_weight_literal(value)?;
                        normalized.push(StyleProperty::FontWeight(hozo_ir::FontWeight::Absolute(
                            weight,
                        )));
                    }
                    StyleProperty::Keyword("font-style", value @ ("italic" | "normal")) => {
                        normalized.push(StyleProperty::Keyword("font-style", value));
                    }
                    StyleProperty::TextAlign(
                        align @ (hozo_ir::TextAlign::Left
                        | hozo_ir::TextAlign::Center
                        | hozo_ir::TextAlign::Right),
                    ) => {
                        normalized.push(StyleProperty::TextAlign(align));
                    }
                    StyleProperty::LineHeight(hozo_ir::LineHeight::Ratio(ratio))
                        if ratio.is_finite() && ratio > 0.0 =>
                    {
                        normalized
                            .push(StyleProperty::LineHeight(hozo_ir::LineHeight::Ratio(ratio)));
                    }
                    StyleProperty::LineHeight(hozo_ir::LineHeight::FontDefault(length))
                        if text_has_font_size
                            && hozo_ir::resolve_canvas_length_px(&length, theme)
                                .is_some_and(|px| px > 0.0) =>
                    {
                        normalized.push(StyleProperty::LineHeight(
                            hozo_ir::LineHeight::FontDefault(length),
                        ));
                    }
                    StyleProperty::LineHeight(hozo_ir::LineHeight::Length(length))
                        if text_has_font_size
                            && hozo_ir::resolve_canvas_length_px(&length, theme)
                                .is_some_and(|px| px > 0.0) =>
                    {
                        normalized.push(StyleProperty::LineHeight(hozo_ir::LineHeight::Length(
                            length,
                        )));
                    }
                    StyleProperty::MaxWidth(dim)
                        if hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                            .is_some_and(|px| px >= 0.0) =>
                    {
                        normalized.push(StyleProperty::MaxWidth(dim));
                    }
                    StyleProperty::TextTransform(transform) => {
                        normalized.push(StyleProperty::TextTransform(transform));
                    }
                    StyleProperty::TextDecorationLine(
                        line @ ("none" | "underline" | "overline" | "line-through"),
                    ) => {
                        normalized.push(StyleProperty::TextDecorationLine(line));
                    }
                    StyleProperty::TextDecorationColor(color)
                        if supports_canvas_color(&color, theme) =>
                    {
                        normalized.push(StyleProperty::TextDecorationColor(color));
                    }
                    StyleProperty::TextDecorationThickness(length)
                        if hozo_ir::resolve_canvas_length_px(&length, theme)
                            .is_some_and(|px| px >= 0.0) =>
                    {
                        normalized.push(StyleProperty::TextDecorationThickness(length));
                    }
                    StyleProperty::TextDecorationStyle(
                        style @ (hozo_ir::DecorationStyle::Solid
                        | hozo_ir::DecorationStyle::Dashed
                        | hozo_ir::DecorationStyle::Dotted),
                    ) => {
                        normalized.push(StyleProperty::TextDecorationStyle(style));
                    }
                    _ => return None,
                }
            }
            Some(normalized)
        }
        _ => {
            if let Some(width) = uniform_border_width(&properties, theme) {
                return Some(vec![StyleProperty::StrokeWidth(
                    hozo_ir::StrokeWidth::Length(width),
                )]);
            }
            if let Some(style) = uniform_border_style(&properties) {
                return Some(vec![match style {
                    hozo_ir::BorderStyle::None => {
                        StyleProperty::Stroke(hozo_ir::Color::Keyword("none"))
                    }
                    _ => StyleProperty::BorderTopStyle(style),
                }]);
            }
            let accepts_box_size =
                matches!(shape, CanvasShapeKind::Rect | CanvasShapeKind::RoundedRect);
            let mut normalized = Vec::with_capacity(properties.len());
            for property in properties {
                match property {
                    StyleProperty::Fill(color) | StyleProperty::BackgroundColor(color)
                        if supports_canvas_color(&color, theme) =>
                    {
                        normalized.push(StyleProperty::Fill(color));
                    }
                    StyleProperty::Stroke(color) | StyleProperty::BorderColor(color)
                        if supports_canvas_color(&color, theme) =>
                    {
                        normalized.push(StyleProperty::Stroke(color));
                    }
                    StyleProperty::Opacity(value) => {
                        normalized.push(StyleProperty::Opacity(value));
                    }
                    StyleProperty::MixBlendMode(mode) if supports_canvas_blend_mode(mode) => {
                        normalized.push(StyleProperty::MixBlendMode(mode));
                    }
                    StyleProperty::Filter(hozo_ir::FilterFunction::Blur, css)
                        if hozo_ir::resolve_canvas_blur_px(&css).is_some() =>
                    {
                        normalized.push(StyleProperty::Filter(hozo_ir::FilterFunction::Blur, css));
                    }
                    StyleProperty::Filter(hozo_ir::FilterFunction::DropShadow, css)
                        if hozo_ir::resolve_canvas_shadows_css(&css).is_some() =>
                    {
                        normalized.push(StyleProperty::Filter(
                            hozo_ir::FilterFunction::DropShadow,
                            css,
                        ));
                    }
                    StyleProperty::DropShadowColor(color)
                        if supports_canvas_color(&color, theme) =>
                    {
                        normalized.push(StyleProperty::DropShadowColor(color));
                    }
                    StyleProperty::BoxShadow(css)
                        if hozo_ir::resolve_canvas_shadows_css(&css).is_some() =>
                    {
                        normalized.push(StyleProperty::BoxShadow(css));
                    }
                    StyleProperty::ShadowColor(color) if supports_canvas_color(&color, theme) => {
                        normalized.push(StyleProperty::ShadowColor(color));
                    }
                    StyleProperty::StrokeWidth(width) if width.px(theme).is_some() => {
                        normalized.push(StyleProperty::StrokeWidth(width));
                    }
                    StyleProperty::BorderRadius(radius)
                        if shape == CanvasShapeKind::RoundedRect
                            && hozo_ir::resolve_canvas_radius_px(&radius, theme).is_some() =>
                    {
                        normalized.push(StyleProperty::BorderRadius(radius));
                    }
                    StyleProperty::Width(dim)
                        if accepts_box_size
                            && hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                                .is_some_and(|px| px >= 0.0) =>
                    {
                        normalized.push(StyleProperty::Width(dim));
                    }
                    StyleProperty::Height(dim)
                        if accepts_box_size
                            && hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                                .is_some_and(|px| px >= 0.0) =>
                    {
                        normalized.push(StyleProperty::Height(dim));
                    }
                    _ => return None,
                }
            }
            Some(normalized)
        }
    }
}

struct CanvasCollector<'t> {
    namespaces: HashSet<String>,
    theme: &'t hozo_ir::Theme,
    paints: Vec<CanvasClassPaint>,
}

impl<'a> Visit<'a> for CanvasCollector<'_> {
    fn visit_jsx_element(&mut self, element: &JSXElement<'a>) {
        let JSXElementName::MemberExpression(member) = &element.opening_element.name else {
            walk_jsx_element(self, element);
            return;
        };
        let Some(object) = member.object.get_identifier() else {
            walk_jsx_element(self, element);
            return;
        };
        let Some(shape) = self
            .namespaces
            .contains(object.name.as_str())
            .then(|| CanvasShapeKind::from_member(member.property.name.as_str()))
            .flatten()
        else {
            walk_jsx_element(self, element);
            return;
        };

        for item in &element.opening_element.attributes {
            let JSXAttributeItem::Attribute(attribute) = item else {
                continue;
            };
            let JSXAttributeName::Identifier(name) = &attribute.name else {
                continue;
            };
            if name.name.as_str() != "className" {
                continue;
            }

            let static_value = match &attribute.value {
                Some(JSXAttributeValue::StringLiteral(literal)) => Some(literal.value.as_str()),
                Some(JSXAttributeValue::ExpressionContainer(container)) => {
                    match &container.expression {
                        JSXExpression::StringLiteral(literal) => Some(literal.value.as_str()),
                        _ => None,
                    }
                }
                _ => None,
            };
            let Some(value) = static_value else {
                self.paints.push(CanvasClassPaint {
                    span: SourceSpan {
                        start: attribute.span().start,
                        end: attribute.span().end,
                    },
                    shape,
                    static_classes: None,
                    paint: Vec::new(),
                    remaining: Vec::new(),
                });
                continue;
            };

            let classes: Vec<String> = value.split_ascii_whitespace().map(str::to_string).collect();
            let expanded: Vec<(Condition, Vec<StyleProperty>)> = classes
                .iter()
                .map(|token| tailwind::expand_utility(token))
                .collect();
            // `Canvas.Text.lineHeight` is a multiple of `fontSize`, so pixel
            // line heights (`leading-6`, `text-lg`'s default, `text-lg/7`) can
            // only be converted when this `className` also resolves `fontSize`.
            let text_has_font_size = shape == CanvasShapeKind::Text
                && expanded.iter().any(|(condition, properties)| {
                    *condition == Condition::Always
                        && properties.iter().any(|property| {
                            matches!(
                                property,
                                StyleProperty::FontSize(length)
                                    if hozo_ir::resolve_canvas_length_px(length, self.theme)
                                        .is_some_and(|px| px > 0.0)
                            )
                        })
                });
            let mut paint = Vec::new();
            let mut remaining = Vec::new();
            for (token, (condition, properties)) in classes.iter().zip(expanded) {
                if condition == Condition::Always {
                    if let Some(accepted) =
                        accept_shape_properties(shape, properties, self.theme, text_has_font_size)
                    {
                        paint.extend(accepted);
                        continue;
                    }
                }
                remaining.push(token.clone());
            }
            // Group transforms fold authored resets (`rotate-45 rotate-none`,
            // `scale-110 scale-none`) in source order rather than deduping by
            // enum variant.
            let paint = if shape == CanvasShapeKind::Group {
                paint
            } else {
                dedupe_last_wins(paint)
            };
            self.paints.push(CanvasClassPaint {
                span: SourceSpan {
                    start: attribute.span().start,
                    end: attribute.span().end,
                },
                shape,
                static_classes: Some(classes),
                paint,
                remaining,
            });
        }

        // Custom components, fragments and expressions inside the Canvas
        // tree remain ordinary React. Keep walking so a nested shape still
        // gets its paint compiled.
        walk_jsx_element(self, element);
    }
}

/// Finds paint-bearing shape attributes from a trusted `@hozo/canvas` import,
/// validating tokens against Tailwind's default theme.
pub fn parse_canvas_paints(source_text: &str) -> Vec<CanvasClassPaint> {
    parse_canvas_paints_with_theme(source_text, &hozo_ir::Theme::default())
}

/// Finds paint-bearing shape attributes from a trusted `@hozo/canvas` import,
/// validating theme colour tokens and spacing-backed lengths against `theme`.
pub fn parse_canvas_paints_with_theme(
    source_text: &str,
    theme: &hozo_ir::Theme,
) -> Vec<CanvasClassPaint> {
    let allocator = Allocator::default();
    let source_type = SourceType::from_extension("tsx").expect("tsx is a known extension");
    let parsed = Parser::new(&allocator, source_text, source_type).parse();
    let namespaces: HashSet<String> = parsed
        .module_record
        .import_entries
        .iter()
        .filter(|entry| !entry.is_type && entry.module_request.name.as_str() == CANVAS_MODULE)
        .map(|entry| entry.local_name.name.to_string())
        .collect();
    if namespaces.is_empty() {
        return Vec::new();
    }

    let mut collector = CanvasCollector {
        namespaces,
        theme,
        paints: Vec::new(),
    };
    collector.visit_program(&parsed.program);
    collector.paints
}

#[cfg(test)]
mod tests {
    use super::*;
    use hozo_ir::{Color, StyleProperty};

    #[test]
    fn collects_only_members_of_the_imported_canvas_namespace() {
        let source = r#"
            import { Canvas as Drawing } from '@hozo/canvas'
            const chart = <Drawing.Rect className="fill-blue-500 stroke-red-500 stroke-2 opacity-50 rounded" width={20} height={10} />
            const foreign = <Chart.Rect className="fill-green-500" />
        "#;
        let paints = parse_canvas_paints(source);
        assert_eq!(paints.len(), 1);
        assert_eq!(paints[0].remaining, vec!["rounded"]);
        assert_eq!(
            paints[0].paint,
            vec![
                StyleProperty::Fill(Color::Token("blue-500".to_string())),
                StyleProperty::Stroke(Color::Token("red-500".to_string())),
                StyleProperty::StrokeWidth(hozo_ir::StrokeWidth::Number(2.0)),
                StyleProperty::Opacity(0.5),
            ]
        );
    }

    #[test]
    fn reports_dynamic_classes_without_trying_to_evaluate_them() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const chart = <Canvas.Circle className={selected ? 'fill-blue-500' : 'fill-gray-500'} cx={5} cy={5} radius={5} />
        "#;
        let paints = parse_canvas_paints(source);
        assert_eq!(paints.len(), 1);
        assert_eq!(paints[0].static_classes, None);
        assert!(paints[0].paint.is_empty());
    }

    #[test]
    fn refuses_unresolvable_and_invalid_arbitrary_canvas_colors() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const chart = <Canvas.Rect className="fill-[#ff0000] stroke-[rgb(0_0_0)] stroke-[2rem] opacity-[50%] fill-[var(--x)] fill-[calc(100%-2rem)] fill-[nonsense] fill-[10px] stroke-[auto] stroke-[var(--x)]" />
        "#;
        let paints = parse_canvas_paints(source);
        assert_eq!(paints.len(), 1);
        assert_eq!(
            paints[0].paint,
            vec![
                StyleProperty::Fill(Color::Css("#ff0000".to_string())),
                StyleProperty::Stroke(Color::Css("rgb(0 0 0)".to_string())),
                StyleProperty::StrokeWidth(hozo_ir::StrokeWidth::Length(hozo_ir::Length::Unit(
                    2.0,
                    hozo_ir::LengthUnit::Rem
                ))),
                StyleProperty::Opacity(0.5),
            ]
        );
        assert_eq!(
            paints[0].remaining,
            vec![
                "fill-[var(--x)]",
                "fill-[calc(100%-2rem)]",
                "fill-[nonsense]",
                "fill-[10px]",
                "stroke-[auto]",
                "stroke-[var(--x)]",
            ]
        );
    }

    #[test]
    fn lowers_bg_uniform_border_and_box_dimensions_on_canvas_shapes() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const rect = <Canvas.Rect className="bg-red-500 fill-blue-500 border-2 stroke-4 border-green-500 w-16 h-10 size-8 w-[10px] h-[2rem]" />
            const circle = <Canvas.Circle className="bg-[#ff0000] border border-[3px] w-10" cx={5} cy={5} radius={5} />
            const text = <Canvas.Text className="bg-blue-500 border-2 text-blue-500" text="Hi" x={0} y={0} />
            const refused = <Canvas.Rect className="border-t-2 border-t-red-500 w-full h-1/2 size-[50%] w-[100vh]" />
        "#;
        let paints = parse_canvas_paints(source);
        assert_eq!(paints.len(), 4);
        assert!(paints[0].remaining.is_empty());
        assert_eq!(
            paints[0].paint,
            vec![
                StyleProperty::Fill(Color::Token("blue-500".to_string())),
                StyleProperty::StrokeWidth(hozo_ir::StrokeWidth::Number(4.0)),
                StyleProperty::Stroke(Color::Token("green-500".to_string())),
                StyleProperty::Width(hozo_ir::Dimension::Length(hozo_ir::Length::Px(10.0))),
                StyleProperty::Height(hozo_ir::Dimension::Length(hozo_ir::Length::Unit(
                    2.0,
                    hozo_ir::LengthUnit::Rem
                ))),
            ]
        );
        assert_eq!(paints[1].remaining, vec!["w-10"]);
        assert_eq!(
            paints[1].paint,
            vec![
                StyleProperty::Fill(Color::Css("#ff0000".to_string())),
                StyleProperty::StrokeWidth(hozo_ir::StrokeWidth::Length(hozo_ir::Length::Px(3.0))),
            ]
        );
        assert_eq!(paints[2].remaining, vec!["bg-blue-500", "border-2"]);
        assert_eq!(
            paints[2].paint,
            vec![StyleProperty::Fill(Color::Token("blue-500".to_string()))]
        );
        assert!(paints[3].paint.is_empty());
        assert_eq!(
            paints[3].remaining,
            vec![
                "border-t-2",
                "border-t-red-500",
                "w-full",
                "h-1/2",
                "size-[50%]",
                "w-[100vh]",
            ]
        );
    }
}
