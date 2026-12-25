//! Canvas paint props lowered to color strings.

use hozo_ir::{Color, StyleProperty, Theme, Utf16Offsets};
use hozo_parser::CanvasShapeKind;
use napi_derive::napi;

use super::diagnostics::CompileDiagnostic;

#[napi(object)]
pub struct CompiledCanvasPaint {
    /// Complete replacement for the source attribute at this span.
    pub replacement: String,
    pub diagnostics: Vec<CompileDiagnostic>,
    pub span_start: u32,
    pub span_end: u32,
}

pub(super) fn canvas_color(color: &Color, theme: &Theme, native: bool) -> Option<String> {
    hozo_ir::resolve_canvas_color(color, theme, native)
}

pub(super) fn js_string(value: &str) -> String {
    // Rust's debug string escaping is valid JavaScript for the ASCII paint
    // values and class tokens emitted here (quotes, slashes and newlines are
    // escaped rather than pasted into the generated JSX).
    format!("{value:?}")
}

/// Compiles Canvas shape paint utilities without routing Canvas through the
/// semantic/SVG node tree. Each result is one source attribute edit.
#[napi(catch_unwind)]
pub fn compile_canvas_paints(source: String, native: bool) -> Vec<CompiledCanvasPaint> {
    lower_canvas_paints(&source, &hozo_ir::Theme::default(), native)
}

fn shape_dynamic_message(shape: CanvasShapeKind) -> &'static str {
    match shape {
        CanvasShapeKind::Rect => {
            "A dynamic Canvas.Rect `className` cannot be converted to shape props. Use dynamic `fill`, `stroke`, `strokeWidth`, `opacity`, `width` or `height` props instead."
        }
        CanvasShapeKind::RoundedRect => {
            "A dynamic Canvas.RoundedRect `className` cannot be converted to shape props. Use dynamic `fill`, `stroke`, `strokeWidth`, `opacity`, `width`, `height` or `radius` props instead."
        }
        CanvasShapeKind::Text => {
            "A dynamic Canvas.Text `className` cannot be converted to text props. Use dynamic `fill`, `stroke`, `strokeWidth`, `opacity`, `blendMode`, `blur`, `shadow`, `fontSize`, `fontFamily`, `fontStyle`, `fontWeight`, `textAlign`, `lineHeight`, `maxWidth`, `textTransform` or `textDecoration*` props instead."
        }
        CanvasShapeKind::Group => {
            "A dynamic Canvas.Group `className` cannot be converted to group props. Use dynamic `opacity` or `transform` props instead."
        }
        _ => {
            "A dynamic Canvas shape `className` cannot be converted to paint props. Use dynamic `fill`, `stroke`, `strokeWidth` or `opacity` props instead."
        }
    }
}

fn shape_remaining_message(shape: CanvasShapeKind, remaining: &[String]) -> String {
    match shape {
        CanvasShapeKind::Rect => format!(
            "These Canvas.Rect classes do not map to shape props and have no pixel target: {}. Canvas.Rect accepts fill/bg colour, stroke/uniform border, opacity and pixel width/height utilities.",
            remaining.join(", ")
        ),
        CanvasShapeKind::RoundedRect => format!(
            "These Canvas.RoundedRect classes do not map to shape props and have no pixel target: {}. Canvas.RoundedRect accepts fill/bg colour, stroke/uniform border, opacity, pixel width/height and uniform border-radius utilities.",
            remaining.join(", ")
        ),
        CanvasShapeKind::Text => format!(
            "These Canvas.Text classes do not map to text props and have no pixel target: {}. Canvas.Text accepts fill/text colour, stroke, stroke width, opacity, blend-mode, blur, drop/text shadows, font size/family/style/weight, left/center/right text alignment, line-height ratio, pixel max-width, text transform and text decoration utilities.",
            remaining.join(", ")
        ),
        CanvasShapeKind::Group => format!(
            "These Canvas.Group classes do not map to group props and have no pixel target: {}. Canvas.Group accepts opacity, blend-mode, blur, drop-shadow and 2D translate, scale, rotate and skew utilities.",
            remaining.join(", ")
        ),
        _ => format!(
            "These Canvas shape classes do not map to paint props and have no pixel target: {}. Canvas shapes currently accept fill/bg colour, stroke/uniform border and opacity utilities.",
            remaining.join(", ")
        ),
    }
}

#[derive(Default)]
struct CanvasShadowAccumulator {
    box_shadow: Option<Vec<hozo_ir::CanvasShadow>>,
    box_shadow_color: Option<String>,
    drop_shadow: Option<Vec<hozo_ir::CanvasShadow>>,
    drop_shadow_color: Option<String>,
    text_shadow: Option<Vec<hozo_ir::CanvasShadow>>,
    text_shadow_color: Option<String>,
    standalone_color: Option<String>,
}

impl CanvasShadowAccumulator {
    fn format_layer(layer: &hozo_ir::CanvasShadow) -> String {
        format!(
            "{{ offsetX: {}, offsetY: {}, blur: {}, color: {} }}",
            layer.offset_x,
            layer.offset_y,
            layer.blur,
            js_string(&layer.color)
        )
    }

