//! Build cache for Hozo's candidate-class scan.
//!
//! Two layers, split so the second can be replaced without touching the
//! first:
//!
//! - `CandidateCache` -- the API callers use. Shaped around what the scan
//!   actually needs (is this file still current? what's the union of every
//!   file's candidates?) rather than being a general-purpose key/value
//!   store, because a general one would have to answer questions nothing
//!   asks and would make the staleness rule someone else's problem.
//! - `SnapshotStore` -- where the data rests between processes. JSON on
//!   disk today; swapping in protobuf, SQLite, or anything else means
//!   writing one impl and changing one constructor call.
//!
//! **Ownership note.** The scan is a main-process job: Vite's plugin
//! container is single-process, and Metro runs `transform` in `jest-worker`
//! subprocesses but its config layer is not. Keeping scanning out of
//! per-file transforms means there is exactly one writer, which is why a
//! single shared file is safe here without locking.

mod store;

use std::collections::{BTreeMap, HashSet};

pub use store::{FileEntry, JsonFileStore, MemoryStore, Snapshot, SnapshotStore, SNAPSHOT_VERSION};

/// Tracks which candidate classes each source file contributes, and which
/// files still need scanning.
pub struct CandidateCache {
    store: Box<dyn SnapshotStore>,
    snapshot: Snapshot,
    /// Candidate -> number of source files contributing it. Derived from the
    /// snapshot on open, so the durable format remains source facts only.
    references: BTreeMap<String, usize>,
    dirty: bool,
}

impl CandidateCache {
    /// Reads whatever the store has. A missing, corrupt, or older-format
    /// snapshot yields an empty cache rather than an error -- rebuilding is
    /// cheap and always correct.
    pub fn open(store: Box<dyn SnapshotStore>) -> Self {
        let snapshot = store.load().unwrap_or_else(|_| Snapshot::current());
        let mut references = BTreeMap::new();
        for entry in snapshot.files.values() {
            for class_name in &entry.class_names {
                *references.entry(class_name.clone()).or_insert(0) += 1;
            }
        }
        CandidateCache {
            store,
            snapshot,
            references,
            dirty: false,
        }
    }

    /// Whether `path`'s entry is present and matches `modified_ms`, i.e.
    /// the file hasn't changed since it was scanned.
    pub fn is_current(&self, path: &str, modified_ms: u64) -> bool {
        self.snapshot
            .files
            .get(path)
            .is_some_and(|e| e.modified_ms == modified_ms)
    }

    /// Borrow one scan's source facts without re-reading or re-parsing it.
    /// Adapters can retain these alongside a bundler's cached transform;
    /// the adapter, not an mtime, must validate that transform's identity.
    pub fn file_entry(&self, path: &str) -> Option<&FileEntry> {
        self.snapshot.files.get(path)
    }

    /// Establish scan meaning before accepting any persisted file facts.
    /// Native's trusted primitive sources change which classes a scan subtracts;
    /// an equal mtime alone is therefore insufficient after config changes.
    pub fn set_source_policy(&mut self, policy: String) {
        if self.snapshot.source_policy.as_deref() == Some(&policy) {
            return;
        }
        self.snapshot.files.clear();
        self.references.clear();
        self.snapshot.source_policy = Some(policy);
        self.dirty = true;
    }

    /// Records what a scan of `path` found, replacing any earlier entry.
    ///
    /// Returns whether the file's *candidates* changed -- not whether
    /// anything was written. Saving a file with no class edits bumps its
    /// mtime, which the cache must store but which leaves the generated
    /// stylesheet byte-identical; callers use this to skip rewriting it.
    pub fn record(
        &mut self,
        path: &str,
        modified_ms: u64,
        class_names: Vec<String>,
        uses_tailwind: bool,
    ) -> bool {
        let entry = FileEntry {
            modified_ms,
            class_names,
            uses_tailwind,
        };
        if self.snapshot.files.get(path) == Some(&entry) {
            return false;
        }

        let previous = self.snapshot.files.insert(path.to_string(), entry.clone());
        let changed = previous.as_ref().map(|old| &old.class_names) != Some(&entry.class_names)
            || previous.as_ref().map(|old| old.uses_tailwind) != Some(entry.uses_tailwind);
        if changed {
            if let Some(old) = previous {
                self.remove_references(&old.class_names);
            }
            self.add_references(&entry.class_names);
        }
        self.dirty = true;
        changed
    }

