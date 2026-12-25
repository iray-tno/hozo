//! A panic that reaches Node ends the process, a dev server included, and
//! does not say which file was being compiled. `catch_unwind` makes it an
//! exception, which the bundler reports with the file's name. napi has no
//! setting for a whole crate, so this checks each function has it.
//!
//! The WebAssembly build aborts on a panic whatever this says.

use std::path::Path;

#[test]
fn every_exported_function_turns_a_panic_into_an_exception() {
    let src = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let (mut exported, mut bare) = (0, Vec::new());
    for entry in std::fs::read_dir(src).unwrap() {
        let path = entry.unwrap().path();
        let text = std::fs::read_to_string(&path).unwrap();
        let mut attribute: Option<String> = None;
        for line in text.lines().map(str::trim) {
            if line.starts_with("#[napi") {
                attribute = Some(line.to_string());
            } else if line.starts_with("pub ") || line.starts_with("impl ") {
                let Some(attribute) = attribute.take() else {
                    continue;
                };
                if !line.starts_with("pub fn ") {
                    continue;
                }
                exported += 1;
                if !attribute.contains("catch_unwind") {
                    bare.push(format!("{}: {line}", path.display()));
                }
            }
        }
    }
    // A count of nothing would mean this stopped recognizing them.
    assert!(exported > 50, "found only {exported} exported functions");
    assert!(bare.is_empty(), "write #[napi(catch_unwind)] on: {bare:#?}");
}
