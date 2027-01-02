import { Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@hozo/core'
import { domainShowcase } from '../i18n/domainShowcase.ts'
import { type Locale, localBase } from '../lib/locale'

export interface DomainShowcaseProps {
  locale?: Locale
  baseUrl?: string
}

// One card per standalone-usable domain package. Each card goes to the
// localized guide that shows both the zero-config standalone setup and the
// optional Hozo plugin upgrade.
function Domain({
  href,
  name,
  pkg,
  children,
}: {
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
          <Heading
            level={3}
            className="text-base font-bold text-shikkui group-hover:text-hinoki-light transition-colors"
          >
            {name}
          </Heading>
          <Text className="text-[11px] font-mono text-stone-500">{pkg}</Text>
        </View>
        <Text className="text-xs text-stone-400 leading-relaxed">{children}</Text>
      </Link>
    </ListItem>
  )
}

export function DomainShowcase({ locale = 'en', baseUrl = '' }: DomainShowcaseProps) {
  const copy = domainShowcase[locale]
  const cleanBase = baseUrl ? baseUrl.replace(/\/$/, '') : ''
  const docsBase = `${localBase(cleanBase, locale)}/docs`

  return (
    <Section
      nativeID="domain-showcase"
      className="py-20 border-t border-hinoki/18 bg-yakisugi-950 relative overflow-hidden"
    >
      <View className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            {copy.eyebrow}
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
          <Domain
            href={`${docsBase}/graphics-and-media/charts/`}
            name={copy.chartsTitle}
            pkg="@hozo/charts"
          >
            {copy.charts}
          </Domain>
          <Domain
            href={`${docsBase}/graphics-and-media/maps/`}
            name={copy.mapsTitle}
            pkg="@hozo/maps"
          >
            {copy.maps}
          </Domain>
          <Domain
            href={`${docsBase}/graphics-and-media/webview/`}
            name={copy.webviewTitle}
            pkg="@hozo/webview"
          >
            {copy.webview}
          </Domain>
          <Domain href={`${docsBase}/graphics-and-media/svg/`} name={copy.svgTitle} pkg="@hozo/svg">
            {copy.svg}
          </Domain>
          <Domain
            href={`${docsBase}/graphics-and-media/canvas/`}
            name={copy.canvasTitle}
            pkg="@hozo/canvas"
          >
            {copy.canvas}
          </Domain>
          <Domain
            href={`${docsBase}/graphics-and-media/three/`}
            name={copy.threeTitle}
            pkg="@hozo/three"
          >
            {copy.three}
          </Domain>
        </List>

        <View className="mt-8 flex flex-col items-center gap-4 text-center">
          <Link
            href={`${docsBase}/standalone/`}
            className="inline-flex flex-row items-center px-5 py-2.5 rounded-xl text-sm font-semibold text-shikkui bg-yakisugi-800 hover:bg-yakisugi-700 border border-hinoki/25 hover:border-hinoki/50 transition-colors"
          >
            <Text>{copy.standaloneGuide}</Text>
          </Link>

          <View className="flex flex-row flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-stone-400">
            <Text className="text-stone-500">{copy.demosLabel}</Text>
            <Link
              href={`${cleanBase}/three/`}
              className="text-hinoki-light underline hover:text-shikkui"
            >
              <Text>Three.js</Text>
            </Link>
            <Link
              href={`${cleanBase}/canvas/`}
              className="text-hinoki-light underline hover:text-shikkui"
            >
              <Text>{copy.canvasTitle}</Text>
            </Link>
            <Link
              href={`${cleanBase}/svg/`}
              className="text-hinoki-light underline hover:text-shikkui"
            >
              <Text>SVG</Text>
            </Link>
            <Link
              href={`${cleanBase}/tailwind/`}
              className="text-hinoki-light underline hover:text-shikkui"
            >
              <Text>{copy.tailwindTitle}</Text>
            </Link>
            <Link
              href={`${cleanBase}/stylex/`}
              className="text-hinoki-light underline hover:text-shikkui"
            >
              <Text>{copy.stylexTitle}</Text>
            </Link>
            <Link
              href={`${cleanBase}/conformance/`}
              className="text-hinoki-light underline hover:text-shikkui"
            >
              <Text>{copy.conformanceTitle}</Text>
            </Link>
          </View>
        </View>
      </View>
    </Section>
  )
}