    /// Whether any file in the project names a Tailwind utility.
    ///
    /// What the Web integrations emit the base layer for. Walks the files
    /// rather than keeping a count: it is asked once per regeneration of
    /// the candidate stylesheet, not per file.
    pub fn uses_tailwind(&self) -> bool {
        self.snapshot
            .files
            .values()
            .any(|entry| entry.uses_tailwind)
    }

    /// Drops a file's entry -- for when a source file is deleted, so its
    /// candidates stop appearing in the union. Returns whether anything was
    /// there to drop.
    pub fn forget(&mut self, path: &str) -> bool {
        if let Some(removed) = self.snapshot.files.remove(path) {
            self.remove_references(&removed.class_names);
            self.dirty = true;
            true
        } else {
            false
        }
    }

    /// Drops entries for files that were not present in the latest complete
    /// project walk. This closes the restart gap left by file-watcher delete
    /// events: a file removed while the bundler was stopped must not keep
    /// contributing candidates forever.
    pub fn retain_files(&mut self, paths: Vec<String>) -> usize {
        let present: HashSet<String> = paths.into_iter().collect();
        let missing: Vec<String> = self
            .snapshot
            .files
            .keys()
            .filter(|path| !present.contains(*path))
            .cloned()
            .collect();
        for path in &missing {
            self.forget(path);
        }
        missing.len()
    }

    /// Every candidate class across every file, deduplicated and sorted.
    ///
    /// Sorted rather than in insertion order so the generated stylesheet
    /// is byte-identical between builds that saw the same files in a
    /// different order.
    pub fn union(&self) -> Vec<String> {
        self.references.keys().cloned().collect()
    }

    /// Number of files tracked. Mostly for diagnostics.
    pub fn len(&self) -> usize {
        self.snapshot.files.len()
    }

    pub fn is_empty(&self) -> bool {
        self.snapshot.files.is_empty()
    }

    fn add_references(&mut self, class_names: &[String]) {
        for class_name in class_names {
            *self.references.entry(class_name.clone()).or_insert(0) += 1;
        }
    }

    fn remove_references(&mut self, class_names: &[String]) {
        for class_name in class_names {
            let remove = match self.references.get_mut(class_name) {
                Some(count) if *count > 1 => {
                    *count -= 1;
                    false
                }
                Some(_) => true,
                None => false,
            };
            if remove {
                self.references.remove(class_name);
            }
        }
    }

