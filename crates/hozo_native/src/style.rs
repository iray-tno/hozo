//! `StyleProperty` -> React Native `StyleSheet` property/value text.
//!
//! Several platform differences from `hozo_web::css` that aren't just
//! "different syntax for the same idea":
//! - RN style values are unitless numbers (density-independent pixels), not
//!   CSS length strings -- no `px` suffix.
//! - RN's `flex` is a single number (roughly flex-grow), not a CSS
//!   `grow shrink basis` shorthand string -- `FlexShorthand::Auto`/
//!   `Initial`/`None` have no single-number equivalent, so they expand to
//!   `flexGrow`/`flexShrink` pairs instead.
//! - RN's `fontWeight` is a *string* (`'700'`), not a number, unlike CSS.
//! - `Color` resolves against the default Tailwind palette via
//!   `hozo_ir::resolve_color_token` (hex, since RN's style system doesn't
//!   understand `oklch()`). A token outside the default palette (custom
//!   theme colors, arbitrary values -- still proposal §16/Phase 4 territory)
//!   falls back to a placeholder marker string, deliberately not
//!   real-color-shaped so a missed resolution fails loudly instead of
//!   rendering a plausible-but-wrong color. RN has nothing like a CSS custom
//!   property to defer to the way Web's `var(--hozo-color-x)` does.

mod children;
mod color;
mod effects;
mod layers;
mod values;

pub use children::{child_property_and_value, is_child_scoped};
pub use color::placeholder_color;
pub(crate) use color::resolve_theme_color;
pub use layers::fold_base_layers;
pub(super) use layers::ComposedLayers;
pub use values::js_string;
use values::{
    aspect_number, border_style_literal, dimension_value, justify_literal, number, radius_pair,
};

pub(super) use effects::{
    background_image_entry, box_shadow_entry, filter_entry, gradient_prelude, split_shadow_layers,
    transform_entry, GRADIENT_EMPTY_COLOR, RING_COLOR, RING_OFFSET_COLOR,
};

use hozo_ir::{
    Align, AlignSelf, Axis, BorderStyle, Color, DecorationStyle, Dimension, Display, Edge,
    FilterFunction, FlexDirection, FlexShorthand, GradientKind, GradientStop, Justify, Length,
    LetterSpacing, LineHeight, Overflow, Position, PropertyValue, Radius, StyleProperty, TextAlign,
    TextTransform, Theme, TransformFunction,
};

/// A cursor shape, named or written out (`cursor-[url(hand.cur),grab]`).
fn is_cursor(prop: &StyleProperty) -> bool {
    match prop {
        StyleProperty::Cursor(_) => true,
        StyleProperty::Arbitrary(name, value) => name == "cursor" && is_cursor_value(value),
        _ => false,
    }
}

/// Whether `value` is a cursor CSS has: images end in a keyword. A typo is
/// still refused, so `cursor-[10px]` does not pass for a harmless shape. The
/// keywords are Tailwind's own `cursor-*` names.
fn is_cursor_value(value: &str) -> bool {
    let keyword = value.rsplit(',').next().unwrap_or(value).trim();
    value.contains("var(")
        || (keyword.bytes().all(|b| b.is_ascii_lowercase() || b == b'-')
            && hozo_parser::resolve_class_name(&format!("cursor-{keyword}")).is_some_and(
                |utility| {
                    utility
                        .groups
                        .iter()
                        .flat_map(|(_, properties)| properties)
                        .any(|property| matches!(property, StyleProperty::Cursor(_)))
                },
            ))
}

/// Why React Native cannot hold `prop`, for a report that someone should act
/// on. A cursor shape is not one: it means nothing to a finger, and
/// `property_and_value` falls back to the platform's own cursor.
/// `unsupported_on_native` still answers for it, so a `firstThatWorks` prefers
/// a shape the platform has.
pub(crate) fn refusal(prop: &StyleProperty, theme: &Theme) -> Option<String> {
    if is_cursor(prop) {
        return None;
    }
    prop.unsupported_on_native_with_theme(theme)
}

