use super::*;

fn diagnostics_for(jsx: &str) -> Vec<String> {
    let source = format!("import {{ View }} from '@hozo/core'\nexport const C = () => ({jsx})\n");
    parse_tsx(&source)
        .diagnostics
        .into_iter()
        .map(|d| d.message)
        .collect()
}

#[test]
fn a_role_missing_what_it_requires_is_reported() {
    let messages = diagnostics_for(r#"<View role="combobox">x</View>"#);
    assert!(
        messages.iter().any(|m| m.contains("aria-expanded")),
        "{messages:?}"
    );
}

#[test]
fn a_complete_pattern_says_nothing() {
    assert!(diagnostics_for(
        r#"<View role="combobox" aria-expanded={open} aria-controls="list">x</View>"#
    )
    .is_empty());
}

#[test]
fn accessibility_state_could_be_supplying_it() {
    // One opaque expression whose keys are never read -- the Web
    // backend emits `({expr}).expanded` and lets the value decide. So
    // it may or may not carry the state, and "cannot tell" is the
    // honest answer rather than a warning the author cannot act on.
    assert!(diagnostics_for(
            r#"<View role="combobox" aria-controls="l" accessibilityState={{ expanded: open }}>x</View>"#
        )
        .is_empty());
}

#[test]
fn a_role_outside_its_container_is_reported() {
    let messages = diagnostics_for(r#"<View role="tab">x</View>"#);
    assert!(
        messages.iter().any(|m| m.contains("tablist")),
        "{messages:?}"
    );
    assert!(diagnostics_for(r#"<View role="tablist"><View role="tab">x</View></View>"#).is_empty());
}

#[test]
fn a_container_without_what_it_must_hold_is_reported() {
    let messages = diagnostics_for(r#"<View role="listbox"><View>x</View></View>"#);
    assert!(
        messages.iter().any(|m| m.contains("option")),
        "{messages:?}"
    );
}

#[test]
fn an_unreadable_child_makes_the_answer_unknowable() {
    // `{items.map(render)}` may produce a hundred options or none.
    // Warning here would be a warning nobody can act on, and the rest
    // of the compiler already treats a carried expression this way.
    assert!(diagnostics_for(r#"<View role="listbox">{items.map(render)}</View>"#).is_empty());
}

#[test]
fn a_spread_could_be_supplying_it() {
    assert!(diagnostics_for(r#"<View role="combobox" {...rest}>x</View>"#).is_empty());
}

#[test]
fn layout_views_do_not_hide_required_roles() {
    for jsx in [
        r#"<View role="tablist"><View className="flex-row"><View role="tab">Home</View></View></View>"#,
        r#"<View role="tablist"><View><View><View role="tab">Home</View></View></View></View>"#,
        r#"<View role="tablist"><View>{items.map(render)}</View></View>"#,
        r#"<View role="tablist"><View><View role={kind} /></View></View>"#,
        r#"<View role="tablist"><View><View {...props} /></View></View>"#,
        r#"<View role="tablist" aria-owns="elsewhere" />"#,
    ] {
        let messages = diagnostics_for(jsx);
        assert!(messages.is_empty(), "{jsx}: {messages:?}");
    }
}

#[test]
fn a_layout_view_cannot_supply_a_missing_tab_or_borrow_an_inner_tab() {
    for jsx in [
        r#"<View role="tablist"><View><View>Home</View></View></View>"#,
        r#"<View role="tablist"><View role="tablist"><View role="tab">Home</View></View></View>"#,
    ] {
        let messages = diagnostics_for(jsx);
        assert_eq!(messages.len(), 1, "{jsx}: {messages:?}");
        assert!(messages[0].contains("has to contain `tab`"));
    }
}

#[test]
fn direct_callers_can_supply_the_returned_roots_context() {
    let prefix = r#"import { View, View as Box } from 'react-native';
        function Tab() { return (<View role="tab"/>); }
        "#;
    let warns = |rest: &str| {
        parse_tsx_with(&format!("{prefix}{rest}"), Some(&["react-native".into()]))
            .diagnostics
            .iter()
            .any(|d| d.message.contains("tablist") && d.message.contains("ancestor"))
    };
    let good = r#"const Tabs = () => <Box accessibilityRole="tablist"><Wrapper><View>{xs.map(x => (<Tab/>))}</View></Wrapper></Box>;"#;
    assert!(!warns(good));
    assert!(!warns(
        r#"const Tabs = () => <Box role="tablist"><Tab></Tab><Tab/></Box>"#
    ));
    for extra in [
        "const bad = <Tab/>;",
        "register(Tab);",
        "export default Tab;",
        "export {Tab};",
        r#"const Bad = (Box) => <Box role="tablist"><Tab/></Box>"#,
        r#"const Bad = <Box role="tablist" {...props}><Tab/></Box>"#,
        r#"const Bad = <Box role="tablist">{portal(<Tab/>)}</Box>"#,
        r#"const Bad = <Box role="tablist" render={() => <Tab/>}/>"#,
        r#"const Bad = <Unknown role="tablist"><Tab/></Unknown>"#,
    ] {
        assert!(warns(&format!("{good}{extra}")), "{extra}");
    }
    assert!(warns(""));
}
