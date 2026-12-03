//! #2524 spike: lower one trusted class string on the device, to data.
//!
//! Web gets the candidate rules `@hozo/vite` would have written for those
//! classes; Native gets the `styles` / `unsupported` / `states` tables the
//! Metro candidate module would have held, as JSON, for
//! `createClassResolver` to take. Nothing returned is code to run.
//!
//! The Native tables are read back out of the module the compiler writes,
//! because the compiler only writes them as JavaScript. That reader is the
//! spike's, not a proposal: a kept version would have the compiler emit the
//! data it already has before formatting it.

use std::collections::HashMap;

use hozo_ir::{Theme, ThemeColor};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Number, Value};

/// The app-owned theme fixture: only what this one style case reads.
#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ThemeInput {
    pub spacing_px: Option<f64>,
    #[serde(default)]
    pub colors: HashMap<String, ColorInput>,
}

#[derive(Deserialize)]
pub struct ColorInput {
    pub oklch: String,
    pub hex: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Diagnostic {
    pub code: &'static str,
    pub class: Option<String>,
    pub message: String,
}

#[derive(Serialize)]
pub struct NativeTables {
    pub styles: Value,
    pub unsupported: Value,
    pub states: Value,
}

#[derive(Serialize)]
pub struct Compiled {
    /// The class names, deduplicated, in the order they were written.
    pub classes: Vec<String>,
    pub css: String,
    /// `None` when the classes need more than plain tables, such as a
    /// transform or gradient composer; `diagnostics` says which.
    pub native: Option<NativeTables>,
    pub diagnostics: Vec<Diagnostic>,
}

fn theme(input: ThemeInput) -> Theme {
    let colors = input
        .colors
        .into_iter()
        .map(|(name, color)| {
            let color = ThemeColor {
                oklch: color.oklch,
                hex: color.hex,
            };
            (name, color)
        })
        .collect();
    Theme::new(colors, input.spacing_px, true)
}

pub fn compile(classes: &str, theme_input: ThemeInput) -> Compiled {
    let theme = theme(theme_input);
    let mut names: Vec<String> = Vec::new();
    for name in classes.split_whitespace() {
        if !names.iter().any(|seen| seen == name) {
            names.push(name.to_string());
        }
    }
    let mut diagnostics = Vec::new();
    for name in &names {
        if hozo_parser::resolve_class_name(name).is_none() {
            diagnostics.push(Diagnostic {
                code: "UNRECOGNIZED_CLASS",
                class: Some(name.clone()),
                message: format!("`{name}` is not a utility Hozo can lower; it has no rule."),
            });
        }
    }
    #[cfg(feature = "web")]
    let css = hozo_web::render_builtin_candidate_stylesheet(&names, &theme);
    #[cfg(not(feature = "web"))]
    let css = String::new();
    #[cfg(feature = "native")]
    let module = hozo_native::render_candidate_module(&names, &theme);
    #[cfg(not(feature = "native"))]
    let module = String::new();
    let native = match native_tables(&module) {
        Ok(tables) => Some(tables),
        Err(reason) => {
            diagnostics.push(Diagnostic {
                code: "NATIVE_NEEDS_CODE",
                class: None,
                message: reason,
            });
            None
        }
    };
    Compiled {
        classes: names,
        css,
        native,
        diagnostics,
    }
}

pub fn compile_json(classes: &str, theme_json: &str) -> String {
    let input = if theme_json.trim().is_empty() {
        Ok(ThemeInput::default())
    } else {
        serde_json::from_str::<ThemeInput>(theme_json)
    };
    let compiled = match input {
        Ok(input) => compile(classes, input),
        Err(error) => Compiled {
            classes: Vec::new(),
            css: String::new(),
            native: None,
            diagnostics: vec![Diagnostic {
                code: "INVALID_THEME",
                class: None,
                message: error.to_string(),
            }],
        },
    };
    serde_json::to_string(&compiled).expect("plain data serializes")
}

/// The three tables, if the module is nothing but them: the resolver call
/// takes exactly those, and there are no transitions.
fn native_tables(module: &str) -> Result<NativeTables, String> {
    const PLAIN: [&str; 2] = [
        "createClassResolver(styles, unsupported, undefined, states)",
        "createClassResolver(styles, unsupported)",
    ];
    if !PLAIN.iter().any(|call| module.contains(call)) {
        return Err("these classes need a composer (transform, filter, gradient, shadow or text metrics) that only the generated module carries".into());
    }
    if !module.contains("export const hozoClassTransitions = {}") {
        return Err("a transition utility needs the generated module's transition table".into());
    }
    let table = |name: &str| -> Result<Value, String> {
        let marker = format!("const {name} = ");
        match module.find(&marker) {
            Some(at) => Literal::new(&module[at + marker.len()..]).value(),
            None => Ok(Value::Object(Map::new())),
        }
    };
    Ok(NativeTables {
        styles: table("styles")?,
        unsupported: table("unsupported")?,
        states: table("states")?,
    })
}

/// Reads the JavaScript literals the candidate module is written in:
/// objects, arrays, strings, numbers, booleans and `undefined`.
struct Literal<'a> {
    rest: &'a str,
}

