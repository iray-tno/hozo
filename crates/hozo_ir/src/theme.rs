//! The design tokens a project defines, which Hozo resolves against.
//!
//! Until now Hozo knew exactly one theme: Tailwind's default. That is a
//! reasonable place to start and a bad place to stop, because a project
//! defining `--color-brand` in its `@theme` gets `bg-brand` compiled to
//! `var(--hozo-color-brand)` on Web -- a variable nothing defines -- and
//! to a deliberately-not-a-colour marker on Native. Correct-but-unresolved
//! rather than silently wrong, which was the right call while nothing
//! could resolve it, and is not a substitute for resolving it.
//!
//! Extraction lives in `@hozo/tailwind`, which asks Tailwind itself what
//! the project's tokens are rather than parsing CSS here. This side only
//! holds the answer and looks things up in it.

use std::collections::HashMap;
use std::sync::Arc;

use crate::ProjectWidths;

/// A color resolved at build time: `oklch` is the CSS spelling,
/// and `hex` is what Native uses since RN's style system doesn't
/// understand the `oklch()` CSS function.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ThemeColor {
    pub oklch: String,
    pub hex: String,
}

/// One of a project's own animations: `--animate-<name>` in its `@theme`,
/// and the `@keyframes` that value names (decision 007, slice 3).
#[derive(Debug, Clone, PartialEq)]
pub struct ThemeAnimation {
    /// The `animation` shorthand as the theme wrote it:
    /// `wiggle 1s ease-in-out infinite`.
    pub shorthand: String,
    /// The `@keyframes` rule, as CSS, for the Web to emit as it is. `None`
    /// when the theme defines the animation and not its keyframes.
    pub keyframes_css: Option<String>,
    /// The same frames as typed properties, for Native. Declarations that
    /// have no typed form are left out here and kept in `keyframes_css`.
    pub keyframes: Option<crate::Keyframes>,
    /// The frames' declarations that have no typed form, as
    /// `property: value`. Left out of `keyframes`, so Native names them
    /// rather than running a different animation from the Web's in silence.
    pub unread: Vec<String>,
}

