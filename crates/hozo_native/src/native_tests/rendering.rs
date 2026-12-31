use super::*;

#[test]
fn only_disabling_user_resize_is_already_true_on_native() {
    for primitive in ["View", "TextInput"] {
        for utility in ["resize-none", "resize", "resize-x", "resize-y"] {
            let source = format!(
                "import {{ {primitive} }} from '@hozo/core'; export function C() {{ return <{primitive} accessibilityLabel=\"Field\" className=\"{utility}\"/> }}"
            );
            let parsed = hozo_parser::parse_tsx(&source);
            let out = lower(&parsed.roots[0].node, &source, &Theme::default());
            if utility == "resize-none" {
                assert!(out.diagnostics.is_empty(), "{:?}", out.diagnostics);
                assert!(!out.styles.contains("resize"), "{}", out.styles);
                assert!(out.runtime_imports.is_empty());
            } else {
                assert!(
                    out.diagnostics.iter().any(|d| {
                        d.code == DiagnosticCode::WebOnlyPropertyOnNative
                            && d.message.contains("resize")
                    }),
                    "{utility}: {:?}",
                    out.diagnostics
                );
            }
        }
    }
    // A reset must not hide an earlier request for a missing handle.
    let source = "import {TextInput} from '@hozo/core'; const e = <TextInput accessibilityLabel=\"Field\" className=\"resize-y resize-none\"/>";
    let parsed = hozo_parser::parse_tsx(source);
    let out = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(out
        .diagnostics
        .iter()
        .any(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative));
}

const LOGIN_EXAMPLE: &str = r#"
import { View, Text, Button } from '@hozo/core'

export function Login() {
  return (
    <View className="flex-1 items-center justify-center p-6">
      <Text className="text-xl font-bold">
        Welcome
      </Text>

      <Button className="mt-4 px-4 py-2">
        Continue
      </Button>
    </View>
  )
}
"#;

#[test]
fn lowers_the_login_example_to_rn_jsx_and_styles() {
    let parsed = hozo_parser::parse_tsx(LOGIN_EXAMPLE);
    let root = &parsed.roots[0].node;
    let output = lower(root, LOGIN_EXAMPLE, &Theme::default());

    assert!(output.jsx.starts_with("<View style={hozoStyles.hozo0}>"));
    assert!(output
        .jsx
        .contains("<Text style={hozoStyles.hozo1}>Welcome</Text>"));
    // The label is wrapped: React Native crashes on a raw string inside
    // a Pressable, even though the same source is fine on Web.
    assert!(output.jsx.contains(
            r#"<Pressable style={hozoStyles.hozo2} accessibilityRole="button"><Text>Continue</Text></Pressable>"#
        ));

    assert!(output.styles.contains("hozo0: {"));
    assert!(output.styles.contains("flex: 1,"));
    assert!(output.styles.contains("paddingTop: 24,"));
    assert!(output.styles.contains("hozo1: {"));
    assert!(output.styles.contains("fontSize: 20,"));
    assert!(output.styles.contains("fontWeight: '700',"));
    assert!(output.styles.contains("hozo2: {"));
    // `px-4` is Tailwind's logical inline axis, so this lowers to RN's
    // direction-relative props rather than paddingLeft/paddingRight.
    assert!(output.styles.contains("paddingStart: 16,"));
    assert!(output.styles.contains("paddingEnd: 16,"));
    // No `px`/CSS units anywhere -- these are unitless RN numbers.
    assert!(!output.styles.contains("px"));

    assert!(output.diagnostics.is_empty());
}

#[test]
fn transforms_compose_into_rn_single_transform_array() {
    // RN has no standalone rotate/scale/translate, so several IR
    // properties collapse into one entry -- ordered translate, rotate,
    // scale to match how CSS applies its standalone equivalents.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="scale-95 rotate-45 translate-x-2" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output
        .styles
        .contains("transform: [{ translateX: 8 }, { rotate: '45deg' }, { scale: 0.95 }],"));
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);

    let explicit_z = r#"
            import { View } from '@hozo/core'
            const el = <View className="scale-z-95" />
            "#;
    let parsed = hozo_parser::parse_tsx(explicit_z);
    let output = lower(&parsed.roots[0].node, explicit_z, &Theme::default());
    assert!(output
        .styles
        .contains("transform: [{ matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.95, 0, 0, 0, 0, 1] }],"));
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);

    let all_axes = r#"
            import { View } from '@hozo/core'
            const el = <View className="scale-x-50 scale-y-75 scale-z-95" />
            "#;
    let parsed = hozo_parser::parse_tsx(all_axes);
    let output = lower(&parsed.roots[0].node, all_axes, &Theme::default());
    assert!(output.styles.contains(
            "transform: [{ scaleX: 0.5 }, { scaleY: 0.75 }, { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.95, 0, 0, 0, 0, 1] }],"
        ));
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
}

#[test]
fn transform_resets_preserve_other_css_transform_properties() {
    for (classes, expected) in [
        (
            "translate-x-2 rotate-45 scale-95 rotate-none",
            "[{ translateX: 8 }, { scale: 0.95 }]",
        ),
        (
            "translate-x-2 rotate-45 scale-95 scale-none",
            "[{ translateX: 8 }, { rotate: '45deg' }]",
        ),
        (
            "translate-x-2 rotate-45 scale-95 translate-none",
            "[{ rotate: '45deg' }, { scale: 0.95 }]",
        ),
        (
            "translate-x-2 rotate-45 scale-95 rotate-x-30 transform-none",
            "[{ translateX: 8 }, { rotate: '45deg' }, { scale: 0.95 }]",
        ),
        ("rotate-none rotate-45", "[{ rotate: '45deg' }]"),
        (
            "translate-y-3 translate-none translate-x-2",
            "[{ translateX: 8 }, { translateY: 12 }]",
        ),
        (
            "scale-y-75 scale-none scale-x-50",
            "[{ scaleX: 0.5 }, { scaleY: 0.75 }]",
        ),
        (
            "rotate-x-30 transform-none transform-cpu",
            "[{ rotateX: '30deg' }]",
        ),
        (
            "rotate-x-30 transform-none skew-x-3",
            "[{ rotateX: '30deg' }, { skewX: '3deg' }]",
        ),
        ("rotate-none scale-none translate-none transform-none", "[]"),
        ("transform", "[]"),
    ] {
        let source = format!(
            "import {{ View }} from '@hozo/core'; const e = <View className=\"{classes}\" />"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(
            output.diagnostics.is_empty(),
            "{classes}: {:?}",
            output.diagnostics
        );
        assert!(
            output.styles.contains(&format!("transform: {expected},")),
            "{classes}: {}",
            output.styles
        );
        assert!(
            !output.runtime_imports.contains(&"hozoTransformStyles"),
            "static resets need no runtime"
        );
    }
}

#[test]
fn conditional_transform_resets_carry_slots_and_use_existing_guards() {
    let source = "import { Pressable } from '@hozo/core'; function C() { return <Pressable accessibilityRole=\"button\" className=\"translate-x-2 rotate-45 scale-95 md:rotate-none hover:scale-none pressed:translate-none\" /> }";
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.runtime_imports.contains(&"hozoTransformStyles"));
    assert!(
        output.jsx.contains("hozoTransformStyles(["),
        "{}",
        output.jsx
    );
    for expected in [
        "__hozoBp_md &&",
        "hovered &&",
        "pressed &&",
        "rotate: []",
        "scale: 'none'",
        "translate: 'none'",
    ] {
        assert!(output.jsx.contains(expected), "{expected}: {}", output.jsx);
    }
    assert_eq!(
        output.prelude.len(),
        1,
        "only the existing breakpoint hook is needed"
    );
}

