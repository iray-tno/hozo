//! Components that forward text styles to a child, summarized for JS.

use napi_derive::napi;

/// One package's text forwarding, as its manifest lists it.
#[napi(object)]
pub struct TextForwardingModule {
    /// The specifier a caller imports the components from.
    pub module: String,
    pub components: Vec<ForwardingComponent>,
}

/// One package's control names, as its manifest lists them (#2852).
#[napi(object)]
pub struct ControlNamesModule {
    /// The specifier a caller imports the components from.
    pub module: String,
    pub components: Vec<ControlNamesComponent>,
}

#[napi(object)]
pub struct ControlNamesComponent {
    pub name: String,
    pub web: Option<Vec<String>>,
    pub native: Option<Vec<String>>,
}

/// Primitive-named bindings a file must not have lowered.
///
/// One implementation of the rule, shared with the backends: the Native
/// transform has its own guards that need to tell a component Hozo
/// declined from one it failed to lower.
#[napi(object)]
pub struct TextForwardingSummary {
    pub components: Vec<ForwardingComponent>,
    pub reexports: Vec<ForwardingReexport>,
    /// Every value name the file exports itself, which win over a star.
    pub exports: Vec<String>,
    /// The specifier of each `export * from`.
    pub stars: Vec<String>,
    /// Each module exported whole under one name: `export * as ui from`.
    pub namespaces: Vec<ForwardingNamespace>,
}

#[napi(object)]
pub struct ForwardingComponent {
    pub name: String,
    pub props: Vec<ForwardingProp>,
    pub variants: Vec<ForwardingVariant>,
    pub disabled_prop: Option<String>,
    /// Absent in a manifest written before #974 said it, which is false.
    pub host_states: Option<bool>,
    /// `plain` or `all`; see `hozo_parser::TextPublication`. Absent for
    /// none, and for a host that shares its state, which publishes all.
    pub publishes_text: Option<String>,
}

#[napi(object)]
pub struct ForwardingProp {
    pub name: String,
    pub default: Option<String>,
    pub values: Vec<String>,
}

#[napi(object)]
pub struct ForwardingVariant {
    pub when: Vec<String>,
    pub classes: String,
}

#[napi(object)]
pub struct ForwardingNamespace {
    pub specifier: String,
    pub exported: String,
}

#[napi(object)]
pub struct ForwardingReexport {
    pub specifier: String,
    pub imported: String,
    pub exported: String,
}

/// What each exported component hands its children as text styles (#950).
///
/// Computed from one file alone, so a package can ship it in its manifest
/// and a caller's build can read it without the component's source.
#[napi(catch_unwind)]
pub fn summarize_text_forwarding(source: String) -> TextForwardingSummary {
    let summary = hozo_parser::summarize_text_forwarding(&source);
    TextForwardingSummary {
        components: summary
            .components
            .into_iter()
            .map(|component| ForwardingComponent {
                name: component.name,
                props: component
                    .props
                    .into_iter()
                    .map(|prop| ForwardingProp {
                        name: prop.name,
                        default: prop.default,
                        values: prop.values,
                    })
                    .collect(),
                variants: component
                    .variants
                    .into_iter()
                    .map(|variant| ForwardingVariant {
                        when: variant.when,
                        classes: variant.classes,
                    })
                    .collect(),
                disabled_prop: component.disabled_prop,
                host_states: Some(component.host_states),
                publishes_text: match component.publishes {
                    hozo_parser::TextPublication::Plain => Some("plain".to_string()),
                    hozo_parser::TextPublication::All if !component.host_states => {
                        Some("all".to_string())
                    }
                    _ => None,
                },
            })
            .collect(),
        reexports: summary
            .reexports
            .into_iter()
            .map(|r| ForwardingReexport {
                specifier: r.specifier,
                imported: r.imported,
                exported: r.exported,
            })
            .collect(),
        exports: summary.exports,
        stars: summary.stars,
        namespaces: summary
            .namespaces
            .into_iter()
            .map(|n| ForwardingNamespace {
                specifier: n.specifier,
                exported: n.exported,
            })
            .collect(),
    }
}

/// An exported component whose render prop's argument names the control.
#[napi(object)]
pub struct NamedControl {
    pub name: String,
    /// The argument's props that carry the name, sorted. Empty when the
    /// component forwards its children instead.
    pub keys: Vec<String>,
    /// The imported component it hands its children to, unread.
    pub forwards: Option<ControlForward>,
}

#[napi(object)]
pub struct ControlForward {
    /// The specifier as the file imports it.
    pub module: String,
    pub name: String,
}

/// Which props of a render prop's argument name the control, per exported
/// component (#2852).
///
/// From one file alone, like the text forwarding: a package publishes it in
/// its manifest, one list per platform, and a caller's compile can tell a
/// control wired to its label from one that is not.
#[napi(catch_unwind)]
pub fn summarize_control_names(source: String) -> Vec<NamedControl> {
    hozo_parser::summarize_control_names(&source)
        .into_iter()
        .map(|control| NamedControl {
            name: control.name,
            keys: control.keys,
            forwards: control
                .forwards
                .map(|(module, name)| ControlForward { module, name }),
        })
        .collect()
}

/// The value names one file exports, and the `export * from` it leaves to
/// follow (#2852).
#[napi(object)]
pub struct ModuleExports {
    pub names: Vec<String>,
    pub stars: Vec<String>,
    /// False when the file did not parse, so `names` says nothing.
    pub parsed: bool,
}

/// Cross-component surface/text contrast facts derived from one component (#2531).
#[napi(object)]
pub struct ComponentSurfaceContrast {
    pub name: String,
    pub default_background: Option<String>,
    pub background_prop: Option<String>,
    pub text_token: Option<String>,
    pub text_override_props: Vec<String>,
    pub required_prop: Option<String>,
}

#[napi(object)]
pub struct SurfaceContrastComponent {
    pub name: String,
    pub default_background: Option<String>,
    pub background_prop: Option<String>,
    pub text_token: Option<String>,
    pub text_override_props: Option<Vec<String>>,
    pub required_prop: Option<String>,
}

#[napi(object)]
pub struct SurfaceContrastModule {
    pub module: String,
    pub components: Vec<SurfaceContrastComponent>,
}

/// Derives surface/text contrast facts for top-level components in one file (#2531).
#[napi(catch_unwind)]
pub fn summarize_surface_contrast(source: String) -> Vec<ComponentSurfaceContrast> {
    hozo_parser::summarize_surface_contrast(&source)
        .into_iter()
        .map(|entry| ComponentSurfaceContrast {
            name: entry.name,
            default_background: entry.default_background,
            background_prop: entry.background_prop,
            text_token: entry.text_token,
            text_override_props: entry.text_override_props,
            required_prop: entry.required_prop,
        })
        .collect()
}

/// The value names one file exports: what `hozo manifest` checks a name
/// declared in `package.json` against.
#[napi(catch_unwind)]
pub fn summarize_module_exports(source: String) -> ModuleExports {
    let exports = hozo_parser::summarize_module_exports(&source);
    ModuleExports {
        names: exports.names,
        stars: exports.stars,
        parsed: exports.parsed,
    }
}