/// A project's resolved design tokens.
///
/// Empty means "the default palette only", which is what every caller got
/// before this existed -- so an absent theme changes nothing rather than
/// turning every colour unresolved.
#[derive(Debug, Clone, PartialEq)]
pub struct Theme {
    colors: HashMap<String, ThemeColor>,
    /// The value each paired token takes under `prefers-color-scheme: dark`.
    ///
    /// Separate from `colors` rather than an `Option` inside `ThemeColor`,
    /// because every existing reader of a colour wants the light one and
    /// should keep getting it without being changed. See `dark()`.
    dark_colors: HashMap<String, ThemeColor>,
    /// CSS values may refer to runtime variables unavailable to Native.
    web_colors: HashMap<String, (String, Option<String>)>,
    web_variables: Arc<HashMap<String, String>>,
    /// One spacing step in pixels. Tailwind's `--spacing` is 0.25rem, and
    /// the root font size is 16px, so a step is 4px unless a project says
    /// otherwise.
    spacing_px: f64,
    /// Whether the project ships a CSS reset that flattens the browser’s
    /// own stylesheet.
    ///
    /// The Native backend supplies defaults for things React Native has no
    /// user-agent stylesheet for -- heading sizes, the rule a `<hr>` draws.
    /// Every one of them was chosen to match a browser, and *which* browser
    /// rendering depends on this: a project on Tailwind ships its preflight,
    /// which resets `h1`-`h6` to `font-size: inherit; font-weight: inherit`
    /// and turns `<hr>` into a 1px border, and a project without one gets the
    /// user agent’s 32px bold heading and 2px rule.
    ///
    /// Measured, in headless Chrome, with and without this repository’s own
    /// generated preflight:
    ///
    /// ```text
    /// h1     32px / 700     ->  16px / 400
    /// hr     2 tall         ->  1 tall
    /// ```
    ///
    /// So one number baked into the compiler cannot match both, and the
    /// default configuration -- Tailwind, preflight on -- was the one it did
    /// not match: a compiled `<Heading level={1}>` was 16px in the browser
    /// and 28 on a phone (#315).
    ///
    /// It rides on the theme because it is the same shape as the rest of it:
    /// one project-wide fact, resolved once at `buildStart`, crossing the
    /// addon boundary a single time. It follows the *resolved* `preflight`
    /// option rather than `usesTailwind` directly, so it is the author’s
    /// declared choice rather than an inference from whether some unrelated
    /// file happens to contain a utility class.
    preflight: bool,
    /// The project's own animations by name -- `wiggle` for
    /// `--animate-wiggle`. Tailwind's four are not here: Hozo has its own.
    animations: HashMap<String, ThemeAnimation>,
    /// The project's own radius tokens in pixels, by name -- `control` for
    /// `--radius-control`. Read for names outside Tailwind's built-in scale,
    /// which the parser resolves itself.
    radii: HashMap<String, f64>,
    /// The project's breakpoints in pixels, by name -- `md` for
    /// `--breakpoint-md`. `md:`, `max-md:`, `max-w-screen-md` and
    /// `container` read them.
    breakpoints: HashMap<String, f64>,
    /// The container scale in pixels, by name -- `md` for `--container-md`,
    /// which `max-w-md` and `@md:` read.
    containers: HashMap<String, f64>,
    /// Which of the two the parser has to read; see `ProjectWidths`.
    project_widths: Arc<ProjectWidths>,
    /// The project's own shadow tokens by name -- `surface` for
    /// `--shadow-surface` -- each as the box-shadow value its `var()` chain
    /// reaches. Tailwind reads `shadow-<name>` as one of these before it
    /// tries a colour of the same name, and so does Hozo's emission.
    shadows: HashMap<String, String>,
    font_weights: HashMap<String, String>,
    /// `--font-<name>` by name, as `(web, native)`: what a Web rule writes,
    /// which is `var(--font-mono)` when Tailwind delivers the variable, and
    /// the declaration's own value for a backend with no CSS variables
    /// (#1691).
    font_families: HashMap<String, (String, String)>,
    utility_leading_registers: HashMap<String, f64>,
    /// Where dark rules apply on Web, when the project says: the selector in
    /// its `@custom-variant dark (...)`, such as
    /// `&:where([data-theme=dark], [data-theme=dark] *)`. Absent means
    /// `@media (prefers-color-scheme: dark)`, Tailwind's default (#1654).
    ///
    /// Web only. Native's dark is `useColorScheme()`, which an app already
    /// overrides with `Appearance.setColorScheme`.
    dark_selector: Option<String>,
}

/// Tailwind's own default, and what every caller got before a theme could
/// be supplied.
const DEFAULT_SPACING_PX: f64 = 4.0;

impl Default for Theme {
    fn default() -> Self {
        // No theme means no project, which is every unit test and every
        // caller that has not been told otherwise. `false` is the honest
        // answer there: nothing has said a reset is being shipped.
        Theme {
            colors: HashMap::new(),
            dark_colors: HashMap::new(),
            web_colors: HashMap::new(),
            web_variables: Arc::default(),
            spacing_px: DEFAULT_SPACING_PX,
            preflight: false,
            animations: HashMap::new(),
            radii: HashMap::new(),
            breakpoints: HashMap::new(),
            containers: HashMap::new(),
            project_widths: Arc::default(),
            shadows: HashMap::new(),
            font_weights: HashMap::new(),
            font_families: HashMap::new(),
            utility_leading_registers: HashMap::new(),
            dark_selector: None,
        }
    }
}

impl Theme {
    pub fn with_utility_leading_registers(mut self, values: HashMap<String, f64>) -> Self {
        self.utility_leading_registers = values;
        self
    }

    pub fn utility_leading_register(&self, name: &str) -> Option<f64> {
        self.utility_leading_registers
            .get(name)
            .copied()
            .filter(|value| value.is_finite() && *value >= 0.0)
    }

    pub fn has_utility_leading_registers(&self) -> bool {
        !self.utility_leading_registers.is_empty()
    }