#[test]
fn transform_gpu_and_reset_animation_frames_remain_explicitly_diagnostic() {
    for classes in ["transform-gpu", "transition rotate-45 starting:rotate-none"] {
        let source = format!("import {{ View }} from '@hozo/core'; function C() {{ return <View className=\"{classes}\" /> }}");
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(
            output
                .diagnostics
                .iter()
                .any(|d| d.severity == Severity::Error),
            "{classes}: {:?}",
            output.diagnostics
        );
    }
}

#[test]
fn sr_only_and_not_sr_only_lower_to_visually_hidden_native_styles() {
    let source = r#"
        import { View, Text } from '@hozo/core'
        function Skip() {
            return (
                <View className="sr-only sm:not-sr-only">
                    <Text className="sr-only">Skip to content</Text>
                </View>
            )
        }
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    for expected in [
        "position: 'absolute'",
        "width: 1",
        "height: 1",
        "marginTop: -1",
        "overflow: 'hidden'",
        "borderTopWidth: 0",
        "position: 'static'",
        "width: 'auto'",
        "height: 'auto'",
        "overflow: 'visible'",
    ] {
        assert!(
            output.styles.contains(expected),
            "missing `{expected}` in:\n{}",
            output.styles
        );
    }
    assert!(
        !output.jsx.contains("numberOfLines"),
        "sr-only should not clamp screen-reader Text with numberOfLines:\n{}",
        output.jsx
    );

    // Explicit `whitespace-nowrap` on a View and arbitrary `clip-path` must
    // remain refused on Native.
    for refused in ["whitespace-nowrap", "[clip-path:inset(50%)]"] {
        let src = format!(
            "import {{ View }} from '@hozo/core'; function C() {{ return <View className=\"{refused}\" /> }}"
        );
        let parsed = hozo_parser::parse_tsx(&src);
        let output = lower(&parsed.roots[0].node, &src, &Theme::default());
        assert!(
            output
                .diagnostics
                .iter()
                .any(|d| d.severity == Severity::Error),
            "{refused} must stay refused: {:?}",
            output.diagnostics
        );
    }
}

#[test]
fn palette_arbitrary_alpha_modifiers_and_text_arbitrary_leading_lower_on_native() {
    let source = r#"
        import { View, Text } from '@hozo/core'
        function C() {
            return (
                <View className="bg-blue-500/[0.5] border-black/[25%]">
                    <Text className="text-red-500/[.25] text-lg/[3rem]">Hi</Text>
                </View>
            )
        }
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    for expected in [
        "backgroundColor: 'rgba(43, 127, 255, 0.5)'",
        "borderColor: 'rgba(0, 0, 0, 0.25)'",
        "color: 'rgba(251, 44, 54, 0.25)'",
        "fontSize: 18",
        "lineHeight: 48",
    ] {
        assert!(
            output.styles.contains(expected),
            "missing `{expected}` in:\n{}",
            output.styles
        );
    }

    // Non-colour or dynamic arbitrary modifiers still raise UNREADABLE_ARBITRARY_VALUE.
    for bad in ["w-1/[0.5]", "bg-blue-500/[var(--a)]", "bg-blue-500/[1.5]"] {
        let src = format!(
            "import {{ View }} from '@hozo/core'; function C() {{ return <View className=\"{bad}\" /> }}"
        );
        let parsed = hozo_parser::parse_tsx(&src);
        assert!(
            parsed
                .diagnostics
                .iter()
                .any(|d| d.code == hozo_ir::DiagnosticCode::UnreadableArbitraryValue),
            "{bad} must diagnose UNREADABLE_ARBITRARY_VALUE: {:?}",
            parsed.diagnostics
        );
    }
}

#[test]
fn arbitrary_color_literals_with_alpha_modifiers_lower_on_native() {
    let source = r#"
        import { View, Text, TextInput } from '@hozo/core'
        function C() {
            return (
                <View className="bg-[#ff0000]/50 border-[#f00]/[0.35]">
                    <Text className="text-[rgb(0_0_0)]/50 text-[14px]/6">Hi</Text>
                    <TextInput accessibilityLabel="Field" className="placeholder-[#123456]/50 caret-[#abcdef]/[25%]" />
                </View>
            )
        }
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    for expected in [
        "backgroundColor: 'rgba(255, 0, 0, 0.5)'",
        "borderColor: 'rgba(255, 0, 0, 0.35)'",
        "color: 'rgba(0, 0, 0, 0.5)'",
        "fontSize: 14",
        "lineHeight: 24",
    ] {
        assert!(
            output.styles.contains(expected),
            "missing `{expected}` in:\n{}",
            output.styles
        );
    }
    assert!(
        output
            .jsx
            .contains("placeholderTextColor={'rgba(18, 52, 86, 0.5)'}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("cursorColor={'rgba(171, 205, 239, 0.25)'}"),
        "{}",
        output.jsx
    );

    // Non-colour arbitrary values with `/50` must fail cleanly, never corrupt CSS.
    for bad in ["w-[10px]/50", "bg-[10px]/50", "bg-[#ff0000]/[var(--a)]"] {
        let src = format!(
            "import {{ View }} from '@hozo/core'; function C() {{ return <View className=\"{bad}\" /> }}"
        );
        let parsed = hozo_parser::parse_tsx(&src);
        assert!(
            parsed
                .diagnostics
                .iter()
                .any(|d| d.code == hozo_ir::DiagnosticCode::UnreadableArbitraryValue),
            "{bad} must diagnose UNREADABLE_ARBITRARY_VALUE: {:?}",
            parsed.diagnostics
        );
    }
}

#[test]
fn shadow_and_filter_carry_across_as_strings() {
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="shadow-lg blur-sm" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.styles.contains("boxShadow: '0 10px 15px -3px"));
    assert!(output.styles.contains("filter: 'blur(8px)',"));
}

#[test]
fn a_gradient_goes_under_the_unprefixed_key() {
    // The floor is 0.87, which reads `backgroundImage`; the prefixed key was
    // only for 0.86 (#1267, #1272).
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="bg-linear-to-r from-red-500 to-blue-500" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output
            .styles
            .contains(" backgroundImage: 'linear-gradient(to right, "),
        "{}",
        output.styles
    );
    assert!(
        !output.styles.contains("experimental_backgroundImage"),
        "{}",
        output.styles
    );
}

