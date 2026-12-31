use super::*;

#[test]
fn disabled_condition_merges_into_a_conditional_style_array_when_a_disabled_prop_exists() {
    let source = r#"
            import { Button } from '@hozo/core'
            const el = <Button disabled={isLoading} className="p-2 disabled:opacity-50">Save</Button>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.styles.contains("hozo0_disabled: {"));
    assert!(output.styles.contains("opacity: 0.5,"));
    assert!(output
        .jsx
        .contains("style={[hozoStyles.hozo0, (isLoading) && hozoStyles.hozo0_disabled]}"));
    assert!(output.jsx.contains("disabled={isLoading}"));
}

#[test]
fn boolean_disabled_drives_its_conditional_style() {
    let source = r#"
            import { Button } from '@hozo/core'
            const el = <Button disabled className="p-2 disabled:opacity-50">Save</Button>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("disabled={true}"), "{}", output.jsx);
    assert!(
        output.jsx.contains("(true) && hozoStyles.hozo0_disabled"),
        "{}",
        output.jsx
    );
}

#[test]
fn pressed_condition_wraps_style_in_rn_pressable_render_prop() {
    let source = r#"
            import { Button } from '@hozo/core'
            const el = <Button className="p-2 pressed:opacity-50">Save</Button>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.styles.contains("hozo0_pressed: {"));
    assert!(output.styles.contains("opacity: 0.5,"));
    assert!(output.jsx.contains(
        "style={({ pressed }) => [hozoStyles.hozo0, pressed && hozoStyles.hozo0_pressed]}"
    ));
}

#[test]
fn pressed_condition_stays_unmerged_on_view_since_style_cannot_be_a_function_there() {
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="p-2 pressed:opacity-50" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    // Nothing reads it, so there is no entry either.
    assert!(
        !output.styles.contains("hozo0_pressed"),
        "{}",
        output.styles
    );
    assert!(output.jsx.contains("style={hozoStyles.hozo0}"));
    assert!(!output.jsx.contains("pressed"));
}

#[test]
fn disabled_condition_stays_unmerged_without_a_disabled_prop() {
    // Nothing drives "disabled-ness" here -- the className has a
    // disabled: variant but the component never actually received a
    // `disabled` prop, so there's no guard to merge with. Reported rather
    // than silently dropped, and no StyleSheet entry is left that nothing
    // reads.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="disabled:opacity-50" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        !output.styles.contains("hozo0_disabled"),
        "{}",
        output.styles
    );
    assert!(!output.jsx.contains("hozo0_disabled"));
}

#[test]
fn dynamic_class_name_guard_merges_into_the_style_array() {
    // A layout utility rather than `text-xl`: text styles are handed
    // down to children now, and a View with none has nowhere to put
    // them -- which would make this test about that instead of about
    // the guard it is checking.
    let source = r#"
            import { View } from '@hozo/core'
            import { cn } from 'clsx'
            const el = <View className={cn('p-4', active && 'p-8')} />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    let name = parsed.roots[0]
        .node
        .root_class_evaluation()
        .unwrap()
        .name(source);
    assert!(
        output.jsx.contains(&format!(
            "style={{[hozoStyles.hozo0, ({name}[0]) && hozoStyles.hozo0_cond_"
        )),
        "{}",
        output.jsx
    );
    assert_eq!(output.jsx.matches("active").count(), 1);
}

#[test]
fn the_two_branches_of_a_ternary_get_two_style_keys() {
    // Both branches guard on the same span, `selected` and `!selected`.
    // Named by span alone they shared a key, and the object literal kept
    // the second: a selected chip drew the unselected style.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className={selected ? 'bg-red-500' : 'border'} />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    let keys: Vec<&str> = output
        .styles
        .lines()
        .filter_map(|line| line.trim().strip_suffix(": {"))
        .collect();
    assert_eq!(keys.len(), 2, "{}", output.styles);
    assert_ne!(keys[0], keys[1], "{}", output.styles);
    for key in &keys {
        assert!(
            output.jsx.contains(&format!("hozoStyles.{key}")),
            "{key}: {}",
            output.jsx
        );
    }
}

#[test]
fn hover_and_focus_still_do_not_merge_into_anything() {
    // No RN mechanism for either (see module docs) -- still computed,
    // still not merged, unlike Disabled/Expr which now are.
    let node = hozo_ir::Node {
        primitive: hozo_ir::Primitive::View,
        style: vec![
            hozo_ir::StyleDeclaration {
                source: Default::default(),
                property: hozo_ir::StyleProperty::Opacity(1.0),
                condition: hozo_ir::Condition::Always,
            },
            hozo_ir::StyleDeclaration {
                source: Default::default(),
                property: hozo_ir::StyleProperty::Opacity(0.5),
                condition: hozo_ir::Condition::Hover,
            },
        ],
        props: hozo_ir::PropSet::default(),
        children: Vec::new(),
        class_name_fallback: Vec::new(),
        carried_classes: Vec::new(),
        span: hozo_ir::SourceSpan { start: 0, end: 0 },
        opening_tag_span: hozo_ir::SourceSpan { start: 0, end: 0 },
        closing_tag_span: None,
    };
    let output = lower(&node, "", &Theme::default());
    assert!(output.jsx.contains("style={hozoStyles.hozo0}"));
    assert!(!output.styles.contains("hozo0_hover"), "{}", output.styles);
    assert!(!output.jsx.contains("hozo0_hover"));
}

#[test]
fn no_variant_is_dropped_without_saying_so() {
    let cases: &[(&str, hozo_ir::Severity)] = &[
        // Real on pointer/desktop targets, but a bare View has no
        // interaction wrapper to drive either state.
        ("hover:bg-blue-500", hozo_ir::Severity::Error),
        ("focus:p-4", hozo_ir::Severity::Error),
        // Undecidable position, so nothing can resolve it here.
        ("first:mt-0", hozo_ir::Severity::Error),
        // Nothing on a bare View drives these at all.
        ("disabled:p-4", hozo_ir::Severity::Error),
        ("pressed:p-4", hozo_ir::Severity::Error),
        // A checkbox's DOM state, compiled for Web since #1752. Nothing on
        // Native can ask it; `aria-checked:` is the version that works.
        ("checked:p-4", hozo_ir::Severity::Error),
        ("group-checked:p-4", hozo_ir::Severity::Error),
        ("indeterminate:p-4", hozo_ir::Severity::Error),
        ("default:p-4", hozo_ir::Severity::Error),
        // Compiled for Web since #1777. React Native has no pointer
        // query, no `inert`, no selector for an unmarked ancestor and no
        // `<details>`.
        ("pointer-coarse:p-4", hozo_ir::Severity::Error),
        ("any-pointer-fine:p-4", hozo_ir::Severity::Error),
        ("inert:p-4", hozo_ir::Severity::Error),
        ("group-inert:p-4", hozo_ir::Severity::Error),
        ("in-focus:p-4", hozo_ir::Severity::Error),
        ("details-content:p-4", hozo_ir::Severity::Error),
    ];

    for (candidate, severity) in cases {
        let source = format!(
            "import {{ View }} from '@hozo/core'\nconst el = <View className=\"{candidate}\" />\n"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());

        let reported: Vec<_> = output
            .diagnostics
            .iter()
            .filter(|d| d.code == hozo_ir::DiagnosticCode::NotWiredOnNative)
            .collect();
        assert_eq!(reported.len(), 1, "{candidate}: {:?}", output.diagnostics);
        assert_eq!(reported[0].severity, *severity, "{candidate}");
    }
}

#[test]
fn ambient_conditions_compile_to_a_hook_the_caller_must_splice() {
    // `dark:` and the breakpoints are the same value app-wide at any
    // moment, so `@hozo/engine` keeps one subscription for the whole
    // app; the hook exists only to re-render *this* component when it
    // changes. The declaration is returned rather than inlined into
    // the JSX -- a hook inside `style={[a, useHozoDark() && b]}`
    // breaks the rules of hooks as soon as the element sits behind a
    // conditional.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="p-4 dark:bg-black md:flex-row" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert_eq!(
        output.prelude,
        vec![
            "const __hozoDark = useHozoDark()",
            "const __hozoBp_md = useHozoBreakpoint('md')",
        ]
    );
    assert_eq!(
        output.runtime_imports,
        vec!["useHozoDark", "useHozoBreakpoint"]
    );
    assert!(
        output.jsx.contains("__hozoDark && hozoStyles.hozo0_dark"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("__hozoBp_md && hozoStyles.hozo0_md"),
        "{}",
        output.jsx
    );
}

