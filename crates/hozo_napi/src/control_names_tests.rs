//! A render prop's control, checked against its component's manifest (#2852).

use super::compiler::Compiler;
use super::text_forwarding::{ControlNamesComponent, ControlNamesModule};

fn compiler() -> Compiler {
    let mut compiler = Compiler::new(None, None);
    compiler.set_control_names(vec![ControlNamesModule {
        module: "@hozo/form".to_string(),
        components: vec![ControlNamesComponent {
            name: "Field".to_string(),
            web: Some(vec!["id".to_string()]),
            native: Some(vec![
                "accessibilityLabel".to_string(),
                "accessibilityLabelledBy".to_string(),
            ]),
        }],
    }]);
    compiler
}

fn source(body: &str) -> String {
    format!(
        "import {{ TextInput }} from 'react-native'\n\
         import {{ Field }} from '@hozo/form'\n\
         export function Name() {{\n  return <Field label=\"Name\">{{{body}}}</Field>\n}}\n"
    )
}

/// The missing-name messages each platform gives.
fn unnamed(body: &str) -> (Vec<String>, Vec<String>) {
    let compiler = compiler();
    let source = source(body);
    let web = compiler
        .compile(source.clone(), None, None, None, None)
        .into_iter()
        .flat_map(|component| component.diagnostics)
        .filter(|d| d.code == "A11Y_MISSING_ACCESSIBLE_NAME")
        .map(|d| d.message)
        .collect();
    let native = compiler
        .compile_native(source, None, None)
        .into_iter()
        .flat_map(|component| component.diagnostics)
        .filter(|d| d.code == "A11Y_MISSING_ACCESSIBLE_NAME")
        .map(|d| d.message)
        .collect();
    (web, native)
}

#[test]
fn a_spread_control_is_named_on_both() {
    let (web, native) = unnamed("(control) => <TextInput {...control} />");
    assert!(web.is_empty(), "{web:?}");
    assert!(native.is_empty(), "{native:?}");
}

#[test]
fn an_id_alone_is_named_on_web_and_reported_on_native() {
    let (web, native) = unnamed("(control) => <TextInput nativeID={control.id} />");
    assert!(web.is_empty(), "{web:?}");
    assert_eq!(native.len(), 1, "{native:?}");
    assert!(
        native[0].contains("`Field` names its control on Native"),
        "{native:?}"
    );
    assert!(native[0].contains("`{...control}`"));
}

#[test]
fn an_ignored_argument_says_to_use_it() {
    let (web, native) = unnamed("() => <TextInput placeholder=\"Name\" />");
    for messages in [&web, &native] {
        assert_eq!(messages.len(), 1, "{messages:?}");
        assert!(
            messages[0].contains("does not use the argument `Field` hands it"),
            "{messages:?}"
        );
    }
}

#[test]
fn a_component_no_manifest_speaks_for_keeps_the_old_advice() {
    let source = "import { TextInput } from 'react-native'\n\
                  import { Other } from 'elsewhere'\n\
                  export function Name() {\n  return <Other>{() => <TextInput />}</Other>\n}\n";
    let web: Vec<_> = compiler()
        .compile(source.to_string(), None, None, None, None)
        .into_iter()
        .flat_map(|component| component.diagnostics)
        .filter(|d| d.code == "A11Y_MISSING_ACCESSIBLE_NAME")
        .collect();
    assert_eq!(web.len(), 1);
    assert!(web[0].message.contains("Add `accessibilityLabel`"));
}
