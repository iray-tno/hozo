//! Environment and width conditions React Native can answer.

use hozo_ir::{Condition, Environment};

/// Tailwind's name for an environment query, for the message and the
/// style-entry suffix.
/// The queries React Native can answer, and only those.
///
/// `contrast-less` is absent because neither platform has the setting:
/// iOS and Android both expose an *increase* contrast toggle and no
/// counterpart, so there is nothing to report. A printer, a
/// scripting-disabled page and Windows' forced-colours mode have no
/// meaning on a device at all.
///
/// `contrast-more` used to be absent beside it, on the stated grounds
/// that React Native's nearest was Android's high-contrast *text*
/// setting. That was half the surface: iOS reports Increase Contrast
/// through `isDarkerSystemColorsEnabled`, which is the same OS setting
/// Safari writes `prefers-contrast: more` from.
pub(super) fn native_environment(query: Environment) -> Option<Environment> {
    matches!(
        query,
        Environment::MotionReduce
            | Environment::MotionSafe
            | Environment::Portrait
            | Environment::Landscape
            | Environment::InvertedColors
            | Environment::Ltr
            | Environment::Rtl
            // The four React Native reports and Tailwind has no name for.
            // Three of them are iOS settings, which is the same shape
            // `inverted-colors` already has: absent on Android is a value
            // of `false` rather than an error, and a style that does not
            // fire on a platform without the setting is correct.
            | Environment::ReduceTransparency
            | Environment::BoldText
            | Environment::Grayscale
            | Environment::ScreenReader
            // Two settings behind one query, which none of the others
            // needs: iOS's Increase Contrast and Android's high-contrast
            // text. See `useHozoEnvironment` for why they are read as two
            // facts and combined rather than written into one store.
            | Environment::ContrastMore
            // Read from `Platform.OS`. `native` and `web` never get here:
            // the build already knows the answer.
            | Environment::Ios
            | Environment::Android
    )
    .then_some(query)
}

pub(super) fn environment_unwired_message(query: Environment) -> String {
    format!(
        "`{}:` has no React Native equivalent, so the style is not applied there. On Web the same class works from a media query.",
        environment_name(query)
    )
}

pub(super) fn environment_name(query: Environment) -> &'static str {
    match query {
        Environment::MotionReduce => "motion-reduce",
        Environment::MotionSafe => "motion-safe",
        Environment::Portrait => "portrait",
        Environment::Landscape => "landscape",
        Environment::InvertedColors => "inverted-colors",
        Environment::Ltr => "ltr",
        Environment::Rtl => "rtl",
        Environment::ContrastMore => "contrast-more",
        Environment::ContrastLess => "contrast-less",
        Environment::ForcedColors => "forced-colors",
        Environment::Print => "print",
        Environment::Noscript => "noscript",
        Environment::PointerFine => "pointer-fine",
        Environment::PointerCoarse => "pointer-coarse",
        Environment::PointerNone => "pointer-none",
        Environment::AnyPointerFine => "any-pointer-fine",
        Environment::AnyPointerCoarse => "any-pointer-coarse",
        Environment::AnyPointerNone => "any-pointer-none",
        Environment::ReduceTransparency => "reduce-transparency",
        Environment::BoldText => "bold-text",
        Environment::Grayscale => "grayscale",
        Environment::ScreenReader => "screen-reader",
        Environment::Ios => "ios",
        Environment::Android => "android",
        Environment::Native => "native",
        Environment::Web => "web",
    }
}

/// Only the width predicate is transparent through negation. Discover its
/// query boundary without also treating an unwired condition as supported.
pub(super) fn uses_container_width(condition: &Condition) -> bool {
    match condition {
        Condition::Container { .. } => true,
        Condition::Not(inner) => uses_container_width(inner),
        _ => false,
    }
}

/// A finite width in Native logical pixels. Store its canonical bits so
/// equivalent thresholds share a hook even when spelled in different units.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct WidthThreshold(u64);

impl WidthThreshold {
    /// `+ 0.0` so that `-0` and `0` are one threshold.
    pub(crate) fn from_px(px: f64) -> Self {
        Self((px + 0.0).to_bits())
    }

    pub(crate) fn binding_suffix(self) -> String {
        let px = f64::from_bits(self.0);
        if px.fract() == 0.0 {
            px.to_string()
        } else {
            format!("fraction_{:x}", self.0)
        }
    }
}

impl std::fmt::Display for WidthThreshold {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let px = f64::from_bits(self.0);
        if px.fract() == 0.0 {
            write!(f, "{px}")
        } else {
            // Debug uses scientific notation when that makes the JS literal shorter.
            write!(f, "{px:?}")
        }
    }
}

/// Native uses Hozo's existing fixed rem baseline, not the device's font
/// scale. Web retains the authored unit and honors the browser's settings.
/// Keep fractional pixels: both window and onLayout widths can be fractional.
pub(super) fn width_threshold_px(value: &str) -> Option<WidthThreshold> {
    let (number, scale) = if let Some(number) = value.strip_suffix("rem") {
        (number, hozo_ir::ROOT_FONT_SIZE_PX)
    } else {
        (value.strip_suffix("px")?, 1.0)
    };
    let px = number.parse::<f64>().ok()? * scale;
    (0.0..=f64::from(u32::MAX))
        .contains(&px)
        .then(|| WidthThreshold::from_px(px))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn width_thresholds_share_exact_values_across_units() {
        let threshold = width_threshold_px("25.03125rem").unwrap();
        assert_eq!(Some(threshold), width_threshold_px("400.5px"));
        assert_eq!(threshold.to_string(), "400.5");
        assert_ne!(Some(threshold), width_threshold_px("401px"));
        assert_eq!(width_threshold_px("-0rem"), width_threshold_px("0px"));
        for unsupported in [
            "1em",
            "50vw",
            "25%",
            "-1rem",
            "NaNpx",
            "infrem",
            "calc(1rem)",
        ] {
            assert_eq!(width_threshold_px(unsupported), None, "{unsupported}");
        }
    }
}
