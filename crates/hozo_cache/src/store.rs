//! The swappable half: where a snapshot is kept between processes.
//!
//! Everything above this boundary works in terms of `Snapshot`, so the
//! format can change to protobuf, SQLite, or something else without any
//! caller noticing.

use std::collections::BTreeMap;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

/// Bumped when the on-disk shape or the meaning of scanned names changes.
/// A snapshot written by a different version is discarded rather than migrated -- this is a cache,
/// so rebuilding it is cheap and always correct, while a half-understood
/// migration is neither.
///
/// 3: the scan subtracts only what the project's source list compiles, so a
/// snapshot from 2 is missing classes passed to same-named components.
/// 4: quoted source arrays no longer hide their literal candidates. An
/// unchanged file must be rescanned rather than retaining a version-3 miss.
/// 5: source-policy identity is part of the scan receipt; unchanged mtimes
/// cannot validate facts collected under a different trusted-source list.
/// 6: important syntax is retained as a recognized-but-unlowered candidate,
/// rather than missed or confused with a normal color value.
/// 7: `ios:`, `android:`, `native:` and `web:` are variants, so a class
/// written with one is a candidate now and was not before.
/// 8: `*:` and `**:` no longer end a name, so a class written with one is a
/// candidate now and was not before.
/// 9: `@` starts a name, so `@md:p-4` is a candidate and the `md:p-4` it was
/// read as is not.
pub const SNAPSHOT_VERSION: u32 = 10;

/// What one source file contributed.
///
/// Only the class *names* are stored, never the style properties they
/// resolve to. Names are a durable fact about the source; the properties
/// are derived from Hozo's utility table, and caching them would keep
/// serving the old values after that table changes.
/// Changing which names are discovered or subtracted does require bumping
/// the snapshot version: unchanged mtimes cannot repair an old missed name.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FileEntry {
    /// Modification time as milliseconds since the epoch, used only to
    /// decide whether a file needs rescanning.
    pub modified_ms: u64,
    pub class_names: Vec<String>,
    /// Whether the file named any Tailwind utility, read or not.
    ///
    /// Stored rather than derived from `class_names`, which holds only the
    /// classes the compiler could not read. A file with nothing but static
    /// `className="p-4"` contributes no candidates and still uses
    /// Tailwind, and `scanProject` never re-reads an unchanged file -- so
    /// on a warm start this is the only place the answer exists.
    #[serde(default)]
    pub uses_tailwind: bool,
}

/// The whole cache, as handed to and from a store.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Snapshot {
    pub version: u32,
    /// Opaque caller-owned scan policy, not theme/resolved style data.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source_policy: Option<String>,
    /// Keyed by source path. `BTreeMap` rather than `HashMap` so iteration
    /// order is stable -- generated CSS is written in this order, and it
    /// shouldn't churn between builds.
    pub files: BTreeMap<String, FileEntry>,
}

impl Snapshot {
    pub fn current() -> Self {
        Snapshot {
            version: SNAPSHOT_VERSION,
            source_policy: None,
            files: BTreeMap::new(),
        }
    }
}

/// A place a `Snapshot` can live.
///
/// Deliberately snapshot-oriented rather than per-key: a build always
/// needs every candidate at once (they become one stylesheet), so there's
/// no read pattern a per-key interface would serve better. An
/// implementation that prefers incremental writes can still buffer and
/// write on `store`.
pub trait SnapshotStore: Send + Sync {
    /// Missing or unreadable state is not an error -- it just means an
    /// empty cache, and the build rescans. Only genuine I/O trouble that a
    /// caller might want to report should surface here.
    fn load(&self) -> io::Result<Snapshot>;
    fn store(&self, snapshot: &Snapshot) -> io::Result<()>;
}

/// Keeps the snapshot as JSON on disk.
pub struct JsonFileStore {
    path: PathBuf,
}

impl JsonFileStore {
    pub fn new(path: impl Into<PathBuf>) -> Self {
        JsonFileStore { path: path.into() }
    }

    pub fn path(&self) -> &Path {
        &self.path
    }
}

impl SnapshotStore for JsonFileStore {
    fn load(&self) -> io::Result<Snapshot> {
        let text = match fs::read_to_string(&self.path) {
            Ok(text) => text,
            // No cache yet, which is the normal first-build case.
            Err(err) if err.kind() == io::ErrorKind::NotFound => return Ok(Snapshot::current()),
            Err(err) => return Err(err),
        };
        // A corrupt or older-format file is discarded rather than reported:
        // it costs one rescan, where failing the build would cost the user
        // a confusing error about a file they never wrote.
        let snapshot: Snapshot = match serde_json::from_str(&text) {
            Ok(snapshot) => snapshot,
            Err(_) => return Ok(Snapshot::current()),
        };
        if snapshot.version != SNAPSHOT_VERSION {
            return Ok(Snapshot::current());
        }
        Ok(snapshot)
    }

    fn store(&self, snapshot: &Snapshot) -> io::Result<()> {
        if let Some(parent) = self.path.parent() {
            fs::create_dir_all(parent)?;
        }
        // Written to a sibling and renamed, so an interrupted build (Ctrl-C
        // mid-write) can't leave a truncated file behind for the next one
        // to choke on. Rename is atomic on both platforms Hozo targets.
        let text = serde_json::to_string_pretty(snapshot)?;
        let (temp, mut file) = create_sibling(&self.path)?;
        let written = file.write_all(text.as_bytes());
        drop(file);
        let published = written.and_then(|()| fs::rename(&temp, &self.path));
        if published.is_err() {
            let _ = fs::remove_file(&temp);
        }
        match published {
            // Windows refuses to replace a file another process is replacing
            // or reading. That process's snapshot stands, and what this one
            // would have added costs a rescan, not the build.
            Err(err) if cfg!(windows) && err.kind() == io::ErrorKind::PermissionDenied => Ok(()),
            result => result,
        }
    }
}

/// A new file beside `path` that no other writer has.
///
/// Turbopack runs the loader in several processes over one cache. With one
/// name between them, the first rename took the file away and the second
/// failed the build. Not named by process id: WASI has none to give.
fn create_sibling(path: &Path) -> io::Result<(PathBuf, fs::File)> {
    static NEXT: AtomicU64 = AtomicU64::new(0);
    loop {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |elapsed| elapsed.as_nanos());
        let count = NEXT.fetch_add(1, Ordering::Relaxed);
        let temp = path.with_extension(format!("json.{nanos}-{count}.tmp"));
        match fs::File::create_new(&temp) {
            Ok(file) => return Ok((temp, file)),
            Err(err) if err.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(err) => return Err(err),
        }
    }
}

/// Holds the snapshot in memory only.
///
/// Not just a test double: it's the right store when persistence isn't
/// wanted (a one-shot production build has nothing to resume from), and it
/// keeps the trait honest by proving there's a second implementation.
#[derive(Default)]
pub struct MemoryStore {
    snapshot: std::sync::Mutex<Snapshot>,
}

impl MemoryStore {
    pub fn new() -> Self {
        MemoryStore {
            snapshot: std::sync::Mutex::new(Snapshot::current()),
        }
    }
}

impl SnapshotStore for MemoryStore {
    fn load(&self) -> io::Result<Snapshot> {
        Ok(self.snapshot.lock().expect("cache mutex poisoned").clone())
    }

    fn store(&self, snapshot: &Snapshot) -> io::Result<()> {
        *self.snapshot.lock().expect("cache mutex poisoned") = snapshot.clone();
        Ok(())
    }
}
