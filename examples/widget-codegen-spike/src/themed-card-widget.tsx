import { Link, Progress, Section, Text, View } from '@hozo/core'

export interface ThemedStatusProps {
  title: string
  subtitle: string
  completion: number
  ctaLabel: string
  href: string
}

/**
 * Purely declarative widget styled strictly with `@theme` paired light/dark
 * semantic tokens (`--color-hozo-*` + `--color-hozo-*--dark`). No `dark:`
 * prefixes appear in the JSX; SwiftUI and Jetpack Glance still emit native
 * system dark-mode branching automatically.
 */
export function ThemedStatusWidget({
  title,
  subtitle,
  completion,
  ctaLabel,
  href,
}: ThemedStatusProps) {
  return (
    <Section
      className="flex-col gap-3 p-4 rounded-2xl bg-hozo-surface"
      accessibilityLabel={`${title}: ${subtitle}`}
    >
      <View className="flex-col gap-1">
        <Text className="text-base font-bold text-hozo-text">{title}</Text>
        <Text className="text-xs text-hozo-text-muted">{subtitle}</Text>
      </View>

      <Progress value={completion} max={100} className="w-full" />

      <View className="flex-row items-center justify-between p-2 rounded-lg bg-hozo-surface-raised">
        <Text className="text-xs font-medium text-hozo-text">{`${completion}% complete`}</Text>
        <Link
          href={href}
          className="px-3 py-1 rounded-md bg-hozo-accent text-xs font-bold text-hozo-on-accent"
        >
          {ctaLabel}
        </Link>
      </View>
    </Section>
  )
}