#[test]
fn supported_stacked_variants_and_their_guards_together() {
    let source = r#"
            import { View, Pressable } from '@hozo/core'
            const el = (
              <View className="md:dark:p-4">
                <Pressable className="disabled:pressed:opacity-50" disabled={isOff}
                  accessibilityRole="button">Save</Pressable>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output
            .jsx
            .contains("__hozoBp_md && __hozoDark && hozoStyles.hozo0_md_dark"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("(isOff) && pressed && hozoStyles.hozo1_disabled_pressed"),
        "{}",
        output.jsx
    );
    assert_eq!(
        output.prelude,
        vec![
            "const __hozoBp_md = useHozoBreakpoint('md')",
            "const __hozoDark = useHozoDark()",
        ]
    );
}

#[test]
fn pressable_hover_and_focus_use_the_interaction_wrapper() {
    let source = r#"
            import { Pressable } from '@hozo/core'
            const el = (
              <Pressable className="hover:bg-blue-500 focus:p-4 pressed:opacity-50"
                onHoverIn={noticeHover} onFocus={noticeFocus}
                accessibilityRole="button">Save</Pressable>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.starts_with("<HozoPressable"), "{}", output.jsx);
    assert!(!output.jsx.contains("hozoFocusVisible"), "{}", output.jsx);
    assert!(
        output.jsx.contains("({ pressed, hovered, focused }) =>"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("hovered && hozoStyles.hozo0_hover"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("focused && hozoStyles.hozo0_focus"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("pressed && hozoStyles.hozo0_pressed"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("onHoverIn={noticeHover}"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("onFocus={noticeFocus}"),
        "{}",
        output.jsx
    );
    assert!(output.runtime_imports.contains(&"HozoPressable"));
}

#[test]
fn focus_visible_uses_pressable_input_modality_state() {
    let source = r#"
            import { Pressable } from '@hozo/core'
            function Save() {
              return <Pressable className="opacity-100 focus-visible:opacity-50 md:focus-visible:p-4"
                accessibilityRole="button">Save</Pressable>
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.starts_with("<HozoPressable"), "{}", output.jsx);
    assert!(output.jsx.contains("hozoFocusVisible"), "{}", output.jsx);
    assert!(
        output
            .jsx
            .contains("{ pressed, hovered, focused, focusVisible }"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("focusVisible && hozoStyles.hozo0_focusvisible"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("__hozoBp_md && focusVisible &&"),
        "{}",
        output.jsx
    );
}

#[test]
fn hover_composes_with_an_ambient_guard_on_pressable() {
    let source = r#"
            import { Button } from '@hozo/core'
            const el = <Button className="md:hover:bg-blue-500">Save</Button>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.starts_with("<HozoPressable"), "{}", output.jsx);
    assert!(
        output
            .jsx
            .contains("__hozoBp_md && hovered && hozoStyles.hozo0_md_hover"),
        "{}",
        output.jsx
    );
}

#[test]
fn stacked_structural_variants_are_resolved_before_runtime_guards() {
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View>
                <Text className="first:md:mt-0">a</Text>
                <Text className="first:md:mt-0">b</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output
            .jsx
            .contains("__hozoBp_md && hozoStyles.hozo1_first_md"),
        "{}",
        output.jsx
    );
    assert!(
        !output.jsx.contains("hozoStyles.hozo2_first_md"),
        "{}",
        output.jsx
    );
}

#[test]
fn one_hook_declaration_however_many_elements_guard_on_it() {
    // Two calls would redeclare the binding and change the hook order
    // between renders.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="dark:bg-black">
                <Text className="dark:text-white">a</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert_eq!(output.prelude, vec!["const __hozoDark = useHozoDark()"]);
}

#[test]
fn a_conditional_style_outranks_the_base_whatever_order_it_was_written_in() {
    // Web settles this by specificity: `.hozo-0:disabled` (0,2,0)
    // beats `.hozo-0` (0,1,0) regardless of which rule comes first. A
    // React Native style array only resolves last-wins, so position has
    // to stand in for specificity -- otherwise `disabled:p-8 p-4`
    // renders p-8 on Web and p-4 on device.
    let source = r#"
            import { Pressable } from '@hozo/core'
            const el = (
              <Pressable className="disabled:p-8 p-4" disabled={off}
                accessibilityRole="button">x</Pressable>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    let base = output.jsx.find("hozoStyles.hozo0,").expect("base style");
    let conditional = output
        .jsx
        .find("hozoStyles.hozo0_disabled")
        .expect("conditional style");
    assert!(base < conditional, "{}", output.jsx);
}

#[test]
fn first_child_is_decided_at_compile_time() {
    // Web asks `:first-child` at match time; here the compiler is
    // looking straight at the JSX tree and already knows. Both answers
    // are exact, so neither reports anything.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View>
                <Text className="first:mt-0">a</Text>
                <Text className="first:mt-0">b</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    // The first child gets it applied unconditionally...
    assert!(
        output.jsx.contains("hozoStyles.hozo1_first"),
        "{}",
        output.jsx
    );
    // ...and the second doesn't get one at all, which is exactly what
    // `:first-child` would do.
    assert!(
        !output.jsx.contains("hozoStyles.hozo2_first"),
        "{}",
        output.jsx
    );
}

/// Compiles one tree and returns its JSX.
fn native_jsx(source: &str) -> LowerOutput {
    let parsed = hozo_parser::parse_tsx(source);
    lower(&parsed.roots[0].node, source, &Theme::default())
}

#[test]
fn a_style_for_the_children_is_handed_to_each_of_them() {
    // React Native has no selector, so the parent cannot say
    // "my children". The compiler is looking at those children, which
    // is what makes this answerable at all -- the same trade `first:`
    // and `odd:` already make.
    let output = native_jsx(
        r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="*:mt-2">
                <Text>a</Text>
                <Text>b</Text>
              </View>
            )
            "#,
    );
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    // On the children, and not on the parent.
    assert!(output.jsx.contains("hozo1"), "{}", output.jsx);
    assert!(output.jsx.contains("hozo2"), "{}", output.jsx);
    assert!(output.styles.contains("marginTop: 8"), "{}", output.styles);
}

#[test]
fn a_direct_child_style_stops_at_the_children_and_a_descendant_one_does_not() {
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="CLASS">
                <View>
                  <Text>deep</Text>
                </View>
              </View>
            )
            "#;
    // `*:` reaches the inner View and stops.
    let direct = native_jsx(&source.replace("CLASS", "*:mt-2"));
    assert_eq!(
        direct.styles.matches("marginTop: 8").count(),
        1,
        "{}",
        direct.styles
    );
    // `**:` reaches the inner View *and* the Text below it.
    let all = native_jsx(&source.replace("CLASS", "**:mt-2"));
    assert_eq!(
        all.styles.matches("marginTop: 8").count(),
        2,
        "{}",
        all.styles
    );
}

#[test]
fn which_element_the_condition_is_about_survives_the_handing_down() {
    // The half of this that a selector states and a style object
    // cannot. `md:*:` is answerable because a breakpoint is a hook
    // declared once for the component, so a child reads the same
    // binding. `hover:*:` is not: that is the parent's own state, and
    // handing it down would silently turn it into `*:hover:`, which is
    // a different rule.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = <View className="CLASS"><Text>a</Text></View>
            "#;
    let responsive = native_jsx(&source.replace("CLASS", "md:*:mt-2"));
    assert!(
        responsive.diagnostics.is_empty(),
        "{:?}",
        responsive.diagnostics
    );
    assert!(responsive.jsx.contains("__hozoBp_md"), "{}", responsive.jsx);

    let hovered = native_jsx(&source.replace("CLASS", "hover:*:mt-2"));
    assert_eq!(hovered.diagnostics.len(), 1, "{:?}", hovered.diagnostics);
    assert!(
        hovered.diagnostics[0]
            .message
            .contains("hand an element's own state down"),
        "{}",
        hovered.diagnostics[0].message,
    );

    // And the other order is the children's own state, which needs
    // nothing from the parent.
    let child_hover = native_jsx(&source.replace("CLASS", "*:hover:mt-2"));
    assert!(
        !child_hover
            .diagnostics
            .iter()
            .any(|d| d.message.contains("own state down")),
        "{:?}",
        child_hover.diagnostics,
    );
}

#[test]
fn parent_elemental_variants_before_subtree_lower_honestly_on_native() {
    // `rtl:*:` / `ltr:*:` read the component-wide direction hook.
    let rtl = native_jsx(
        r#"
        import { View } from '@hozo/core'
        export function C() { return <View className="rtl:*:p-4"><View>a</View></View> }
        "#,
    );
    assert!(rtl.diagnostics.is_empty(), "{:?}", rtl.diagnostics);
    assert!(rtl.jsx.contains("__hozoEnv_rtl"), "{}", rtl.jsx);

    // Interactive `hover:*:` / `hover:**:` / `not-hover:*:` on a Pressable
    // upgrades the parent to HozoPressable and its child Views to HozoInteractionView.
    let pressable = native_jsx(
        r#"
        import { Pressable, View } from '@hozo/core'
        export function C() {
            return <Pressable accessibilityRole="button" className="hover:*:p-4 not-hover:*:opacity-50 focus-visible:**:bg-blue-500"><View><View>a</View></View></Pressable>
        }
        "#,
    );
    assert!(
        pressable.diagnostics.is_empty(),
        "{:?}",
        pressable.diagnostics
    );
    assert!(
        pressable.jsx.contains("<HozoPressable "),
        "{}",
        pressable.jsx
    );
    assert!(
        pressable.jsx.contains("hozoFocusVisible"),
        "{}",
        pressable.jsx
    );
    assert!(
        pressable.jsx.contains("<HozoInteractionView "),
        "{}",
        pressable.jsx
    );
    assert!(pressable.jsx.contains("!(hovered)"), "{}", pressable.jsx);

    // Prop-driven `disabled:*:`, `aria-expanded:*:`, and `data-open:*:` evaluate on the parent.
    let props = native_jsx(
        r#"
        import { Button, View } from '@hozo/core'
        export function C({ off, open }) {
            return <Button disabled={off} accessibilityState={{ expanded: open }} className="disabled:*:opacity-50 aria-expanded:*:p-4"><View>a</View></Button>
        }
        "#,
    );
    assert!(props.diagnostics.is_empty(), "{:?}", props.diagnostics);
    assert!(props.jsx.contains("((off))"), "{}", props.jsx);
    assert!(props.jsx.contains("expanded"), "{}", props.jsx);

    let data_props = native_jsx(
        r#"
        import { View } from '@hozo/core'
        export function C({ open }) {
            return <View data-open={open ? '' : undefined} className="data-open:*:p-4"><View>a</View></View>
        }
        "#,
    );
    assert!(
        data_props
            .diagnostics
            .iter()
            .all(|d| d.severity != Severity::Error),
        "{:?}",
        data_props.diagnostics
    );
    assert!(
        data_props.jsx.contains("open ? '' : undefined"),
        "{}",
        data_props.jsx
    );

    // `focus-within:*:` and `has-hover:*:` wrap ONLY the parent in
    // HozoSubtreeScope + HozoSubtreeBoundary so children read the parent's
    // `__hozoSubtree` without creating a shadowing inner scope.
    let subtree = native_jsx(
        r#"
        import { View, Pressable } from '@hozo/core'
        export function C() {
            return <View className="focus-within:*:p-4 has-hover:*:bg-blue-500"><Pressable accessibilityRole="button">a</Pressable></View>
        }
        "#,
    );
    assert!(subtree.diagnostics.is_empty(), "{:?}", subtree.diagnostics);
    assert_eq!(
        subtree.jsx.matches("<HozoSubtreeScope>").count(),
        1,
        "{}",
        subtree.jsx
    );
    assert_eq!(
        subtree.jsx.matches("<HozoSubtreeBoundary ").count(),
        1,
        "{}",
        subtree.jsx
    );
    assert!(
        subtree.jsx.contains("__hozoSubtree.focused"),
        "{}",
        subtree.jsx
    );
    assert!(
        subtree.jsx.contains("__hozoSubtree.hovered"),
        "{}",
        subtree.jsx
    );

    // `peer-hover:*:` wraps the parent in HozoPeerQuery so children read `__hozoPeer[0]`,
    // and never wraps a leaf sibling with no child elements.
    let peer = native_jsx(
        r#"
        import { View, Pressable } from '@hozo/core'
        export function C() {
            return <View><Pressable className="peer" accessibilityRole="button">p</Pressable><View className="peer-hover:*:p-4"><View>a</View></View></View>
        }
        "#,
    );
    assert!(peer.diagnostics.is_empty(), "{:?}", peer.diagnostics);
    assert!(peer.jsx.contains("<HozoPeerScope>"), "{}", peer.jsx);
    assert_eq!(
        peer.jsx.matches("<HozoPeerQuery peerIds={[0]}>").count(),
        1,
        "{}",
        peer.jsx
    );
    assert!(peer.jsx.contains("__hozoPeer[0].hovered"), "{}", peer.jsx);

    let leaf_peer = native_jsx(
        r#"
        import { View, Pressable, Text } from '@hozo/core'
        export function C() {
            return <View><Pressable className="peer" accessibilityRole="button">p</Pressable><Text className="peer-hover:*:p-4">x</Text></View>
        }
        "#,
    );
    assert!(
        leaf_peer.diagnostics.is_empty(),
        "{:?}",
        leaf_peer.diagnostics
    );
    assert!(
        !leaf_peer.jsx.contains("HozoPeerScope") && !leaf_peer.jsx.contains("HozoPeerQuery"),
        "{}",
        leaf_peer.jsx
    );

    let leaf_group = native_jsx(
        r#"
        import { Pressable, Text } from '@hozo/core'
        export function C() {
            return <Pressable className="group" accessibilityRole="button"><Text className="group-hover:*:p-4">x</Text></Pressable>
        }
        "#,
    );
    assert!(
        leaf_group.diagnostics.is_empty(),
        "{:?}",
        leaf_group.diagnostics
    );
    assert!(
        !leaf_group.jsx.contains("HozoPressable"),
        "{}",
        leaf_group.jsx
    );

    // `empty:*:` can never match an element with children and remains refused.
    let empty = native_jsx(
        r#"
        import { View } from '@hozo/core'
        export function C() { return <View className="empty:*:p-4"><View>a</View></View> }
        "#,
    );
    assert_eq!(empty.diagnostics.len(), 1, "{:?}", empty.diagnostics);
    assert_eq!(empty.diagnostics[0].code, DiagnosticCode::NotWiredOnNative);
}

#[test]
fn subtree_forwarded_declarations_reach_peer_backdrop_field_transition_and_truncation_adapters() {
    // `*:peer-hover:` and `*:not-peer-hover:` publish peer state on `.peer`,
    // fold the unmatched peer selector on siblings before the first `.peer`,
    // and query `__hozoPeer[0]` on following siblings.
    let peer = native_jsx(
        r#"
        import { View, Pressable } from '@hozo/core'
        export function C() {
            return (
                <View className="*:peer-hover:p-4 *:not-peer-hover:m-2">
                    <Pressable className="peer" accessibilityRole="button">p</Pressable>
                    <View>a</View>
                </View>
            )
        }
        "#,
    );
    assert!(peer.diagnostics.is_empty(), "{:?}", peer.diagnostics);
    assert!(
        peer.jsx.contains("<HozoPeerScope>")
            && peer.jsx.contains("hozoPeerId={0}")
            && peer
                .jsx
                .contains("<HozoPeerQuery peerIds={[0]}>{(__hozoPeer) => (")
            && peer.jsx.contains("__hozoPeer[0].hovered && hozoStyles.")
            && peer.jsx.contains("!(__hozoPeer[0].hovered) && hozoStyles."),
        "{}",
        peer.jsx
    );

    // Without a `.peer` that has a following sibling, `*:peer-hover:` still refuses.
    for missing in [
        r#"<View className="*:peer-hover:p-4"><View>a</View><View>b</View></View>"#,
        r#"<View className="*:peer-hover:p-4"><View>a</View><Pressable className="peer" accessibilityRole="button">p</Pressable></View>"#,
    ] {
        let out = native_jsx(&format!(
            "import {{ View, Pressable }} from '@hozo/core'\nexport function C() {{ return {missing} }}"
        ));
        assert!(
            out.diagnostics
                .iter()
                .any(|d| d.code == DiagnosticCode::NotWiredOnNative),
            "{missing}: {:?}",
            out.diagnostics
        );
    }

    // `*:backdrop:` and `*:backdrop:backdrop-blur-*` reach Dialog children.
    let backdrop = native_jsx(
        r#"
        import { View, Dialog } from '@hozo/core'
        export function C({ open, onClose }) {
            return (
                <View className="*:backdrop:bg-black/50 *:backdrop:backdrop-blur-md">
                    <Dialog open={open} onClose={onClose} accessibilityLabel="Modal">x</Dialog>
                </View>
            )
        }
        "#,
    );
    assert!(
        backdrop.diagnostics.is_empty(),
        "{:?}",
        backdrop.diagnostics
    );
    assert!(
        backdrop.jsx.contains("hozoBackdropStyle={[hozoStyles.")
            && backdrop.jsx.contains("hozoBackdropBlur={12}"),
        "{}",
        backdrop.jsx
    );

    // `*:placeholder:text-*`, `*:selection:bg-*`, `*:caret-*`, and focus-stacked
    // field colours reach TextInput children without firing parent refusals.
    let fields = native_jsx(
        r#"
        import { View, TextInput } from '@hozo/core'
        export function C() {
            return (
                <View className="*:placeholder:text-red-500 *:selection:bg-blue-500 *:caret-green-500 *:focus:placeholder:text-blue-500">
                    <TextInput accessibilityLabel="Email" />
                </View>
            )
        }
        "#,
    );
    assert!(fields.diagnostics.is_empty(), "{:?}", fields.diagnostics);
    assert!(
        fields
            .jsx
            .contains("hozoFieldColors={({ focused }) => ({ placeholderTextColor:")
            && fields.jsx.contains("selectionColor=")
            && fields.jsx.contains("cursorColor="),
        "{}",
        fields.jsx
    );

    // `*:starting:` reaches a transitioning child View.
    let starting = native_jsx(
        r#"
        import { View } from '@hozo/core'
        export function C() {
            return (
                <View className="*:starting:bg-blue-500">
                    <View className="transition">a</View>
                </View>
            )
        }
        "#,
    );
    assert!(
        starting.diagnostics.is_empty(),
        "{:?}",
        starting.diagnostics
    );
    assert!(
        starting.jsx.contains("<HozoAnimated")
            && starting.jsx.contains("hozoStarting={hozoStyles."),
        "{}",
        starting.jsx
    );

    // `*:truncate` reaches a Text child without firing a View refusal on the parent.
    let truncate = native_jsx(
        r#"
        import { View, Text } from '@hozo/core'
        export function C() {
            return <View className="*:truncate"><Text>hello</Text></View>
        }
        "#,
    );
    assert!(
        truncate.diagnostics.is_empty(),
        "{:?}",
        truncate.diagnostics
    );
    assert!(
        truncate.jsx.contains("numberOfLines={1}"),
        "{}",
        truncate.jsx
    );

    // A leaf with no element children still reports Web-only properties inside `*:`.
    let leaf_web_only = native_jsx(
        r#"
        import { View } from '@hozo/core'
        export function C() {
            return <View className="*:backdrop-blur-md" />
        }
        "#,
    );
    assert!(
        leaf_web_only
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative),
        "{:?}",
        leaf_web_only.diagnostics
    );
}

#[test]
fn statically_false_structural_conditions_do_not_emit_unused_peer_or_pressable_wrappers() {
    // A following sibling can never be `:first-child` or `:only-child`, so
    // `first:peer-hover:` / `only:peer-hover:` fold away without upgrading
    // the `.peer` sibling or wrapping the parent in `HozoPeerScope`.
    for variant in ["first:peer-hover:p-4", "only:peer-hover:p-4"] {
        let out = native_jsx(&format!(
            r#"
            import {{ View, Pressable, Text }} from '@hozo/core'
            export function C() {{
                return (
                    <View>
                        <Pressable className="peer" accessibilityRole="button">p</Pressable>
                        <Text className="{variant}">x</Text>
                    </View>
                )
            }}
            "#
        ));
        assert!(
            out.diagnostics.is_empty(),
            "{variant}: {:?}",
            out.diagnostics
        );
        assert!(
            !out.jsx.contains("HozoPeerScope")
                && !out.jsx.contains("hozoPeerId")
                && !out.jsx.contains("HozoPressable"),
            "{variant}: {}",
            out.jsx
        );
    }

    // An only child is never `:nth-child(even)`, so `even:group-hover:` does
    // not upgrade the enclosing `.group` Pressable to `HozoPressable`.
    let dead_group = native_jsx(
        r#"
        import { Pressable, Text } from '@hozo/core'
        export function C() {
            return <Pressable className="group" accessibilityRole="button"><Text className="even:group-hover:p-4">only</Text></Pressable>
        }
        "#,
    );
    assert!(
        dead_group.diagnostics.is_empty(),
        "{:?}",
        dead_group.diagnostics
    );
    assert!(
        !dead_group.jsx.contains("HozoPressable") && !dead_group.jsx.contains("HozoText"),
        "{}",
        dead_group.jsx
    );

    // Self-interaction paired with a statically false structural condition
    // also skips the unused `HozoPressable` upgrade.
    let dead_self = native_jsx(
        r#"
        import { View, Pressable } from '@hozo/core'
        export function C() {
            return <View><Pressable className="even:hover:p-4" accessibilityRole="button">first</Pressable></View>
        }
        "#,
    );
    assert!(
        dead_self.diagnostics.is_empty(),
        "{:?}",
        dead_self.diagnostics
    );
    assert!(
        !dead_self.jsx.contains("HozoPressable"),
        "{}",
        dead_self.jsx
    );

    // Live structural combinations (`not-first:peer-hover:`, `first:group-hover:`)
    // still emit their runtime wrappers.
    let live_peer = native_jsx(
        r#"
        import { View, Pressable, Text } from '@hozo/core'
        export function C() {
            return (
                <View>
                    <Pressable className="peer" accessibilityRole="button">p</Pressable>
                    <Text className="not-first:peer-hover:p-4">x</Text>
                </View>
            )
        }
        "#,
    );
    assert!(
        live_peer.diagnostics.is_empty(),
        "{:?}",
        live_peer.diagnostics
    );
    assert!(
        live_peer.jsx.contains("HozoPeerScope")
            && live_peer.jsx.contains("hozoPeerId={0}")
            && live_peer.jsx.contains("HozoPeerQuery"),
        "{}",
        live_peer.jsx
    );
}

#[test]
fn a_child_the_compiler_cannot_read_is_named_rather_than_skipped() {
    // "Every child" reaching some of them is the divergence worth a
    // build message: the selector reaches all of them on Web.
    let output = native_jsx(
        r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="*:mt-2">
                <Text>a</Text>
                {items.map((i) => <Text key={i}>x</Text>)}
              </View>
            )
            "#,
    );
    assert!(
        output
            .diagnostics
            .iter()
            .any(|d| d.message.contains("doesn't read")),
        "{:?}",
        output.diagnostics,
    );
}

#[test]
fn the_elements_own_style_wins_over_what_it_was_handed() {
    // Last-wins, which is where CSS specificity lands too.
    let output = native_jsx(
        r#"
            import { View, Text } from '@hozo/core'
            const el = <View className="*:mt-2"><Text className="mt-8">a</Text></View>
            "#,
    );
    assert!(output.styles.contains("marginTop: 32"), "{}", output.styles);
    assert!(!output.styles.contains("marginTop: 8"), "{}", output.styles);
}

#[test]
fn declaring_a_container_preserves_the_selected_native_host() {
    for (primitive, props, classes, host) in [
        ("Button", "onPress={save}", "@container", "Pressable"),
        (
            "Pressable",
            "onPress={save}",
            "@container hover:opacity-50",
            "HozoPressable",
        ),
        ("Button", "href=\"/docs\"", "@container", "HozoLink"),
        ("Text", "", "@container", "Text"),
        ("TextInput", "value={value}", "@container", "TextInput"),
        ("Image", "source={image}", "@container", "Image"),
        (
            "ScrollView",
            "onScroll={scroll}",
            "@container",
            "ScrollView",
        ),
        (
            "FlatList",
            "data={items} renderItem={renderItem}",
            "@container",
            "HozoFlatList",
        ),
        (
            "View",
            "",
            "@container opacity-100 transition-opacity dark:opacity-50",
            "HozoAnimated",
        ),
        ("View", "", "@container animate-pulse", "Animated.View"),
    ] {
        let source = format!(
            "import {{ {primitive} }} from '@hozo/core'; const el = <{primitive} {props} className=\"{classes}\" />;"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let out = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(
            !out.diagnostics
                .iter()
                .any(|diagnostic| diagnostic.severity == Severity::Error),
            "{primitive}: {:?}",
            out.diagnostics
        );
        assert!(
            out.jsx
                .contains(&format!("hozoContainerComponent={{{host}}}")),
            "{primitive}: {}",
            out.jsx
        );
        assert!(out.runtime_imports.contains(&"HozoContainer"));
        assert!(!out.styles.contains("containerType"));
        if !props.is_empty() {
            assert!(out.jsx.contains(props), "{}", out.jsx);
        }
    }
}

#[test]
fn a_container_cannot_invent_a_box_or_hide_compound_part_identity() {
    for (primitive, host) in [
        ("Modal", "Modal"),
        ("Dialog", "HozoDialog"),
        ("Summary", "HozoSummary"),
        ("Svg.Path", "Path"),
    ] {
        let source = format!(
            "import {{ Modal, Dialog, Summary, Svg }} from '@hozo/core'; const el = <{primitive} className=\"@container\" />;"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let out = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(
            out.diagnostics.iter().any(|diagnostic| diagnostic.code
                == DiagnosticCode::NotWiredOnNative
                && diagnostic.message.contains("single layout-reporting host")),
            "{primitive}: {:?}",
            out.diagnostics
        );
        assert!(out.jsx.starts_with(&format!("<{host}")), "{}", out.jsx);
        assert!(!out.runtime_imports.contains(&"HozoContainer"));
    }
}

#[test]
fn a_container_measures_itself_and_its_subtree_reads_the_width() {
    // The one width the runtime cannot already know. A window has one
    // and `useHozoViewport` reports it; a container's is whatever
    // layout gave that element, so the element has to say.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="@container">
                <Text className="@sm:mt-0">a</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.starts_with("<HozoContainer"), "{}", output.jsx);
    // A render prop, because the querying element is in the same
    // component as the container and a hook there would read the
    // context from outside the provider.
    assert!(
        output.jsx.contains("<HozoContainerQuery>{(__hozoCq) =>"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains(r#"__hozoCq[""] >= 384"#),
        "{}",
        output.jsx
    );
}

#[test]
fn no_container_in_scope_matches_nothing_in_either_direction() {
    // CSS says a query with no container matches nothing at all, so
    // the guard tests for a width before comparing one -- otherwise
    // `@max-md:` would fire on every element that has no container,
    // which is the majority of them.
    let source = r#"
            import { Text } from '@hozo/core'
            const el = <Text className="@max-md:mt-0">a</Text>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.contains(r#"__hozoCq[""] !== undefined"#),
        "{}",
        output.jsx
    );
}

#[test]
fn a_named_container_answers_under_its_name_and_the_nearest_one() {
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View className="@container/main">
                <Text className="@sm/main:mt-0">a</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.jsx.contains(r#"hozoContainerName="main""#),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains(r#"__hozoCq["main"]"#), "{}", output.jsx);
}

#[test]
fn declaring_a_container_is_not_a_style_react_native_is_asked_to_hold() {
    // `container-type` is consumed by the component, not emitted --
    // and not refused either, which it was until the component
    // existed.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="@container">a</View>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        !output.styles.contains("containerType"),
        "{}",
        output.styles
    );
    // `@container-normal` declares nothing, so it stays a View.
    let normal = r#"
            import { View } from '@hozo/core'
            const el = <View className="@container-normal">a</View>
            "#;
    let parsed = hozo_parser::parse_tsx(normal);
    let output = lower(&parsed.roots[0].node, normal, &Theme::default());
    assert!(output.jsx.starts_with("<View"), "{}", output.jsx);
}

#[test]
fn an_arbitrary_width_gets_its_own_hook_and_max_reuses_it() {
    // The buckets are the five named breakpoints and this is not one
    // of them, so it needs a threshold of its own. `max-` is the same
    // question from the other side, so it is that hook negated rather
    // than a second one.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="min-[500px]:p-4 max-md:m-2">x</View>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output
        .prelude
        .iter()
        .any(|line| line.contains("useHozoWidthAtLeast(500)")));
    assert!(output
        .prelude
        .iter()
        .any(|line| line.contains("useHozoWidthAtLeast(768)")));
    assert!(output.jsx.contains("__hozoWidth_500 &&"), "{}", output.jsx);
    assert!(output.jsx.contains("!__hozoWidth_768 &&"), "{}", output.jsx);
}

#[test]
fn a_moved_breakpoint_is_asked_for_by_its_width() {
    // The runtime's buckets hold the default widths, so `md:` cannot use
    // its bucket here -- and `max-md:` is the same threshold negated.
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View className="md:p-4 max-md:m-2 lg:p-8" />
        "#;
    let parsed = hozo_parser::parse_tsx(source);
    let theme =
        Theme::default().with_breakpoints(std::collections::HashMap::from([("md".into(), 600.0)]));
    let output = lower(&parsed.roots[0].node, source, &theme);
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert_eq!(
        output.prelude,
        [
            "const __hozoWidth_600 = useHozoWidthAtLeast(600)",
            "const __hozoBp_lg = useHozoBreakpoint('lg')",
        ]
    );
    assert!(output.jsx.contains("[__hozoWidth_600 &&"), "{}", output.jsx);
    assert!(output.jsx.contains("!__hozoWidth_600 &&"), "{}", output.jsx);
}

#[test]
fn a_breakpoint_the_project_adds_is_compiled() {
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View className="3xl:p-4 max-3xl:p-2 max-w-screen-3xl tablet:p-4 md:my-card" />
        "#;
    let theme = Theme::default().with_breakpoints(std::collections::HashMap::from([
        ("md".into(), 600.0),
        ("3xl".into(), 1920.0),
    ]));
    let _widths = hozo_parser::enter_project_widths(&theme);
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &theme);
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("__hozoWidth_1920 &&"), "{}", output.jsx);
    assert!(
        output.jsx.contains("!__hozoWidth_1920 &&"),
        "{}",
        output.jsx
    );
    assert!(
        output.styles.contains("maxWidth: 1920,"),
        "{}",
        output.styles
    );
}

#[test]
fn a_moved_container_size_is_compared_by_its_width() {
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View className="@container"><View className="max-w-md @md:p-4 @max-md:p-2" /></View>
        "#;
    let parsed = hozo_parser::parse_tsx(source);
    let theme =
        Theme::default().with_containers(std::collections::HashMap::from([("md".into(), 160.0)]));
    let output = lower(&parsed.roots[0].node, source, &theme);
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.styles.contains("maxWidth: 160,"),
        "{}",
        output.styles
    );
    assert!(output.jsx.contains(">= 160"), "{}", output.jsx);
    assert!(output.jsx.contains("< 160"), "{}", output.jsx);
}

#[test]
fn a_container_size_the_project_adds_is_compiled() {
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View className="@container/main"><View className="max-w-page @max-page/main:p-4 my-page" /></View>
        "#;
    let theme =
        Theme::default().with_containers(std::collections::HashMap::from([("page".into(), 720.0)]));
    let _widths = hozo_parser::enter_project_widths(&theme);
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &theme);
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.styles.contains("maxWidth: 720,"),
        "{}",
        output.styles
    );
    assert!(output.jsx.contains("< 720"), "{}", output.jsx);
}