    pub fn new(
        colors: HashMap<String, ThemeColor>,
        spacing_px: Option<f64>,
        preflight: bool,
    ) -> Self {
        Theme::with_dark(colors, HashMap::new(), spacing_px, preflight)
    }

    pub fn with_dark(
        colors: HashMap<String, ThemeColor>,
        dark_colors: HashMap<String, ThemeColor>,
        spacing_px: Option<f64>,
        preflight: bool,
    ) -> Self {
        Theme {
            colors,
            dark_colors,
            web_colors: HashMap::new(),
            web_variables: Arc::default(),
            spacing_px: spacing_px.unwrap_or(DEFAULT_SPACING_PX),
            preflight,
            animations: HashMap::new(),
            radii: HashMap::new(),
            breakpoints: HashMap::new(),
            containers: HashMap::new(),
            project_widths: Arc::default(),
            shadows: HashMap::new(),
            font_weights: HashMap::new(),
            font_families: HashMap::new(),
            utility_leading_registers: HashMap::new(),
            dark_selector: None,
        }
    }

    /// The same theme with the project's own `dark` variant selector.
    pub fn with_dark_selector(mut self, selector: Option<String>) -> Self {
        self.dark_selector = selector;
        self
    }

    /// The project's `dark` variant selector, `&` standing for the element;
    /// see the field.
    pub fn dark_selector(&self) -> Option<&str> {
        self.dark_selector.as_deref()
    }

    pub fn with_web_colors(mut self, colors: HashMap<String, (String, Option<String>)>) -> Self {
        self.web_colors = colors;
        self
    }

    pub fn web_color(&self, token: &str) -> Option<&str> {
        self.web_colors.get(token).map(|(value, _)| value.as_str())
    }

    pub(crate) fn web_color_entry(&self, token: &str) -> Option<(&str, Option<&str>)> {
        self.web_colors
            .get(token)
            .map(|(light, dark)| (light.as_str(), dark.as_deref()))
    }

    pub(crate) fn dark_color(&self, token: &str) -> Option<ThemeColor> {
        self.dark_colors.get(token).cloned()
    }

    pub fn with_web_variables(mut self, variables: HashMap<String, String>) -> Self {
        self.web_variables = Arc::new(variables);
        self
    }

    pub fn web_variables(&self) -> &HashMap<String, String> {
        &self.web_variables
    }

    /// The same theme with the project's own animations.
    pub fn with_animations(mut self, animations: HashMap<String, ThemeAnimation>) -> Self {
        self.animations = animations;
        self
    }

    /// The same theme with the project's own radius tokens.
    pub fn with_radii(mut self, radii: HashMap<String, f64>) -> Self {
        self.radii = radii;
        self
    }

    /// One of the project's own radius tokens, in pixels, by the name
    /// `rounded-<name>` uses.
    pub fn radius(&self, name: &str) -> Option<f64> {
        self.radii.get(name).copied()
    }

    pub fn with_breakpoints(mut self, breakpoints: HashMap<String, f64>) -> Self {
        self.breakpoints = breakpoints;
        self.with_written_widths(HashMap::new(), HashMap::new())
    }

    /// A breakpoint's width: the project's, or Tailwind's own.
    pub fn breakpoint_px(&self, breakpoint: crate::Breakpoint) -> f64 {
        self.breakpoints
            .get(breakpoint.name())
            .copied()
            .unwrap_or_else(|| breakpoint.default_px())
    }

    pub fn with_containers(mut self, containers: HashMap<String, f64>) -> Self {
        self.containers = containers;
        self.with_written_widths(HashMap::new(), HashMap::new())
    }

    /// A container size's width: the project's, or Tailwind's own.
    pub fn container_px(&self, size: crate::ContainerSize) -> f64 {
        self.containers
            .get(size.name())
            .copied()
            .unwrap_or_else(|| size.default_px())
    }