    fn emit_attrs(self, attributes: &mut Vec<String>) {
        let has_any_shadow =
            self.box_shadow.is_some() || self.drop_shadow.is_some() || self.text_shadow.is_some();
        if has_any_shadow {
            let mut layers = Vec::new();
            for (group, tint) in [
                (self.box_shadow, self.box_shadow_color),
                (self.drop_shadow, self.drop_shadow_color),
                (self.text_shadow, self.text_shadow_color),
            ] {
                if let Some(group_layers) = group {
                    for mut layer in group_layers {
                        if let Some(ref color) = tint {
                            layer.color = color.clone();
                        }
                        layers.push(layer);
                    }
                }
            }
            let prop = match layers.as_slice() {
                [] => "shadow={[]}".to_string(),
                [single] => format!("shadow={{{}}}", Self::format_layer(single)),
                many => format!(
                    "shadow={{[{}]}}",
                    many.iter()
                        .map(Self::format_layer)
                        .collect::<Vec<_>>()
                        .join(", ")
                ),
            };
            attributes.push(prop);
        } else if let Some(color) = self.standalone_color {
            attributes.push(format!("shadowColor={}", js_string(&color)));
        }
    }
}

#[derive(Default)]
struct GroupTransform {
    translate_x: Option<f64>,
    translate_y: Option<f64>,
    scale_x: Option<f64>,
    scale_y: Option<f64>,
    rotate: Option<f64>,
    skew_x: Option<f64>,
    skew_y: Option<f64>,
}

impl GroupTransform {
    fn to_jsx_prop(&self) -> Option<String> {
        let mut fields = Vec::new();
        if let Some(x) = self.translate_x {
            fields.push(format!("translateX: {x}"));
        }
        if let Some(y) = self.translate_y {
            fields.push(format!("translateY: {y}"));
        }
        if let Some(sx) = self.scale_x {
            fields.push(format!("scaleX: {sx}"));
        }
        if let Some(sy) = self.scale_y {
            fields.push(format!("scaleY: {sy}"));
        }
        if let Some(rotate) = self.rotate {
            fields.push(format!("rotate: {rotate}"));
        }
        if let Some(skew_x) = self.skew_x {
            fields.push(format!("skewX: {skew_x}"));
        }
        if let Some(skew_y) = self.skew_y {
            fields.push(format!("skewY: {skew_y}"));
        }
        (!fields.is_empty()).then(|| format!("transform={{{{ {} }}}}", fields.join(", ")))
    }
}