#[test]
fn a_container_size_in_characters_is_estimated_and_never_compared() {
    // As a width it is 60 characters of 14px text. As a query's threshold
    // it has no font to be measured in. Neither is Tailwind's 448px, which
    // the project replaced.
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View className="@container"><View className="max-w-md @md:p-4" /></View>
        "#;
    let theme = Theme::default().with_written_widths(
        Default::default(),
        std::collections::HashMap::from([("md".into(), "60ch".into())]),
    );
    let _widths = hozo_parser::enter_project_widths(&theme);
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &theme);
    assert!(
        output.styles.contains("maxWidth: 420,"),
        "{}",
        output.styles
    );
    let said = &output.diagnostics;
    assert_eq!(said.len(), 2, "{said:?}");
    assert!(
        said.iter()
            .any(|d| d.code == DiagnosticCode::CharacterWidthEstimated)
            && said
                .iter()
                .any(|d| d.message.contains("`60ch` is not a supported")),
        "{said:?}"
    );
    assert!(!output.styles.contains("448") && !output.jsx.contains("448"));
}

#[test]
fn a_grid_picks_its_columns_by_the_projects_widths() {
    // `md` above `lg`: the wider one has to be asked first whatever the
    // names suggest.
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
        "#;
    let parsed = hozo_parser::parse_tsx(source);
    let theme =
        Theme::default().with_breakpoints(std::collections::HashMap::from([("md".into(), 1200.0)]));
    let jsx = lower(&parsed.roots[0].node, source, &theme).jsx;
    let (md, lg) = (jsx.find("__hozoWidth_1200 ?"), jsx.find("__hozoBp_lg ?"));
    assert!(md.is_some() && lg.is_some() && md < lg, "{jsx}");
}