#[test]
fn inline_flex_leaves_its_place_to_the_parent() {
    // In a browser a flex container's `inline-flex` item is laid out as
    // `flex`: `items-center` centres it, and a plain column stretches it. An
    // `alignSelf` written here would override both.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="inline-flex" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.styles.contains("display: 'flex',"),
        "{}",
        output.styles
    );
    assert!(!output.styles.contains("alignSelf"), "{}", output.styles);
}

#[test]
fn block_restores_a_hidden_yoga_node_as_a_flex_container() {
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="hidden md:block" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.styles.contains("display: 'none',"),
        "{}",
        output.styles
    );
    assert!(output.styles.contains("hozo0_md:"), "{}", output.styles);
    assert_eq!(
        output.styles.matches("display: 'flex',").count(),
        1,
        "{}",
        output.styles
    );
}

/// Every variant that can't reach the `style` prop, with the severity
/// it should report. Until 2026-08-15 all of these produced a
/// StyleSheet entry the JSX never referenced, and said nothing -- the
/// conformance suite scored them covered because the entry existed.
#[test]
fn an_unresolvable_class_name_is_handed_to_the_runtime_resolver() {
    // Web concatenates it back on and lets the browser's CSS engine
    // match it. RN has neither a className nor a CSS engine, so the
    // expression goes to the generated resolver instead -- warned
    // about, since only unconditional classes survive that path.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className={classNameFromProps} />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert_eq!(output.diagnostics.len(), 1);
    assert_eq!(
        output.diagnostics[0].code,
        hozo_ir::DiagnosticCode::DynamicClassNameNotResolved
    );
    assert_eq!(output.diagnostics[0].severity, hozo_ir::Severity::Warning);
    assert!(
        output.jsx.contains("hozoClasses(classNameFromProps)"),
        "{}",
        output.jsx
    );
}

#[test]
fn the_runtime_resolved_part_comes_last_so_it_wins() {
    // `cn('p-4', getDynamic())` puts the opaque part last in the
    // source, and RN merges a style array last-wins -- so the compiled
    // styles must not be able to override it.
    let source = r#"
            import { View } from '@hozo/core'
            import { cn } from 'clsx'
            const el = <View className={cn('p-4', getDynamic())} />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    let compiled = output
        .jsx
        .find("hozoStyles.hozo0")
        .expect("compiled styles");
    let dynamic = output.jsx.find("hozoClasses(").expect("resolver call");
    assert!(compiled < dynamic, "{}", output.jsx);
}

#[test]
fn colour_families_react_native_has_no_home_for_are_refused_by_name() {
    // Each of these is a perfectly ordinary CSS colour that React
    // Native either doesn't have (SVG paint, form-control accents) or
    // keeps on a component prop rather than in a style. On the wrong
    // primitive those prop-backed colours are named, not dropped.
    //
    // The code each is filed under is part of the assertion. Only the
    // first three are impossible on the platform; the last two work on
    // TextInput and are therefore filed as a target mismatch instead.
    for (candidate, expected, code) in [
        (
            "fill-red-500",
            "SVG",
            DiagnosticCode::WebOnlyPropertyOnNative,
        ),
        (
            "stroke-red-500",
            "SVG",
            DiagnosticCode::WebOnlyPropertyOnNative,
        ),
        (
            "accent-red-500",
            "form controls",
            DiagnosticCode::WebOnlyPropertyOnNative,
        ),
        (
            "caret-red-500",
            "TextInput",
            DiagnosticCode::NotWiredOnNative,
        ),
        (
            "placeholder-red-500",
            "TextInput",
            DiagnosticCode::NotWiredOnNative,
        ),
    ] {
        let source = format!(
            "import {{ View }} from '@hozo/core'\nconst el = <View className=\"{candidate}\" />\n"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        let refusal = output
            .diagnostics
            .iter()
            .find(|d| d.code == code)
            .unwrap_or_else(|| panic!("{candidate} must be refused as {code:?}, not dropped"));
        assert!(
            refusal.message.contains(expected),
            "{candidate}: {}",
            refusal.message
        );
    }
}

#[test]
fn every_text_decoration_style_lowers_including_wavy() {
    // React Native's `textDecorationStyle` takes the same five values
    // CSS does. `decoration-wavy` was refused here until the refusal
    // audit checked that claim against RN's own types and found it
    // false; this test is what stops it coming back.
    let source = r#"
            import { Text } from '@hozo/core'
            const el = <Text className="decoration-red-500 decoration-double">x</Text>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.styles.contains("textDecorationColor: '#fb2c36',"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("textDecorationStyle: 'double',"),
        "{}",
        output.styles
    );

    for (candidate, expected) in [
        ("decoration-solid", "'solid'"),
        ("decoration-double", "'double'"),
        ("decoration-dotted", "'dotted'"),
        ("decoration-dashed", "'dashed'"),
        ("decoration-wavy", "'wavy'"),
    ] {
        let source = format!(
                "import {{ Text }} from '@hozo/core'\nconst el = <Text className=\"{candidate}\">x</Text>\n"
            );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(
            output.diagnostics.is_empty(),
            "{candidate}: {:?}",
            output.diagnostics
        );
        assert!(
            output
                .styles
                .contains(&format!("textDecorationStyle: {expected},")),
            "{candidate}: {}",
            output.styles
        );
    }
}

#[test]
fn outline_none_becomes_zero_width_not_a_solid_outline() {
    // React Native's `outlineStyle` accepts only solid/dotted/dashed,
    // so the border path's None -> 'solid' mapping would say the
    // opposite of what was asked. Zero width is how you hide one.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="outline-none" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.styles.contains("outlineWidth: 0,"),
        "{}",
        output.styles
    );
    assert!(!output.styles.contains("outlineStyle"), "{}", output.styles);
}

