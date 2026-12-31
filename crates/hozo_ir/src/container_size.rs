//! Tailwind's container scale: the widths `max-w-md` and `@md:` name.

use crate::Theme;

/// A name on the container scale, which is not the viewport scale.
///
/// `@sm` is 24rem where `sm` is 40rem, and five of the names are shared.
/// Two scales sharing five names is a trap worth stating rather than
/// leaving to be discovered.
///
/// The name and not a width, for the reason `Breakpoint` is one:
/// `--container-md` is the project's, and the parser has no theme.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ContainerSize {
    Xs3,
    Xs2,
    Xs,
    Sm,
    Md,
    Lg,
    Xl,
    Xl2,
    Xl3,
    Xl4,
    Xl5,
    Xl6,
    Xl7,
}

impl ContainerSize {
    pub const ALL: [ContainerSize; 13] = [
        ContainerSize::Xs3,
        ContainerSize::Xs2,
        ContainerSize::Xs,
        ContainerSize::Sm,
        ContainerSize::Md,
        ContainerSize::Lg,
        ContainerSize::Xl,
        ContainerSize::Xl2,
        ContainerSize::Xl3,
        ContainerSize::Xl4,
        ContainerSize::Xl5,
        ContainerSize::Xl6,
        ContainerSize::Xl7,
    ];

    /// The name in `max-w-md`, `@md:` and `--container-md`.
    pub fn name(self) -> &'static str {
        match self {
            ContainerSize::Xs3 => "3xs",
            ContainerSize::Xs2 => "2xs",
            ContainerSize::Xs => "xs",
            ContainerSize::Sm => "sm",
            ContainerSize::Md => "md",
            ContainerSize::Lg => "lg",
            ContainerSize::Xl => "xl",
            ContainerSize::Xl2 => "2xl",
            ContainerSize::Xl3 => "3xl",
            ContainerSize::Xl4 => "4xl",
            ContainerSize::Xl5 => "5xl",
            ContainerSize::Xl6 => "6xl",
            ContainerSize::Xl7 => "7xl",
        }
    }

    pub fn from_name(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|size| size.name() == name)
    }

    /// Tailwind's own width, for a theme that does not say another.
    pub fn default_px(self) -> f64 {
        match self {
            ContainerSize::Xs3 => 256.0,
            ContainerSize::Xs2 => 288.0,
            ContainerSize::Xs => 320.0,
            ContainerSize::Sm => 384.0,
            ContainerSize::Md => 448.0,
            ContainerSize::Lg => 512.0,
            ContainerSize::Xl => 576.0,
            ContainerSize::Xl2 => 672.0,
            ContainerSize::Xl3 => 768.0,
            ContainerSize::Xl4 => 896.0,
            ContainerSize::Xl5 => 1024.0,
            ContainerSize::Xl6 => 1152.0,
            ContainerSize::Xl7 => 1280.0,
        }
    }
}

/// What a container query compares with: a name, or a length as written.
#[derive(Debug, Clone, PartialEq)]
pub enum ContainerWidth {
    Named(ContainerSize),
    Written(String),
}

impl ContainerWidth {
    /// A name in px, so that React Native needs no root font size to answer
    /// it. An authored `@min-[40rem]:` keeps its unit: Web writes the CSS
    /// length, while Native uses Hozo's fixed rem baseline.
    pub fn css(&self, theme: &Theme) -> String {
        match self {
            ContainerWidth::Named(size) => format!("{}px", theme.container_px(*size)),
            ContainerWidth::Written(value) => value.clone(),
        }
    }
}