    /// Writes the snapshot back if anything changed. A no-op otherwise, so
    /// callers can persist freely without rewriting an unchanged file on
    /// every rebuild.
    pub fn persist(&mut self) -> std::io::Result<()> {
        if !self.dirty {
            return Ok(());
        }
        self.store.store(&self.snapshot)?;
        self.dirty = false;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn in_memory() -> CandidateCache {
        CandidateCache::open(Box::new(MemoryStore::new()))
    }

    #[test]
    fn union_deduplicates_across_files_and_is_sorted() {
        let mut cache = in_memory();
        cache.record("b.tsx", 1, vec!["p-4".into(), "gap-2".into()], true);
        cache.record("a.tsx", 1, vec!["p-4".into(), "flex-1".into()], true);
        assert_eq!(cache.union(), vec!["flex-1", "gap-2", "p-4"]);
    }

    #[test]
    fn a_shared_candidate_survives_until_its_last_file_leaves() {
        let mut cache = in_memory();
        cache.record("a.tsx", 1, vec!["p-4".into()], true);
        cache.record("b.tsx", 1, vec!["p-4".into()], true);

        cache.forget("a.tsx");
        assert_eq!(cache.union(), vec!["p-4"]);
        cache.forget("b.tsx");
        assert!(cache.union().is_empty());
    }

    #[test]
    fn replacing_a_files_candidates_updates_only_its_references() {
        let mut cache = in_memory();
        cache.record("a.tsx", 1, vec!["p-4".into(), "gap-2".into()], true);
        cache.record("b.tsx", 1, vec!["p-4".into()], true);

        cache.record("a.tsx", 2, vec!["m-4".into()], true);
        assert_eq!(cache.union(), vec!["m-4", "p-4"]);
    }

    #[test]
    fn is_current_tracks_modification_time() {
        let mut cache = in_memory();
        assert!(
            !cache.is_current("a.tsx", 1),
            "unknown file is never current"
        );
        cache.record("a.tsx", 1, vec!["p-4".into()], true);
        assert!(cache.is_current("a.tsx", 1));
        assert!(!cache.is_current("a.tsx", 2), "a newer mtime means rescan");
    }

    #[test]
    fn forget_removes_a_deleted_file_from_the_union() {
        let mut cache = in_memory();
        cache.record("a.tsx", 1, vec!["p-4".into()], true);
        cache.forget("a.tsx");
        assert!(cache.union().is_empty());
    }

    #[test]
    fn retain_files_sweeps_entries_missing_from_a_complete_walk() {
        let mut cache = in_memory();
        cache.record("a.tsx", 1, vec!["p-4".into()], true);
        cache.record("b.tsx", 1, vec!["gap-2".into()], true);

        assert_eq!(cache.retain_files(vec!["b.tsx".into()]), 1);
        assert_eq!(cache.union(), vec!["gap-2"]);
        assert_eq!(cache.retain_files(vec!["b.tsx".into()]), 0);
    }

    #[test]
    fn record_reports_candidate_changes_not_mere_rewrites() {
        let mut cache = in_memory();
        assert!(
            cache.record("a.tsx", 1, vec!["p-4".into()], true),
            "a new file is a change"
        );
        assert!(
            !cache.record("a.tsx", 2, vec!["p-4".into()], true),
            "a touched file with the same classes leaves the stylesheet identical"
        );
        assert!(
            cache.is_current("a.tsx", 2),
            "...but the new mtime is still stored"
        );
        assert!(cache.record("a.tsx", 3, vec!["p-8".into()], true));
    }

    #[test]
    fn persist_is_a_no_op_when_nothing_changed() {
        let mut cache = in_memory();
        cache.record("a.tsx", 1, vec!["p-4".into()], true);
        cache.persist().unwrap();
        // Re-recording identical content must not mark it dirty again.
        cache.record("a.tsx", 1, vec!["p-4".into()], true);
        assert!(!cache.dirty);
    }

    #[test]
    fn builds_that_save_at_the_same_time_do_not_fail_one_another() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("candidates.json");
        std::thread::scope(|scope| {
            for _ in 0..4 {
                scope.spawn(|| {
                    let mut cache = CandidateCache::open(Box::new(JsonFileStore::new(&path)));
                    for modified in 0..200 {
                        cache.record("a.tsx", modified, vec![format!("p-{modified}")], true);
                        cache.persist().unwrap();
                    }
                });
            }
        });
        let left: Vec<_> = std::fs::read_dir(dir.path())
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(left, ["candidates.json"]);
        let saved = CandidateCache::open(Box::new(JsonFileStore::new(&path)));
        assert_eq!(saved.union().len(), 1);
    }

    #[test]
    fn a_snapshot_survives_a_round_trip_through_json() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("candidates.json");

        let mut cache = CandidateCache::open(Box::new(JsonFileStore::new(&path)));
        cache.record("a.tsx", 7, vec!["p-4".into()], true);
        cache.persist().unwrap();

