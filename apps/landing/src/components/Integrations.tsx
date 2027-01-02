import { Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@hozo/core'
import { integrations } from '../i18n/integrations.ts'
import { type Locale, localBase } from '../lib/locale'

export interface IntegrationsProps {
  locale?: Locale
  baseUrl?: string
}

// One line per integration and a link to its setup guide. The config each
// one needs used to sit here as a code sample, six of them, beside guides
// that carry the same config with the starter it assumes -- so the landing
// says where to go, and the guide says how.
function Integration({
  locale,
  href,
  name,
  pkg,
  children,
}: {
  locale: Locale
  href: string
  name: string
  pkg: string
  children: string
}) {
  return (
    <ListItem className="flex">
      <Link
        href={href}
        className="group w-full p-5 rounded-xl timber-panel border border-hinoki/18 hover:border-hinoki/50 transition-colors flex flex-col gap-1.5"
      >
        <View className="flex flex-row items-baseline justify-between gap-3">
          <Text className="text-base font-bold text-shikkui group-hover:text-hinoki-light transition-colors">
            {name}
          </Text>
          <Text className="text-[11px] font-mono text-stone-500">{pkg}</Text>
        </View>
        <Text className="text-xs text-stone-400 leading-relaxed">{children}</Text>
        <Text className="mt-1 text-xs font-semibold text-hinoki-light">
          {integrations[locale].guide(name)}
        </Text>
      </Link>
    </ListItem>
  )
}

export function Integrations({ locale = 'en', baseUrl = '' }: IntegrationsProps) {
  const copy = integrations[locale]
  const cleanBase = baseUrl ? baseUrl.replace(/\/$/, '') : ''
  const guides = `${localBase(cleanBase, locale)}/docs/getting-started`

  return (
    <Section
      nativeID="integrations"
      className="py-20 border-t border-hinoki/18 relative bg-yakisugi-950"
    >
      <View className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            {copy.ecosystem}
          </Text>
          <Heading
            level={2}
            className="text-3xl sm:text-5xl font-extrabold text-shikkui tracking-tight mb-4"
          >
            {copy.title}
          </Heading>
          <Paragraph className="text-shikkui-muted text-base sm:text-lg leading-relaxed">
            {copy.description}
          </Paragraph>
        </View>

        <List className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto list-none p-0 my-0">
          <Integration locale={locale} href={`${guides}/vite/`} name="Vite" pkg="@hozo/vite">
            {copy.vite}
          </Integration>
          <Integration locale={locale} href={`${guides}/next/`} name="Next.js" pkg="@hozo/next">
            {copy.next}
          </Integration>
          <Integration locale={locale} href={`${guides}/astro/`} name="Astro" pkg="@hozo/vite">
            {copy.astro}
          </Integration>
          <Integration
            locale={locale}
            href={`${guides}/metro/`}
            name="Metro / Expo"
            pkg="@hozo/metro"
          >
            {copy.metro}
          </Integration>
          <Integration
            locale={locale}
            href={`${guides}/storybook/`}
            name="Storybook"
            pkg="@hozo/storybook"
          >
            {copy.storybook}
          </Integration>
          <Integration
            locale={locale}
            href={`${guides}/tanstack-start/`}
            name="TanStack Start"
            pkg="@hozo/vite"
          >
            {copy.tanstack}
          </Integration>
        </List>
      </View>
    </Section>
  )
}