impl<'a> Literal<'a> {
    fn new(source: &'a str) -> Self {
        Literal { rest: source }
    }

    fn skip_space(&mut self) {
        self.rest = self.rest.trim_start();
    }

    fn eat(&mut self, token: char) -> bool {
        self.skip_space();
        if self.rest.starts_with(token) {
            self.rest = &self.rest[token.len_utf8()..];
            true
        } else {
            false
        }
    }

    fn value(&mut self) -> Result<Value, String> {
        self.skip_space();
        let first = self.rest.chars().next().ok_or("unexpected end of module")?;
        match first {
            '{' => self.object(),
            '[' => self.array(),
            '\'' | '"' => self.string().map(Value::String),
            '-' | '0'..='9' | '.' => self.number(),
            _ => {
                let word = self.word();
                match word {
                    "true" => Ok(Value::Bool(true)),
                    "false" => Ok(Value::Bool(false)),
                    "null" | "undefined" => Ok(Value::Null),
                    _ => Err(format!("not a literal: `{word}`")),
                }
            }
        }
    }

    fn word(&mut self) -> &'a str {
        let end = self
            .rest
            .find(|c: char| !(c.is_alphanumeric() || c == '_' || c == '$'))
            .unwrap_or(self.rest.len());
        let (word, rest) = self.rest.split_at(end);
        self.rest = rest;
        word
    }

    fn object(&mut self) -> Result<Value, String> {
        self.eat('{');
        let mut map = Map::new();
        loop {
            if self.eat('}') {
                return Ok(Value::Object(map));
            }
            self.skip_space();
            let key = if self.rest.starts_with(['\'', '"']) {
                self.string()?
            } else {
                self.word().to_string()
            };
            if key.is_empty() || !self.eat(':') {
                return Err("malformed object key".into());
            }
            let value = self.value()?;
            map.insert(key, value);
            if !self.eat(',') && !self.rest.trim_start().starts_with('}') {
                return Err("expected `,` or `}`".into());
            }
        }
    }

    fn array(&mut self) -> Result<Value, String> {
        self.eat('[');
        let mut items = Vec::new();
        loop {
            if self.eat(']') {
                return Ok(Value::Array(items));
            }
            items.push(self.value()?);
            if !self.eat(',') && !self.rest.trim_start().starts_with(']') {
                return Err("expected `,` or `]`".into());
            }
        }
    }

    fn string(&mut self) -> Result<String, String> {
        let quote = self.rest.chars().next().ok_or("unexpected end")?;
        let mut out = String::new();
        let mut chars = self.rest[1..].char_indices();
        while let Some((index, c)) = chars.next() {
            match c {
                c if c == quote => {
                    self.rest = &self.rest[1 + index + 1..];
                    return Ok(out);
                }
                '\\' => match chars.next().map(|(_, c)| c) {
                    Some('n') => out.push('\n'),
                    Some('t') => out.push('\t'),
                    Some('u') => {
                        let hex: String = (0..4)
                            .filter_map(|_| chars.next().map(|(_, c)| c))
                            .collect();
                        let code = u32::from_str_radix(&hex, 16).map_err(|_| "bad \\u escape")?;
                        out.push(char::from_u32(code).ok_or("bad \\u escape")?);
                    }
                    Some(other) => out.push(other),
                    None => break,
                },
                c => out.push(c),
            }
        }
        Err("unterminated string".into())
    }

    fn number(&mut self) -> Result<Value, String> {
        let end = self
            .rest
            .find(|c: char| !(c.is_ascii_digit() || matches!(c, '-' | '+' | '.' | 'e' | 'E')))
            .unwrap_or(self.rest.len());
        let (text, rest) = self.rest.split_at(end);
        self.rest = rest;
        let parsed: f64 = text
            .parse()
            .map_err(|_| format!("not a number: `{text}`"))?;
        Number::from_f64(parsed)
            .map(Value::Number)
            .ok_or_else(|| format!("not a finite number: `{text}`"))
    }
}