        let reopened = CandidateCache::open(Box::new(JsonFileStore::new(&path)));
        assert_eq!(reopened.union(), vec!["p-4"]);
        assert!(reopened.is_current("a.tsx", 7));
    }

    #[test]
    fn a_corrupt_snapshot_is_discarded_rather_than_failing_the_build() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("candidates.json");
        std::fs::write(&path, "{ this is not json").unwrap();

        let cache = CandidateCache::open(Box::new(JsonFileStore::new(&path)));
        assert!(cache.is_empty(), "should fall back to an empty cache");
    }

    #[test]
    fn a_snapshot_from_another_version_is_discarded() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("candidates.json");
        std::fs::write(
            &path,
            r#"{"version":999,"files":{"a.tsx":{"modified_ms":1,"class_names":["p-4"]}}}"#,
        )
        .unwrap();

        let cache = CandidateCache::open(Box::new(JsonFileStore::new(&path)));
        assert!(
            cache.is_empty(),
            "a format we don't understand must not be trusted"
        );
    }

    #[test]
    fn pre_quoted_array_scan_results_are_discarded_even_with_the_same_mtime() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("candidates.json");
        std::fs::write(&path,
            r#"{"version":3,"files":{"Array.tsx":{"modified_ms":1,"class_names":[],"uses_tailwind":false}}}"#,
        ).unwrap();
        let mut cache = CandidateCache::open(Box::new(JsonFileStore::new(&path)));
        assert!(!cache.is_current("Array.tsx", 1));
        cache.record("Array.tsx", 1, vec!["p-4".into()], true);
        assert_eq!(cache.union(), vec!["p-4"]);
        assert!(cache.uses_tailwind());
    }

    #[test]
    fn the_same_cache_works_over_a_different_store() {
        // The point of the split: callers never mention the format.
        for store in [
            Box::new(MemoryStore::new()) as Box<dyn SnapshotStore>,
            Box::new(JsonFileStore::new(
                tempfile::tempdir().unwrap().path().join("c.json"),
            )),
        ] {
            let mut cache = CandidateCache::open(store);
            cache.record("a.tsx", 1, vec!["p-4".into()], true);
            assert_eq!(cache.union(), vec!["p-4"]);
            cache.persist().unwrap();
        }
    }

    #[test]
    fn uses_tailwind_is_true_while_any_file_says_so() {
        // Separate from the candidate union on purpose: a file whose
        // Tailwind is all static contributes no candidates at all, so an
        // empty union is no evidence that a project is Tailwind-free.
        let mut cache = in_memory();
        cache.record("a.tsx", 1, vec![], true);
        cache.record("b.tsx", 1, vec![], false);
        assert!(cache.union().is_empty());
        assert!(cache.uses_tailwind());

        cache.forget("a.tsx");
        assert!(
            !cache.uses_tailwind(),
            "the last Tailwind file left and the answer did not"
        );
    }

    #[test]
    fn dropping_the_last_utility_is_a_change_worth_reporting() {
        // Callers regenerate the stylesheets when `record` returns true,
        // and the base layer is one of them. Same candidates, different
        // answer, and returning false would leave a reset behind.
        let mut cache = in_memory();
        cache.record("a.tsx", 1, vec![], true);
        assert!(cache.record("a.tsx", 2, vec![], false));
    }

    #[test]
    fn file_facts_preserve_static_tailwind_and_do_not_invent_missing_scans() {
        let mut cache = in_memory();
        assert!(cache.file_entry("missing.tsx").is_none());
        cache.record("static.tsx", 1, vec![], true);
        let entry = cache.file_entry("static.tsx").unwrap();
        assert!(entry.class_names.is_empty());
        assert!(entry.uses_tailwind);
        assert_eq!(entry.modified_ms, 1);
        cache.record("static.tsx", 2, vec!["bg-red-500".into()], true);
        assert_eq!(
            cache.file_entry("static.tsx").unwrap().class_names,
            ["bg-red-500"]
        );
        cache.forget("static.tsx");
        assert!(cache.file_entry("static.tsx").is_none());
    }

    #[test]
    fn unchanged_policy_preserves_facts_but_replacement_clears_every_derived_answer() {
        let mut cache = in_memory();
        cache.set_source_policy("one".into());
        cache.record("a", 1, vec!["p-4".into()], true);
        cache.set_source_policy("one".into());
        assert!(cache.is_current("a", 1));
        assert_eq!(cache.union(), ["p-4"]);
        cache.set_source_policy("two".into());
        assert!(!cache.is_current("a", 1));
        assert!(cache.file_entry("a").is_none());
        assert!(cache.union().is_empty());
        assert!(!cache.uses_tailwind());
    }
}