    /// The same theme with the widths a pixel count cannot say, by name:
    /// `("md", "60ch")`. Call after `with_breakpoints` and `with_containers`.
    pub fn with_written_widths(
        mut self,
        breakpoints: HashMap<String, String>,
        containers: HashMap<String, String>,
    ) -> Self {
        self.project_widths = Arc::new(ProjectWidths::new(
            &self.breakpoints,
            &self.containers,
            breakpoints,
            containers,
        ));
        self
    }

    pub fn project_widths(&self) -> &Arc<ProjectWidths> {
        &self.project_widths
    }

    pub fn with_shadows(mut self, shadows: HashMap<String, String>) -> Self {
        self.shadows = shadows;
        self
    }

    /// One of the project's own shadow tokens, by the name `shadow-<name>`
    /// uses, as a box-shadow value.
    pub fn shadow(&self, name: &str) -> Option<&str> {
        self.shadows.get(name).map(String::as_str)
    }

    /// `shadow-<name>` as Tailwind reads it: a shadow when the theme names
    /// one, before a colour of the same name.
    ///
    /// The parser has no theme, so it reads every non-scale `shadow-<name>`
    /// as a colour. `@hozo/ui` defines both `--color-hozo-surface` and
    /// `--shadow-hozo-surface`, and `shadow-hozo-surface` -- on its Card,
    /// BottomSheet, Calendar and CodeBlock -- drew no shadow at all: a colour
    /// with no shadow to paint. Backends call this before their last-wins
    /// pass, so a theme shadow and `shadow-lg` in one class list still
    /// replace each other.
    pub fn resolve_shadow_tokens(
        &self,
        properties: Vec<crate::StyleProperty>,
    ) -> Vec<crate::StyleProperty> {
        if self.shadows.is_empty() {
            return properties;
        }
        properties
            .into_iter()
            .map(|property| match &property {
                crate::StyleProperty::ShadowColor(crate::Color::Token(name)) => self
                    .shadow(name)
                    .map(|value| crate::StyleProperty::BoxShadow(value.to_string()))
                    .unwrap_or(property),
                _ => property,
            })
            .collect()
    }

    pub fn with_font_weights(mut self, weights: HashMap<String, String>) -> Self {
        self.font_weights = weights;
        self
    }

    pub fn font_weight(&self, name: &str) -> Option<&str> {
        self.font_weights.get(name).map(String::as_str)
    }

    pub fn with_font_families(mut self, families: HashMap<String, (String, String)>) -> Self {
        self.font_families = families;
        self
    }

    /// The Web and Native spellings of `--font-<name>`, when the project's
    /// theme declares it.
    pub fn font_family(&self, name: &str) -> Option<(&str, &str)> {
        self.font_families
            .get(name)
            .map(|(web, native)| (web.as_str(), native.as_str()))
    }

    /// Resolve a built-in scale against the project, keeping the theme-free
    /// default when it supplies no value. Both backends share this policy;
    /// custom names still use `radius` and remain unresolved when absent.
    pub fn radius_or(&self, name: &str, fallback_px: f64) -> f64 {
        self.radius(name).unwrap_or(fallback_px)
    }

    /// One of the project's own animations, by the name `animate-<name>`
    /// uses.
    pub fn animation(&self, name: &str) -> Option<&ThemeAnimation> {
        self.animations.get(name)
    }

    /// Whether a CSS reset is flattening the browser’s own stylesheet.
    ///
    /// The Native backend asks this before supplying a default the browser
    /// would otherwise have supplied. See the field.
    pub fn preflight(&self) -> bool {
        self.preflight
    }

    pub fn spacing_px(&self) -> f64 {
        self.spacing_px
    }

    /// Resolves a colour token, the project's theme first.
    ///
    /// The project wins over the default palette deliberately: Tailwind
    /// lets a `@theme` redefine `--color-blue-500`, and a compiler that
    /// quietly preferred its own built-in copy would render a colour the
    /// project had explicitly changed.
    pub fn color(&self, token: &str) -> Option<ThemeColor> {
        if let Some(color) = self.colors.get(token) {
            return Some(color.clone());
        }
        crate::colors::resolve_color_token(token).map(|resolved| ThemeColor {
            oklch: resolved.oklch.to_string(),
            hex: resolved.hex.to_string(),
        })
    }

