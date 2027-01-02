import { Code, Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import { philosophy } from '../i18n/philosophy.ts'
import type { CodeSnippet } from '../lib/code-snippets.ts'
import { type Locale, localBase } from '../lib/locale'
import { StaticCodeSnippet } from './StaticCodeSnippet.tsx'

export interface PhilosophyProps {
  snippet: CodeSnippet
  locale?: Locale
  baseUrl?: string
}

export function Philosophy({ locale = 'en', baseUrl = '', snippet }: PhilosophyProps) {
  const copy = philosophy[locale]
  const cleanBase = baseUrl.replace(/\/$/, '')
  return (
    <Section
      nativeID="philosophy"
      className="py-20 border-t border-hinoki/18 relative bg-yakisugi-900"
    >
      <View className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            {copy.why}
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

        <View className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {/* Pillar 1 */}
          <View className="p-8 rounded-2xl timber-panel relative overflow-hidden group hover:border-hinoki/35 transition-all border border-hinoki/18">
            <View className="w-12 h-12 rounded-xl bg-yakisugi-800 timber-grain timber-plank border border-hinoki/35 items-center justify-center text-hinoki font-bold text-base mb-6 group-hover:scale-105 transition-transform font-mono shadow-sm">
              01
            </View>
            <Heading level={3} className="text-xl font-bold text-shikkui mb-3">
              {copy.existing}
            </Heading>
            <Paragraph className="text-stone-400 text-sm leading-relaxed mb-4">
              {copy.imports}{' '}
              <Code className="text-shikkui-muted text-xs font-mono">react-native</Code>
              {copy.or} <Code className="text-shikkui-muted text-xs font-mono">@hozo/core</Code>
              {copy.adopt}
            </Paragraph>
            <StaticCodeSnippet snippet={snippet} compact />
            <Link
              href="#integrations"
              className="mt-4 inline-flex text-sm font-semibold text-hinoki-light underline hover:text-shikkui"
            >
              {copy.add}
            </Link>
          </View>

          {/* Pillar 2 */}
          <View className="p-8 rounded-2xl timber-panel relative overflow-hidden group hover:border-hinoki/35 transition-all border border-hinoki/18">
            <View className="w-12 h-12 rounded-xl bg-yakisugi-800 timber-grain timber-plank border border-bengara/30 items-center justify-center text-bengara font-bold text-base mb-6 group-hover:scale-105 transition-transform font-mono shadow-sm">
              02
            </View>
            <Heading level={3} className="text-xl font-bold text-shikkui mb-3">
              {copy.accessible}
            </Heading>
            <Paragraph className="text-stone-400 text-sm leading-relaxed mb-4">
              {copy.aria} <Code className="text-shikkui-muted text-xs font-mono">aria-query</Code>
              {copy.diagnostics}
            </Paragraph>
            <View className="p-3 rounded-lg bg-yakisugi-950 border border-hinoki/18 text-xs text-shikkui-muted font-mono">
              {copy.checks}
            </View>
            <Link
              href={`${localBase(cleanBase, locale)}/docs/guides/accessibility/`}
              className="mt-4 inline-flex text-sm font-semibold text-hinoki-light underline hover:text-shikkui"
            >
              {copy.learn}
            </Link>
          </View>

          {/* Pillar 3 */}
          <View className="p-8 rounded-2xl timber-panel relative overflow-hidden group hover:border-hinoki/35 transition-all border border-hinoki/18">
            <View className="w-12 h-12 rounded-xl bg-yakisugi-800 timber-grain timber-plank border border-tatami/30 items-center justify-center text-tatami-light font-bold text-base mb-6 group-hover:scale-105 transition-transform font-mono shadow-sm">
              03
            </View>
            <Heading level={3} className="text-xl font-bold text-shikkui mb-3">
              {copy.static}
            </Heading>
            <Paragraph className="text-stone-400 text-sm leading-relaxed mb-4">
              {copy.classes}
            </Paragraph>
            <View className="p-3 rounded-lg bg-yakisugi-950 border border-hinoki/18 text-xs text-tatami-light font-mono">
              {copy.paths}
            </View>
            <Link
              href={`${localBase(cleanBase, locale)}/docs/guides/styles/`}
              className="mt-4 inline-flex text-sm font-semibold text-hinoki-light underline hover:text-shikkui"
            >
              {copy.styles}
            </Link>
          </View>
        </View>
      </View>
    </Section>
  )
}