#[test]
fn equivalent_rem_and_px_widths_reuse_the_same_hook() {
    let source = r#"
        import { View } from '@hozo/core'
        const el = <View className="min-[25.03125rem]:p-4 max-[400.5px]:m-2" />
        "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert_eq!(
        output
            .prelude
            .iter()
            .filter(|line| line.contains("useHozoWidthAtLeast("))
            .count(),
        1,
        "{:?}",
        output.prelude
    );
    let threshold = width_threshold_px("400.5px").unwrap();
    let binding = format!("__hozoWidth_{}", threshold.binding_suffix());
    assert!(output
        .prelude
        .iter()
        .any(|line| line.contains("useHozoWidthAtLeast(400.5)")));
    assert!(
        output.jsx.contains(&format!("style={{[{binding} &&")),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains(&format!("!{binding} &&")),
        "{}",
        output.jsx
    );
}

#[test]
fn a_threshold_react_native_cannot_resolve_is_named() {
    // Other CSS units remain outside Native's width-threshold contract.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="min-[40em]:p-4">x</View>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert_eq!(output.diagnostics.len(), 1, "{:?}", output.diagnostics);
    assert!(
        output.diagnostics[0].message.contains("40em"),
        "{}",
        output.diagnostics[0].message
    );
}

