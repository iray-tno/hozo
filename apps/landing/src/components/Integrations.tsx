import { Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@hozo/core'
import { type Locale, localBase } from '../lib/locale'

const en = {
  ecosystem: 'Ecosystem',
  title: 'Works in the Build You Already Have',
  description: 'Each is one plugin or wrapper in the config you already have.',
  vite: 'Runs before the React plugin and lowers JSX to semantic DOM and compiled CSS.',
  next: 'One wrapper around your Next config, on Turbopack or webpack.',
  astro: 'Static components ship no JavaScript; islands hydrate as usual.',
  metro: 'Precomputed StyleSheets for iOS and Android from the same source.',
  storybook: 'An addon for the Storybook you already run.',
  tanstack: 'Full-stack SSR with TanStack Start and Nitro.',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    ecosystem: '連携',
    title: '今のビルド環境に組み込む',
    description: '設定にプラグインかラッパーをひとつ追加するだけです。',
    vite: 'React プラグインの前に JSX を処理し、意味のある DOM と CSS に変換します。',
    next: 'Next.js の設定をラップします。Turbopack と webpack に対応しています。',
    astro: '静的コンポーネントは JavaScript を配信せず、アイランドは通常どおり動作します。',
    metro: '同じソースから iOS と Android の StyleSheet を事前に生成します。',
    storybook: 'お使いの Storybook にアドオンを追加します。',
    tanstack: 'TanStack Start と Nitro でサーバーサイドレンダリングを行います。',
  },
}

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
          {locale === 'ja' ? `${name} の設定方法 →` : `${name} setup guide →`}
        </Text>
      </Link>
    </ListItem>
  )
}

export function Integrations({ locale = 'en', baseUrl = '' }: IntegrationsProps) {
  const copy = messages[locale]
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