/// Maps one `StyleProperty` to one or more `(rn-style-key, value)` pairs
/// (plural because e.g. `FlexShorthand::Auto` has no single-number RN
/// equivalent and must expand to two keys).
pub fn property_and_value<'a>(prop: &'a StyleProperty, theme: &Theme) -> Vec<(&'a str, String)> {
    let resolve_color = |color: &Color| resolve_theme_color(color, theme);
    match prop {
        StyleProperty::FirstThatWorks(candidates) => candidates
            .iter()
            .find(|candidate| {
                candidate.unsupported_on_native().is_none()
                    && candidate.not_wired_on_native().is_none()
            })
            .map_or_else(Vec::new, |candidate| property_and_value(candidate, theme)),
        // Refusals are reported separately, not a filter over this list.
        // Leaving the key absent also lets nested RN Text inherit naturally.
        _ if matches!(prop.value(), hozo_ir::PropertyValue::Color(c) if c.is_inherit()) => Vec::new(),
        StyleProperty::Arbitrary(..) if is_cursor(prop) => vec![("cursor", js_string("auto"))],
        // Refused by `unsupported_on_native`, so this is only reached if
        // something bypassed it. Emitting nothing is the safe end of
        // that: a CSS property name means nothing to React Native, and
        // inventing a camelCase spelling would turn a build error into a
        // style that silently does nothing on a device.
        //
        // The refusal was claimed here before it existed. Nothing matched
        // `Arbitrary` upstream, so this arm was the only thing that saw
        // one -- and it returns nothing, which is exactly the silence the
        // comment said could not happen.
        StyleProperty::Arbitrary(..)
        | StyleProperty::WebOnly(..)
        | StyleProperty::AnimationName(..)
        | StyleProperty::ThemeAnimation(..) => Vec::new(),
        // Composed into one background image by `background_image_entry`,
        // the same way the transform axes are.
        StyleProperty::BackgroundImageNone
        | StyleProperty::BackgroundImage(..)
        | StyleProperty::Gradient(..)
        | StyleProperty::GradientStopColor(..)
        | StyleProperty::GradientStopPosition(..) => Vec::new(),
        StyleProperty::Display(d) => match d {
            // Yoga has no block formatting context: every visible View is
            // a flex container. Emitting flex (rather than dropping block)
            // is important because it can override an earlier display:none.
            // `inline-flex` too: every parent here is a flex container, and
            // CSS makes a flex container's inline item a block, so the parent
            // stretches or aligns it as it does any other.
            Display::Flex | Display::Block | Display::InlineFlex => {
                vec![("display", "'flex'".to_string())]
            }
            Display::None => vec![("display", "'none'".to_string())],
            Display::Contents => vec![("display", "'contents'".to_string())],
            // No RN equivalent (Yoga has only the three above). The caller
            // raises `WebOnlyPropertyOnNative` and fails the build; nothing
            // is emitted here so a build that ignored the error can't ship
            // an invalid style value either.
            Display::Grid | Display::Css(_) => Vec::new(),
        },
        StyleProperty::FlexDirection(dir) => vec![(
            "flexDirection",
            match dir {
                FlexDirection::Row => "'row'",
                FlexDirection::Column => "'column'",
                FlexDirection::RowReverse => "'row-reverse'",
                FlexDirection::ColumnReverse => "'column-reverse'",
            }
            .to_string(),
        )],
        StyleProperty::Flex(shorthand) => match shorthand {
            FlexShorthand::Grow(n) => vec![("flex", format!("{n}"))],
            // CSS Flexbox Level 1 §7.1.1: single-value `<length-percentage>`
            // `flex` shorthand (`flex-1/2`, `flex-[50%]`, `flex-[10px]`, `flex-[2rem]`)
            // expands to `flex-grow: 1; flex-shrink: 1; flex-basis: <value>`.
            FlexShorthand::Fraction(n, d) if *d != 0 => {
                let pct = (*n as f64 / *d as f64) * 100.0;
                vec![
                    ("flexGrow", "1".to_string()),
                    ("flexShrink", "1".to_string()),
                    ("flexBasis", format!("'{pct}%'")),
                ]
            }
            FlexShorthand::Fraction(..) => Vec::new(),
            FlexShorthand::BasisPx(px) => vec![
                ("flexGrow", "1".to_string()),
                ("flexShrink", "1".to_string()),
                ("flexBasis", format!("{px}")),
            ],
            FlexShorthand::BasisUnit(v, unit) => match unit.px() {
                Some(factor) => vec![
                    ("flexGrow", "1".to_string()),
                    ("flexShrink", "1".to_string()),
                    ("flexBasis", format!("{}", v * factor)),
                ],
                None => Vec::new(),
            },
            FlexShorthand::BasisPercent(pct) => vec![
                ("flexGrow", "1".to_string()),
                ("flexShrink", "1".to_string()),
                ("flexBasis", format!("'{pct}%'")),
            ],
            FlexShorthand::Auto => vec![("flexGrow", "1".to_string()), ("flexShrink", "1".to_string())],
            FlexShorthand::Initial => vec![("flexGrow", "0".to_string()), ("flexShrink", "1".to_string())],
            FlexShorthand::None => vec![("flexGrow", "0".to_string()), ("flexShrink", "0".to_string())],
        },
        StyleProperty::AlignItems(align) => vec![(
            "alignItems",
            match align {
                Align::Start => "'flex-start'",
                Align::Center => "'center'",
                Align::End => "'flex-end'",
                Align::Stretch => "'stretch'",
                Align::Baseline => "'baseline'",
            Align::Css(_) => "",
            }
            .to_string(),
        )],
        StyleProperty::AlignSelf(align) => vec![(
            "alignSelf",
            match align {
                AlignSelf::Auto => "'auto'",
                AlignSelf::Start => "'flex-start'",
                AlignSelf::Center => "'center'",
                AlignSelf::End => "'flex-end'",
                AlignSelf::Stretch => "'stretch'",
                AlignSelf::Baseline => "'baseline'",
            AlignSelf::Css(_) => "",
            }
            .to_string(),
        )],
        // `stretch` is legal on alignContent and not on justifyContent, and
        // `baseline` on neither -- so which values are allowed is decided
        // here, per property, rather than inside `justify_literal`, which
        // can't see which of the two it is serving. Both are refused
        // upstream; emitting them anyway would put a value in the
        // StyleSheet that React Native's own types reject.
        StyleProperty::AlignContent(Justify::Baseline) => Vec::new(),
        StyleProperty::JustifyContent(Justify::Stretch | Justify::Baseline) => Vec::new(),
        StyleProperty::AlignContent(justify) => vec![("alignContent", justify_literal(justify))],
        StyleProperty::JustifyContent(justify) => vec![("justifyContent", justify_literal(justify))],
        StyleProperty::FlexBasis(d) => vec![("flexBasis", dimension_value(d, theme))],
        StyleProperty::Gap(_)
        | StyleProperty::RowGap(_)
        | StyleProperty::ColumnGap(_)
        | StyleProperty::Width(_)
        | StyleProperty::Height(_)
        | StyleProperty::MinWidth(_)
        | StyleProperty::MinHeight(_)
        | StyleProperty::MaxWidth(_)
        | StyleProperty::MaxHeight(_)
        | StyleProperty::BlockSize(_)
        | StyleProperty::InlineSize(_)
        | StyleProperty::MinBlockSize(_)
        | StyleProperty::MinInlineSize(_)
        | StyleProperty::MaxBlockSize(_)
        | StyleProperty::MaxInlineSize(_)
        | StyleProperty::MarginTop(_)
        | StyleProperty::MarginRight(_)
        | StyleProperty::MarginBottom(_)
        | StyleProperty::MarginLeft(_)
        | StyleProperty::MarginInlineStart(_)
        | StyleProperty::MarginInlineEnd(_)
        | StyleProperty::MarginBlockStart(_)
        | StyleProperty::MarginBlockEnd(_)
        | StyleProperty::PaddingTop(_)
        | StyleProperty::PaddingRight(_)
        | StyleProperty::PaddingBottom(_)
        | StyleProperty::PaddingLeft(_)
        | StyleProperty::PaddingInlineStart(_)
        | StyleProperty::PaddingInlineEnd(_)
        | StyleProperty::PaddingBlockStart(_)
        | StyleProperty::PaddingBlockEnd(_)
        | StyleProperty::InsetTop(_)
        | StyleProperty::InsetRight(_)
        | StyleProperty::InsetBottom(_)
        | StyleProperty::InsetLeft(_)
        | StyleProperty::InsetInlineStart(_)
        | StyleProperty::InsetInlineEnd(_)
        | StyleProperty::InsetInline(_)
        | StyleProperty::InsetBlock(_)
        | StyleProperty::InsetBlockStart(_)
        | StyleProperty::InsetBlockEnd(_) => window_layout_pairs(prop, theme),
        // Refused upstream by `unsupported_on_native`.
        StyleProperty::TranslateZ(_)
        | StyleProperty::TextIndent(_)
        | StyleProperty::BorderSpacingX(_)
        | StyleProperty::BorderSpacingY(_) => Vec::new(),
        // RN's zIndex is a number; `auto` is refused upstream.
        StyleProperty::ZIndex(z) => z.map_or_else(Vec::new, |z| vec![("zIndex", z.to_string())]),
        // RN's `cursor` takes `auto` and `pointer`. Any other shape is the
        // platform's own here: writing nothing would leave a `cursor-pointer`
        // it was meant to replace, so `disabled:cursor-not-allowed` would
        // still show the pointer that says "press me".
        StyleProperty::Cursor(keyword) => {
            let shape = if keyword == "pointer" {
                keyword
            } else {
                "auto"
            };
            vec![("cursor", js_string(shape))]
        }
        // RN has `mixBlendMode` and takes the same keywords;
        // `background-blend-mode` is refused upstream.
        // Only the three React Native has; the rest are refused upstream by
        // name. The key is the camelCase of the CSS property, which is how
        // RN spells all three.
        // Consumed by `HozoContainer`, which is what `@container` becomes
        // here. Emitting a `containerType` key would be a style React
        // Native drops on the floor.
        StyleProperty::Keyword("container-type", _) => Vec::new(),
        StyleProperty::Keyword("user-select", value) => {
            vec![("userSelect", js_string(value))]
        }
        StyleProperty::Keyword("vertical-align", value) => match *value {
            "auto" | "top" | "bottom" | "middle" => {
                vec![("verticalAlign", js_string(value))]
            }
            _ => Vec::new(),
        },
        StyleProperty::Keyword("transform-origin", value) => {
            vec![("transformOrigin", js_string(value))]
        }
        StyleProperty::TransformOrigin(value) => {
            hozo_ir::resolve_native_transform_origin(value)
                .map_or_else(Vec::new, |resolved| vec![("transformOrigin", js_string(&resolved))])
        }
        // The camelCase of the CSS name, which is how RN spells each of
        // these. `font-family` keeps the whole stack: RN takes one family
        // name, but a stack is a legal string there and the platform picks
        // the first it has, which is the same behaviour.
        StyleProperty::Keyword("backface-visibility", v) => {
            vec![("backfaceVisibility", js_string(v))]
        }
        StyleProperty::Keyword("box-sizing", v) => vec![("boxSizing", js_string(v))],
        StyleProperty::Keyword("isolation", v) => vec![("isolation", js_string(v))],
        StyleProperty::Keyword("pointer-events", v) => {
            vec![("pointerEvents", js_string(v))]
        }
        StyleProperty::Keyword("font-style", v) => vec![("fontStyle", js_string(v))],
        StyleProperty::Keyword("direction", v) => vec![("direction", js_string(v))],
        StyleProperty::Keyword("flex-wrap", v) => vec![("flexWrap", js_string(v))],
        // RN has `objectFit` with the same five keywords, `userSelect`, and
        // `textDecorationLine` with all but `overline`. The per-axis
        // overflows are refused upstream -- RN has only the combined one.
        // RN spells the two inline edges `borderStartWidth`/`borderEndWidth`
        // and has no combined inline/block width; the block edges are top
        // and bottom there, since it has no vertical writing mode. It has
        // no per-edge border style at all -- and needs none, because a
        // width renders on its own.
        StyleProperty::BorderLogicalWidth(edge, l) => match edge {
            Edge::InlineStart => vec![("borderStartWidth", number(l, theme))],
            Edge::InlineEnd => vec![("borderEndWidth", number(l, theme))],
            Edge::BlockStart => vec![("borderTopWidth", number(l, theme))],
            Edge::BlockEnd => vec![("borderBottomWidth", number(l, theme))],
            Edge::Inline => {
                vec![("borderStartWidth", number(l, theme)), ("borderEndWidth", number(l, theme))]
            }
            Edge::Block => {
                vec![("borderTopWidth", number(l, theme)), ("borderBottomWidth", number(l, theme))]
            }
            _ => Vec::new(),
        },
        StyleProperty::BorderLogicalStyle(..) => Vec::new(),
        // Absorbed into `numberOfLines` by `truncation_props`, the same way
        // `truncate` is -- React Native clamps lines with a prop, not a
        // style.
        // RN composes every transform into one array, so "off" is the
        // absence of an entry rather than a value; refused upstream so it
        // isn't silently a no-op when written after a transform.
        StyleProperty::RotateNone
        | StyleProperty::ScaleNone
        | StyleProperty::TranslateNone
        | StyleProperty::TransformNone
        | StyleProperty::TransformEmpty
        | StyleProperty::TransformGpu => Vec::new(),
        StyleProperty::LineClamp(_) => Vec::new(),
        StyleProperty::FlexGrow(n) => vec![("flexGrow", format!("{n}"))],
        StyleProperty::FlexShrink(n) => vec![("flexShrink", format!("{n}"))],
        // RN's aspectRatio takes a number, so the ratio is divided out. It
        // has no `auto`, which is refused upstream.
        StyleProperty::AspectRatio(v) => match aspect_number(v) {
            Some(n) => vec![("aspectRatio", n)],
            None => Vec::new(),
        },
        StyleProperty::ObjectFit(v) => vec![("objectFit", js_string(v))],
        StyleProperty::UserSelect(v) => vec![("userSelect", js_string(v))],
        // Underline, line-through and their combination; `overline` is
        // Web-only and refused upstream.
        StyleProperty::TextDecorationLine("overline") => Vec::new(),
        StyleProperty::TextDecorationLine(v) => vec![("textDecorationLine", js_string(v))],
        StyleProperty::OverflowX(_) | StyleProperty::OverflowY(_) => Vec::new(),
        // The platform has no drag handle to turn off. Other resize values
        // remain refused upstream, not converted to this reset.
        StyleProperty::Keyword("resize", "none") => Vec::new(),
        StyleProperty::Keyword(..) => Vec::new(),
        // Every one of these is a vendor-prefixed Web property or a text
        // shaping control React Native doesn't have; refused upstream.
        StyleProperty::KeywordPair(..)
        | StyleProperty::Content(_)
        | StyleProperty::ContainerName(_) => Vec::new(),
        StyleProperty::MixBlendMode(m) => match *m {
            "plus-darker" => Vec::new(),
            _ => vec![("mixBlendMode", js_string(m))],
        },
        StyleProperty::BackgroundBlendMode(_) => Vec::new(),
        // Both refused upstream: Yoga has no flex `order`, and React Native
        // has no multi-column layout.
        StyleProperty::Order(_) | StyleProperty::Columns(_) => Vec::new(),
        StyleProperty::Position(pos) => vec![(
            "position",
            match pos {
                Position::Relative => "'relative'",
                Position::Absolute => "'absolute'",
            Position::Static => "'static'",
            // RN's static is not CSS's; fixed and sticky have no equivalent.
            // All three refused upstream.
            Position::Css(_) => "",
            }
            .to_string(),
        )],
        StyleProperty::BackgroundColor(c) => vec![("backgroundColor", resolve_color(c))],
        StyleProperty::Opacity(o) => vec![("opacity", format!("{o}"))],
        StyleProperty::BorderColor(c) => vec![("borderColor", resolve_color(c))],
        StyleProperty::BorderTopColor(c) => vec![("borderTopColor", resolve_color(c))],
        StyleProperty::BorderRightColor(c) => vec![("borderRightColor", resolve_color(c))],
        StyleProperty::BorderBottomColor(c) => vec![("borderBottomColor", resolve_color(c))],
        StyleProperty::BorderLeftColor(c) => vec![("borderLeftColor", resolve_color(c))],
        // React Native has no axis shorthand, so the two sides are written
        // out. It does have the inline-logical pair (`borderStartColor` /
        // `borderEndColor`), which is what keeps `border-s-*` correct under
        // RTL rather than being flattened to left/right.
        StyleProperty::BorderInlineColor(c) => vec![
            ("borderStartColor", resolve_color(c)),
            ("borderEndColor", resolve_color(c)),
        ],
        StyleProperty::BorderBlockColor(c) => vec![
            ("borderTopColor", resolve_color(c)),
            ("borderBottomColor", resolve_color(c)),
        ],
        StyleProperty::BorderInlineStartColor(c) => vec![("borderStartColor", resolve_color(c))],
        StyleProperty::BorderInlineEndColor(c) => vec![("borderEndColor", resolve_color(c))],
        // The block axis only diverges from top/bottom under a vertical
        // `writing-mode`, which React Native has no concept of -- the same
        // horizontal-only assumption `py-*` already lowers under.
        StyleProperty::BorderBlockStartColor(c) => vec![("borderTopColor", resolve_color(c))],
        StyleProperty::BorderBlockEndColor(c) => vec![("borderBottomColor", resolve_color(c))],
        // Unlike Web, RN defaults borderStyle to 'solid' and borderColor to
        // black, so a width alone already renders -- the opposite gotcha
        // from CSS's "invisible without border-style".
        StyleProperty::BorderTopWidth(l) => vec![("borderTopWidth", number(l, theme))],
        StyleProperty::BorderRightWidth(l) => vec![("borderRightWidth", number(l, theme))],
        StyleProperty::BorderBottomWidth(l) => vec![("borderBottomWidth", number(l, theme))],
        StyleProperty::BorderLeftWidth(l) => vec![("borderLeftWidth", number(l, theme))],
        // RN has no per-side border style -- one `borderStyle` covers all
        // four. Collapsing is safe here in a way it wouldn't be on Web:
        // RN defaults every border width to 0, so a style on a side with
        // no width renders nothing (whereas CSS would fall back to
        // `medium` and draw it).
        // A width's implied `solid` is React Native's own default, and
        // writing it would override a written style earlier in the array,
        // which Tailwind's register never does.
        StyleProperty::BorderTopStyle(BorderStyle::Default)
        | StyleProperty::BorderRightStyle(BorderStyle::Default)
        | StyleProperty::BorderBottomStyle(BorderStyle::Default)
        | StyleProperty::BorderLeftStyle(BorderStyle::Default) => Vec::new(),
        StyleProperty::BorderTopStyle(s)
        | StyleProperty::BorderRightStyle(s)
        | StyleProperty::BorderBottomStyle(s)
        | StyleProperty::BorderLeftStyle(s) => vec![("borderStyle", border_style_literal(s))],
        StyleProperty::BorderRadius(r) => radius_pair("borderRadius", r, theme),
        StyleProperty::BorderTopLeftRadius(r) => radius_pair("borderTopLeftRadius", r, theme),
        StyleProperty::BorderTopRightRadius(r) => radius_pair("borderTopRightRadius", r, theme),
        StyleProperty::BorderBottomRightRadius(r) => radius_pair("borderBottomRightRadius", r, theme),
        StyleProperty::BorderBottomLeftRadius(r) => radius_pair("borderBottomLeftRadius", r, theme),
        // React Native has the logical corner names too, so `rounded-s-*`
        // stays correct under RTL rather than being flattened to left/right.
        StyleProperty::BorderStartStartRadius(r) => radius_pair("borderStartStartRadius", r, theme),
        StyleProperty::BorderStartEndRadius(r) => radius_pair("borderStartEndRadius", r, theme),
        StyleProperty::BorderEndStartRadius(r) => radius_pair("borderEndStartRadius", r, theme),
        StyleProperty::BorderEndEndRadius(r) => radius_pair("borderEndEndRadius", r, theme),
        StyleProperty::FontSize(l) => vec![("fontSize", number(l, theme))],
        // RN's `fontWeight` type is a *string* ('100'..'900'/'normal'/
        // 'bold'), not a number -- unlike CSS's numeric font-weight.
        StyleProperty::FontWeight(w) => w.native(theme)
            .map(|weight| vec![("fontWeight", format!("'{weight}'"))])
            .unwrap_or_default(),
        // Both of these are absolute in React Native. A font-relative form
        // reaching here means `fold_font_relative` found no font size on the
        // element to resolve it against, and it was refused by name there --
        // emitting nothing keeps the object valid if that error is ignored.
        StyleProperty::LeadingRegister(_) => Vec::new(),
        StyleProperty::LineHeight(lh) => match lh {
            LineHeight::Length(l) | LineHeight::FontDefault(l) => vec![("lineHeight", number(l, theme))],
            LineHeight::Ratio(_) => Vec::new(),
        },
        StyleProperty::LetterSpacing(ls) => match ls {
            LetterSpacing::Px(l) => vec![("letterSpacing", number(l, theme))],
            LetterSpacing::Em(_) => Vec::new(),
        },
        StyleProperty::Overflow(o) => vec![(
            "overflow",
            match o {
                Overflow::Visible => "'visible'",
                Overflow::Hidden => "'hidden'",
                Overflow::Scroll => "'scroll'",
                // Refused upstream: RN's overflow has no auto or clip.
                Overflow::Css(_) => "",
            }
            .to_string(),
        )],
        // RN Text wraps by default, so `normal` is genuinely a no-op there.
        // `nowrap` is refused upstream -- suppressing wrapping needs the
        // `numberOfLines` prop, not a style.
        StyleProperty::WhiteSpace(_) => Vec::new(),
        // Refused upstream by `unsupported_on_native`, or absorbed by the
        // Native grid planner before style lowering for its supported subset.
        | StyleProperty::TextOverflow(_)
        | StyleProperty::GridTemplateColumns(_)
        | StyleProperty::GridTemplateRows(_)
        | StyleProperty::GridColumnStart(_)
        | StyleProperty::GridColumnEnd(_)
        | StyleProperty::GridRowStart(_)
        | StyleProperty::GridRowEnd(_)
        | StyleProperty::GridColumn(_)
        | StyleProperty::GridRow(_)
        | StyleProperty::TransitionProperty(_)
        | StyleProperty::TransitionDuration(..)
        | StyleProperty::TransitionDelay(..)
        | StyleProperty::TransitionTimingFunction(..)
        | StyleProperty::Animation(_)
        // Child-scoped: these mean something for the element's children, not
        // for the element, and are routed to `child_property_and_value`
        // before they reach here. Nothing to emit on the element itself.
        | StyleProperty::SpaceX(_)
        | StyleProperty::SpaceY(_)
        | StyleProperty::SpaceReverse(_)
        | StyleProperty::DivideX(_)
        | StyleProperty::DivideY(_)
        | StyleProperty::DivideReverse(_)
        | StyleProperty::DivideColor(_)
        | StyleProperty::DivideStyle(_)
        // No React Native equivalent at all; each refused by name upstream.
        | StyleProperty::Fill(_)
        | StyleProperty::Stroke(_)
        | StyleProperty::StrokeWidth(_)
        | StyleProperty::AccentColor(_)
        | StyleProperty::CaretColor(_)
        | StyleProperty::PlaceholderColor(_)
        | StyleProperty::TextDecorationThickness(_)
        // Refused upstream: RN has no text-decoration metrics at all.
        | StyleProperty::TextUnderlineOffset(_)
        | StyleProperty::ScrollMargin(..)
        | StyleProperty::ScrollPadding(..)
        | StyleProperty::ScrollBehavior(_)
        | StyleProperty::MaskClip(_)
        | StyleProperty::MaskOrigin(_)
        | StyleProperty::MaskMode(_)
        | StyleProperty::MaskType(_)
        | StyleProperty::MaskSize(_)
        | StyleProperty::MaskPosition(_)
        | StyleProperty::MaskRepeat(_)
        | StyleProperty::MaskImageNone
        | StyleProperty::MaskStopColor(..)
        | StyleProperty::MaskStopPosition(..)
        | StyleProperty::MaskSlotArgument(..)
        | StyleProperty::MaskRadialShape(_)
        | StyleProperty::MaskRadialSize(_)
        | StyleProperty::MaskRadialPosition(_)
        | StyleProperty::MaskComposite(_)
        | StyleProperty::ScrollbarWidth(_)
        | StyleProperty::ScrollbarGutter(_)
        | StyleProperty::ScrollbarThumbColor(_)
        | StyleProperty::ScrollbarTrackColor(_) => Vec::new(),
        StyleProperty::TextDecorationColor(c) => vec![("textDecorationColor", resolve_color(c))],
        // React Native's `textDecorationStyle` takes the same five values CSS
        // does. `wavy` was refused here until the refusal audit checked the
        // claim against RN's own types and found it false -- the whole union
        // is accepted, and the platform caveat (these render on iOS and are
        // ignored on Android) applies equally to `dotted` and `dashed`, which
        // were never refused.
        StyleProperty::TextDecorationStyle(s) => vec![(
            "textDecorationStyle",
            match s {
                DecorationStyle::Solid => "'solid'",
                DecorationStyle::Double => "'double'",
                DecorationStyle::Dotted => "'dotted'",
                DecorationStyle::Dashed => "'dashed'",
                DecorationStyle::Wavy => "'wavy'",
            }
            .to_string(),
        )],
        StyleProperty::OutlineWidth(l) => vec![("outlineWidth", number(l, theme))],
        // RN's `outlineStyle` accepts only solid/dotted/dashed -- verified
        // against react-native-css's own parser, which warns on anything
        // else. So `outline-none` is expressed the way a border is hidden:
        // zero width. Reusing `border_style_literal` here would emit
        // `'solid'`, which is the opposite of what was asked for.
        StyleProperty::OutlineStyle(BorderStyle::None) => {
            vec![("outlineWidth", "0".to_string())]
        }
        // A width's implied `solid` is React Native's own default
        // (`BaseViewProps`' `outlineStyle{OutlineStyle::Solid}`), and writing
        // it would override a written style earlier in the array.
        StyleProperty::OutlineStyle(BorderStyle::Default) => Vec::new(),
        // A CSS forced-colors fallback, not a request to read a Native
        // environment flag. The ordinary outline-none projection remains.
        StyleProperty::OutlineHiddenForcedColors => Vec::new(),
        StyleProperty::OutlineStyle(s) => vec![("outlineStyle", border_style_literal(s))],
        StyleProperty::OutlineColor(c) => vec![("outlineColor", resolve_color(c))],
        StyleProperty::OutlineOffset(l) => vec![("outlineOffset", number(l, theme))],
        StyleProperty::TextAlign(align) => vec![(
            "textAlign",
            match align {
                TextAlign::Left => "'left'",
                TextAlign::Center => "'center'",
                TextAlign::Right => "'right'",
                TextAlign::Css(v) => return vec![("textAlign", js_string(v))],
            }
            .to_string(),
        )],
        // Composed into a single `transform` by the caller, since RN has no
        // standalone rotate/scale/translate -- see `transform_entry`.
        StyleProperty::Rotate(_)
        | StyleProperty::Scale(_)
        | StyleProperty::Translate(_)
        | StyleProperty::ScaleX(_)
        | StyleProperty::ScaleY(_)
        | StyleProperty::ScaleZ(_)
        | StyleProperty::Scale3d
        | StyleProperty::RotateX(_)
        | StyleProperty::RotateY(_)
        | StyleProperty::RotateZ(_)
        | StyleProperty::SkewX(_)
        | StyleProperty::SkewY(_)
        | StyleProperty::TranslateX(_)
        | StyleProperty::TranslateY(_)
        | StyleProperty::Transform(_) => Vec::new(),
        // RN accepts a string for both, so the CSS text carries over as-is.
        // Composed with any ring layers by `box_shadow_entry`, not emitted
        // here -- `style_pairs` filters these out before this runs.
        StyleProperty::BoxShadow(_)
        | StyleProperty::RingWidth(_)
        | StyleProperty::RingColor(_)
        | StyleProperty::InsetRingWidth(_)
        | StyleProperty::RingOffsetWidth(_)
        | StyleProperty::RingOffsetColor(_)
        | StyleProperty::RingInset
        | StyleProperty::ShadowColor(_)
        | StyleProperty::InsetShadowColor(_)
        | StyleProperty::InsetRingColor(_)
        | StyleProperty::InsetShadow(_) => vec![],
        // Composed, not emitted here -- see `filter_entry`. `BackdropFilter`
        // is consumed by the contextual opt-in component adapter in render.rs.
        StyleProperty::Filter(..)
        | StyleProperty::FilterRaw(..)
        | StyleProperty::BackdropFilter(..)
        | StyleProperty::DropShadowColor(_) => vec![],
        StyleProperty::FontFamily(value) => vec![("fontFamily", js_string(&value.native(theme)))],
        StyleProperty::FontVariant(values) => vec![(
            "fontVariant",
            format!(
                "[{}]",
                values.iter().map(|value| js_string(value)).collect::<Vec<_>>().join(", ")
            ),
        )],
        // Tailwind's multi-layer text shadows and its separately composed
        // colour remain explicit refusals. A static single-layer StyleX
        // shadow is already decomposed into RN's three text-shadow slots.
        StyleProperty::TextShadow(value) => match value.portable_parts() {
            Some((color, offset_x, offset_y, radius)) => vec![
                ("textShadowColor", resolve_color(color)),
                (
                    "textShadowOffset",
                    format!(
                        "{{ width: {}, height: {} }}",
                        number(offset_x, theme),
                        number(offset_y, theme)
                    ),
                ),
                ("textShadowRadius", number(radius, theme)),
            ],
            None => vec![],
        },
        StyleProperty::TextShadowColor(_) => vec![],
        // Refused upstream: scroll snapping is a ScrollView prop on React
        // Native, not a style.
        StyleProperty::ScrollSnapType(_) | StyleProperty::ScrollSnapStrictness(_) => vec![],
        StyleProperty::TextTransform(t) => vec![(
            "textTransform",
            match t {
                TextTransform::Uppercase => "'uppercase'",
                TextTransform::Lowercase => "'lowercase'",
                TextTransform::Capitalize => "'capitalize'",
                TextTransform::None => "'none'",
            }
            .to_string(),
        )],
        StyleProperty::TextColor(c) => vec![("color", resolve_color(c))],
    }
}

fn window_layout_pairs(prop: &StyleProperty, theme: &Theme) -> Vec<(&'static str, String)> {
    if matches!(
        prop,
        StyleProperty::MaxWidth(Dimension::Auto) | StyleProperty::MaxHeight(Dimension::Auto)
    ) {
        return Vec::new();
    }
    let keys = super::layout::window_layout_keys(prop).expect("a known Native layout property");
    let value = match prop.value() {
        PropertyValue::Length(length) => number(length, theme),
        PropertyValue::Dimension(dimension) => dimension_value(dimension, theme),
        _ => unreachable!("window layout keys are only defined for lengths and dimensions"),
    };
    if let [key] = keys {
        return vec![(*key, value)];
    }
    keys.iter().map(|&key| (key, value.clone())).collect()
}

#[cfg(test)]
mod tests;
