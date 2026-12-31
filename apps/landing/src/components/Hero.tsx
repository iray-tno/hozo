import { Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import { CodeBlock } from '@hozo/patterns'
import type { CodeSnippet } from '../lib/code-snippets.ts'
import { type Locale, localBase } from '../lib/locale'
import { HeroJoint } from './HeroJoint.tsx'

const en = {
  tagline: 'Universal UI Framework, Rust-Compiled',
  headline: 'Write React Native.',
  outcome: 'Ship Semantic Web & Native UI.',
  summary:
    "React Native and Hozo's own components compile to semantic HTML and CSS on the Web, and to native primitives on iOS and Android.",
  accessibility:
    'Native semantics on every platform. First-class accessibility. Diagnostics and guardrails for humans and AI alike.',
  read: 'Read the docs',
  guides: 'Guides',
  showcase: 'Try the showcase',
  repl: 'Try the REPL',
  setup: 'Set it up for Vite, Next.js, Astro, Metro & more →',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    tagline: 'Rust でコンパイルするユニバーサル UI フレームワーク',
    headline: 'React Native で書く。',
    outcome: 'Web、iOS、Android へ。',
    summary:
      'React Native と Hozo のコンポーネントを、Web では要素の役割に合った HTML と CSS に、iOS と Android ではネイティブの UI 要素に変換します。',
    accessibility:
      '各環境に合った要素を選び、アクセシビリティをビルド時にチェック。開発者にも AI にも、問題の箇所と直し方を伝えます。',
    read: 'ドキュメントを読む',
    guides: 'ガイド',
    showcase: 'デモを試す',
    repl: 'REPL で試す',
    setup: 'Vite、Next.js、Astro、Metro などの設定方法 →',
  },
}

export interface HeroProps {
  locale?: Locale
  baseUrl?: string
  install: CodeSnippet
}

export function Hero({ locale = 'en', baseUrl = '', install }: HeroProps) {
  const copy = messages[locale]
  const cleanBase = baseUrl.replace(/\/$/, '')

  return (
    <Section className="relative pt-24 pb-12 sm:pt-32 sm:pb-20 md:pt-40 md:pb-28 overflow-hidden">
      {/* The joint the project is named after, faint behind everything */}
      <HeroJoint />
      {/* Timber & plaster architectural ambient lighting */}
      <View className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[640px] h-[360px] bg-hinoki/8 rounded-full blur-[140px] pointer-events-none -z-10" />
      <View className="absolute top-1/3 left-1/3 w-[420px] h-[320px] bg-bengara/8 rounded-full blur-[120px] pointer-events-none -z-10" />

      <View className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <View className="text-center max-w-4xl mx-auto flex flex-col items-center">
          {/* Architectural eyebrow tagline (Text-only) */}
          <View className="inline-flex flex-row items-center gap-2 mb-8">
            <View className="h-2 w-2 rounded-full bg-tatami-light animate-pulse" />
            <Text className="text-xs sm:text-sm font-bold uppercase tracking-widest text-hinoki">
              {copy.tagline}
            </Text>
          </View>

          {/* Main Headline */}
          <Heading
            level={1}
            className="text-3xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-shikkui mb-6 leading-[1.12]"
          >
            {/* The product's name in the page's one <h1>, for search engines
                and screen readers, without changing the headline anyone sees:
                the visible line already has "Hozo" in the navbar above it. */}
            <Text className="sr-only">Hozo — </Text>
            <Text className="block">{copy.headline}</Text>
            <Text className="block gradient-text">{copy.outcome}</Text>
          </Heading>

          {/* Subtitle */}
          <View className="max-w-3xl mx-auto mb-6 sm:mb-10 text-center flex flex-col gap-3">
            <Paragraph className="text-base sm:text-xl text-shikkui-muted leading-relaxed">
              {copy.summary}
            </Paragraph>
            <Paragraph className="text-base sm:text-lg text-hinoki font-medium leading-relaxed">
              {copy.accessibility}
            </Paragraph>
          </View>

          {/* CTA Links. The docs lead: they are where a reader can start from
              without setup, and the REPL asks for more before it pays off. */}
          <View className="flex flex-row flex-wrap items-center justify-center gap-4 mb-12">
            <Link
              href={`${localBase(cleanBase, locale)}/docs/`}
              className="px-6 py-3.5 rounded-xl font-semibold text-sm text-shikkui bg-bengara hover:bg-bengara-hover shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] inline-flex flex-row items-center gap-2"
            >
              <Text>{copy.read}</Text>
              <Text className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-yakisugi-950 text-hinoki-light border border-hinoki/18">
                {copy.guides}
              </Text>
            </Link>
            <Link
              href="#try-hozo"
              className="px-6 py-3.5 rounded-xl font-semibold text-sm text-shikkui bg-yakisugi-800 hover:bg-yakisugi-700 border border-hinoki/18 hover:border-hinoki/35 shadow-md transition-all hover:scale-[1.02] active:scale-[0.98] inline-flex flex-row items-center gap-2"
            >
              <Text>{copy.showcase}</Text>
            </Link>
            <Link
              href={`${cleanBase}/repl/`}
              className="px-6 py-3.5 rounded-xl font-semibold text-sm text-shikkui-muted hover:text-shikkui bg-yakisugi-800 hover:bg-yakisugi-700 border border-hinoki/18 hover:border-hinoki/35 shadow-md transition-all hover:scale-[1.02] active:scale-[0.98] inline-flex flex-row items-center gap-2"
            >
              <Text>{copy.repl}</Text>
            </Link>
          </View>

          {/* Quick Command Snippet */}
          <View
            nativeID="quick-install"
            className="w-full max-w-xl min-w-0 p-4 rounded-xl bg-yakisugi-950 border border-hinoki/18 text-xs text-shikkui-muted shadow-2xl text-left"
          >
            <CodeBlock
              title={install.title}
              lines={install.lines}
              wrap
              captionClassName="sr-only"
              className="text-shikkui min-w-0"
              lineStyle={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
            />
            <Link
              href={`${localBase(cleanBase, locale)}/docs/getting-started/`}
              className="inline-flex mt-3 text-hinoki-light underline hover:text-shikkui"
            >
              {copy.setup}
            </Link>
          </View>
        </View>
      </View>
    </Section>
  )
}
