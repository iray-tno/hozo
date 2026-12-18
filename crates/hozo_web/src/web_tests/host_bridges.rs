use super::*;

#[test]
fn children_the_compiler_cannot_read_are_carried_and_their_primitives_still_compile() {
    // Until 2026-08-15 every one of these vanished from the output with
    // no diagnostic. Now the *expression* is carried untouched while
    // the primitives inside it compile exactly as top-level ones do.
    let source = r#"
        import { View, Text } from '@hozo/core'
        export function C({ show, items, name }) {
          return (
            <View className="p-4">
              <ProfilePicture />
              {show && <Text className="text-xl">hi</Text>}
              {items.map((i) => <Text key={i} className="p-2">{i}</Text>)}
              <Text>Hello {name}</Text>
            </View>
          )
        }
        "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    // Carried, not interpreted: the guard and the callback survive.
    assert!(output.jsx.contains("{show && "), "{}", output.jsx);
    assert!(output.jsx.contains("{items.map((i) => "), "{}", output.jsx);
    assert!(output.jsx.contains("<ProfilePicture />"), "{}", output.jsx);
    // ...while the primitives inside them are fully lowered.
    assert!(!output.jsx.contains("<Text"), "{}", output.jsx);
    assert!(output.css.contains("font-size: 20px;"), "{}", output.css);
    assert!(output.css.contains("padding-top: 8px;"), "{}", output.css);
    // Text and expression keep their order.
    assert!(output.jsx.contains(">Hello {name}<"), "{}", output.jsx);
}

#[test]
fn flat_list_keeps_its_web_renderer_and_compiles_the_render_item_body() {
    let source = r#"
        import { FlatList, Text } from '@hozo/core'
        const el = <FlatList className="h-40" data={rows}
          renderItem={({ item }) => <Text className="p-2">{item}</Text>} />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.starts_with("<HozoFlatList className=\"hozo-0\""),
        "{}",
        output.jsx
    );
    assert!(output.runtime_imports.contains(&"HozoFlatList"));
    assert!(
        output
            .jsx
            .contains("renderItem={({ item }) => <span className=\"hozo-1\" data-hozo-text=\"\">{item}</span>}"),
        "{}",
        output.jsx
    );
    assert!(output.css.contains("height: 160px"), "{}", output.css);
    assert!(output.css.contains("padding-top: 8px"), "{}", output.css);
}

