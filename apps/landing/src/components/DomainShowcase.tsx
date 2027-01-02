import { Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@hozo/core'
import { domainShowcase } from '../i18n/domainShowcase.ts'
import type { Locale } from '../lib/locale'

export interface DomainShowcaseProps {
  locale?: Locale
  baseUrl?: string
}

// One card per page of the site that shows a domain at work. Each page has
// the detail; the card says what it is and where it goes.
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

  return (
    <Section
      nativeID="domain-showcase"
      className="py-20 border-t border-hinoki/18 bg-yakisugi-950 relative overflow-hidden"
    >
      <View className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            {copy.domains}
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
          <Domain href={`${cleanBase}/three/`} name="Three.js" pkg="@hozo/three">
            {copy.three}
          </Domain>
          <Domain href={`${cleanBase}/canvas/`} name={copy.canvasTitle} pkg="@hozo/canvas">
            {copy.canvas}
          </Domain>
          <Domain href={`${cleanBase}/svg/`} name={copy.svgTitle} pkg="@hozo/svg">
            {copy.svg}
          </Domain>
          <Domain href={`${cleanBase}/tailwind/`} name={copy.tailwindTitle} pkg="@hozo/tailwind">
            {copy.tailwind}
          </Domain>
          <Domain href={`${cleanBase}/stylex/`} name={copy.stylexTitle} pkg="@stylexjs/stylex">
            {copy.stylex}
          </Domain>
          <Domain
            href={`${cleanBase}/conformance/`}
            name={copy.conformanceTitle}
            pkg={copy.snapshot}
          >
            {copy.conformance}
          </Domain>
        </List>
      </View>
    </Section>
  )
}