#[test]
fn read_only_is_the_one_form_state_native_can_answer() {
    // React Native has the state -- under two names -- as a prop the
    // compiler is looking at, so `read-only:` resolves the same way
    // `disabled:` does rather than being reported.
    let cases = [
        (
            r#"<TextInput accessibilityLabel="N" readOnly className="read-only:p-4" />"#,
            "true",
        ),
        (
            r#"<TextInput accessibilityLabel="N" editable={canEdit} className="read-only:p-4" />"#,
            "false",
        ),
    ];
    for (element, kind) in cases {
        let source = format!(
            "import {{ TextInput }} from '@hozo/core'
const el = {element}
"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
        assert!(output.jsx.contains("hozo0_readonly"), "{}", output.jsx);
        if kind == "true" {
            // Known at build time, so it decides the style instead of
            // guarding it -- no `true &&` in the output.
            assert!(!output.jsx.contains("true &&"), "{}", output.jsx);
        } else {
            assert!(output.jsx.contains("(canEdit) === false"), "{}", output.jsx);
        }
    }
}

#[test]
fn the_rest_of_the_form_states_are_named_absent() {
    // Constraint validation is a DOM feature. React Native has no
    // `required`, no `pattern`, and nothing for `:invalid` to be true
    // of -- so this is a refusal with a reason, not an unbuilt gap.
    // `placeholder-shown:` is not one of them: it is read from the field's
    // own `placeholder` and `value` (see below).
    for class_name in ["invalid:p-4", "required:p-4"] {
        let source = format!(
            "import {{ TextInput }} from '@hozo/core'
                 const el = <TextInput accessibilityLabel=\"N\" className=\"{class_name}\" />
"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert_eq!(
            output.diagnostics.len(),
            1,
            "{class_name}: {:?}",
            output.diagnostics
        );
    }
}

#[test]
fn placeholder_shown_is_read_from_the_placeholder_and_the_value() {
    // (props, the guard the style is under; "" when known to apply, None
    // when known not to.)
    for (props, guard) in [
        (
            r#"placeholder="Email" value={text}"#,
            Some("(((text) ?? '') === '')"),
        ),
        (
            r#"placeholder={hint} value={text}"#,
            Some("(!!(hint) && ((text) ?? '') === '')"),
        ),
        (r#"placeholder={hint} value="""#, Some("(!!(hint))")),
        (r#"placeholder="Email" value="""#, Some("")),
        // Nothing to show, or text in the way: never shown, on either
        // platform.
        (r#"value={text}"#, None),
        (r#"placeholder="" value={text}"#, None),
        (r#"placeholder="Email" value="typed""#, None),
    ] {
        let source = format!("import {{ TextInput }} from '@hozo/core'; export function C({{text, hint}}) {{ return <TextInput accessibilityLabel=\"Field\" {props} className=\"placeholder-shown:p-4 not-placeholder-shown:m-2\" /> }}");
        let parsed = hozo_parser::parse_tsx(&source);
        let out = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(out.diagnostics.is_empty(), "{props}: {:?}", out.diagnostics);
        match guard {
            Some("") => {
                assert!(
                    out.jsx.contains("hozoStyles.hozo0_placeholdershown"),
                    "{props}: {}",
                    out.jsx
                );
                assert!(
                    !out.jsx.contains("hozoStyles.hozo0_notplaceholdershown"),
                    "{props}: {}",
                    out.jsx
                );
            }
            Some(guard) => {
                assert!(
                    out.jsx
                        .contains(&format!("{guard} && hozoStyles.hozo0_placeholdershown")),
                    "{props}: {}",
                    out.jsx
                );
                assert!(
                    out.jsx.contains(&format!(
                        "!({guard}) && hozoStyles.hozo0_notplaceholdershown"
                    )),
                    "{props}: {}",
                    out.jsx
                );
            }
            None => {
                assert!(
                    !out.jsx.contains("hozoStyles.hozo0_placeholdershown"),
                    "{props}: {}",
                    out.jsx
                );
                assert!(
                    out.jsx.contains("hozoStyles.hozo0_notplaceholdershown"),
                    "{props}: {}",
                    out.jsx
                );
            }
        }
    }
}

#[test]
fn placeholder_shown_without_a_value_or_off_a_field_is_refused() {
    // An uncontrolled field keeps its text inside the native view, so
    // there is nothing to read; negating that must not make it true.
    for (element, class_name) in [
        (
            r#"<TextInput accessibilityLabel="F" placeholder="Email" className="{c}" />"#,
            "placeholder-shown:p-4",
        ),
        (
            r#"<TextInput accessibilityLabel="F" placeholder="Email" defaultValue="a" className="{c}" />"#,
            "not-placeholder-shown:p-4",
        ),
        (
            r#"<TextInput accessibilityLabel="F" placeholder="Email" className="{c}" />"#,
            "md:placeholder-shown:p-4",
        ),
        (r#"<View className="{c}" />"#, "placeholder-shown:p-4"),
    ] {
        let element = element.replace("{c}", class_name);
        let source = format!("import {{ TextInput, View }} from '@hozo/core'; export function C() {{ return {element} }}");
        let parsed = hozo_parser::parse_tsx(&source);
        let out = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(
            out.diagnostics
                .iter()
                .any(|d| d.code == DiagnosticCode::NotWiredOnNative
                    && d.severity == Severity::Error
                    && d.message.contains("placeholder-shown")),
            "{element}: {:?}",
            out.diagnostics
        );
        assert!(
            !out.jsx.contains("placeholdershown"),
            "{element}: {}",
            out.jsx
        );
    }
}

fn compile_read_only_input(props: &str, class_name: &str) -> LowerOutput {
    let source = format!("import {{ TextInput }} from '@hozo/core'; export function C({{locked, canEdit, ready}}) {{ return <TextInput accessibilityLabel=\"Field\" {props} className=\"{class_name}\" /> }}");
    let parsed = hozo_parser::parse_tsx(&source);
    lower(&parsed.roots[0].node, &source, &Theme::default())
}

#[test]
fn read_only_and_its_complement_share_static_answers_in_stacks() {
    for (props, read_only) in [
        ("readOnly", true),
        ("readOnly={false}", false),
        ("editable={false}", true),
        ("editable", false),
        ("readOnly={false} editable={false}", false),
        ("readOnly editable", true),
    ] {
        let out = compile_read_only_input(
            props,
            "opacity-100 read-only:p-4 not-read-only:m-2 md:read-only:p-8 md:not-read-only:m-4",
        );
        assert!(out.diagnostics.is_empty(), "{props}: {:?}", out.diagnostics);
        for prefix in ["", "md_"] {
            assert_eq!(
                out.jsx
                    .contains(&format!("hozoStyles.hozo0_{prefix}readonly")),
                read_only,
                "{props}: {}",
                out.jsx
            );
            assert_eq!(
                out.jsx
                    .contains(&format!("hozoStyles.hozo0_{prefix}notreadonly")),
                !read_only,
                "{props}: {}",
                out.jsx
            );
        }
        assert!(
            !out.jsx.contains("true &&") && !out.jsx.contains("false &&"),
            "{}",
            out.jsx
        );
    }
}

#[test]
fn read_only_guards_group_expressions_and_keep_the_existing_driver_precedence() {
    for (props, driver) in [
        ("readOnly={locked}", "(locked)"),
        ("editable={canEdit}", "((canEdit) === false)"),
        (
            "readOnly={locked} editable={canEdit}",
            "((locked) !== undefined ? (locked) : (canEdit) === false)",
        ),
        ("readOnly={locked || ready}", "(locked || ready)"),
        (
            "readOnly={ready ? locked : canEdit}",
            "(ready ? locked : canEdit)",
        ),
    ] {
        let out = compile_read_only_input(props, "opacity-100 read-only:p-4 not-read-only:m-2");
        assert!(out.diagnostics.is_empty(), "{props}: {:?}", out.diagnostics);
        assert!(
            out.jsx
                .contains(&format!("{driver} && hozoStyles.hozo0_readonly")),
            "{}",
            out.jsx
        );
        assert!(
            out.jsx
                .contains(&format!("!({driver}) && hozoStyles.hozo0_notreadonly")),
            "{}",
            out.jsx
        );
        assert!(
            out.prelude.is_empty() && out.runtime_imports.is_empty(),
            "{:?}",
            out.runtime_imports
        );
        let stacked = compile_read_only_input(props, "md:read-only:p-4 md:not-read-only:m-2");
        assert!(stacked.diagnostics.is_empty(), "{:?}", stacked.diagnostics);
        assert!(
            stacked.jsx.contains(&format!("__hozoBp_md && {driver} &&")),
            "{}",
            stacked.jsx
        );
        assert!(
            stacked
                .jsx
                .contains(&format!("__hozoBp_md && !({driver}) &&")),
            "{}",
            stacked.jsx
        );
        assert_eq!(
            stacked
                .prelude
                .iter()
                .filter(|line| line.contains("useHozoBreakpoint"))
                .count(),
            1
        );
    }
}

#[test]
fn missing_read_only_drivers_and_other_form_states_remain_refused_when_negated() {
    for variant in [
        "read-only",
        "not-read-only",
        "md:read-only",
        "md:not-read-only",
        "not-not-read-only",
    ] {
        let out = compile_read_only_input("", &format!("opacity-100 {variant}:p-4"));
        assert!(
            out.diagnostics.iter().any(
                |d| d.code == DiagnosticCode::NotWiredOnNative && d.severity == Severity::Error
            ),
            "{variant}: {:?}",
            out.diagnostics
        );
        assert!(
            !out.jsx.contains("_readonly") && !out.jsx.contains("_notreadonly"),
            "{}",
            out.jsx
        );
    }
    for variant in ["not-required", "not-invalid", "md:not-user-invalid"] {
        let out = compile_read_only_input("readOnly={locked}", &format!("{variant}:p-4"));
        assert!(
            out.diagnostics
                .iter()
                .any(|d| d.code == DiagnosticCode::NotWiredOnNative),
            "{variant}: {:?}",
            out.diagnostics
        );
        assert!(!out.jsx.contains("hozoStyles"), "{}", out.jsx);
    }
    let focused = compile_read_only_input("readOnly={locked}", "read-only:focus:p-4");
    assert!(focused.diagnostics.is_empty(), "{:?}", focused.diagnostics);
    assert!(
        focused.jsx.contains("HozoTextInput") && focused.jsx.contains("(locked) && focused &&"),
        "{}",
        focused.jsx
    );
}

#[test]
fn the_structural_family_is_decided_at_compile_time_too() {
    // Same trade `first:` already made, applied to the rest of the
    // family: React Native has no selector engine, but the compiler is
    // reading the tree and a sibling position is a fact about it.
    //
    // Striped rows are the reason this is worth having. `odd:bg-…` is
    // one class on Web and a manual index check in React Native.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View>
                <Text className="odd:mt-0">a</Text>
                <Text className="odd:mt-0">b</Text>
                <Text className="odd:mt-0">c</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("hozo1_odd"), "{}", output.jsx);
    assert!(!output.jsx.contains("hozo2_odd"), "{}", output.jsx);
    assert!(output.jsx.contains("hozo3_odd"), "{}", output.jsx);
}

#[test]
fn only_child_counts_the_siblings_rather_than_assuming_one() {
    // `:only-child` needs the total, which is a stricter question than
    // `first:` asks -- a `Verbatim` *after* this element changes the
    // answer without changing the position.
    let one = r#"
            import { View, Text } from '@hozo/core'
            const el = <View><Text className="only:mt-0">a</Text></View>
            "#;
    let two = r#"
            import { View, Text } from '@hozo/core'
            const el = <View><Text className="only:mt-0">a</Text><Text>b</Text></View>
            "#;
    for (source, applies) in [(one, true), (two, false)] {
        let parsed = hozo_parser::parse_tsx(source);
        let output = lower(&parsed.roots[0].node, source, &Theme::default());
        assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
        assert_eq!(output.jsx.contains("hozo1_only"), applies, "{}", output.jsx);
    }
}

#[test]
fn empty_asks_about_this_elements_own_children() {
    // The one in the family that isn't about siblings at all.
    let childless = r#"
            import { View } from '@hozo/core'
            const el = <View><View className="empty:mt-0" /></View>
            "#;
    let occupied = r#"
            import { View, Text } from '@hozo/core'
            const el = <View><View className="empty:mt-0"><Text>a</Text></View></View>
            "#;
    for (source, applies) in [(childless, true), (occupied, false)] {
        let parsed = hozo_parser::parse_tsx(source);
        let output = lower(&parsed.roots[0].node, source, &Theme::default());
        assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
        assert_eq!(
            output.jsx.contains("hozo1_empty"),
            applies,
            "{}",
            output.jsx
        );
    }
}

#[test]
fn of_type_is_named_absent_rather_than_answered_wrongly() {
    // React Native has no tags to count, and the tag this element
    // would have taken on Web is a lowering decision that was never
    // made here. Deciding it from the position would be a guess that
    // happens to be right whenever the siblings are homogeneous.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = <View><Text className="first-of-type:mt-0">a</Text></View>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert_eq!(output.diagnostics.len(), 1, "{:?}", output.diagnostics);
    assert!(
        output.diagnostics[0].message.contains("first-of-type"),
        "{}",
        output.diagnostics[0].message,
    );
}

#[test]
fn of_type_stays_refused_when_stacked_with_a_condition_native_supports() {
    // A supported condition around it does not make the tag count
    // answerable: the whole class is reported and the element never reads
    // its style, rather than applying it under the other condition alone.
    for class in [
        "md:first-of-type:mt-0",
        "first-of-type:md:mt-0",
        "dark:last-of-type:mt-0",
        "md:not-first-of-type:mt-0",
        "dark:nth-of-type-2:mt-0",
    ] {
        let source = format!(
            "import {{ View }} from '@hozo/core'
const el = <View><View className=\"{class}\">a</View><View>b</View></View>
"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert_eq!(
            output.diagnostics.len(),
            1,
            "{class}: {:?}",
            output.diagnostics
        );
        assert!(
            output.diagnostics[0]
                .message
                .contains("React Native has no tags"),
            "{class}: {}",
            output.diagnostics[0].message
        );
        // Nothing on the element reads a style or a guard for it.
        assert!(
            !output.jsx.contains("hozoStyles") && !output.jsx.contains("__hozo"),
            "{class}: {}",
            output.jsx
        );
    }
}

#[test]
fn of_type_is_refused_for_its_own_reason_where_the_position_is_known() {
    // Two plain Views, so `first:` here would resolve. The refusal used to
    // say the position could not be seen, which sent the author to
    // restructure a tree the compiler had already read.
    for class in [
        "first-of-type:p-4",
        "last-of-type:p-4",
        "only-of-type:p-4",
        "nth-of-type-2:p-4",
        "nth-last-of-type-2:p-4",
        "not-first-of-type:p-4",
    ] {
        let source = format!(
            "import {{ View }} from '@hozo/core'\nconst el = <View><View className=\"{class}\">a</View><View>b</View></View>\n"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert_eq!(
            output.diagnostics.len(),
            1,
            "{class}: {:?}",
            output.diagnostics
        );
        let message = &output.diagnostics[0].message;
        assert!(
            message.contains("React Native has no tags"),
            "{class}: {message}"
        );
        assert!(
            !message.contains("position among its siblings"),
            "{class}: {message}"
        );
    }
}

#[test]
fn first_child_is_refused_when_a_sibling_is_unmodeled() {
    // `<ProfilePicture/>` renders and occupies the first slot, but never
    // becomes a Node -- so the Text is index 0 in `children` and second
    // on screen. Deciding from that index would apply the style to the
    // wrong element, silently.
    let source = r#"
            import { View, Text } from '@hozo/core'
            const el = (
              <View>
                <ProfilePicture />
                <Text className="first:mt-0">b</Text>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    let reported: Vec<_> = output
        .diagnostics
        .iter()
        .filter(|d| d.code == hozo_ir::DiagnosticCode::NotWiredOnNative)
        .collect();
    assert_eq!(reported.len(), 1, "{:?}", output.diagnostics);
    assert!(
        reported[0].message.contains("position"),
        "{}",
        reported[0].message
    );
}

#[test]
fn first_child_is_refused_on_a_component_root() {
    // Where this element sits is its caller's decision, not something
    // visible from here.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="first:mt-0" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output
        .diagnostics
        .iter()
        .any(|d| d.code == hozo_ir::DiagnosticCode::NotWiredOnNative));
}

#[test]
fn a_wired_variant_reports_nothing() {
    // The two that do work must not have been swept up in the above.
    let source = r#"
            import { Pressable } from '@hozo/core'
            const el = (
              <Pressable className="pressed:p-4 disabled:opacity-50" disabled={isOff}
                accessibilityRole="button">x</Pressable>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(
        output.diagnostics.is_empty(),
        "{:?}",
        output
            .diagnostics
            .iter()
            .map(|d| &d.message)
            .collect::<Vec<_>>()
    );
    assert!(
        output.jsx.contains("pressed && hozoStyles."),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("(isOff) && hozoStyles."),
        "{}",
        output.jsx
    );
}

#[test]
fn viewport_sizes_become_an_inline_style_read_from_a_hook() {
    // Refused as "React Native has no viewport unit" until the refusal
    // audit pointed out that `height` is an ordinary style key there.
    // The obstacle was never the unit; it was that the value changes on
    // rotation, so it can't sit in a `StyleSheet.create` object that is
    // evaluated once.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="h-screen p-4" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert_eq!(
        output.prelude,
        vec!["const __hozoViewport = useHozoViewport()"]
    );
    assert_eq!(output.runtime_imports, vec!["useHozoViewport"]);
    // Two array elements, not one comma expression: the static entry
    // and the live one.
    assert!(
        output
            .jsx
            .contains("style={[hozoStyles.hozo0, { height: __hozoViewport.height }]}"),
        "{}",
        output.jsx
    );
    // ...and the size stays out of the StyleSheet, where it would be
    // frozen at whatever the window was on the first render.
    assert!(!output.styles.contains("height"), "{}", output.styles);
    assert!(!output.styles.contains(": ,"), "{}", output.styles);
}

#[test]
fn a_safe_area_inset_is_read_from_a_hook_like_a_viewport_size_is() {
    // The class is Tailwind's own -- `pt-[env(safe-area-inset-top)]` is
    // what its engine produces, and the Web backend emits exactly the CSS
    // Tailwind emits for it. Inventing a `pt-safe` would put a spelling in
    // Hozo's mouth that the conformance denominator has never heard of.
    //
    // React Native has no cascade to resolve `env()` in, but it does have
    // the number: it arrives through a hook rather than through a
    // stylesheet, which is the same shape `h-screen` above already has.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] px-4" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert_eq!(
        output.prelude,
        vec!["const __hozoSafeArea = useHozoSafeArea()"]
    );
    assert_eq!(output.runtime_imports, vec!["useHozoSafeArea"]);
    assert!(
        output.jsx.contains(
            "style={[hozoStyles.hozo0, { paddingTop: __hozoSafeArea.top, paddingBottom: __hozoSafeArea.bottom }]}"
        ),
        "{}",
        output.jsx
    );
    // The padding the build *can* resolve stays in the StyleSheet, where
    // it costs nothing per render.
    assert!(
        output.styles.contains("paddingStart: 16,"),
        "{}",
        output.styles
    );
    assert!(!output.styles.contains("paddingTop"), "{}", output.styles);
}

#[test]
fn the_env_functions_react_native_cannot_answer_are_still_refused() {
    // The rule is not "any `env()`". `safe-area-inset-*` is the one this
    // platform has a value for; a keyboard inset or a viewport-segment
    // query is a CSS environment variable with no React Native equivalent,
    // and lowering it to a zero would be the silent wrong answer this
    // refusal exists to prevent.
    //
    // And not any property either: `width: env(safe-area-inset-left)`
    // parses on Web and means nothing on a phone, so the property list is
    // padding, margin and the four insets.
    for class in [
        "pt-[env(keyboard-inset-height)]",
        "w-[env(safe-area-inset-left)]",
        "pt-[env(safe-area-inset-top,0px)]",
    ] {
        let source = format!(
            "import {{ View }} from '@hozo/core'\nconst el = <View className=\"{class}\" />"
        );
        let parsed = hozo_parser::parse_tsx(&source);
        let output = lower(&parsed.roots[0].node, &source, &Theme::default());
        assert!(
            !output.diagnostics.is_empty(),
            "{class} was accepted silently"
        );
        assert!(output.prelude.is_empty(), "{class}: {:?}", output.prelude);
    }
}

#[test]
fn spin_animation_uses_one_native_driver_hook() {
    let source = r#"
            import { View } from '@hozo/core'
            const el = (
              <View className="animate-spin">
                <View className="md:animate-spin" />
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert_eq!(
        output
            .prelude
            .iter()
            .filter(|line| line.contains("useHozoAnimation('spin')"))
            .count(),
        1
    );
    assert!(
        output.jsx.contains("style={__hozoAnim_spin}"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("__hozoBp_md && __hozoAnim_spin"),
        "{}",
        output.jsx
    );
    assert!(output.runtime_imports.contains(&"useHozoAnimation"));
}

#[test]
fn a_partial_viewport_size_multiplies_the_window() {
    let theme = Theme::default();
    assert_eq!(
        take_viewport_object(
            &mut vec![StyleProperty::Width(hozo_ir::Dimension::ViewportWidth(
                50.0
            ))],
            &[],
            &theme,
        ),
        Some("{ width: __hozoViewport.width * 0.5 }".to_string())
    );
    assert_eq!(
        take_viewport_object(
            &mut vec![StyleProperty::MaxHeight(
                hozo_ir::Dimension::ViewportHeight(100.0)
            )],
            &[],
            &theme,
        ),
        Some("{ maxHeight: __hozoViewport.height }".to_string())
    );
    assert_eq!(
        take_viewport_object(&mut vec![StyleProperty::Opacity(0.5)], &[], &theme),
        None
    );
}

#[test]
fn a_later_native_key_wins_even_when_one_write_is_inline() {
    use hozo_ir::{Dimension, Length};
    use StyleProperty::*;

    let theme = Theme::default();
    // inset-block expands to two keys. A later fixed top replaces only
    // that half; putting both viewport keys after the sheet would undo it.
    let mut props = vec![
        InsetBlock(Dimension::ViewportHeight(10.0)),
        InsetTop(Dimension::Length(Length::Px(16.0))),
    ];
    assert_eq!(
        take_viewport_object(&mut props, &[], &theme).as_deref(),
        Some("{ bottom: __hozoViewport.height * 0.1 }")
    );
    assert_eq!(props, vec![InsetTop(Dimension::Length(Length::Px(16.0)))]);

    let mut props = vec![
        InlineSize(Dimension::Length(Length::Px(20.0))),
        Width(Dimension::ViewportWidth(50.0)),
    ];
    assert_eq!(
        take_viewport_object(&mut props, &[], &theme).as_deref(),
        Some("{ width: __hozoViewport.width * 0.5 }")
    );
    let mut props = vec![
        Width(Dimension::ViewportWidth(50.0)),
        InlineSize(Dimension::Length(Length::Px(20.0))),
    ];
    assert_eq!(take_viewport_object(&mut props, &[], &theme), None);
}

#[test]
fn viewport_arithmetic_needs_an_operator_and_a_known_basis_for_each_term() {
    use crate::layout::viewport_calc;

    assert_eq!(
        viewport_calc("calc(5vh + 2rem)").as_deref(),
        Some("__hozoViewport.height * 0.05 + 32")
    );
    for invalid in [
        "calc(5vh +)",
        "calc(5vh 2rem)",
        "calc(5vh + - + 2rem)",
        "calc(5vh + 50%)",
        "calc(5vh - 2em)",
        "calc(2px + 1rem)",
    ] {
        assert_eq!(viewport_calc(invalid), None, "{invalid}");
    }
}

#[test]
fn a_conditional_viewport_size_is_guarded_like_the_entry_beside_it() {
    // Both halves of the style have to carry the guard. Guarding only
    // the StyleSheet entry would apply the height at every width.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="md:h-screen md:p-4" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.jsx.contains("__hozoBp_md && hozoStyles.hozo0_md"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("__hozoBp_md && { height: __hozoViewport.height }"),
        "{}",
        output.jsx
    );
}

#[test]
fn contrast_more_compiles_because_react_native_reports_it() {
    // Read out of React Native's own `AccessibilityInfo.d.ts` rather than
    // guessed at, which is what left this variant out: the code said
    // "React Native's nearest is Android's high-contrast *text* setting",
    // and that was half the surface. iOS reports Increase Contrast through
    // `isDarkerSystemColorsEnabled`, with a `darkerSystemColorsChanged`
    // event, and that is the same OS setting Safari writes
    // `prefers-contrast: more` from.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="p-2 contrast-more:border-2" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(
        output
            .prelude
            .iter()
            .any(|line| line.contains("useHozoEnvironment('contrast-more')")),
        "contrast-more: did not reach the runtime: {:?}",
        output.prelude
    );
    assert!(
        output.jsx.contains("__hozoEnv_contrast_more &&"),
        "the guard did not reach the style array: {}",
        output.jsx
    );
    assert!(
        !output
            .diagnostics
            .iter()
            .any(|d| d.message.contains("no React Native equivalent")),
        "contrast-more: was still reported as unwired"
    );
}

#[test]
fn contrast_less_stays_web_only_because_no_platform_has_it() {
    // Not an omission and not pending evidence: neither iOS nor Android
    // exposes a *reduce* contrast setting, so there is nothing for React
    // Native to report. The diagnostic is the honest answer rather than a
    // placeholder for one.
    let source = r#"
            import { View } from '@hozo/core'
            const el = <View className="p-2 contrast-less:border-2" />
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());

    assert!(
        output
            .diagnostics
            .iter()
            .any(|d| d.message.contains("no React Native equivalent")),
        "contrast-less: should still say so"
    );
}

/// One token with both halves, for the four tests below.
fn paired_theme() -> Theme {
    Theme::with_dark(
        std::collections::HashMap::from([(
            "surface".to_string(),
            hozo_ir::ThemeColor {
                oklch: "oklch(100% 0 0)".into(),
                hex: "#ffffff".into(),
            },
        )]),
        std::collections::HashMap::from([(
            "surface".to_string(),
            hozo_ir::ThemeColor {
                oklch: "oklch(20% 0.04 266)".into(),
                hex: "#0f172b".into(),
            },
        )]),
        None,
        false,
    )
}

fn lower_with_paired(class_name: &str) -> LowerOutput {
    let source = format!(
        "import {{ View }} from '@hozo/core'\nconst el = <View className=\"{class_name}\">x</View>"
    );
    let parsed = hozo_parser::parse_tsx(&source);
    lower(&parsed.roots[0].node, &source, &paired_theme())
}

#[test]
fn a_paired_token_gets_a_second_sheet_behind_the_dark_guard() {
    // What the Web half does with a media query, in the shape this platform
    // has: a second `StyleSheet` entry and a boolean. The author wrote no
    // `dark:` anywhere.
    let output = lower_with_paired("bg-surface p-4");

    assert!(output.styles.contains("hozo0: {"), "{}", output.styles);
    assert!(
        output.styles.contains("backgroundColor: '#ffffff',"),
        "{}",
        output.styles
    );
    assert!(output.styles.contains("hozo0_dark: {"), "{}", output.styles);
    assert!(
        output.styles.contains("backgroundColor: '#0f172b',"),
        "{}",
        output.styles
    );
    assert!(
        output
            .jsx
            .contains("[hozoStyles.hozo0, __hozoDark && hozoStyles.hozo0_dark]"),
        "{}",
        output.jsx
    );
    // The trap: a guard on a binding nothing declares renders nothing and
    // reports nothing. The hook has to be asked for, not assumed.
    assert!(
        output
            .prelude
            .iter()
            .any(|line| line.contains("useHozoDark")),
        "{:?}",
        output.prelude
    );
    assert!(output.runtime_imports.contains(&"useHozoDark"));
}

#[test]
fn the_dark_copy_sorts_before_a_variant_that_would_outrank_it_on_web() {
    // A React Native style array is last-wins, so position stands in for
    // specificity -- and on Web `.a:disabled` at (0,2,0) beats
    // `@media dark { .a }` at (0,1,0) whatever order they are written in. So
    // the dark copy of an unconditional rule has to land *before* the
    // disabled entry, or a disabled control takes its enabled colour as soon
    // as the phone goes dark.
    // A real `disabled` prop, so the disabled entry is read and kept.
    let source = "import { Pressable, Text } from '@hozo/core'
const el = <Pressable disabled={busy} className=\"bg-surface disabled:p-8\"><Text>x</Text></Pressable>";
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &paired_theme());
    let dark_at = output.styles.find("hozo0_dark: {").expect("a dark entry");
    let disabled_at = output
        .styles
        .find("hozo0_disabled: {")
        .expect("a disabled entry");
    assert!(dark_at < disabled_at, "{}", output.styles);
}

#[test]
fn a_rule_that_only_applies_in_the_dark_resolves_against_the_dark_palette() {
    // A `dark:` somebody wrote and a copy made from a pair have to mean the
    // same thing. The Web half says this in the same words; the two agreeing
    // is the point, because one class meaning two colours depending on how it
    // was produced is worse than either answer.
    let output = lower_with_paired("dark:bg-surface");
    assert!(
        output.styles.contains("backgroundColor: '#0f172b',"),
        "{}",
        output.styles
    );
    assert!(!output.styles.contains("#ffffff"), "{}", output.styles);
    // And it is not doubled: the rule is already dark-only.
    assert_eq!(
        output.styles.matches("backgroundColor").count(),
        1,
        "{}",
        output.styles
    );
}

#[test]
fn not_dark_tokens_keep_the_light_palette_without_unreachable_dark_copies() {
    for class_name in ["not-dark:bg-surface", "md:not-dark:bg-surface"] {
        let output = lower_with_paired(class_name);
        assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
        assert!(
            output.styles.contains("backgroundColor: '#ffffff',"),
            "{}",
            output.styles
        );
        assert!(!output.styles.contains("#0f172b"), "{}", output.styles);
        assert_eq!(
            output.styles.matches("backgroundColor").count(),
            1,
            "{}",
            output.styles
        );
        assert!(output.jsx.contains("!(__hozoDark) &&"), "{}", output.jsx);
    }
}

#[test]
fn the_dark_copy_of_a_conditional_rule_is_still_conditional() {
    // Both halves of the guard, and this side had them right while the Web
    // replaced the condition instead of extending it. `mentions_dark` and
    // `and_dark` now live in `hozo_ir` so the two cannot say it differently
    // again; this is the Native half of that agreement.
    // On a `Button` with a real `disabled` prop, so the guard has something to
    // merge with and the JSX shows both halves of it. A bare View would put
    // the entry in the sheet and reference it from nowhere, which is a
    // different test.
    let source = "import { Button } from '@hozo/core'\nconst el = <Button disabled={busy} className=\"disabled:bg-surface\">Save</Button>";
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &paired_theme());

    assert!(
        output.styles.contains("hozo0_disabled_dark: {"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("backgroundColor: '#0f172b',"),
        "{}",
        output.styles
    );
    // Disabled *and* dark, not either one on its own: the entry is reached
    // only when the control is disabled, and then only in the dark.
    assert!(
        output
            .jsx
            .contains("(busy) && __hozoDark && hozoStyles.hozo0_disabled_dark"),
        "{}",
        output.jsx
    );
}

#[test]
fn an_unpaired_token_costs_nothing() {
    // What keeps this from putting a guard on every element in an
    // application. A project with no pairs renders what it always did.
    let output = lower_with_paired("bg-red-500");
    assert!(!output.styles.contains("_dark"), "{}", output.styles);
    assert!(!output.jsx.contains("__hozoDark"), "{}", output.jsx);
    assert!(output.prelude.is_empty(), "{:?}", output.prelude);
}

/// A caller's runtime `className` wins over the component's resting look
/// and loses to its state, the cascade the Web gets from specificity (#881).
/// The resolver puts the caller's own classes for a state after it (#3119).
#[test]
fn a_callers_class_goes_after_the_resting_look_and_before_the_state() {
    let source = r#"
            import clsx from 'clsx'
            import { Button } from '@hozo/core'
            const el = <Button disabled={off} className={clsx('p-2 md:p-3 disabled:opacity-50', big ? 'px-6' : 'px-1', className)}>Save</Button>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    let at = |needle: &str| {
        output
            .jsx
            .find(needle)
            .unwrap_or_else(|| panic!("{needle} missing from {}", output.jsx))
    };
    let caller = at("hozoClasses(className, { pressed, hovered, focused, focusVisible, disabled: Boolean(off), 'aria-disabled': Boolean(off), hozoFlexRow: true }, undefined, [");
    // The resting look, a breakpoint and a className branch, comes first.
    assert!(at("hozoStyles.hozo0,") < caller, "{}", output.jsx);
    assert!(at("hozoStyles.hozo0_md") < caller, "{}", output.jsx);
    assert!(at("(big) && ") < caller, "{}", output.jsx);
    // The element's own state is handed to the resolver, to go between.
    assert!(
        output
            .jsx
            .contains("hozoFlexRow: true }, undefined, [(off) && hozoStyles.hozo0_disabled])]"),
        "{}",
        output.jsx
    );
}

/// `cx` from `@hozo/core` merges a caller's className with no dependency,
/// and keeps the component's own state styles, as `clsx` does (#873).
#[test]
fn core_cx_keeps_a_components_state_styles_beside_a_callers_class() {
    let source = r#"
            import { Button, cx } from '@hozo/core'
            const el = <Button disabled={off} className={cx('p-2 disabled:opacity-50', className)}>Save</Button>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.contains("(off) && hozoStyles.hozo0_disabled"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("hozoClasses(className, "),
        "{}",
        output.jsx
    );
    assert!(!output.jsx.contains("cx("), "{}", output.jsx);
}

/// A pressable's `disabled:` text colour reaches a Text nested inside it,
/// driven by the pressable's own `disabled`. The Text has no `disabled` of
/// its own, and was told so instead of getting the style.
#[test]
fn a_disabled_text_colour_reaches_a_nested_text_through_the_pressables_prop() {
    let source = r#"
            import { Pressable, View, Text } from '@hozo/core'
            const el = <Pressable disabled={busy} className="text-red-500 disabled:text-gray-500"><View><Text>Hi</Text></View></Pressable>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.contains("(busy) && hozoStyles."),
        "{}",
        output.jsx
    );
    assert!(
        output.styles.contains("color: '#6a7282'"),
        "{}",
        output.styles
    );
    assert!(
        !output
            .diagnostics
            .iter()
            .any(|d| d.message.contains("needs a `disabled` prop")),
        "{:?}",
        output.diagnostics
    );
}

#[test]
fn enabled_text_goes_down_as_the_negation() {
    let source = r#"
            import { Pressable, Text } from '@hozo/core'
            const el = <Pressable disabled={busy} className="enabled:text-blue-600"><Text>Hi</Text></Pressable>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output.jsx.contains("(!(busy)) && hozoStyles."),
        "{}",
        output.jsx
    );
}

#[test]
fn marker_on_list_item_synthesizes_hidden_text_marker_with_row_layout() {
    let source = r#"
            import { List, ListItem } from '@hozo/core'
            export function Demo() {
              return (
                <List>
                  <ListItem className="marker:text-blue-500">One</ListItem>
                </List>
              )
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.native_imports.contains(&"Text"),
        "{:?}",
        output.native_imports
    );
    assert!(
        output
            .jsx
            .contains("<Text aria-hidden style={hozoStyles.hozo1_marker}>{'\\u2022 '}</Text>"),
        "{}",
        output.jsx
    );
    assert!(
        output.styles.contains("flexDirection: 'row'"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("color: '#2b7fff'"),
        "{}",
        output.styles
    );
}

#[test]
fn marker_on_ordered_list_forwards_to_list_items_with_ordinals() {
    let source = r#"
            import { List, ListItem } from '@hozo/core'
            export function Demo() {
              return (
                <List ordered className="marker:text-blue-500">
                  <ListItem>First</ListItem>
                  <ListItem>Second</ListItem>
                </List>
              )
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("{'1. '}"), "{}", output.jsx);
    assert!(output.jsx.contains("{'2. '}"), "{}", output.jsx);
}

#[test]
fn marker_supports_custom_content_and_content_none() {
    let source = r#"
            import { List, ListItem } from '@hozo/core'
            export function Demo() {
              return (
                <List className="marker:text-blue-500">
                  <ListItem className="marker:content-['→_']">Custom</ListItem>
                  <ListItem className="marker:content-none">Hidden</ListItem>
                </List>
              )
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("{'→ '}"), "{}", output.jsx);
    assert_eq!(
        output.jsx.matches("aria-hidden").count(),
        1,
        "{}",
        output.jsx
    );
}

#[test]
fn marker_stacks_with_dark_first_group_hover_and_peer_hover() {
    let source = r#"
            import { Pressable, List, ListItem } from '@hozo/core'
            export function Demo() {
              return (
                <Pressable className="group">
                  <List>
                    <Pressable className="peer" />
                    <ListItem className="dark:marker:text-blue-500 group-hover:marker:bg-blue-500 peer-hover:marker:p-4">Item</ListItem>
                  </List>
                </Pressable>
              )
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("HozoPressable"), "{}", output.jsx);
    assert!(
        output.jsx.contains("HozoInteractionQuery"),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("HozoPeerScope"), "{}", output.jsx);
    assert!(output.jsx.contains("HozoPeerQuery"), "{}", output.jsx);
    assert!(output.jsx.contains("__hozoDark"), "{}", output.jsx);
    assert!(output.jsx.contains("__hozoGroup.hovered"), "{}", output.jsx);
    assert!(
        output.jsx.contains("__hozoPeer[0].hovered"),
        "{}",
        output.jsx
    );
}

#[test]
fn marker_refuses_on_non_list_and_on_web_only_marker_properties() {
    let view_src = r#"
            import { View } from '@hozo/core'
            const el = <View className="marker:text-blue-500">x</View>
            "#;
    let view_parsed = hozo_parser::parse_tsx(view_src);
    let view_out = lower(&view_parsed.roots[0].node, view_src, &Theme::default());
    assert!(
        view_out
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::NotWiredOnNative),
        "{:?}",
        view_out.diagnostics
    );

    let grid_src = r#"
            import { List, ListItem } from '@hozo/core'
            const el = <List><ListItem className="marker:grid">x</ListItem></List>
            "#;
    let grid_parsed = hozo_parser::parse_tsx(grid_src);
    let grid_out = lower(&grid_parsed.roots[0].node, grid_src, &Theme::default());
    assert!(
        grid_out
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative),
        "{:?}",
        grid_out.diagnostics
    );

    let attr_src = r#"
            import { List, ListItem } from '@hozo/core'
            const el = <List><ListItem className="marker:content-[attr(data-n)]">x</ListItem></List>
            "#;
    let attr_parsed = hozo_parser::parse_tsx(attr_src);
    let attr_out = lower(&attr_parsed.roots[0].node, attr_src, &Theme::default());
    assert!(
        !attr_out.diagnostics.is_empty(),
        "{:?}",
        attr_out.diagnostics
    );
}

#[test]
fn required_optional_invalid_valid_and_user_invalid_lower_on_text_input() {
    let source = r#"
            import { TextInput } from '@hozo/core'
            export function Form({ err, req }) {
              return (
                <TextInput
                  required={req}
                  aria-invalid={err}
                  accessibilityLabel="Email"
                  className="required:p-4 optional:p-2 invalid:bg-red-500 valid:bg-green-500 user-invalid:border-red-500 user-valid:border-green-500"
                />
              )
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("HozoTextInput"), "{}", output.jsx);
    assert!(!output.jsx.contains("required="), "{}", output.jsx);
    assert!(output.jsx.contains("Boolean(req)"), "{}", output.jsx);
    assert!(output.jsx.contains("!(Boolean(req))"), "{}", output.jsx);
    assert!(
        output.jsx.contains("String((err)) === 'true'"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("hozoStyle={({ touched }) => ["),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("(touched && (String((err)) === 'true'))"),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("(touched && !(String((err)) === 'true'))"),
        "{}",
        output.jsx
    );
}

#[test]
fn form_validation_variants_refuse_without_driver_props_and_support_peer() {
    let missing_src = r#"
            import { TextInput } from '@hozo/core'
            const el = <TextInput accessibilityLabel="Name" className="required:p-4 invalid:p-2 user-invalid:p-1" />
            "#;
    let missing_parsed = hozo_parser::parse_tsx(missing_src);
    let missing_out = lower(
        &missing_parsed.roots[0].node,
        missing_src,
        &Theme::default(),
    );
    assert_eq!(
        missing_out.diagnostics.len(),
        3,
        "{:?}",
        missing_out.diagnostics
    );

    let peer_src = r#"
            import { View, TextInput, Text } from '@hozo/core'
            export function Field({ err }) {
              return (
                <View>
                  <TextInput className="peer" required aria-invalid={err} accessibilityLabel="Email" />
                  <Text className="peer-required:text-blue-500 peer-invalid:text-red-500">Hint</Text>
                </View>
              )
            }
            "#;
    let peer_parsed = hozo_parser::parse_tsx(peer_src);
    let peer_out = lower(&peer_parsed.roots[0].node, peer_src, &Theme::default());
    assert!(
        peer_out.diagnostics.is_empty(),
        "{:?}",
        peer_out.diagnostics
    );
    assert!(
        peer_out.jsx.contains("String((err)) === 'true'"),
        "{}",
        peer_out.jsx
    );
    assert!(
        peer_out.styles.contains("color: '#2b7fff'"),
        "{}",
        peer_out.styles
    );
}

#[test]
fn first_letter_splits_static_text_into_nested_text_without_runtime_wrapper() {
    let source = r#"
            import { Text } from '@hozo/core'
            export function DropCap() {
              return <Text className="first-letter:text-3xl first-letter:font-bold first-letter:text-blue-500">Hello</Text>
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output
            .jsx
            .contains("<Text style={hozoStyles.hozo0_first_letter}>H</Text>ello"),
        "{}",
        output.jsx
    );
    assert!(
        !output.runtime_imports.contains(&"HozoFirstLetter"),
        "{:?}",
        output.runtime_imports
    );
    assert!(output.styles.contains("fontSize: 30"), "{}", output.styles);
    assert!(
        output.styles.contains("fontWeight: '700'"),
        "{}",
        output.styles
    );
    assert!(
        output.styles.contains("color: '#2b7fff'"),
        "{}",
        output.styles
    );
}

#[test]
fn first_letter_uses_hozo_first_letter_for_dynamic_text_and_refuses_box_layout() {
    let dyn_src = r#"
            import { Text } from '@hozo/core'
            export function DynamicCap({ title }) {
              return <Text className="first-letter:bg-blue-500">{title}</Text>
            }
            "#;
    let dyn_parsed = hozo_parser::parse_tsx(dyn_src);
    let dyn_out = lower(&dyn_parsed.roots[0].node, dyn_src, &Theme::default());
    assert!(dyn_out.diagnostics.is_empty(), "{:?}", dyn_out.diagnostics);
    assert!(
        dyn_out.runtime_imports.contains(&"HozoFirstLetter"),
        "{:?}",
        dyn_out.runtime_imports
    );
    assert!(
        dyn_out.jsx.contains(
            "<HozoFirstLetter style={hozoStyles.hozo0_first_letter}>{title}</HozoFirstLetter>"
        ),
        "{}",
        dyn_out.jsx
    );

    let box_src = r#"
            import { Text } from '@hozo/core'
            const el = <Text className="first-letter:flex first-letter:p-4">Hello</Text>
            "#;
    let box_parsed = hozo_parser::parse_tsx(box_src);
    let box_out = lower(&box_parsed.roots[0].node, box_src, &Theme::default());
    assert!(
        box_out
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative),
        "{:?}",
        box_out.diagnostics
    );

    let view_src = r#"
            import { View } from '@hozo/core'
            const el = <View className="first-letter:bg-blue-500">Hello</View>
            "#;
    let view_parsed = hozo_parser::parse_tsx(view_src);
    let view_out = lower(&view_parsed.roots[0].node, view_src, &Theme::default());
    assert!(
        view_out
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::NotWiredOnNative),
        "{:?}",
        view_out.diagnostics
    );
}

