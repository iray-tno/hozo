//! The candidate map's dark half: the classes a paired theme token changes,
//! classified again against the dark palette (#2780).
//!
//! A compiled class gets a second `StyleSheet` entry behind `__hozoDark`. A
//! class resolved at run time has no such guard, and kept its light colour in
//! dark mode without a word. So the module carries the dark style of each
//! class that has one, and resolves through a second resolver built from the
//! same map with those in place. Only the differences are written: a class
//! without a paired token shares its style object, and with it every
//! composition table keyed by that object.

use super::*;
use std::collections::HashMap;

pub(super) struct DarkHalf<'n> {
    /// Entries of `darkStyles`.
    styles: String,
    pub(super) states: Vec<(&'n String, Vec<StateGroup>)>,
    /// Composition-table entries for the new style objects.
    pub(super) tables: String,
}

/// `None` when the theme pairs no token, or none the map uses.
pub(super) fn dark_half<'n>(
    class_names: &'n [String],
    theme: &Theme,
    light: &classify::Classified<'_>,
) -> Option<DarkHalf<'n>> {
    let dark = classify::classify_candidates(class_names, &theme.dark()?, &mut None);
    let light_styles: HashMap<&String, _> = light
        .supported
        .iter()
        .map(|(name, pairs)| (*name, pairs))
        .collect();
    let light_states: HashMap<&String, _> = light
        .states
        .iter()
        .map(|(name, groups)| (*name, groups))
        .collect();
    let mut styles = String::new();
    let mut tables = String::new();
    for (name, pairs) in &dark.supported {
        let Some(before) = light_styles.get(name) else {
            continue;
        };
        let gradient = code_of(&dark.gradients, name, |entry| &entry.code);
        let shadow = code_of(&dark.shadows, name, |entry| &entry.code);
        if pairs == *before
            && gradient == code_of(&light.gradients, name, |entry| &entry.code)
            && shadow == code_of(&light.shadows, name, |entry| &entry.code)
        {
            continue;
        }
        let body: Vec<String> = pairs
            .iter()
            .map(|(key, value)| format!("{key}: {value}"))
            .collect();
        styles.push_str(&format!("  {}: {{ {} }},\n", quote(name), body.join(", ")));
        let object = format!("darkStyles[{}]", quote(name));
        let filter = code_of(&dark.filters, name, |entry| &entry.code);
        for (table, code) in [
            ("gradients", gradient),
            ("shadows", shadow),
            ("filters", filter),
        ] {
            if let Some(code) = code {
                tables.push_str(&format!("{table}.set({object}, {code})\n"));
            }
        }
        if let Some((_, px)) = dark
            .leading_registers
            .iter()
            .find(|(other, _)| other == name)
        {
            tables.push_str(&format!(
                "leadingRegisters.set({object}, {{ lineHeight: {px} }})\n"
            ));
        }
    }
    let mut states = Vec::new();
    for (name, groups) in dark.states {
        let Some(before) = light_states.get(name) else {
            continue;
        };
        let same = groups.len() == before.len()
            && groups.iter().zip(before.iter()).all(|(dark, light)| {
                dark.pairs == light.pairs
                    && dark.gradient.as_ref().map(|entry| &entry.code)
                        == light.gradient.as_ref().map(|entry| &entry.code)
                    && dark.shadow.as_ref().map(|entry| &entry.code)
                        == light.shadow.as_ref().map(|entry| &entry.code)
            });
        if same {
            continue;
        }
        for (index, group) in groups.iter().enumerate() {
            let object = format!("darkStates[{}][{index}][1]", quote(name));
            for (table, code) in [
                (
                    "gradients",
                    group.gradient.as_ref().map(|entry| &entry.code),
                ),
                ("shadows", group.shadow.as_ref().map(|entry| &entry.code)),
                ("filters", group.filter.as_ref().map(|entry| &entry.code)),
            ] {
                if let Some(code) = code {
                    tables.push_str(&format!("{table}.set({object}, {code})\n"));
                }
            }
        }
        states.push((name, groups));
    }
    if styles.is_empty() && states.is_empty() {
        return None;
    }
    Some(DarkHalf {
        styles,
        states,
        tables,
    })
}

impl DarkHalf<'_> {
    /// `darkStyles`, and `darkStates` when a state differs.
    pub(super) fn write(&self, body: &mut String, emit_owner_ranks: bool) {
        body.push_str(&format!(
            "const darkStyles = {{\n  ...styles,\n{}}}\n\n",
            self.styles
        ));
        if !self.states.is_empty() {
            states::write_states(
                body,
                "const darkStates = {\n  ...states,\n",
                &self.states,
                emit_owner_ranks,
            );
        }
    }
}

fn code_of<'a, T>(
    entries: &'a [(&String, T)],
    name: &String,
    code: fn(&T) -> &String,
) -> Option<&'a String> {
    entries
        .iter()
        .find(|(other, _)| *other == name)
        .map(|(_, entry)| code(entry))
}