#[test]
fn flat_list_keeps_refresh_columns_and_pagination_props_for_its_web_runtime() {
    let source = r#"
        import { FlatList, Text } from '@hozo/core'
        const el = <FlatList data={rows} horizontal={horizontal} numColumns={2}
          refreshing={loading} onRefresh={reload}
          onEndReached={loadMore} onEndReachedThreshold={0.5}
          showsHorizontalScrollIndicator={false}
          ListEmptyComponent={<Text className="p-2">Empty</Text>}
          renderItem={({ item }) => <Text>{item}</Text>} />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.jsx.starts_with("<HozoFlatList"), "{}", output.jsx);
    assert!(output.runtime_imports.contains(&"HozoFlatList"));
    assert!(
        output.jsx.contains(" horizontal={horizontal}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains(" refreshing={loading} onRefresh={reload}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains(" showsHorizontalScrollIndicator={false}"),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("numColumns={2}"), "{}", output.jsx);
    assert!(
        output.jsx.contains("onEndReached={loadMore}"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("onEndReachedThreshold={0.5}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("ListEmptyComponent={<span className=\"hozo-1\">Empty</span>}"),
        "{}",
        output.jsx
    );
}

#[test]
fn scroll_view_refresh_uses_the_accessible_web_fallback() {
    let source = r#"
        import { ScrollView, Text } from '@hozo/core'
        const el = <ScrollView className="h-40" horizontal={wide}
          refreshing={loading} onRefresh={reload}
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Results">
          <Text>row</Text>
        </ScrollView>
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output
            .jsx
            .starts_with("<HozoScrollView className=\"hozo-scroll-view hozo-0\""),
        "{}",
        output.jsx
    );
    assert!(output.runtime_imports.contains(&"HozoScrollView"));
    assert!(output.jsx.contains(" horizontal={wide}"), "{}", output.jsx);
    assert!(
        output
            .jsx
            .contains(" refreshing={loading} onRefresh={reload}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains(" keyboardShouldPersistTaps={\"handled\"}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains(" showsHorizontalScrollIndicator={false}"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains(" accessibilityLabel={\"Results\"}"),
        "{}",
        output.jsx
    );
    assert!(!output.jsx.contains("aria-label"), "{}", output.jsx);
}

#[test]
fn scroll_view_with_a_nested_refresh_control_reaches_the_runtime_that_reads_it() {
    // React Native's spelling: the control as an element in a prop. A
    // `div` took it as an unknown DOM attribute and drew nothing.
    let source = r#"
        import { RefreshControl, ScrollView, Text } from '@hozo/core'
        const el = <ScrollView
          refreshControl={<RefreshControl refreshing={busy} onRefresh={reload} />}>
          <Text>row</Text>
        </ScrollView>
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.jsx.starts_with("<HozoScrollView "), "{}", output.jsx);
    assert!(
        output
            .jsx
            .contains("refreshControl={<HozoRefreshControl refreshing={busy} onRefresh={reload}>"),
        "{}",
        output.jsx
    );
    assert!(output.runtime_imports.contains(&"HozoScrollView"));
    assert!(output.runtime_imports.contains(&"HozoRefreshControl"));
}

#[test]
fn scroll_view_without_refresh_stays_zero_runtime_and_hides_its_active_indicator() {
    let source = r#"
        import { ScrollView } from '@hozo/core'
        const el = <ScrollView horizontal={wide}
          showsHorizontalScrollIndicator={showHorizontal}
          showsVerticalScrollIndicator={showVertical} />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output
            .jsx
            .starts_with("<div className=\"hozo-scroll-view\""),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("data-hozo-horizontal={wide ? '' : undefined}"),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("data-hozo-hide-scrollbar={(wide ? !(showHorizontal) : !(showVertical)) ? '' : undefined}"), "{}", output.jsx);
    assert!(
        output.css.contains("scrollbar-width: none"),
        "{}",
        output.css
    );
    assert!(output.css.contains("::-webkit-scrollbar"), "{}", output.css);
}

#[test]
fn universal_native_props_lower_to_dom_identity_pointer_and_aria() {
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View testID="card" nativeID="result-card" pointerEvents="box-none"
          accessibilityState={{ disabled, selected: true, busy }}
          accessibilityValue={{ min: 0, max: 10, now: progress, text: label }}
          accessibilityLiveRegion="polite" />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.starts_with("<div className=\"hozo-view\""),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("data-testid={\"card\"}"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("id={\"result-card\"}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("data-hozo-pointer-events={\"box-none\"}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("aria-disabled={({ disabled, selected: true, busy })?.disabled === true}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("aria-valuenow={({ min: 0, max: 10, now: progress, text: label }).now}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("aria-live={\"polite\" === 'none' ? undefined : \"polite\"}"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .css
            .contains("[data-hozo-pointer-events='box-none'] > *"),
        "{}",
        output.css
    );
}

#[test]
fn an_accessibility_value_that_may_be_undefined_is_read_with_optional_chaining() {
    // #2665: the indeterminate bar of a progress indicator passes no value
    // at all, and `(undefined).min` threw during render.
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View role="progressbar" accessibilityValue={known ? { min: 0, max: 100, now: pct } : undefined} />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    for key in ["min", "max", "now", "text"] {
        assert!(
            output.jsx.contains(&format!(
                "(known ? {{ min: 0, max: 100, now: pct }} : undefined)?.{key}"
            )),
            "{key}: {}",
            output.jsx
        );
    }
    assert!(!output.jsx.contains("undefined).min"), "{}", output.jsx);
}

#[test]
fn native_only_accessibility_props_do_not_reach_a_dom_host() {
    // #2674: `NumberInput`'s field gave React an array attribute and a
    // handler it warns about. Every primitive's host drops them.
    for (primitive, extra) in [
        ("TextInput", "value={text}"),
        ("View", ""),
        ("Pressable", "onPress={go}"),
        ("Text", ""),
    ] {
        let source = format!(
            r#"
            import {{ {primitive} }} from '@hozo/core'
            const el = <{primitive} {extra} accessible accessibilityLabel="Amount" accessibilityActions={{actions}} onAccessibilityAction={{(event) => step(event)}} />
        "#
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        for name in [
            "accessible ",
            "accessibilityActions",
            "onAccessibilityAction",
            "step(",
        ] {
            assert!(
                !output.jsx.contains(name),
                "{primitive} {name}: {}",
                output.jsx
            );
        }
        assert!(output.jsx.contains("Amount"), "{primitive}: {}", output.jsx);
    }
}

#[test]
fn native_touch_and_layout_props_do_not_reach_a_dom_host() {
    // What each uncompiled Web primitive drops, the compiled one drops too.
    for (primitive, props) in [
        ("View", "collapsable={false}"),
        (
            "Pressable",
            "onPress={go} hitSlop={10} android_ripple={ripple}",
        ),
        (
            "TextInput",
            "value={text} hitSlop={10} keyboardAppearance=\"dark\" placeholderTextColor=\"red\"",
        ),
    ] {
        let source = format!(
            r#"
            import {{ {primitive} }} from '@hozo/core'
            const el = <{primitive} {props} />
        "#
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        for name in [
            "collapsable",
            "hitSlop",
            "android_ripple",
            "keyboardAppearance",
            "placeholderTextColor",
        ] {
            assert!(
                !output.jsx.contains(name),
                "{primitive} {name}: {}",
                output.jsx
            );
        }
    }
}

#[test]
fn a_text_input_labelled_by_another_element_says_so_in_aria() {
    // The uncompiled TextInput writes `aria-labelledby`; a compiled one
    // passed the prop through and lost the label it points at.
    let source = r#"
        import { TextInput } from '@hozo/core'
        const el = <TextInput value={text} accessibilityLabelledBy={labelId} />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.contains("aria-labelledby={labelId}"),
        "{}",
        output.jsx
    );
    assert!(
        !output.jsx.contains("accessibilityLabelledBy"),
        "{}",
        output.jsx
    );
}

#[test]
fn on_layout_selects_the_core_adapter_only_for_the_measured_node() {
    let source = r#"
        import { View, Text } from '@hozo/core'
        const el = <View onLayout={measure} testID="measured"><Text>child</Text></View>
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.starts_with("<HozoView className=\"hozo-view\""),
        "{}",
        output.jsx
    );
    assert_eq!(output.runtime_imports, vec!["HozoView"]);
    assert!(
        output
            .jsx
            .contains("testID={\"measured\"} onLayout={measure}"),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("<span>child</span>"), "{}", output.jsx);
}

#[test]
fn responder_callbacks_select_the_pointer_bridge_only_for_interactive_nodes() {
    let source = r#"
        import { View, Pressable } from '@hozo/core'
        const el = <View onStartShouldSetResponder={wantStart}
          onStartShouldSetResponderCapture={captureStart}
          onMoveShouldSetResponder={wantMove}
          onMoveShouldSetResponderCapture={captureMove}
          onResponderGrant={grant} onResponderStart={start}
          onResponderMove={move} onResponderEnd={end}
          onResponderRelease={release} onResponderReject={reject}
          onResponderTerminate={terminate}
          onResponderTerminationRequest={allowTermination}>
            <Pressable accessibilityRole="button" disabled={locked}
              onPress={save} onResponderGrant={pressGrant} />
        </View>
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.starts_with("<HozoView className=\"hozo-view\""),
        "{}",
        output.jsx
    );
    assert_eq!(output.runtime_imports, vec!["HozoView"]);
    for expected in [
        "onStartShouldSetResponder={wantStart}",
        "onStartShouldSetResponderCapture={captureStart}",
        "onMoveShouldSetResponder={wantMove}",
        "onMoveShouldSetResponderCapture={captureMove}",
        "onResponderGrant={grant}",
        "onResponderStart={start}",
        "onResponderMove={move}",
        "onResponderEnd={end}",
        "onResponderRelease={release}",
        "onResponderReject={reject}",
        "onResponderTerminate={terminate}",
        "onResponderTerminationRequest={allowTermination}",
    ] {
        assert!(
            output.jsx.contains(expected),
            "missing {expected}: {}",
            output.jsx
        );
    }
    assert!(
        output
            .jsx
            .contains("<Pressable className=\"hozo-view\" accessibilityRole=\"button\""),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("onPress={save}"), "{}", output.jsx);
    assert!(output.jsx.contains("disabled={locked}"), "{}", output.jsx);
    assert!(!output.jsx.contains("onClick={save}"), "{}", output.jsx);
}

#[test]
fn pan_responder_handler_spreads_select_the_web_bridge() {
    let source = r#"
        import { View } from '@hozo/core'
        import { PanResponder } from '@hozo/rn-compat'
        const pan = PanResponder.create({ onMoveShouldSetPanResponder: () => true })
        const el = <View className="p-4" {...pan.panHandlers} />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output
            .jsx
            .starts_with("<HozoView className=\"hozo-view hozo-0\""),
        "{}",
        output.jsx
    );
    assert_eq!(output.runtime_imports, vec!["HozoView"]);
    assert!(
        output.jsx.contains("{...pan.panHandlers}"),
        "{}",
        output.jsx
    );
}

#[test]
fn structured_and_fallback_image_sources_select_the_web_normalizer() {
    let source = r#"
        import { Image } from '@hozo/core'
        const el = <Image src={{ uri: remote }} defaultSource={assetModule} alt="Cover" />
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.jsx.starts_with("<Image "), "{}", output.jsx);
    assert!(
        output.jsx.contains("src={{ uri: remote }}"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("defaultSource={assetModule}"),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("alt={\"Cover\"}"), "{}", output.jsx);
}

#[test]
fn scroll_events_select_the_bridge_and_keep_the_native_contract() {
    let source = r#"
        import { ScrollView, Text } from '@hozo/core'
        const el = <ScrollView onScroll={remember} scrollEventThrottle={16}><Text>row</Text></ScrollView>
    "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output
            .jsx
            .starts_with("<HozoScrollView className=\"hozo-scroll-view\""),
        "{}",
        output.jsx
    );
    assert!(output.runtime_imports.contains(&"HozoScrollView"));
    assert!(
        output
            .jsx
            .contains("onScroll={remember} scrollEventThrottle={16}"),
        "{}",
        output.jsx
    );
}

#[test]
fn only_the_unresolvable_leaf_falls_back() {
    // proposal §7's three tiers in one className: a literal compiles
    // away, a guarded literal becomes a conditional rule, and only the
    // opaque call is passed through.
    let source = r#"
        import { View } from '@hozo/core'
        import { cn } from 'clsx'
        const el = <View className={cn('p-4', active && 'text-xl', getDynamic())} />
        "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.css.contains("padding-top: 16px;"));
    assert!(output.css.contains("font-size: 20px;"));
    assert!(output.jsx.contains("getDynamic()"));
    // The parts that did compile aren't repeated in the fallback.
    assert!(!output.jsx.contains("'p-4'"));
}

#[test]
fn a_texts_line_limit_is_an_attribute_the_base_rules_read() {
    // #2547: these reached the `<span>` as written, where they did nothing.
    let compile = |props: &str| {
        let source = format!(
            "import {{ Text }} from 'react-native'\nexport const C = () => <Text {props}>x</Text>"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        lower(&parsed.roots[0].node, &source, &Theme::default())
    };

    let output = compile("numberOfLines={lines} selectable={false} ellipsizeMode=\"tail\"");
    assert!(
        output
            .jsx
            .contains("<span data-hozo-lines={lines} data-hozo-selectable={false}>x"),
        "{}",
        output.jsx
    );
    assert!(output.css.contains(TEXT_BASE_CSS), "{}", output.css);
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);

    // The last count with a rule, and the first without one.
    assert!(TEXT_BASE_CSS.contains(&format!("-webkit-line-clamp: {MAX_LINES} }}")));
    assert!(compile("numberOfLines={10}").diagnostics.is_empty());
    for lost in ["numberOfLines={11}", "ellipsizeMode=\"middle\""] {
        let diagnostics = compile(lost).diagnostics;
        assert_eq!(diagnostics.len(), 1, "{lost}");
        assert_eq!(
            diagnostics[0].code,
            hozo_ir::DiagnosticCode::NotWiredOnWeb,
            "{lost}"
        );
    }

    // A wrapper's props may carry them; other text does not pay for the rules.
    assert!(compile("{...props}").css.contains(TEXT_BASE_CSS));
    assert!(!compile("testID=\"t\"").css.contains(TEXT_BASE_CSS));
}

fn lower_core(element: &str) -> LowerOutput {
    let source = format!(
        "import {{ Heading, Pressable as Press, ScrollView, Text, View }} from '@hozo/core'\n\
         export const C = (p) => {element}"
    );
    let parsed = hozo_parser::parse_tsx(&source);
    lower(&parsed.roots[0].node, &source, &Theme::default())
}

#[test]
fn a_pressable_that_reads_its_state_keeps_the_component_that_has_it() {
    // #2815: on a `div` nothing calls the function, so the style was lost and
    // a child function drew nothing. The alias is the name that is bound.
    for element in [
        "<Press style={({ pressed }) => pressed && s.b} onPress={go}>x</Press>",
        "<Press href=\"/x\" style={on ? ({ pressed }) => s.a : s.b}>x</Press>",
        "<Press onPress={go}>{({ pressed }) => <Text>{pressed}</Text>}</Press>",
    ] {
        let output = lower_core(element);
        assert!(output.jsx.starts_with("<Press "), "{}", output.jsx);
        assert!(!output.jsx.contains("hozoDomStyle("), "{}", output.jsx);
    }
    let output = lower_core(
        "<Press className=\"p-2\" accessibilityRole=\"button\" testID=\"t\" disabled={off} \
         onPress={go} style={({ pressed }) => s.a}>x</Press>",
    );
    for kept in [
        "className=\"hozo-view hozo-0\"",
        "role=\"button\"",
        "testID={\"t\"}",
        "disabled={off}",
        "onPress={go}",
    ] {
        assert!(output.jsx.contains(kept), "{kept}: {}", output.jsx);
    }

    // A style and children that are not functions still become an element.
    let output =
        lower_core("<Press style={s.a} onPress={() => go()}>{items.map((i) => i)}</Press>");
    assert!(output.jsx.starts_with("<div "), "{}", output.jsx);
}

#[test]
fn a_scroll_view_with_content_props_keeps_its_component() {
    // #2815: both reached the `div` as attributes, and the content lost its
    // padding.
    for element in [
        "<ScrollView contentContainerStyle={s.c} contentInset={i}><View /></ScrollView>",
        "<ScrollView onMomentumScrollEnd={f}><View /></ScrollView>",
        "<ScrollView {...p}><View /></ScrollView>",
    ] {
        let output = lower_core(element);
        assert!(output.jsx.starts_with("<HozoScrollView "), "{}", output.jsx);
        assert!(output.runtime_imports.contains(&"HozoScrollView"));
        assert!(
            output.jsx.contains("{...hozoScrollable()}"),
            "{}",
            output.jsx
        );
    }
    // The platform scroller's own props have nothing to become.
    let output = lower_core("<ScrollView bounces={false} contentInset={i}><View /></ScrollView>");
    assert!(output.jsx.starts_with("<div "), "{}", output.jsx);
    assert!(!output.jsx.contains("bounces"), "{}", output.jsx);
    assert!(!output.jsx.contains("contentInset"), "{}", output.jsx);
}

#[test]
fn text_the_source_does_not_spell_out_keeps_its_line_breaks() {
    for element in [
        "<Text>one{'\\n'}two</Text>",
        "<Text {...p} />",
        "<Heading>{title}</Heading>",
    ] {
        let output = lower_core(element);
        assert!(
            output.jsx.contains(" data-hozo-text=\"\""),
            "{}",
            output.jsx
        );
        assert!(output.css.contains(RUNTIME_TEXT_BASE_CSS), "{}", output.css);
    }
    for element in [
        "<Text className=\"p-2\">one two</Text>",
        "<Text className=\"p-2\">{'one two'}</Text>",
    ] {
        let output = lower_core(element);
        assert!(!output.jsx.contains("data-hozo-text"), "{}", output.jsx);
        assert!(
            !output.css.contains("white-space-collapse"),
            "{}",
            output.css
        );
    }
}

#[test]
fn a_control_inside_an_as_child_component_keeps_its_component() {
    // #2815: `TabTrigger` gives its one child `href` and a press handler when it
    // renders. On a `div` the address did nothing and the handler was an
    // unknown attribute.
    let jsx = |children: &str| {
        let source = format!(
            "import {{ Button, Pressable, View }} from '@hozo/core'\n\
             import {{ TabTrigger }} from 'expo-router/ui'\n\
             export const C = (p) => {children}"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        lower(&parsed.roots[0].node, &source, &Theme::default()).jsx
    };
    for (element, kept) in [
        (
            "<TabTrigger asChild><Pressable style={s.a}>x</Pressable></TabTrigger>",
            "<Pressable ",
        ),
        (
            "<TabTrigger asChild={true}><Button onPress={go}>x</Button></TabTrigger>",
            "<Button ",
        ),
        (
            "<TabTrigger asChild>{on ? <Pressable>x</Pressable> : null}</TabTrigger>",
            "<Pressable",
        ),
    ] {
        assert!(jsx(element).starts_with(kept), "{}", jsx(element));
    }
    // Only the child itself, and only when the component is told to draw it.
    for element in [
        "<TabTrigger><Pressable>x</Pressable></TabTrigger>",
        "<TabTrigger asChild={false}><Pressable>x</Pressable></TabTrigger>",
        "<TabTrigger asChild icon={<Pressable>x</Pressable>} />",
        "<TabTrigger asChild><section><Pressable>x</Pressable></section></TabTrigger>",
    ] {
        assert!(jsx(element).starts_with("<div"), "{}", jsx(element));
    }
}

#[test]
fn a_press_target_lays_out_its_children_as_react_native_does() {
    // #2815: on a block `div`, `flex-row` and `items-center` did nothing.
    for element in [
        "<Press className=\"flex-row\" onPress={go}>x</Press>",
        "<Press href=\"/x\">x</Press>",
        "<Press {...p}>x</Press>",
    ] {
        let output = lower_core(element);
        assert!(output.jsx.contains("\"hozo-view"), "{}", output.jsx);
        assert!(output.css.contains(".hozo-view"), "{}", output.css);
    }
}
