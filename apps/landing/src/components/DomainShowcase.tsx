import { Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@hozo/core'
import type { Locale } from '../lib/locale'

const en = {
  domains: 'Domains',
  title: 'Beyond Boxes and Text',
  description:
    '3D, a 2D canvas, SVG, Tailwind and StyleX, on the same primitives and the same compiler. Each has a live page.',
  three: 'Scenes on WebGL and WebGPU, with a bounded Native GPU path.',
  canvas: 'Charts and heatmaps: HTML5 Canvas on the Web, Skia on Native.',
  svg: 'One SVG source, DOM SVG on the Web and react-native-svg on Native, filters included.',
  tailwind: 'Classes and state variants resolved at build time on both platforms.',
  stylex: "Meta's StyleX read into the same compiler, beside Tailwind.",
  conformance:
    'How far the output matches Tailwind, React Native and WAI-ARIA, and where it does not.',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    domains: '対応分野',
    title: 'レイアウトとテキストのその先へ',
    description:
      '共通の基本要素とコンパイラで 3D、2D Canvas、SVG、Tailwind、StyleX を扱えます。各ページで実際の動作を確認できます。',
    three: 'WebGL と WebGPU で描画します。ネイティブ GPU にも一部対応しています。',
    canvas: 'Web では HTML5 Canvas、ネイティブでは Skia でグラフやヒートマップを描きます。',
    svg: 'フィルターも含め、同じ SVG を Web の DOM SVG とネイティブの react-native-svg に変換します。',
    tailwind: 'どちらの環境でも、クラスと状態ごとのスタイルをビルド時に解決します。',
    stylex: 'Tailwind と同じコンパイラで Meta の StyleX も扱えます。',
    conformance: 'Tailwind、React Native、WAI-ARIA との一致点と相違点を確認できます。',
  },
}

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
  const copy = messages[locale]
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
          <Domain
            href={`${cleanBase}/canvas/`}
            name={locale === 'ja' ? '2D キャンバス' : '2D Canvas'}
            pkg="@hozo/canvas"
          >
            {copy.canvas}
          </Domain>
          <Domain
            href={`${cleanBase}/svg/`}
            name={locale === 'ja' ? '共通の SVG' : 'Universal SVG'}
            pkg="@hozo/svg"
          >
            {copy.svg}
          </Domain>
          <Domain
            href={`${cleanBase}/tailwind/`}
            name={locale === 'ja' ? 'Tailwind の変換' : 'Tailwind, compiled'}
            pkg="@hozo/tailwind"
          >
            {copy.tailwind}
          </Domain>
          <Domain
            href={`${cleanBase}/stylex/`}
            name={locale === 'ja' ? 'StyleX の変換' : 'StyleX, compiled'}
            pkg="@stylexjs/stylex"
          >
            {copy.stylex}
          </Domain>
          <Domain
            href={`${cleanBase}/conformance/`}
            name={locale === 'ja' ? '適合状況一覧' : 'Conformance Matrix'}
            pkg={locale === 'ja' ? 'CI の測定結果' : 'snapshot from CI'}
          >
            {copy.conformance}
          </Domain>
        </List>
      </View>
    </Section>
  )
}
