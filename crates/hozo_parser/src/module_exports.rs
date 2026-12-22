//! The value names one file exports, so a package's author can be told that
//! a name their `package.json` declares something about is not one of them
//! (#2852).
//!
//! From the file alone, like the other summaries: `export * from` is
//! returned as its specifier, for the caller to follow or to give up on.

use oxc_allocator::Allocator;
use oxc_parser::Parser;
use oxc_span::SourceType;
use oxc_syntax::module_record::{ExportExportName, ModuleRecord};

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct ModuleExports {
    /// Every name the file exports a value under, sorted; `default` for a
    /// default export. Types are left out: a declaration about one is wrong.
    pub names: Vec<String>,
    /// The specifier of each `export * from`, in source order.
    pub stars: Vec<String>,
    /// False when the file did not parse, so `names` says nothing.
    pub parsed: bool,
}

pub fn summarize_module_exports(source: &str) -> ModuleExports {
    let allocator = Allocator::default();
    let source_type = SourceType::from_extension("tsx").expect("\"tsx\" is a known extension");
    let ret = Parser::new(&allocator, source, source_type).parse();
    if !ret.diagnostics.is_empty() {
        return ModuleExports::default();
    }
    let (names, stars) = read_exports(&ret.module_record);
    ModuleExports {
        names,
        stars,
        parsed: true,
    }
}

/// `ModuleExports::names` and `ModuleExports::stars`.
pub(crate) fn read_exports(module: &ModuleRecord) -> (Vec<String>, Vec<String>) {
    let named = |name: &ExportExportName| match name {
        ExportExportName::Name(name) => Some(name.name.to_string()),
        ExportExportName::Default(_) => Some("default".to_string()),
        ExportExportName::Null => None,
    };
    let mut names: Vec<String> = module
        .local_export_entries
        .iter()
        .chain(&module.indirect_export_entries)
        .filter(|entry| !entry.is_type)
        .filter_map(|entry| named(&entry.export_name))
        .collect();
    names.sort();
    names.dedup();
    let stars = module
        .star_export_entries
        .iter()
        .filter(|entry| !entry.is_type)
        .filter_map(|entry| Some(entry.module_request.as_ref()?.name.to_string()))
        .collect();
    (names, stars)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lists_every_value_export_and_leaves_types_out() {
        let exports = summarize_module_exports(
            "import { Inner } from './inner'\n\
             export function Field() {}\n\
             export const Label = () => null, other = 1\n\
             export { Inner as Outer }\n\
             export { Hint } from './hint'\n\
             export * as parts from './parts'\n\
             export type Props = {}\n\
             export type { Shape } from './shape'\n\
             export default Field\n",
        );
        assert!(exports.parsed);
        assert_eq!(
            exports.names,
            ["Field", "Hint", "Label", "Outer", "default", "other", "parts"]
        );
        assert!(exports.stars.is_empty());
    }

    #[test]
    fn returns_star_exports_to_follow() {
        let exports = summarize_module_exports(
            "export * from './field'\nexport * from 'other-lib'\nexport type * from './types'\n",
        );
        assert_eq!(exports.stars, ["./field", "other-lib"]);
        assert!(exports.names.is_empty());
    }

    #[test]
    fn says_so_when_the_file_does_not_parse() {
        assert!(!summarize_module_exports("export function (").parsed);
    }
}
