//! Receipt for scripts/measure-static-contrast.mjs. Only contrast's theme
//! inputs are reconstructed; this is not another CSS or theme resolver.
use hozo_ir::{contrast::ContrastTarget, Theme, ThemeColor};
use serde_json::{json, Value};
use std::{collections::HashMap, env, fs};

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().expect(key)
}

fn color(value: &Value) -> ThemeColor {
    ThemeColor {
        oklch: text(value, "oklch").into(),
        hex: text(value, "hex").into(),
    }
}

fn main() {
    let config: Value = serde_json::from_str(
        &fs::read_to_string(env::args().nth(1).expect("config JSON")).unwrap(),
    )
    .unwrap();
    let mut colors = HashMap::new();
    let mut dark = HashMap::new();
    for entry in config["theme"]["colors"]
        .as_array()
        .expect("resolved colors")
    {
        colors.insert(text(entry, "token").to_owned(), color(entry));
        if entry["dark"].is_object() {
            dark.insert(text(entry, "token").to_owned(), color(&entry["dark"]));
        }
    }
    let web_colors = config["theme"]["webColors"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|entry| {
            (
                text(entry, "token").into(),
                (
                    text(entry, "value").into(),
                    entry["dark"].as_str().map(str::to_owned),
                ),
            )
        })
        .collect();
    // The compiler also receives the variable definitions behind Web tokens.
    // Dropping them makes a passing pair indistinguishable from abstention.
    let web_variables = config["theme"]["webVariables"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|entry| (text(entry, "name").into(), text(entry, "value").into()))
        .collect();
    let theme = Theme::with_dark(colors, dark, None, true)
        .with_web_colors(web_colors)
        .with_web_variables(web_variables);
    let sources: Vec<String> = config["sources"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s.as_str().unwrap().into())
        .collect();
    let files = config["files"].as_array().expect("source files");
    assert!(!files.is_empty(), "an empty corpus is not a passing audit");
    let receipt: Vec<Value> = files
        .iter()
        .map(|file| {
            let source = fs::read_to_string(text(file, "path")).unwrap();
            let mut parsed = hozo_parser::parse_tsx_for_web_with_helpers(
                &source,
                Some(&sources),
                None,
                &[],
                hozo_parser::ReactNativeCompat::OnlyFromOwner,
                &[],
            );
            assert!(
                parsed.syntax_errors.is_empty(),
                "syntax errors in {}",
                text(file, "path")
            );
            hozo_parser::order_module_tailwind_builtin(&mut parsed);
            let mut item =
                json!({"file": file["path"], "group": file["group"], "roots": parsed.roots.len()});
            for (name, target) in [
                ("web", ContrastTarget::Web),
                ("native", ContrastTarget::Native),
            ] {
                let (mut checked, mut unknown, mut diagnostics) = (0, 0, Vec::new());
                let mut reasons = std::collections::BTreeMap::new();
                for root in &parsed.roots {
                    let result = hozo_parser::audit_static_text_contrast_with_reasons(
                        root, &theme, target, |reason| *reasons.entry(reason).or_insert(0usize) += 1,
                    );
                    checked += result.checked;
                    unknown += result.unknown;
                    diagnostics.extend(result.diagnostics.into_iter().map(
                        |d| json!({"message":d.message,"start":d.span.start,"end":d.span.end}),
                    ));
                }
                assert_eq!(unknown, reasons.values().sum::<usize>());
                item[name] = json!({"checked":checked,"unknown":unknown,"unknownReasons":reasons,"diagnostics":diagnostics});
            }
            item
        })
        .collect();
    println!("{}", serde_json::to_string(&receipt).unwrap());
}
