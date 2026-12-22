//! The value names one file exports, so a package's author can be told that
//! a name their `package.json` declares something about is not one of them
//! (#2852).
//!
//! From the file alone, like the other summaries: `export * from` is
//! returned as its specifier, for the caller to follow or to give up on.

use oxc_allocator::Allocator;
use oxc_parser::Parser;
use oxc_span::SourceType;
use oxc_syntax::module_record::{
    ExportExportName, ExportImportName, ImportImportName, ModuleRecord,
};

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
    let Exports { names, stars, .. } = read_exports(&ret.module_record);
    ModuleExports {
        names,
        stars,
        parsed: true,
    }
}

pub(crate) struct Exports {
    pub names: Vec<String>,
    pub stars: Vec<String>,
    /// `(name, specifier)` of each module exported whole under one name:
    /// `export * as ui from './ui'`, or a namespace import exported.
    pub namespaces: Vec<(String, String)>,
}

pub(crate) fn read_exports(module: &ModuleRecord) -> Exports {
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
    let mut namespaces: Vec<(String, String)> = module
        .indirect_export_entries
        .iter()
        .chain(&module.star_export_entries)
        .filter(|entry| !entry.is_type && matches!(entry.import_name, ExportImportName::All))
        .filter_map(|entry| {
            Some((
                named(&entry.export_name)?,
                entry.module_request.as_ref()?.name.to_string(),
            ))
        })
        .collect();
    for entry in &module.local_export_entries {
        let import = module.import_entries.iter().find(|import| {
            !import.is_type
                && matches!(import.import_name, ImportImportName::NamespaceObject)
                && entry.local_name.name() == Some(import.local_name.name)
        });
        if let (false, Some(name), Some(import)) =
            (entry.is_type, named(&entry.export_name), import)
        {
            namespaces.push((name, import.module_request.name.to_string()));
        }
    }
    namespaces.sort();
    Exports {
        names,
        stars,
        namespaces,
    }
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
    fn a_module_exported_whole_is_a_namespace() {
        let source = "import * as Inner from './inner'\n\
             import type * as Types from './types'\n\
             import { Field } from './field'\n\
             export * as parts from './parts'\n\
             export { Inner as Outer, Field }\n\
             export type { Types }\n";
        let allocator = Allocator::default();
        let ret = Parser::new(&allocator, source, SourceType::tsx()).parse();
        assert_eq!(
            read_exports(&ret.module_record).namespaces,
            [
                ("Outer".to_string(), "./inner".to_string()),
                ("parts".to_string(), "./parts".to_string()),
            ]
        );
    }

    #[test]
    fn says_so_when_the_file_does_not_parse() {
        assert!(!summarize_module_exports("export function (").parsed);
    }
}
