import { Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import { type Locale, localBase } from '../lib/locale'
import type { ShowcaseRelease } from '../lib/showcase-release'

const en = {
  showcase: 'Showcase',
  title: 'Try Hozo',
  description:
    'Explore the components, SVG effects and 3D scenes in the browser or the native showcase, or edit a working app online.',
  catalogue: 'Open the component catalogue. No install needed.',
  open: 'Open Web Storybook',
  dashboard: 'A sales dashboard with charts and forms, to edit in the browser. No install needed.',
  edit: 'Open the dashboard',
  apk: 'Standalone APK for an Android phone. No Metro server or Expo Go needed.',
  download: 'Download Android APK',
  releases: 'Check native releases',
  ios: 'iOS Simulator',
  mac: 'For a Mac with Xcode. Simulator app only—not an iPhone app or TestFlight build.',
  simulator: 'Download Simulator app',
  build: 'Build the native showcase',
  notes: 'release notes & checksums',
  instructions: 'Installation instructions',
  pending:
    'Native downloads appear here when a release includes both apps and installation instructions.',
  start: 'Use Hozo in your project',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    showcase: 'デモ',
    title: 'Hozo を試す',
    description:
      'ブラウザやネイティブアプリで UI、SVG エフェクト、3D シーンを試せます。オンラインでアプリを編集することもできます。',
    catalogue: 'インストールせずにコンポーネントを一覧できます。',
    open: 'Storybook を開く',
    dashboard: 'グラフやフォームを備えた売上ダッシュボードをブラウザで編集できます。',
    edit: 'ダッシュボードを開く',
    apk: 'Android スマートフォン用の単体 APK です。Metro サーバーや Expo Go は不要です。',
    download: 'Android APK をダウンロード',
    releases: 'ネイティブ版のリリースを確認',
    ios: 'iOS シミュレータ',
    mac: 'Xcode を導入した Mac のシミュレータ専用です。iPhone 実機や TestFlight では動作しません。',
    simulator: 'シミュレータ用アプリをダウンロード',
    build: 'ネイティブ版のデモをビルド',
    notes: 'リリースノートとチェックサム',
    instructions: 'インストール手順',
    pending:
      '両方のアプリとインストール手順が揃ったリリースが公開されると、ここからダウンロードできます。',
    start: 'プロジェクトに Hozo を導入する',
  },
}

export function TryShowcase({
  locale = 'en',
  baseUrl = '',
  release,
}: {
  locale?: Locale
  baseUrl?: string
  release?: ShowcaseRelease
}) {
  const copy = messages[locale]
  const base = baseUrl.replace(/\/$/, '')
  return (
    <Section nativeID="try-hozo" className="py-20 border-t border-hinoki/18 bg-yakisugi-900">
      <View className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            {copy.showcase}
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
        <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full max-w-6xl mx-auto">
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              Web
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">
              {copy.catalogue}
            </Paragraph>
            <Link
              href={`${base}/storybook/`}
              className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-bengara hover:bg-bengara-hover text-shikkui text-sm font-semibold"
            >
              {copy.open}
            </Link>
          </View>
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              StackBlitz
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">
              {copy.dashboard}
            </Paragraph>
            <Link
              href="https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/dashboard"
              className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
            >
              {copy.edit}
            </Link>
          </View>
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              Android
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">{copy.apk}</Paragraph>
            {release ? (
              <Link
                href={release.android}
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                {copy.download}
              </Link>
            ) : (
              <Link
                href="https://github.com/iray-tno/hozo/releases"
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                {copy.releases}
              </Link>
            )}
          </View>
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              {copy.ios}
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">{copy.mac}</Paragraph>
            {release ? (
              <Link
                href={release.ios}
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                {copy.simulator}
              </Link>
            ) : (
              <Link
                href="https://github.com/iray-tno/hozo/tree/main/examples/native-showcase"
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                {copy.build}
              </Link>
            )}
          </View>
        </View>
        <View className="flex flex-row flex-wrap items-center justify-center gap-x-6 gap-y-3 mt-6 text-sm text-shikkui-muted text-center">
          {release ? (
            <>
              <Link href={release.url} className="underline hover:text-shikkui">
                <Text>
                  {release.tag} {copy.notes}
                </Text>
              </Link>
              <Link href={release.instructions} className="underline hover:text-shikkui">
                {copy.instructions}
              </Link>
            </>
          ) : (
            <Paragraph>{copy.pending}</Paragraph>
          )}
          <Link
            href={`${localBase(base, locale)}/docs/getting-started/`}
            className="underline hover:text-shikkui"
          >
            {copy.start}
          </Link>
        </View>
      </View>
    </Section>
  )
}