#[test]
fn before_and_after_synthesize_hidden_view_and_text_children_in_order() {
    let source = r#"
            import { View } from '@hozo/core'
            export function Card() {
              return <View className="before:w-2 before:bg-blue-500 after:content-['*'] after:text-red-500">Body</View>
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.jsx.contains(
            r#"<View aria-hidden pointerEvents="none" style={hozoStyles.hozo0_before} />"#
        ),
        "{}",
        output.jsx
    );
    assert!(
        output
            .jsx
            .contains("<Text aria-hidden style={hozoStyles.hozo0_after}>{'*'}</Text>"),
        "{}",
        output.jsx
    );
    let before_at = output.jsx.find("hozo0_before").unwrap();
    let body_at = output.jsx.find("Body").unwrap();
    let after_at = output.jsx.find("hozo0_after").unwrap();
    assert!(before_at < body_at && body_at < after_at, "{}", output.jsx);
}

#[test]
fn hover_before_on_pressable_upgrades_host_and_uses_interaction_view() {
    let source = r#"
            import { Pressable } from '@hozo/core'
            export function Btn() {
              return <Pressable accessibilityRole="button" className="hover:before:bg-blue-500 after:content-none">Go</Pressable>
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(output.jsx.contains("<HozoPressable"), "{}", output.jsx);
    assert!(
        output.jsx.contains(r#"<HozoInteractionView aria-hidden pointerEvents="none" style={({ pressed, hovered, focused }) => [hovered && hozoStyles.hozo0_before_hover]} />"#),
        "{}",
        output.jsx
    );
    assert!(!output.jsx.contains("hozo0_after"), "{}", output.jsx);
}

#[test]
fn before_and_after_refuse_on_void_hosts_and_web_only_properties() {
    let input_src = r#"
            import { TextInput } from '@hozo/core'
            const el = <TextInput accessibilityLabel="Field" className="before:bg-blue-500" />
            "#;
    let input_parsed = hozo_parser::parse_tsx(input_src);
    let input_out = lower(&input_parsed.roots[0].node, input_src, &Theme::default());
    assert!(
        input_out
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::NotWiredOnNative),
        "{:?}",
        input_out.diagnostics
    );

    let grid_src = r#"
            import { View } from '@hozo/core'
            const el = <View className="before:grid">x</View>
            "#;
    let grid_parsed = hozo_parser::parse_tsx(grid_src);
    let grid_out = lower(&grid_parsed.roots[0].node, grid_src, &Theme::default());
    assert!(
        grid_out
            .diagnostics
            .iter()
            .any(|d| d.code == DiagnosticCode::WebOnlyPropertyOnNative),
        "{:?}",
        grid_out.diagnostics
    );

    let attr_src = r#"
            import { View } from '@hozo/core'
            const el = <View className="before:content-[attr(data-x)]">x</View>
            "#;
    let attr_parsed = hozo_parser::parse_tsx(attr_src);
    let attr_out = lower(&attr_parsed.roots[0].node, attr_src, &Theme::default());
    assert!(
        !attr_out.diagnostics.is_empty(),
        "{:?}",
        attr_out.diagnostics
    );
}

#[test]
fn supports_queries_evaluate_at_compile_time_against_native_capability() {
    let source = r#"
            import { View } from '@hozo/core'
            export function FeatureBox() {
              return (
                <View className="supports-[display:flex]:p-4 supports-[gap:1px]:m-2 not-supports-[display:grid]:bg-blue-500 supports-[not_(display:grid)]:opacity-50 supports-[(display:grid)_or_(display:flex)]:rounded-lg">
                  x
                </View>
              )
            }
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(output.diagnostics.is_empty(), "{:?}", output.diagnostics);
    assert!(
        output.styles.contains("paddingTop: 16"),
        "{}",
        output.styles
    );
    assert!(output.styles.contains("marginTop: 8"), "{}", output.styles);
    assert!(
        output.styles.contains("backgroundColor: '#2b7fff'"),
        "{}",
        output.styles
    );
    assert!(output.styles.contains("opacity: 0.5"), "{}", output.styles);
    assert!(
        output.styles.contains("borderRadius: 8"),
        "{}",
        output.styles
    );
}

#[test]
fn unsupported_supports_queries_warn_cleanly_and_selector_queries_error() {
    let grid_src = r#"
            import { View } from '@hozo/core'
            export function GridFallback() {
              return <View className="flex supports-[display:grid]:p-4 supports-[display:grid]:grid">x</View>
            }
            "#;
    let grid_parsed = hozo_parser::parse_tsx(grid_src);
    let grid_out = lower(&grid_parsed.roots[0].node, grid_src, &Theme::default());
    assert!(
        !grid_out.diagnostics.is_empty(),
        "false supports branch must warn rather than drop silently"
    );
    assert!(
        grid_out
            .diagnostics
            .iter()
            .all(|d| d.severity == Severity::Warning),
        "progressive enhancement should warn, not error: {:?}",
        grid_out.diagnostics
    );
    assert!(
        !grid_out.styles.contains("paddingTop: 16"),
        "{}",
        grid_out.styles
    );

    let sel_src = r#"
            import { View } from '@hozo/core'
            const el = <View className="supports-[selector(:has(*))]:p-4">x</View>
            "#;
    let sel_parsed = hozo_parser::parse_tsx(sel_src);
    let sel_out = lower(&sel_parsed.roots[0].node, sel_src, &Theme::default());
    assert!(
        sel_out
            .diagnostics
            .iter()
            .any(|d| d.severity == Severity::Error && d.code == DiagnosticCode::NotWiredOnNative),
        "{:?}",
        sel_out.diagnostics
    );
}

#[test]
fn a_rule_nothing_reads_leaves_no_stylesheet_entry() {
    // Reported (`md:first-of-type:`) or never true here (`first:` on the
    // second child): the element reads neither, so an entry for either is
    // dead weight in the bundle. The rule that does apply keeps its entry.
    let source = r#"
            import { View } from '@hozo/core'
            const el = (
              <View>
                <View className="md:mt-1">a</View>
                <View className="first:mt-2 md:first-of-type:mt-3 last:mt-4">b</View>
              </View>
            )
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(!output.styles.contains("marginTop: 8"), "{}", output.styles);
    assert!(
        !output.styles.contains("marginTop: 12"),
        "{}",
        output.styles
    );
    assert!(output.styles.contains("marginTop: 16"), "{}", output.styles);
    assert!(
        output.jsx.contains("hozoStyles.hozo2_last"),
        "{}",
        output.jsx
    );
}

#[test]
fn focus_within_change_wraps_the_children_and_makes_them_report() {
    // #2686: React Native's focus events do not bubble, so the callback
    // rides the store `focus-within:` counts with. It wraps the children,
    // not the host, and the fields inside report to it.
    let source = r#"
            import { Fieldset, Pressable, TextInput } from '@hozo/core'
            const el = <Fieldset onFocusWithinChange={(focused) => lint(focused)} className="p-2"><TextInput value={a} /><Pressable onPress={go}>x</Pressable></Fieldset>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(
        output
            .jsx
            .contains("><HozoFocusWithin onFocusWithinChange={(focused) => lint(focused)}>"),
        "{}",
        output.jsx
    );
    assert!(
        output.jsx.contains("</HozoFocusWithin></View>"),
        "{}",
        output.jsx
    );
    assert!(output.jsx.contains("hozoReportSubtree"), "{}", output.jsx);
    assert!(output.jsx.contains("<HozoPressable"), "{}", output.jsx);
    assert_eq!(
        output.jsx.matches("onFocusWithinChange").count(),
        1,
        "{}",
        output.jsx
    );
}

#[test]
fn inert_becomes_the_props_that_stop_touch_and_hide_the_subtree() {
    // #2783: React Native has no `inert`, so the prop on its own did nothing.
    let jsx = |element: &str| {
        let source =
            format!("import {{ Section, View }} from '@hozo/core'\nconst el = {element}\n");
        let parsed = hozo_parser::parse_tsx(&source);
        lower(&parsed.roots[0].node, &source, &Theme::default()).jsx
    };
    let props = "{ pointerEvents: 'none', accessibilityElementsHidden: true, \
                 importantForAccessibility: 'no-hide-descendants' }";
    let out = jsx("<View inert testID=\"a\" />");
    assert!(out.contains(&format!(" {{...{props}}}")), "{out}");
    assert!(!out.contains("inert"), "{out}");
    let out = jsx("<Section inert={!open} />");
    assert!(
        out.contains(&format!(" {{...((!open) ? {props} : undefined)}}")),
        "{out}"
    );
    assert!(!out.contains("inert"), "{out}");
    // An inert box stays inert whatever the author's own props or spread say.
    let out = jsx("<View inert={a} pointerEvents=\"box-none\" {...rest} />");
    let at = |text: &str| out.find(text).unwrap_or_else(|| panic!("{text}: {out}"));
    assert!(at("box-none") < at("'none'"), "{out}");
    assert!(at("...rest") < at("'none'"), "{out}");
}

#[test]
fn focus_within_change_on_a_control_is_left_to_the_control() {
    // A control is focused itself and has `onFocus`; only a box asks
    // whether focus is somewhere inside.
    let source = r#"
            import { Pressable } from '@hozo/core'
            const el = <Pressable onFocusWithinChange={track} onPress={go}>x</Pressable>
            "#;
    let parsed = hozo_parser::parse_tsx(source);
    let output = lower(&parsed.roots[0].node, source, &Theme::default());
    assert!(!output.jsx.contains("HozoFocusWithin"), "{}", output.jsx);
}

fn character_width(body: &str) -> LowerOutput {
    let source = format!("import {{ View, Text, Heading }} from '@hozo/core'\nconst el = {body}\n");
    let parsed = hozo_parser::parse_tsx(&source);
    lower(&parsed.roots[0].node, &source, &Theme::default())
}

#[test]
fn a_width_in_characters_is_half_the_font_size_each() {
    for (body, width) in [
        // No size anywhere: React Native draws at 14.
        (r#"<View className="max-w-prose" />"#, "maxWidth: 455,"),
        (r#"<View className="max-w-[60ch]" />"#, "maxWidth: 420,"),
        (
            r#"<Text className="max-w-[60ch] text-xl">a</Text>"#,
            "maxWidth: 600,",
        ),
        // Inherited, and a heading's own size (2 x 14).
        (
            r#"<View className="text-xl"><Text className="basis-[10ch]">a</Text></View>"#,
            "flexBasis: 100,",
        ),
        (
            r#"<Heading level={1} className="max-w-[10ch]">a</Heading>"#,
            "maxWidth: 140,",
        ),
    ] {
        let output = character_width(body);
        assert!(output.styles.contains(width), "{body}\n{}", output.styles);
        let said: Vec<_> = output
            .diagnostics
            .iter()
            .map(|d| (d.code, d.severity))
            .collect();
        assert_eq!(
            said,
            [(DiagnosticCode::CharacterWidthEstimated, Severity::Info)],
            "{body}"
        );
    }
}

#[test]
fn a_width_in_characters_follows_a_conditional_font_size() {
    let output = character_width(r#"<Text className="text-base md:text-xl max-w-[10ch]">a</Text>"#);
    assert!(output.styles.contains("maxWidth: 80,"), "{}", output.styles);
    assert!(
        output.styles.contains("maxWidth: 100,"),
        "{}",
        output.styles
    );
    // One written for the condition still wins over the recomputed one.
    let output = character_width(
        r#"<Text className="text-base md:text-xl max-w-[10ch] md:max-w-[50px]">a</Text>"#,
    );
    let at = |text: &str| output.styles.find(text);
    assert!(
        at("maxWidth: 100,") < at("maxWidth: 50,") && at("maxWidth: 50,").is_some(),
        "{}",
        output.styles
    );
}

#[test]
fn a_width_in_characters_of_an_unknown_size_is_refused() {
    let output = character_width(r#"<Text className="text-[2vw] max-w-[10ch]">a</Text>"#);
    assert!(output
        .diagnostics
        .iter()
        .any(|d| d.message.contains("`Ch`")));
}