pub(super) fn lower_canvas_paints(
    source: &str,
    theme: &hozo_ir::Theme,
    native: bool,
) -> Vec<CompiledCanvasPaint> {
    // Built once for the file. The `source.get(..)` below keeps the byte
    // offsets, because it indexes a Rust string; only what crosses into
    // JavaScript is translated.
    let offsets = Utf16Offsets::new(source);
    hozo_parser::parse_canvas_paints_with_theme(source, theme)
        .into_iter()
        .map(|paint| {
            let original = source
                .get(paint.span.start as usize..paint.span.end as usize)
                .unwrap_or("className")
                .to_string();
            let mut diagnostics = Vec::new();
            let replacement = match paint.static_classes {
                None => {
                    diagnostics.push(CompileDiagnostic {
                        code: "CANVAS_CLASS_NOT_LOWERED".to_string(),
                        severity: "warning".to_string(),
                        message: shape_dynamic_message(paint.shape).to_string(),
                        span_start: offsets.at(paint.span.start),
                        span_end: offsets.at(paint.span.end),
                    });
                    original
                }
                Some(_) => {
                    if !paint.remaining.is_empty() {
                        diagnostics.push(CompileDiagnostic {
                            code: "CANVAS_CLASS_NOT_LOWERED".to_string(),
                            severity: "warning".to_string(),
                            message: shape_remaining_message(paint.shape, &paint.remaining),
                            span_start: offsets.at(paint.span.start),
                            span_end: offsets.at(paint.span.end),
                        });
                    }
                    if paint.paint.is_empty() {
                        original
                    } else {
                        let mut attributes = Vec::new();
                        if !paint.remaining.is_empty() {
                            attributes.push(format!(
                                "className={}",
                                js_string(&paint.remaining.join(" "))
                            ));
                        }
                        if paint.shape == CanvasShapeKind::Group {
                            let mut opacity = None;
                            let mut blend_mode = None;
                            let mut blur = None;
                            let mut shadows = CanvasShadowAccumulator::default();
                            let mut transform = GroupTransform::default();
                            for property in paint.paint {
                                match property {
                                    StyleProperty::Opacity(value) => opacity = Some(value),
                                    StyleProperty::MixBlendMode(mode) => blend_mode = Some(mode),
                                    StyleProperty::Filter(hozo_ir::FilterFunction::Blur, css) => {
                                        if let Some(px) = hozo_ir::resolve_canvas_blur_px(&css) {
                                            blur = Some(px);
                                        }
                                    }
                                    StyleProperty::Filter(
                                        hozo_ir::FilterFunction::DropShadow,
                                        css,
                                    ) => {
                                        if let Some(layers) =
                                            hozo_ir::resolve_canvas_shadows_css(&css)
                                        {
                                            shadows.drop_shadow = Some(layers);
                                        }
                                    }
                                    StyleProperty::DropShadowColor(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            shadows.drop_shadow_color = Some(resolved.clone());
                                            shadows.standalone_color = Some(resolved);
                                        }
                                    }
                                    StyleProperty::BoxShadow(css) => {
                                        if let Some(layers) =
                                            hozo_ir::resolve_canvas_shadows_css(&css)
                                        {
                                            shadows.box_shadow = Some(layers);
                                        }
                                    }
                                    StyleProperty::ShadowColor(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            shadows.box_shadow_color = Some(resolved.clone());
                                            shadows.standalone_color = Some(resolved);
                                        }
                                    }
                                    StyleProperty::TranslateX(dim) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                                        {
                                            transform.translate_x = Some(px);
                                        }
                                    }
                                    StyleProperty::TranslateY(dim) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                                        {
                                            transform.translate_y = Some(px);
                                        }
                                    }
                                    StyleProperty::Translate(values) => {
                                        if let Some(x) = values.first().and_then(|d| {
                                            hozo_ir::resolve_canvas_dimension_px(d, theme)
                                        }) {
                                            transform.translate_x = Some(x);
                                        }
                                        if let Some(y) = values.get(1).and_then(|d| {
                                            hozo_ir::resolve_canvas_dimension_px(d, theme)
                                        }) {
                                            transform.translate_y = Some(y);
                                        }
                                    }
                                    StyleProperty::ScaleX(scale) => {
                                        if let Some(ratio) = scale.ratio() {
                                            transform.scale_x = Some(ratio);
                                        }
                                    }
                                    StyleProperty::ScaleY(scale) => {
                                        if let Some(ratio) = scale.ratio() {
                                            transform.scale_y = Some(ratio);
                                        }
                                    }
                                    StyleProperty::Scale(values) => match values.as_slice() {
                                        [both] => {
                                            if let Some(ratio) = both.ratio() {
                                                transform.scale_x = Some(ratio);
                                                transform.scale_y = Some(ratio);
                                            }
                                        }
                                        [x, y] => {
                                            if let (Some(rx), Some(ry)) = (x.ratio(), y.ratio()) {
                                                transform.scale_x = Some(rx);
                                                transform.scale_y = Some(ry);
                                            }
                                        }
                                        _ => {}
                                    },
                                    StyleProperty::Rotate(angle) => {
                                        if let Some(degrees) = angle.degrees() {
                                            transform.rotate = Some(degrees);
                                        }
                                    }
                                    StyleProperty::SkewX(angle) => {
                                        if let Some(degrees) = angle.degrees() {
                                            transform.skew_x = Some(degrees);
                                        }
                                    }
                                    StyleProperty::SkewY(angle) => {
                                        if let Some(degrees) = angle.degrees() {
                                            transform.skew_y = Some(degrees);
                                        }
                                    }
                                    StyleProperty::TranslateNone => {
                                        transform.translate_x = Some(0.0);
                                        transform.translate_y = Some(0.0);
                                    }
                                    StyleProperty::ScaleNone => {
                                        transform.scale_x = Some(1.0);
                                        transform.scale_y = Some(1.0);
                                    }
                                    StyleProperty::RotateNone => {
                                        transform.rotate = Some(0.0);
                                    }
                                    StyleProperty::TransformNone => {
                                        transform.translate_x = Some(0.0);
                                        transform.translate_y = Some(0.0);
                                        transform.scale_x = Some(1.0);
                                        transform.scale_y = Some(1.0);
                                        transform.rotate = Some(0.0);
                                        transform.skew_x = Some(0.0);
                                        transform.skew_y = Some(0.0);
                                    }
                                    _ => {}
                                }
                            }
                            if let Some(opacity) = opacity {
                                attributes.push(format!("opacity={{{opacity}}}"));
                            }
                            if let Some(mode) = blend_mode {
                                attributes.push(format!("blendMode={}", js_string(mode)));
                            }
                            if let Some(blur_px) = blur {
                                attributes.push(format!("blur={{{blur_px}}}"));
                            }
                            shadows.emit_attrs(&mut attributes);
                            if let Some(transform_prop) = transform.to_jsx_prop() {
                                attributes.push(transform_prop);
                            }
                        } else {
                            let mut shadows = CanvasShadowAccumulator::default();
                            let text_font_size_px = paint.paint.iter().find_map(|property| {
                                if let StyleProperty::FontSize(length) = property {
                                    hozo_ir::resolve_canvas_length_px(length, theme)
                                        .filter(|px| *px > 0.0)
                                } else {
                                    None
                                }
                            });
                            for property in paint.paint {
                                match property {
                                    StyleProperty::Fill(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            attributes
                                                .push(format!("fill={}", js_string(&resolved)));
                                        }
                                    }
                                    StyleProperty::Stroke(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            attributes
                                                .push(format!("stroke={}", js_string(&resolved)));
                                        }
                                    }
                                    StyleProperty::StrokeWidth(width) => {
                                        if let Some(px) = width.px(theme) {
                                            attributes.push(format!("strokeWidth={{{px}}}"))
                                        }
                                    }
                                    StyleProperty::Opacity(opacity) => {
                                        attributes.push(format!("opacity={{{opacity}}}"))
                                    }
                                    StyleProperty::MixBlendMode(mode) => {
                                        attributes.push(format!("blendMode={}", js_string(mode)));
                                    }
                                    StyleProperty::Filter(hozo_ir::FilterFunction::Blur, css) => {
                                        if let Some(px) = hozo_ir::resolve_canvas_blur_px(&css) {
                                            attributes.push(format!("blur={{{px}}}"));
                                        }
                                    }
                                    StyleProperty::Filter(
                                        hozo_ir::FilterFunction::DropShadow,
                                        css,
                                    ) => {
                                        if let Some(layers) =
                                            hozo_ir::resolve_canvas_shadows_css(&css)
                                        {
                                            shadows.drop_shadow = Some(layers);
                                        }
                                    }
                                    StyleProperty::DropShadowColor(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            shadows.drop_shadow_color = Some(resolved.clone());
                                            shadows.standalone_color = Some(resolved);
                                        }
                                    }
                                    StyleProperty::BoxShadow(css) => {
                                        if let Some(layers) =
                                            hozo_ir::resolve_canvas_shadows_css(&css)
                                        {
                                            shadows.box_shadow = Some(layers);
                                        }
                                    }
                                    StyleProperty::ShadowColor(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            shadows.box_shadow_color = Some(resolved.clone());
                                            shadows.standalone_color = Some(resolved);
                                        }
                                    }
                                    StyleProperty::TextShadow(hozo_ir::TextShadowValue::Web(
                                        css,
                                    )) => {
                                        if let Some(layers) =
                                            hozo_ir::resolve_canvas_shadows_css(&css)
                                        {
                                            shadows.text_shadow = Some(layers);
                                        }
                                    }
                                    StyleProperty::TextShadowColor(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            shadows.text_shadow_color = Some(resolved.clone());
                                            shadows.standalone_color = Some(resolved);
                                        }
                                    }
                                    StyleProperty::BorderTopStyle(style) => {
                                        let dash = match style {
                                            hozo_ir::BorderStyle::Solid => Some("[]"),
                                            hozo_ir::BorderStyle::Dashed => Some("[6, 4]"),
                                            hozo_ir::BorderStyle::Dotted => Some("[2, 2]"),
                                            _ => None,
                                        };
                                        if let Some(dash) = dash {
                                            attributes.push(format!("strokeDash={{{dash}}}"));
                                        }
                                    }
                                    StyleProperty::BorderRadius(radius) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_radius_px(&radius, theme)
                                        {
                                            attributes.push(format!("radius={{{px}}}"))
                                        }
                                    }
                                    StyleProperty::Width(dim) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                                        {
                                            attributes.push(format!("width={{{px}}}"))
                                        }
                                    }
                                    StyleProperty::Height(dim) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                                        {
                                            attributes.push(format!("height={{{px}}}"))
                                        }
                                    }
                                    StyleProperty::FontSize(length) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_length_px(&length, theme)
                                        {
                                            attributes.push(format!("fontSize={{{px}}}"))
                                        }
                                    }
                                    StyleProperty::FontFamily(family) => {
                                        if let Some(resolved) = hozo_ir::resolve_canvas_font_family(
                                            &family, theme, native,
                                        ) {
                                            attributes.push(format!(
                                                "fontFamily={}",
                                                js_string(&resolved)
                                            ));
                                        }
                                    }
                                    StyleProperty::FontWeight(weight) => {
                                        if let Some(weight) = weight.native(theme) {
                                            attributes.push(format!(
                                                "fontWeight={}",
                                                js_string(&weight.to_string())
                                            ));
                                        }
                                    }
                                    StyleProperty::Keyword(
                                        "font-style",
                                        value @ ("italic" | "normal"),
                                    ) => {
                                        attributes.push(format!("fontStyle={}", js_string(value)));
                                    }
                                    StyleProperty::TextAlign(align) => {
                                        let value = match align {
                                            hozo_ir::TextAlign::Left => Some("left"),
                                            hozo_ir::TextAlign::Center => Some("center"),
                                            hozo_ir::TextAlign::Right => Some("right"),
                                            hozo_ir::TextAlign::Css(_) => None,
                                        };
                                        if let Some(value) = value {
                                            attributes
                                                .push(format!("textAlign={}", js_string(value)));
                                        }
                                    }
                                    StyleProperty::LineHeight(line_height) => {
                                        let ratio = match line_height {
                                            hozo_ir::LineHeight::Ratio(ratio) => Some(ratio),
                                            hozo_ir::LineHeight::FontDefault(length)
                                            | hozo_ir::LineHeight::Length(length) => {
                                                let px = hozo_ir::resolve_canvas_length_px(
                                                    &length, theme,
                                                );
                                                match (px, text_font_size_px) {
                                                    (Some(lh), Some(fs)) if fs > 0.0 => {
                                                        Some(((lh / fs) * 1e6).round() / 1e6)
                                                    }
                                                    _ => None,
                                                }
                                            }
                                        };
                                        if let Some(ratio) = ratio {
                                            attributes.push(format!("lineHeight={{{ratio}}}"))
                                        }
                                    }
                                    StyleProperty::MaxWidth(dim) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_dimension_px(&dim, theme)
                                        {
                                            attributes.push(format!("maxWidth={{{px}}}"))
                                        }
                                    }
                                    StyleProperty::TextTransform(transform) => {
                                        let value = match transform {
                                            hozo_ir::TextTransform::Uppercase => "uppercase",
                                            hozo_ir::TextTransform::Lowercase => "lowercase",
                                            hozo_ir::TextTransform::Capitalize => "capitalize",
                                            hozo_ir::TextTransform::None => "none",
                                        };
                                        attributes
                                            .push(format!("textTransform={}", js_string(value)));
                                    }
                                    StyleProperty::TextDecorationLine(line) => {
                                        attributes.push(format!(
                                            "textDecorationLine={}",
                                            js_string(line)
                                        ));
                                    }
                                    StyleProperty::TextDecorationColor(color) => {
                                        if let Some(resolved) = canvas_color(&color, theme, native)
                                        {
                                            attributes.push(format!(
                                                "textDecorationColor={}",
                                                js_string(&resolved)
                                            ));
                                        }
                                    }
                                    StyleProperty::TextDecorationThickness(length) => {
                                        if let Some(px) =
                                            hozo_ir::resolve_canvas_length_px(&length, theme)
                                        {
                                            attributes
                                                .push(format!("textDecorationThickness={{{px}}}"))
                                        }
                                    }
                                    StyleProperty::TextDecorationStyle(style) => {
                                        let value = match style {
                                            hozo_ir::DecorationStyle::Solid => Some("solid"),
                                            hozo_ir::DecorationStyle::Dashed => Some("dashed"),
                                            hozo_ir::DecorationStyle::Dotted => Some("dotted"),
                                            _ => None,
                                        };
                                        if let Some(value) = value {
                                            attributes.push(format!(
                                                "textDecorationStyle={}",
                                                js_string(value)
                                            ));
                                        }
                                    }
                                    _ => {}
                                }
                            }
                            shadows.emit_attrs(&mut attributes);
                        }
                        attributes.join(" ")
                    }
                }
            };
            CompiledCanvasPaint {
                replacement,
                diagnostics,
                span_start: offsets.at(paint.span.start),
                span_end: offsets.at(paint.span.end),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use hozo_ir::{Theme, ThemeColor};

    #[test]
    fn resolves_canvas_color_alpha_modifiers_on_web_and_native() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const el = <Canvas.Rect className="fill-blue-500/50 stroke-black/25" width={10} height={10} />
        "#;
        let web = lower_canvas_paints(source, &Theme::default(), false);
        assert_eq!(web.len(), 1);
        assert!(web[0].diagnostics.is_empty());
        assert_eq!(
            web[0].replacement,
            r#"fill="oklch(62.3% 0.214 259.815 / 0.5)" stroke="rgba(0, 0, 0, 0.25)""#
        );

        let native = lower_canvas_paints(source, &Theme::default(), true);
        assert_eq!(native.len(), 1);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r#"fill="rgba(43, 127, 255, 0.5)" stroke="rgba(0, 0, 0, 0.25)""#
        );
    }

    #[test]
    fn refuses_unknown_and_inherited_canvas_color_tokens() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const el = <Canvas.Rect className="fill-unknown-999 stroke-brand/50 fill-current stroke-inherit" width={10} height={10} />
        "#;
        for native in [false, true] {
            let edits = lower_canvas_paints(source, &Theme::default(), native);
            assert_eq!(edits.len(), 1);
            assert_eq!(edits[0].diagnostics.len(), 1);
            assert_eq!(edits[0].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");
            assert!(!edits[0].replacement.contains("hozo-unresolved:"));
            assert!(!edits[0].replacement.contains("var(--hozo-color-"));
        }
    }

    #[test]
    fn resolves_custom_theme_colors_with_and_without_alpha_on_canvas() {
        let theme = Theme::new(
            std::collections::HashMap::from([(
                "brand".to_string(),
                ThemeColor {
                    oklch: "oklch(60% 0.2 250)".to_string(),
                    hex: "#112233".to_string(),
                },
            )]),
            None,
            false,
        );
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const el = <Canvas.Rect className="fill-brand stroke-brand/40" width={10} height={10} />
        "#;
        let web = lower_canvas_paints(source, &theme, false);
        assert!(web[0].diagnostics.is_empty());
        assert_eq!(
            web[0].replacement,
            r#"fill="oklch(60% 0.2 250)" stroke="oklch(60% 0.2 250 / 0.4)""#
        );

        let native = lower_canvas_paints(source, &theme, true);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r##"fill="#112233" stroke="rgba(17, 34, 51, 0.4)""##
        );
    }

    #[test]
    fn lowers_uniform_radius_on_rounded_rect_only() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const a = <Canvas.RoundedRect className="fill-blue-500 rounded-lg" width={20} height={10} />
            const b = <Canvas.RoundedRect className="rounded-full rounded-[2rem]" width={20} height={10} />
            const c = <Canvas.RoundedRect className="rounded-t-lg rounded-[50%]" width={20} height={10} />
            const d = <Canvas.Rect className="rounded-lg" width={20} height={10} />
        "#;
        let edits = lower_canvas_paints(source, &Theme::default(), true);
        assert_eq!(edits.len(), 4);
        assert!(edits[0].diagnostics.is_empty());
        assert_eq!(edits[0].replacement, r##"fill="#2b7fff" radius={8}"##);
        assert!(edits[1].diagnostics.is_empty());
        assert_eq!(edits[1].replacement, "radius={32}");
        assert_eq!(edits[2].diagnostics.len(), 1);
        assert_eq!(edits[3].diagnostics.len(), 1);
    }

    #[test]
    fn lowers_opacity_and_2d_transforms_on_canvas_group() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const a = <Canvas.Group className="opacity-50 translate-x-4 -translate-y-2 scale-110 scale-x-50 rotate-45 skew-x-6 -skew-y-3"><Canvas.Rect width={10} height={10} /></Canvas.Group>
            const b = <Canvas.Group className="rotate-45 rotate-none scale-110 scale-none"><Canvas.Rect width={10} height={10} /></Canvas.Group>
            const c = <Canvas.Group className="skew-12 transform-none"><Canvas.Rect width={10} height={10} /></Canvas.Group>
            const d = <Canvas.Group className="fill-blue-500 translate-x-1/2 skew-x-90 scale-z-50 rotate-x-45"><Canvas.Rect width={10} height={10} /></Canvas.Group>
        "#;
        let edits = lower_canvas_paints(source, &Theme::default(), true);
        assert_eq!(edits.len(), 4);
        assert!(edits[0].diagnostics.is_empty());
        assert_eq!(
            edits[0].replacement,
            "opacity={0.5} transform={{ translateX: 16, translateY: -8, scaleX: 0.5, scaleY: 1.1, rotate: 45, skewX: 6, skewY: -3 }}"
        );
        assert!(edits[1].diagnostics.is_empty());
        assert_eq!(
            edits[1].replacement,
            "transform={{ scaleX: 1, scaleY: 1, rotate: 0 }}"
        );
        assert!(edits[2].diagnostics.is_empty());
        assert_eq!(
            edits[2].replacement,
            "transform={{ translateX: 0, translateY: 0, scaleX: 1, scaleY: 1, rotate: 0, skewX: 0, skewY: 0 }}"
        );
        assert_eq!(edits[3].diagnostics.len(), 1);
        assert_eq!(edits[3].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");
    }

    #[test]
    fn lowers_typography_and_colour_classes_on_canvas_text() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const a = <Canvas.Text className="text-blue-500 text-lg font-mono font-bold italic text-center max-w-xs" text="Hi" x={0} y={0} />
            const b = <Canvas.Text className="leading-tight text-lg text-red-500 fill-green-500" text="Hi" x={0} y={0} />
            const c = <Canvas.Text className="text-base leading-6 font-[600]" text="Hi" x={0} y={0} />
            const d = <Canvas.Text className="leading-6 text-justify font-[650] max-w-full" text="Hi" x={0} y={0} />
        "#;
        let native = lower_canvas_paints(source, &Theme::default(), true);
        assert_eq!(native.len(), 4);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r##"fill="#2b7fff" fontSize={18} lineHeight={1.555556} fontFamily="monospace" fontWeight="700" fontStyle="italic" textAlign="center" maxWidth={320}"##
        );
        assert!(native[1].diagnostics.is_empty());
        assert_eq!(
            native[1].replacement,
            r##"lineHeight={1.25} fontSize={18} fill="#00c950""##
        );
        assert!(native[2].diagnostics.is_empty());
        assert_eq!(
            native[2].replacement,
            r#"fontSize={16} lineHeight={1.5} fontWeight="600""#
        );
        assert_eq!(native[3].diagnostics.len(), 1);
        assert_eq!(native[3].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");

        let web = lower_canvas_paints(source, &Theme::default(), false);
        assert!(web[0].diagnostics.is_empty());
        assert!(web[0].replacement.contains("fontFamily=\"ui-monospace,"));
    }

    #[test]
    fn resolves_arbitrary_alpha_modifiers_on_palette_canvas_colors() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const a = <Canvas.Rect className="fill-blue-500/[0.5] stroke-black/[25%]" width={10} height={10} />
            const b = <Canvas.Text className="text-red-500/[.25] text-lg/[1.5]" text="Hi" x={0} y={0} />
        "#;
        let web = lower_canvas_paints(source, &Theme::default(), false);
        assert!(web[0].diagnostics.is_empty());
        assert_eq!(
            web[0].replacement,
            r#"fill="oklch(62.3% 0.214 259.815 / 0.5)" stroke="rgba(0, 0, 0, 0.25)""#
        );
        assert!(web[1].diagnostics.is_empty());
        assert_eq!(
            web[1].replacement,
            r#"fill="oklch(63.7% 0.237 25.331 / 0.25)" fontSize={18} lineHeight={1.5}"#
        );

        let native = lower_canvas_paints(source, &Theme::default(), true);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r#"fill="rgba(43, 127, 255, 0.5)" stroke="rgba(0, 0, 0, 0.25)""#
        );
        assert!(native[1].diagnostics.is_empty());
        assert_eq!(
            native[1].replacement,
            r#"fill="rgba(251, 44, 54, 0.25)" fontSize={18} lineHeight={1.5}"#
        );
    }

    #[test]
    fn resolves_alpha_modifiers_on_arbitrary_canvas_colors() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const a = <Canvas.Rect className="fill-[#ff0000]/50 stroke-[rgb(0_0_0)]/[0.25]" width={10} height={10} />
            const b = <Canvas.Text className="text-[#00ff00]/[40%] text-[14px]/6" text="Hi" x={0} y={0} />
            const c = <Canvas.Rect className="fill-[var(--x)]/50 stroke-[nonsense]/50" width={10} height={10} />
        "#;
        for native in [false, true] {
            let edits = lower_canvas_paints(source, &Theme::default(), native);
            assert_eq!(edits.len(), 3);
            assert!(edits[0].diagnostics.is_empty());
            assert_eq!(
                edits[0].replacement,
                r#"fill="rgba(255, 0, 0, 0.5)" stroke="rgba(0, 0, 0, 0.25)""#
            );
            assert!(edits[1].diagnostics.is_empty());
            assert_eq!(
                edits[1].replacement,
                r#"fill="rgba(0, 255, 0, 0.4)" fontSize={14} lineHeight={1.714286}"#
            );
            assert_eq!(edits[2].diagnostics.len(), 1);
            assert_eq!(edits[2].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");
        }
    }

    #[test]
    fn lowers_bg_uniform_border_and_pixel_dimensions_on_canvas_rects() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const a = <Canvas.Rect className="bg-blue-500/50 border-2 border-red-500 w-16 h-10" />
            const b = <Canvas.RoundedRect className="bg-[#ff0000] border border-[2rem] border-[#00ff00]/25 size-12 rounded-lg" />
            const c = <Canvas.Rect className="border-t-2 w-full h-1/2 size-[50%]" />
        "#;
        let web = lower_canvas_paints(source, &Theme::default(), false);
        assert_eq!(web.len(), 3);
        assert!(web[0].diagnostics.is_empty());
        assert_eq!(
            web[0].replacement,
            r#"fill="oklch(62.3% 0.214 259.815 / 0.5)" strokeWidth={2} stroke="oklch(63.7% 0.237 25.331)" width={64} height={40}"#
        );
        assert!(web[1].diagnostics.is_empty());
        assert_eq!(
            web[1].replacement,
            r##"fill="#ff0000" strokeWidth={32} stroke="rgba(0, 255, 0, 0.25)" width={48} height={48} radius={8}"##
        );
        assert_eq!(web[2].diagnostics.len(), 1);
        assert_eq!(web[2].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");

        let native = lower_canvas_paints(source, &Theme::default(), true);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r##"fill="rgba(43, 127, 255, 0.5)" strokeWidth={2} stroke="#fb2c36" width={64} height={40}"##
        );
        assert!(native[1].diagnostics.is_empty());
        assert_eq!(
            native[1].replacement,
            r##"fill="#ff0000" strokeWidth={32} stroke="rgba(0, 255, 0, 0.25)" width={48} height={48} radius={8}"##
        );
        assert_eq!(native[2].diagnostics.len(), 1);
    }

    #[test]
    fn lowers_blend_modes_and_stroke_dash_patterns_on_canvas() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const rect = <Canvas.Rect className="mix-blend-multiply border-dashed border-2 border-blue-500" />
            const solid = <Canvas.RoundedRect className="border-dashed border-solid mix-blend-color-dodge" />
            const none = <Canvas.Rect className="border-blue-500 border-none border-dotted" />
            const group = <Canvas.Group className="mix-blend-multiply mix-blend-screen opacity-50"><Canvas.Rect width={10} height={10} /></Canvas.Group>
            const text = <Canvas.Text className="mix-blend-overlay text-blue-500" text="Hi" x={0} y={0} />
            const refused = <Canvas.Rect className="mix-blend-plus-darker border-double border-hidden" />
        "#;
        let native = lower_canvas_paints(source, &Theme::default(), true);
        assert_eq!(native.len(), 6);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r##"blendMode="multiply" strokeDash={[6, 4]} strokeWidth={2} stroke="#2b7fff""##
        );
        assert!(native[1].diagnostics.is_empty());
        assert_eq!(
            native[1].replacement,
            r#"strokeDash={[]} blendMode="color-dodge""#
        );
        assert!(native[2].diagnostics.is_empty());
        assert_eq!(
            native[2].replacement,
            r#"stroke="none" strokeDash={[2, 2]}"#
        );
        assert!(native[3].diagnostics.is_empty());
        assert_eq!(native[3].replacement, r#"opacity={0.5} blendMode="screen""#);
        assert!(native[4].diagnostics.is_empty());
        assert_eq!(
            native[4].replacement,
            r##"blendMode="overlay" fill="#2b7fff""##
        );
        assert_eq!(native[5].diagnostics.len(), 1);
        assert_eq!(native[5].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");
    }

    #[test]
    fn lowers_blur_drop_shadow_text_shadow_and_zero_spread_box_shadows() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const rect = <Canvas.Rect className="blur-md drop-shadow-md drop-shadow-blue-500" />
            const box = <Canvas.RoundedRect className="shadow-xs shadow-red-500/50 blur-[2rem]" />
            const tintOnly = <Canvas.Rect className="drop-shadow-blue-500" />
            const cleared = <Canvas.Rect className="blur-none drop-shadow-none" />
            const text = <Canvas.Text className="text-shadow-xs text-shadow-green-500 blur-xs" text="Hi" x={0} y={0} />
            const group = <Canvas.Group className="blur-sm drop-shadow-lg"><Canvas.Rect width={10} height={10} /></Canvas.Group>
            const refused = <Canvas.Rect className="shadow-md shadow-inner blur-[1.5em] blur-[var(--x)] text-shadow-xs" />
        "#;
        let native = lower_canvas_paints(source, &Theme::default(), true);
        assert_eq!(native.len(), 7);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r##"blur={12} shadow={{ offsetX: 0, offsetY: 3, blur: 3, color: "#2b7fff" }}"##
        );
        assert!(native[1].diagnostics.is_empty());
        assert_eq!(
            native[1].replacement,
            r#"blur={32} shadow={{ offsetX: 0, offsetY: 1, blur: 2, color: "rgba(251, 44, 54, 0.5)" }}"#
        );
        assert!(native[2].diagnostics.is_empty());
        assert_eq!(native[2].replacement, r##"shadowColor="#2b7fff""##);
        assert!(native[3].diagnostics.is_empty());
        assert_eq!(native[3].replacement, "blur={0} shadow={[]}");
        assert!(native[4].diagnostics.is_empty());
        assert_eq!(
            native[4].replacement,
            r##"blur={4} shadow={{ offsetX: 0, offsetY: 1, blur: 1, color: "#00c950" }}"##
        );
        assert!(native[5].diagnostics.is_empty());
        assert_eq!(
            native[5].replacement,
            r#"blur={8} shadow={{ offsetX: 0, offsetY: 4, blur: 4, color: "rgba(0, 0, 0, 0.15)" }}"#
        );
        assert_eq!(native[6].diagnostics.len(), 1);
        assert_eq!(native[6].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");
    }

    #[test]
    fn lowers_text_transform_and_decoration_on_canvas_text_only() {
        let source = r#"
            import { Canvas } from '@hozo/canvas'
            const text = <Canvas.Text className="uppercase underline decoration-blue-500/50 decoration-2 decoration-dashed" text="Hi" x={0} y={0} />
            const arb = <Canvas.Text className="capitalize line-through decoration-[#ff0000] decoration-[3px] decoration-dotted" text="Hi" x={0} y={0} />
            const reset = <Canvas.Text className="normal-case no-underline decoration-solid" text="Hi" x={0} y={0} />
            const refusedText = <Canvas.Text className="decoration-wavy decoration-double decoration-[50%]" text="Hi" x={0} y={0} />
            const refusedRect = <Canvas.Rect className="uppercase underline decoration-blue-500" width={10} height={10} />
        "#;
        let native = lower_canvas_paints(source, &Theme::default(), true);
        assert_eq!(native.len(), 5);
        assert!(native[0].diagnostics.is_empty());
        assert_eq!(
            native[0].replacement,
            r#"textTransform="uppercase" textDecorationLine="underline" textDecorationColor="rgba(43, 127, 255, 0.5)" textDecorationThickness={2} textDecorationStyle="dashed""#
        );
        assert!(native[1].diagnostics.is_empty());
        assert_eq!(
            native[1].replacement,
            r##"textTransform="capitalize" textDecorationLine="line-through" textDecorationColor="#ff0000" textDecorationThickness={3} textDecorationStyle="dotted""##
        );
        assert!(native[2].diagnostics.is_empty());
        assert_eq!(
            native[2].replacement,
            r#"textTransform="none" textDecorationLine="none" textDecorationStyle="solid""#
        );
        assert_eq!(native[3].diagnostics.len(), 1);
        assert_eq!(native[3].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");
        assert_eq!(native[4].diagnostics.len(), 1);
        assert_eq!(native[4].diagnostics[0].code, "CANVAS_CLASS_NOT_LOWERED");
    }
}