#[cfg(target_arch = "wasm32")]
mod wasm {
    use wasm_bindgen::prelude::wasm_bindgen;

    /// JSON in, JSON out: one call, and no shape declared twice.
    #[wasm_bindgen(js_name = compileStyle)]
    pub fn compile_style(classes: &str, theme_json: &str) -> String {
        super::compile_json(classes, theme_json)
    }
}

/// The C ABI a React Native TurboModule calls. The caller frees the result
/// with `hozo_style_free`.
#[cfg(not(target_arch = "wasm32"))]
mod c_abi {
    use std::ffi::{c_char, CStr, CString};

    /// # Safety
    /// Both arguments are NUL-terminated UTF-8, or null for empty.
    #[no_mangle]
    pub unsafe extern "C" fn hozo_style_compile(
        classes: *const c_char,
        theme_json: *const c_char,
    ) -> *mut c_char {
        let read = |pointer: *const c_char| {
            if pointer.is_null() {
                String::new()
            } else {
                CStr::from_ptr(pointer).to_string_lossy().into_owned()
            }
        };
        let out = super::compile_json(&read(classes), &read(theme_json));
        CString::new(out).unwrap_or_default().into_raw()
    }

    /// # Safety
    /// `pointer` came from `hozo_style_compile` and is freed once.
    #[no_mangle]
    pub unsafe extern "C" fn hozo_style_free(pointer: *mut c_char) {
        if !pointer.is_null() {
            drop(CString::from_raw(pointer));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_arbitrary_colour_with_a_disabled_state_lowers_to_data_on_both_targets() {
        let out = compile(
            "bg-[#7c3aed] disabled:opacity-50 bg-[#7c3aed]",
            ThemeInput::default(),
        );
        assert_eq!(out.classes, ["bg-[#7c3aed]", "disabled:opacity-50"]);
        assert!(out.css.contains("background-color: #7c3aed"), "{}", out.css);
        let native = out.native.expect("plain tables");
        assert_eq!(
            native.styles,
            serde_json::json!({ "bg-[#7c3aed]": { "backgroundColor": "#7c3aed" } })
        );
        assert_eq!(
            native.states,
            serde_json::json!({ "disabled:opacity-50": [[["disabled"], { "opacity": 0.5 }]] })
        );
        assert!(out.diagnostics.is_empty(), "{:?}", out.diagnostics);
    }

    #[test]
    fn a_theme_colour_comes_from_the_fixture() {
        let theme: ThemeInput = serde_json::from_str(
            r##"{"colors":{"brand":{"oklch":"oklch(0.5 0.2 300)","hex":"#7c3aed"}}}"##,
        )
        .unwrap();
        let native = compile("bg-brand", theme).native.unwrap();
        assert_eq!(native.styles["bg-brand"]["backgroundColor"], "#7c3aed");
    }

    #[test]
    fn what_needs_code_or_is_unknown_says_so() {
        let out = compile("rotate-45 not-a-utility", ThemeInput::default());
        assert!(out.native.is_none());
        let codes: Vec<_> = out.diagnostics.iter().map(|d| d.code).collect();
        assert_eq!(codes, ["UNRECOGNIZED_CLASS", "NATIVE_NEEDS_CODE"]);
    }
}