    /// The same theme with every paired token switched to its dark value, or
    /// `None` when the project declared no pairs.
    ///
    /// A token carries two values because both backends already want them.
    /// The Web emits `@media (prefers-color-scheme: dark)` and Native emits a
    /// second `StyleSheet` behind `__hozoDark &&` -- that machinery has been
    /// there for `dark:` written by hand, and this is what lets a project say
    /// it once in its theme instead.
    ///
    /// A whole theme rather than a per-token lookup, because the caller's
    /// question is "what would this rule be in dark mode", and the answer is
    /// "the same rendering against a different palette". Resolving colour by
    /// colour would mean threading "which token did this value come from"
    /// through every property, and a value has been a `String` by the time
    /// anything could ask.
    ///
    /// `None` rather than a copy of itself, so a project with no dark tokens
    /// -- which is every project today -- does no extra work and emits no
    /// extra bytes.
    pub fn dark(&self) -> Option<Theme> {
        if self.dark_colors.is_empty() {
            return None;
        }
        let mut colors = self.colors.clone();
        for (token, color) in &self.dark_colors {
            colors.insert(token.clone(), color.clone());
        }
        let mut web_colors = self.web_colors.clone();
        for token in self.dark_colors.keys() {
            // No dark half here means the variable itself changes on the Web,
            // under the project's own selector: the same reference is right
            // in both, and only Native needs the dark value.
            if let Some((_, Some(dark))) = web_colors.get(token) {
                let dark = dark.clone();
                web_colors.insert(token.clone(), (dark, None));
            }
        }
        Some(Theme {
            colors,
            dark_colors: HashMap::new(),
            web_colors,
            web_variables: self.web_variables.clone(),
            spacing_px: self.spacing_px,
            preflight: self.preflight,
            animations: self.animations.clone(),
            radii: self.radii.clone(),
            breakpoints: self.breakpoints.clone(),
            containers: self.containers.clone(),
            project_widths: self.project_widths.clone(),
            shadows: self.shadows.clone(),
            font_weights: self.font_weights.clone(),
            font_families: self.font_families.clone(),
            utility_leading_registers: self.utility_leading_registers.clone(),
            // Still where the dark rules go: this theme renders them.
            dark_selector: self.dark_selector.clone(),
        })
    }
}

#[cfg(test)]
mod font_weight_tests {
    use super::*;
    use crate::{FontWeight, StyleProperty};

    #[test]
    fn named_weights_follow_theme_but_authored_absolute_values_do_not() {
        let weight = FontWeight::Theme {
            name: "bold",
            fallback: 700,
        };
        assert_eq!(weight.native(&Theme::default()), Some(700));
        let mut theme =
            Theme::default().with_font_weights(HashMap::from([("bold".into(), "900".into())]));
        assert_eq!(weight.css(&theme), "900");
        assert_eq!(weight.native(&theme), Some(900));
        assert_eq!(FontWeight::Absolute(700).native(&theme), Some(700));
        theme.dark_colors.insert(
            "brand".into(),
            ThemeColor {
                oklch: "red".into(),
                hex: "#f00".into(),
            },
        );
        assert_eq!(weight.native(&theme.dark().unwrap()), Some(900));
    }

    #[test]
    fn stock_native_limits_never_round_or_replace_an_unresolved_project_weight() {
        assert_eq!(
            FontWeight::Theme {
                name: "missing",
                fallback: 650
            }
            .native(&Theme::default()),
            None
        );
        for value in ["650", "var(--missing)", "inherit", "1000"] {
            let theme =
                Theme::default().with_font_weights(HashMap::from([("bold".into(), value.into())]));
            let weight = FontWeight::Theme {
                name: "bold",
                fallback: 700,
            };
            assert_eq!(weight.css(&theme), value);
            assert_eq!(weight.native(&theme), None);
            assert!(StyleProperty::FontWeight(weight)
                .unsupported_on_native_with_theme(&theme)
                .is_some());
        }
    }
}