#[test]
fn space_and_divide_reach_the_children_through_hozo_spaced() {
    // These were refused ("React Native has no selector engine") until
    // the refusal audit pointed out that the CSS they produce is
    // entirely expressible -- the selector was never the obstacle, since
    // the styles are ordinary margins and border widths. What is
    // genuinely unknowable at build time is *which* child is last when
    // one of them is `{items.map(..)}`, and that is the only thing
    // `HozoSpaced` decides.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="divide-y-4 space-y-2">
                <Text>a</Text>
                <Text>b</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output
            .jsx
            .contains("<HozoSpaced style={hozoStyles.hozo0Children}>"),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("</HozoSpaced>"), "{}", output.jsx);
    assert!(
        output.runtime_imports.contains(&"HozoSpaced"),
        "{:?}",
        output.runtime_imports
    );

    // The child style, not the parent's: the element itself gets no
    // border or margin from these.
    assert!(
        output.styles.contains("hozo0Children: {"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("borderTopWidth: 0,"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("borderBottomWidth: 4,"),
        "{}",
        output.styles
    );
    assert!(output.styles.contains("marginTop: 0,"), "{}", output.styles);
    assert!(
        output.styles.contains("marginBottom: 8,"),
        "{}",
        output.styles
    );
}

#[test]
fn space_x_uses_the_logical_margins_and_divide_x_the_logical_border_widths() {
    // React Native takes the CSS logical names for margins
    // (`marginInlineStart`) but its own for border widths
    // (`borderStartWidth`, not `borderInlineStartWidth`). Emitting the
    // CSS spelling for the border would be silently ignored on device.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="space-x-3 divide-x-2 divide-red-500">
                <Text>a</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.styles.contains("marginInlineStart: 0,"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("marginInlineEnd: 12,"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("borderStartWidth: 0,"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("borderEndWidth: 2,"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("borderColor: '#fb2c36',"),
        "{}",
        output.styles
    );
}

#[test]
fn an_element_without_space_or_divide_gets_no_wrapper() {
    // The wrapper is not free -- it is a component in the tree and a
    // runtime import -- so it must appear only where it does something.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="p-4">
                <Text>a</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(!output.jsx.contains("HozoSpaced"), "{}", output.jsx);
    assert!(
        output.runtime_imports.is_empty(),
        "{:?}",
        output.runtime_imports
    );
}

fn lower_element(element: &str) -> LowerOutput {
    let source =
        format!("import {{ Pressable, Text, View }} from '@hozo/core'\nconst el = {element}");
    let parsed = hozo_parser::parse_tsx(&source);
    lower(&parsed.roots[0].node, &source, &Theme::default())
}

#[test]
fn a_view_inside_a_group_pressable_reads_its_state() {
    // A `group` card restyling the box beside its label: the View reads the
    // same context a Text does, so the Pressable has to provide it.
    for (element, state) in [
        (
            r#"<Pressable className="group"><View className="bg-white group-hover:bg-blue-500">x</View></Pressable>"#,
            "hovered && hozoStyles.",
        ),
        (
            r#"<Pressable className="group"><View><View className="group-pressed:p-4" /></View></Pressable>"#,
            "pressed && hozoStyles.",
        ),
    ] {
        let output = lower_element(element);
        assert!(
            output.diagnostics.is_empty(),
            "{element}: {:?}",
            output.diagnostics
        );
        assert!(output.jsx.starts_with("<HozoPressable"), "{}", output.jsx);
        assert!(
            output
                .jsx
                .contains("<HozoInteractionView style={({ pressed, hovered, focused }) => ["),
            "{}",
            output.jsx
        );
        assert!(output.jsx.contains(state), "{}", output.jsx);
        assert!(output.runtime_imports.contains(&"HozoInteractionView"));
    }
}

#[test]
fn a_view_without_a_group_variant_does_not_borrow_its_owners_state() {
    // A plain `hover:` on a child asks about the child. It stays refused,
    // and it does not turn the Pressable into a context provider.
    let output = lower_element(
        r#"<Pressable className="group"><View className="hover:bg-blue-500">x</View></Pressable>"#,
    );
    assert!(
        output
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::NotWiredOnNative),
        "{:?}",
        output.diagnostics
    );
    assert!(
        !output.jsx.contains("HozoInteractionView"),
        "{}",
        output.jsx
    );
}

#[test]
fn non_view_descendants_inside_a_group_pressable_read_its_state_via_interaction_query() {
    // Nested interactive control keeps its own hover callback while reading
    // the enclosing `.group` owner through `HozoInteractionQuery`.
    let nested_pressable = lower_element(
        r#"<Pressable className="group" accessibilityRole="button"><Pressable className="hover:p-2 group-hover:p-4 hover:group-hover:m-2 group-focus-visible:opacity-50" accessibilityRole="button">x</Pressable></Pressable>"#,
    );
    assert!(
        nested_pressable.diagnostics.is_empty(),
        "{:?}",
        nested_pressable.diagnostics
    );
    assert!(
        nested_pressable.jsx.starts_with("<HozoPressable"),
        "{}",
        nested_pressable.jsx
    );
    assert_eq!(
        nested_pressable.jsx.matches("hozoFocusVisible").count(),
        1,
        "only the outer group owner tracks focus-visible: {}",
        nested_pressable.jsx
    );
    assert!(
        nested_pressable
            .jsx
            .contains("<HozoInteractionQuery>{(__hozoGroup) => (<HozoPressable"),
        "{}",
        nested_pressable.jsx
    );
    assert!(
        nested_pressable
            .jsx
            .contains("__hozoGroup.hovered && hozoStyles.hozo1_grouphover")
            && nested_pressable
                .jsx
                .contains("hovered && __hozoGroup.hovered && hozoStyles.hozo1_hover_grouphover")
            && nested_pressable
                .jsx
                .contains("__hozoGroup.focusVisible && hozoStyles.hozo1_groupfocusvisible"),
        "{}",
        nested_pressable.jsx
    );
    assert!(nested_pressable
        .runtime_imports
        .contains(&"HozoInteractionQuery"));

    // TextInput inside a `.group` owner lowers `group-hover:` styles,
    // `placeholder:`, and stacked `focus:group-focus-visible:caret-*`.
    let input = lower_element(
        r#"<Pressable className="group" accessibilityRole="button"><TextInput accessibilityLabel="Email" className="focus:border-blue-500 group-hover:bg-gray-100 group-hover:placeholder:text-red-500 focus:group-focus-visible:caret-blue-500" /></Pressable>"#,
    );
    assert!(input.diagnostics.is_empty(), "{:?}", input.diagnostics);
    assert!(
        input
            .jsx
            .contains("<HozoInteractionQuery>{(__hozoGroup) => (<HozoTextInput"),
        "{}",
        input.jsx
    );
    assert!(
        input.jsx.contains("placeholderTextColor={__hozoGroup.hovered ?")
            && input
                .jsx
                .contains("hozoFieldColors={({ focused }) => ({ cursorColor: focused && __hozoGroup.focusVisible ?"),
        "{}",
        input.jsx
    );

    // Dialog backdrop styles and backdrop blur read `__hozoGroup`.
    let dialog = lower_element(
        r#"<Pressable className="group" accessibilityRole="button"><Dialog open={open} onClose={close} accessibilityLabel="Details" className="group-hover:backdrop:bg-black/50 group-hover:backdrop:backdrop-blur-md">x</Dialog></Pressable>"#,
    );
    assert!(dialog.diagnostics.is_empty(), "{:?}", dialog.diagnostics);
    assert!(
        dialog
            .jsx
            .contains("<HozoInteractionQuery>{(__hozoGroup) => (<HozoDialog")
            && dialog
                .jsx
                .contains("hozoBackdropStyle={[__hozoGroup.hovered && hozoStyles.")
            && dialog
                .jsx
                .contains("hozoBackdropBlur={__hozoGroup.hovered ? 12 : undefined}"),
        "{}",
        dialog.jsx
    );

    // Animated View (`HozoAnimated`) inside a `.group` owner reads `__hozoGroup`.
    let animated = lower_element(
        r#"<Pressable className="group" accessibilityRole="button"><View className="transition opacity-100 starting:opacity-0 group-hover:bg-blue-500" /></Pressable>"#,
    );
    assert!(
        animated.diagnostics.is_empty(),
        "{:?}",
        animated.diagnostics
    );
    assert!(
        animated
            .jsx
            .contains("<HozoInteractionQuery>{(__hozoGroup) => (<HozoAnimated")
            && animated.jsx.contains("__hozoGroup.hovered && hozoStyles."),
        "{}",
        animated.jsx
    );

    // `group-hover:*:` on a nested control evaluates through `HozoInteractionQuery`
    // outside the nested control so its children read the outer group's state.
    let nested_subtree = lower_element(
        r#"<Pressable className="group" accessibilityRole="button"><Pressable className="group-hover:*:p-4" accessibilityRole="button"><View /></Pressable></Pressable>"#,
    );
    assert!(
        nested_subtree.diagnostics.is_empty(),
        "{:?}",
        nested_subtree.diagnostics
    );
    assert!(
        nested_subtree
            .jsx
            .contains("<HozoInteractionQuery>{(__hozoGroup) => (<Pressable")
            && nested_subtree
                .jsx
                .contains("(__hozoGroup.hovered) && hozoStyles."),
        "{}",
        nested_subtree.jsx
    );

    // A closer non-interactive `.group` shadows the outer interactive `.group`,
    // so `group-hover:` on its child stays honestly refused.
    let shadowed = lower_element(
        r#"<Pressable className="group" accessibilityRole="button"><View className="group"><Pressable className="group-hover:p-4" accessibilityRole="button" /></View></Pressable>"#,
    );
    assert!(
        shadowed
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::NotWiredOnNative && d.severity == Severity::Error),
        "{:?}",
        shadowed.diagnostics
    );
    assert!(
        !shadowed.jsx.contains("HozoInteractionQuery"),
        "{}",
        shadowed.jsx
    );
}

#[test]
fn a_group_state_the_context_does_not_carry_says_so_under_a_pressable() {
    // It used to say nothing above the element was a Pressable, with the
    // Pressable right there.
    for child in ["Text", "View"] {
        let output = lower_element(&format!(
            r#"<Pressable className="group"><{child} className="group-open:p-4">x</{child}></Pressable>"#
        ));
        let messages: Vec<_> = output
            .diagnostics
            .iter()
            .map(|d| d.message.as_str())
            .collect();
        assert!(
            messages
                .iter()
                .any(|m| m.contains("does not carry") && !m.contains("Nothing above")),
            "{child}: {messages:?}"
        );
    }
    let output = lower_element(r#"<View className="group-hover:p-4">x</View>"#);
    assert!(
        output
            .diagnostics
            .iter()
            .any(|d| d.message.contains("is not a Text or View inside one")),
        "{:?}",
        output.diagnostics
    );
}

#[test]
fn group_ancestor_props_direction_and_position_lower_without_extra_wrappers() {
    // `group-aria-*` reads the enclosing `.group` ancestor's `accessibilityState`
    // without forcing `HozoPressable` or `HozoInteractionView`.
    for child in ["Text", "View"] {
        let output = lower_element(&format!(
            r#"<Pressable className="group" accessibilityState={{{{ checked: on }}}}><{child} className="group-aria-checked:p-4">x</{child}></Pressable>"#
        ));
        assert!(
            output.diagnostics.is_empty(),
            "{child}: {:?}",
            output.diagnostics
        );
        assert!(
            output.jsx.contains("({ checked: on })?.checked === true")
                && output.jsx.contains("hozo1_groupariachecked"),
            "{child}: {}",
            output.jsx
        );
        assert!(
            !output.jsx.contains("HozoPressable") && !output.jsx.contains("HozoInteractionView"),
            "{child}: {}",
            output.jsx
        );
    }

    // `group-disabled:` and `group-enabled:` read the enclosing `.group` ancestor's `disabled` prop.
    let disabled_out = lower_element(
        r#"<Pressable className="group" disabled={off}><Text className="group-disabled:opacity-50 group-enabled:opacity-100">x</Text></Pressable>"#,
    );
    assert!(
        disabled_out.diagnostics.is_empty(),
        "{:?}",
        disabled_out.diagnostics
    );
    assert!(
        disabled_out
            .jsx
            .contains("(off) && hozoStyles.hozo1_groupdisabled"),
        "{}",
        disabled_out.jsx
    );
    assert!(
        disabled_out
            .jsx
            .contains("!(off) && hozoStyles.hozo1_groupenabled"),
        "{}",
        disabled_out.jsx
    );

    // `group-rtl:` / `group-ltr:` reuse `useHozoEnvironment` when the ancestor has no explicit `dir`,
    // or resolve statically from an explicit `dir` prop on the `.group` ancestor.
    let rtl_env = lower_element(
        r#"<View className="group"><Text className="group-rtl:p-4 dark:group-rtl:m-2">x</Text></View>"#,
    );
    assert!(rtl_env.diagnostics.is_empty(), "{:?}", rtl_env.diagnostics);
    assert!(
        rtl_env
            .prelude
            .iter()
            .any(|p| p.contains("useHozoEnvironment('rtl')")),
        "{:?}",
        rtl_env.prelude
    );
    assert!(
        rtl_env
            .jsx
            .contains("__hozoEnv_rtl && hozoStyles.hozo1_grouprtl")
            && rtl_env
                .jsx
                .contains("__hozoDark && __hozoEnv_rtl && hozoStyles.hozo1_dark_grouprtl"),
        "{}",
        rtl_env.jsx
    );

    let rtl_explicit = lower_element(
        r#"<View className="group" dir="rtl"><Text className="group-rtl:p-4 group-ltr:m-2">x</Text></View>"#,
    );
    assert!(
        rtl_explicit.diagnostics.is_empty(),
        "{:?}",
        rtl_explicit.diagnostics
    );
    assert!(
        rtl_explicit.prelude.is_empty(),
        "{:?}",
        rtl_explicit.prelude
    );
    assert!(
        rtl_explicit.jsx.contains("hozoStyles.hozo1_grouprtl")
            && !rtl_explicit.jsx.contains("hozoStyles.hozo1_groupltr"),
        "{}",
        rtl_explicit.jsx
    );

    // `group-first:` / `group-last:` / `group-even:` / `group-nth-2:` resolve from the `.group` ancestor's sibling position.
    let pos_out = lower_element(
        r#"<View><View className="group"><Text className="group-first:p-4 group-last:m-2">a</Text></View><View className="group"><Text className="group-first:p-4 group-even:m-2">b</Text></View></View>"#,
    );
    assert!(pos_out.diagnostics.is_empty(), "{:?}", pos_out.diagnostics);
    assert!(
        pos_out.jsx.contains("hozoStyles.hozo2_groupfirst")
            && !pos_out.jsx.contains("hozoStyles.hozo2_grouplast")
            && !pos_out.jsx.contains("hozoStyles.hozo4_groupfirst")
            && pos_out.jsx.contains("hozoStyles.hozo4_groupeven"),
        "{}",
        pos_out.jsx
    );

    // Conditional JSX inside a `.group` still inherits the ancestor, and negated group variants work.
    let nested_and_not = lower_element(
        r#"<Pressable className="group" accessibilityState={{ checked: on }}>{show && <Text className="group-aria-checked:p-4 not-group-aria-checked:m-2 not-group-hover:opacity-50">x</Text>}</Pressable>"#,
    );
    assert!(
        nested_and_not.diagnostics.is_empty(),
        "{:?}",
        nested_and_not.diagnostics
    );
    assert!(
        nested_and_not.jsx.starts_with("<HozoPressable")
            && nested_and_not.jsx.contains("<HozoText")
            && nested_and_not.jsx.contains("!(hovered) &&")
            && nested_and_not
                .jsx
                .contains("!((({ checked: on })?.checked === true)) &&"),
        "{}",
        nested_and_not.jsx
    );
}

#[test]
fn group_ancestor_variants_refuse_without_group_or_undecidable_position() {
    for element in [
        r#"<View className="group-aria-checked:p-4" />"#,
        r#"<View className="group-disabled:p-4" />"#,
        r#"<View className="group-enabled:p-4" />"#,
        r#"<View className="group-rtl:p-4" />"#,
        r#"<View className="group-first:p-4" />"#,
        // Root `.group` has unknown sibling position -> must refuse `group-first:`.
        r#"<View className="group"><Text className="group-first:p-4">x</Text></View>"#,
        // `-of-type` stays refused per Decision 003.
        r#"<View><View className="group"><Text className="group-first-of-type:p-4">x</Text></View></View>"#,
    ] {
        let output = lower_element(element);
        assert!(
            output.diagnostics.iter().any(
                |d| d.code == DiagnosticCode::NotWiredOnNative && d.severity == Severity::Error
            ),
            "{element}: {:?}",
            output.diagnostics
        );
    }
}

#[test]
fn authored_data_attribute_variants_lower_on_self_and_group_ancestors() {
    // Dynamic presence and equality props on the same element.
    let dynamic = lower_element(
        r#"<View data-open={open ? '' : undefined} data-state={state} className="data-open:p-4 data-[state=open]:m-2 not-data-[state=open]:opacity-50 dark:data-open:bg-blue-500" />"#,
    );
    assert!(dynamic.diagnostics.is_empty(), "{:?}", dynamic.diagnostics);
    assert!(
        dynamic
            .jsx
            .contains("((open ? '' : undefined) != null) && hozoStyles.hozo0_data_open")
            && dynamic.jsx.contains(
                "((state) != null && String(state) === 'open') && hozoStyles.hozo0_data_state_eq_open"
            )
            && dynamic.jsx.contains(
                "!(((state) != null && String(state) === 'open')) && hozoStyles.hozo0_notdata_state_eq_open"
            )
            && dynamic.jsx.contains(
                "__hozoDark && ((open ? '' : undefined) != null) && hozoStyles.hozo0_dark_data_open"
            ),
        "{}",
        dynamic.jsx
    );

    // Static literal data attributes fold at compile time with zero runtime guards.
    let literal = lower_element(
        r#"<View data-open data-state="open" className="data-open:p-4 data-[state=open]:m-2 data-[state=closed]:opacity-50" />"#,
    );
    assert!(literal.diagnostics.is_empty(), "{:?}", literal.diagnostics);
    assert!(
        literal.jsx.contains("hozoStyles.hozo0_data_open")
            && literal.jsx.contains("hozoStyles.hozo0_data_state_eq_open")
            && !literal.jsx.contains("hozo0_data_state_eq_closed")
            && !literal.jsx.contains("&&"),
        "{}",
        literal.jsx
    );

    // `group-data-*` reads the enclosing `.group` ancestor's data prop.
    let group_data = lower_element(
        r#"<View className="group" data-state={state}><Text className="group-data-[state=open]:p-4">x</Text></View>"#,
    );
    assert!(
        group_data.diagnostics.is_empty(),
        "{:?}",
        group_data.diagnostics
    );
    assert!(
        group_data.jsx.contains(
            "((state) != null && String(state) === 'open') && hozoStyles.hozo1_groupdata_state_eq_open"
        ),
        "{}",
        group_data.jsx
    );

    // Missing data prop stays refused with the written variant name.
    for element in [
        r#"<View className="data-open:p-4" />"#,
        r#"<View className="data-[state=open]:p-4" />"#,
        r#"<View data-other="x" className="data-[state=open]:p-4" />"#,
        r#"<View className="group"><Text className="group-data-[state=open]:p-4">x</Text></View>"#,
    ] {
        let output = lower_element(element);
        assert!(
            output.diagnostics.iter().any(
                |d| d.code == DiagnosticCode::NotWiredOnNative && d.severity == Severity::Error
            ),
            "{element}: {:?}",
            output.diagnostics
        );
    }
}

#[test]
fn peer_sibling_props_and_interactive_states_lower_in_same_parent() {
    // Prop-driven `peer-aria-expanded:` / `peer-disabled:` / `peer-data-*:` / `peer-first:`
    // add zero peer runtime scope or wrappers.
    let prop_peer = lower_element(
        r#"<View><Pressable className="peer" accessibilityState={{ expanded: open }} disabled={off} data-state={state}>p</Pressable><Text className="peer-aria-expanded:p-4 peer-disabled:opacity-50 peer-data-[state=open]:m-2 peer-first:bg-blue-500">x</Text></View>"#,
    );
    assert!(
        prop_peer.diagnostics.is_empty(),
        "{:?}",
        prop_peer.diagnostics
    );
    assert!(
        !prop_peer.jsx.contains("HozoPeerScope") && !prop_peer.jsx.contains("HozoPeerQuery"),
        "{}",
        prop_peer.jsx
    );
    assert!(
        prop_peer
            .jsx
            .contains("({ expanded: open })?.expanded === true")
            && prop_peer
                .jsx
                .contains("(off) && hozoStyles.hozo2_peerdisabled")
            && prop_peer
                .jsx
                .contains("((state) != null && String(state) === 'open')")
            && prop_peer.jsx.contains("hozoStyles.hozo2_peerfirst"),
        "{}",
        prop_peer.jsx
    );

    // Interactive `peer-hover:` / `peer-focus-visible:` / `not-peer-hover:` emit
    // `HozoPeerScope` + `hozoPeerId={0}` + `HozoPeerQuery peerIds={[0]}`.
    let interactive_peer = lower_element(
        r#"<View><Pressable className="peer">p</Pressable><Text className="peer-hover:p-4 peer-focus-visible:m-2 not-peer-hover:opacity-50 dark:peer-hover:bg-blue-500">x</Text></View>"#,
    );
    assert!(
        interactive_peer.diagnostics.is_empty(),
        "{:?}",
        interactive_peer.diagnostics
    );
    assert!(
        interactive_peer.jsx.contains("<HozoPeerScope>")
            && interactive_peer
                .jsx
                .contains("<HozoPressable hozoFocusVisible hozoPeerId={0}>")
            && interactive_peer
                .jsx
                .contains("<HozoPeerQuery peerIds={[0]}>{(__hozoPeer) => (")
            && interactive_peer.jsx.contains("__hozoPeer[0].hovered &&")
            && interactive_peer
                .jsx
                .contains("__hozoPeer[0].focusVisible &&")
            && interactive_peer.jsx.contains("!(__hozoPeer[0].hovered) &&")
            && interactive_peer
                .jsx
                .contains("__hozoDark && __hozoPeer[0].hovered &&"),
        "{}",
        interactive_peer.jsx
    );
    assert!(interactive_peer.runtime_imports.contains(&"HozoPeerScope"));
    assert!(interactive_peer.runtime_imports.contains(&"HozoPeerQuery"));

    // Refuses when no preceding `.peer` sibling exists or peer lacks the driver.
    for element in [
        r#"<View className="peer-hover:p-4" />"#,
        r#"<View><Text className="peer-hover:p-4">x</Text><Pressable className="peer">p</Pressable></View>"#,
        r#"<View><View className="peer" /><Text className="peer-hover:p-4">x</Text></View>"#,
        r#"<View><Pressable className="peer">p</Pressable><Text className="peer-aria-expanded:p-4">x</Text></View>"#,
        r#"<View><Pressable className="peer">p</Pressable><Text className="peer-first-of-type:p-4">x</Text></View>"#,
    ] {
        let output = lower_element(element);
        assert!(
            output.diagnostics.iter().any(
                |d| d.code == DiagnosticCode::NotWiredOnNative && d.severity == Severity::Error
            ),
            "{element}: {:?}",
            output.diagnostics
        );
    }
}

#[test]
fn focus_within_and_has_descendant_interaction_variants_lower_with_subtree_scope() {
    // Container wrapping a Pressable lowers `focus-within:`, `has-[:focus]:`,
    // `has-hover:`, and their negations/stacks via HozoSubtreeScope + HozoSubtreeBoundary.
    let out = lower_element(
        r#"<View className="focus-within:p-4 has-[:focus]:m-2 has-hover:bg-blue-500 not-has-hover:opacity-50 dark:focus-within:border"><Pressable>x</Pressable></View>"#,
    );
    assert!(out.diagnostics.is_empty(), "{:?}", out.diagnostics);
    assert!(
        out.jsx
            .starts_with("<HozoSubtreeScope>{(__hozoSubtree) => (<View ")
            && out
                .jsx
                .contains("<HozoSubtreeBoundary scope={__hozoSubtree}><HozoPressable>")
            && out
                .jsx
                .contains("__hozoSubtree.focused && hozoStyles.hozo0_focuswithin")
            && out
                .jsx
                .contains("__hozoSubtree.focused && hozoStyles.hozo0_has_focus")
            && out
                .jsx
                .contains("__hozoSubtree.hovered && hozoStyles.hozo0_hashover")
            && out
                .jsx
                .contains("!(__hozoSubtree.hovered) && hozoStyles.hozo0_nothashover")
            && out.jsx.contains(
                "__hozoDark && __hozoSubtree.focused && hozoStyles.hozo0_dark_focuswithin"
            ),
        "{}",
        out.jsx
    );
    assert!(out.runtime_imports.contains(&"HozoSubtreeScope"));
    assert!(out.runtime_imports.contains(&"HozoSubtreeBoundary"));
    assert!(out.runtime_imports.contains(&"HozoPressable"));

    // TextInput inside a `focus-within:` container upgrades to `HozoTextInput hozoReportSubtree`.
    let input_source = r#"import { View, TextInput } from '@hozo/core'
const el = <View className="focus-within:p-4"><TextInput accessibilityLabel="Email" /></View>"#;
    let parsed = hozo_parser::parse_tsx(input_source);
    let input_out = lower(&parsed.roots[0].node, input_source, &Theme::default());
    assert!(
        input_out.diagnostics.is_empty(),
        "{:?}",
        input_out.diagnostics
    );
    assert!(
        input_out.jsx.contains("<HozoTextInput hozoReportSubtree ")
            && input_out.jsx.contains("<HozoSubtreeScope>")
            && input_out
                .jsx
                .contains("<HozoSubtreeBoundary scope={__hozoSubtree}>"),
        "{}",
        input_out.jsx
    );

    // Opaque child expression (`{children}`) is allowed so custom components can report focus.
    let opaque = lower_element(r#"<View className="focus-within:p-4">{children}</View>"#);
    assert!(opaque.diagnostics.is_empty(), "{:?}", opaque.diagnostics);
    assert!(opaque.jsx.contains("<HozoSubtreeScope>"), "{}", opaque.jsx);

    // Leaf elements with no focusable/hoverable descendant stay refused honestly.
    for element in [
        r#"<View className="focus-within:p-4" />"#,
        r#"<View className="focus-within:p-4">x</View>"#,
        r#"<View className="has-[:focus]:p-4" />"#,
        r#"<View className="has-hover:p-4" />"#,
        r#"<View className="has-hover:p-4"><View>x</View></View>"#,
    ] {
        let output = lower_element(element);
        assert!(
            output.diagnostics.iter().any(
                |d| d.code == DiagnosticCode::NotWiredOnNative && d.severity == Severity::Error
            ),
            "{element}: {:?}",
            output.diagnostics
        );
    }
}

#[test]
fn a_refusal_names_the_variant_the_way_it_was_written() {
    // The names used to be the style-entry suffix: `group-ariachecked:`,
    // `hashover:`, and `data:` for every data attribute.
    for (element, written) in [
        (
            r#"<Pressable className="group"><Text className="group-aria-checked:p-4">x</Text></Pressable>"#,
            "`group-aria-checked:`",
        ),
        (r#"<View className="has-hover:p-4" />"#, "`has-hover:`"),
        (
            r#"<View className="data-[state=open]:p-4" />"#,
            "`data-[state=open]:`",
        ),
        (r#"<View className="data-open:p-4" />"#, "`data-open:`"),
        (
            r#"<View className="focus-visible:p-4" />"#,
            "`focus-visible:`",
        ),
        (
            r#"<View className="hover:in-hover:p-4" />"#,
            "`hover:in-hover`",
        ),
        (r#"<View className="peer-hover:p-4" />"#, "`peer-hover:`"),
        (
            r#"<View className="not-focus-visible:p-4" />"#,
            "`not-focus-visible:`",
        ),
    ] {
        let output = lower_element(element);
        let messages: Vec<_> = output
            .diagnostics
            .iter()
            .map(|d| d.message.as_str())
            .collect();
        assert!(
            messages.iter().any(|message| message.contains(written)),
            "{element}: {messages:?}"
        );
    }
}

/// Decision 016: React Native's Text already keeps newlines and runs of
/// spaces, so `whitespace-pre-wrap` is accepted with nothing emitted, on
/// text and on a box whose text inherits it on the Web. `pre-line` asks for
/// collapsed spaces, which Native cannot do, and its refusal names `pre-wrap`.
#[test]
fn whitespace_pre_wrap_is_what_native_text_already_does() {
    for host in ["Text", "Paragraph", "View"] {
        let src = format!(
            "import {{ {host} }} from '@hozo/core'; function C({{ t }}) {{ return <{host} className=\"whitespace-pre-wrap\">{{t}}</{host}> }}"
        );
        let parsed = hozo_parser::parse_tsx(&src);
        let output = lower(&parsed.roots[0].node, &src, &Theme::default());
        assert!(
            output.diagnostics.is_empty(),
            "{host}: {:?}",
            output.diagnostics
        );
        assert!(
            !output.styles.contains("whiteSpace"),
            "{host}:\n{}",
            output.styles
        );
        assert!(
            !output.jsx.contains("numberOfLines"),
            "{host}:\n{}",
            output.jsx
        );
    }

    let src = "import { Text } from '@hozo/core'; function C({ t }) { return <Text className=\"whitespace-pre-line\">{t}</Text> }";
    let parsed = hozo_parser::parse_tsx(src);
    let output = lower(&parsed.roots[0].node, src, &Theme::default());
    let refusal = output
        .diagnostics
        .iter()
        .find(|d| d.severity == Severity::Error)
        .expect("pre-line stays refused");
    assert!(
        refusal.message.contains("whitespace-pre-wrap"),
        "{}",
        refusal.message
    );
}

/// `flex` on a `<button>` or an `<a>` is a row in a browser: they have no
/// column base, as a Hozo box has. A Pressable draws both here.
#[test]
fn flex_on_a_button_or_a_link_is_a_row_unless_it_says_otherwise() {
    let styles = |element: &str| {
        let source = format!(
            "import {{ Button, Link, Pressable, View }} from '@hozo/core'; const el = {element}"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let out = lower(&parsed.roots[0].node, &source, &Theme::default());
        format!("{} {}", out.styles, out.jsx)
    };
    for element in [
        r#"<Button className="inline-flex gap-2"><View/></Button>"#,
        r#"<Button className="flex"><View/></Button>"#,
        r#"<Link href="/a" className="inline-flex"><View/></Link>"#,
    ] {
        let out = styles(element);
        assert!(out.contains("flexDirection: 'row'"), "{element}: {out}");
    }
    // Said by the author, or not a flex container in a browser at all.
    for element in [
        r#"<Button className="inline-flex flex-col"><View/></Button>"#,
        r#"<Button className="flex-col md:flex"><View/></Button>"#,
        r#"<Button className="gap-2"><View/></Button>"#,
        // Boxes, which are columns on the Web too.
        r#"<Pressable className="flex"><View/></Pressable>"#,
        r#"<View className="flex"><View/></View>"#,
    ] {
        let out = styles(element);
        assert!(!out.contains("flexDirection: 'row'"), "{element}: {out}");
    }
    // Under the condition its `flex` has, in the same style object.
    let out = styles(r#"<Button className="md:flex"><View/></Button>"#);
    assert!(out.contains("hozo0_md: {"), "{out}");
    assert!(!out.contains("cascade"), "{out}");
    // A direction in a state still wins over the row.
    let out = styles(r#"<Button className="flex hover:flex-col"><View/></Button>"#);
    let row = out.find("flexDirection: 'row'").expect("a resting row");
    assert!(
        row < out
            .find("flexDirection: 'column'")
            .expect("the state's column")
    );
}

/// Classes read on the device are told which element they are on.
#[test]
fn runtime_classes_on_a_button_are_told_that_flex_is_a_row() {
    let jsx = |element: &str| {
        let source =
            format!("import {{ Button, Pressable }} from '@hozo/core'; const el = {element}");
        let parsed = hozo_parser::parse_tsx(&source);
        lower(&parsed.roots[0].node, &source, &Theme::default()).jsx
    };
    assert!(jsx("<Button className={x}>a</Button>").contains("hozoFlexRow: true"));
    assert!(!jsx("<Pressable className={x}/>").contains("hozoFlexRow"));
    // The source already said column, which the runtime `flex` must not undo.
    let said = jsx("<Button className={`flex-col ${x}`}>a</Button>");
    assert!(!said.contains("hozoFlexRow"), "{said}");
}

/// A component need not pass `style` on, so a margin handed to it is lost.
/// The gap is written on the parent where it lays the children out alike.
#[test]
fn space_around_children_the_build_cannot_see_is_a_gap() {
    let compile = |class: &str, children: &str| {
        let source = format!(
            "import {{ View }} from '@hozo/core'; function C(props) {{ return <View className=\"{class}\">{children}</View> }}"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        lower(&parsed.roots[0].node, &source, &Theme::default())
    };
    for (class, children, style) in [
        ("space-y-4", "<Row /><Row />", "rowGap: 16"),
        ("space-y-4", "{props.children}", "rowGap: 16"),
        (
            "space-y-4",
            "{items.map((i) => <Row key={i} />)}",
            "rowGap: 16",
        ),
        ("flex-row space-x-4", "<Row /><Row />", "columnGap: 16"),
        ("space-y-4 md:space-y-6", "<Row /><Row />", "rowGap: 24"),
        // A margin before the child is beside the spacing on the Web too.
        (
            "space-y-4",
            "<Row className=\"mt-8\" /><Row />",
            "rowGap: 16",
        ),
    ] {
        let out = compile(class, children);
        assert!(!out.jsx.contains("HozoSpaced"), "{class}: {}", out.jsx);
        assert!(out.styles.contains(style), "{class}: {}", out.styles);
    }
    for (class, children) in [
        // Hosts take the margin, and their own replaces it.
        ("space-y-4", "<View /><View />"),
        ("space-y-4", "{/* a note */}<View /><View />"),
        ("space-y-4", "<Row className=\"mb-8\" /><Row />"),
        (
            "space-y-4",
            "{items.map((i) => <View key={i} className=\"-my-1\" />)}",
        ),
        ("space-y-4", "<Row /><View className=\"absolute\" />"),
        // Not along the layout, or not known to be.
        ("flex-row space-y-4", "<Row /><Row />"),
        ("space-x-4", "<Row /><Row />"),
        ("md:flex-row space-y-4", "<Row /><Row />"),
        ("flex-row flex-wrap space-x-4", "<Row /><Row />"),
        ("flex-col-reverse space-y-4", "<Row /><Row />"),
        ("space-y-4 space-y-reverse", "<Row /><Row />"),
        // A gap cannot be negative, and another gap would add to this one.
        ("-space-y-4", "<Row /><Row />"),
        ("gap-2 space-y-4", "<Row /><Row />"),
    ] {
        let out = compile(class, children);
        assert!(
            out.jsx.contains("<HozoSpaced"),
            "{class} {children}: {}",
            out.jsx
        );
    }
    let both = compile("space-y-4 divide-y", "<Row /><Row />");
    assert!(both.styles.contains("rowGap: 16"), "{}", both.styles);
    assert!(!both.styles.contains("marginBottom"), "{}", both.styles);
    assert!(both.styles.contains("borderBottomWidth"), "{}", both.styles);
}
