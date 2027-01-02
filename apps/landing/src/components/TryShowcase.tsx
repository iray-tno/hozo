import { Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import { tryShowcase } from '../i18n/tryShowcase.ts'
import { type Locale, localBase } from '../lib/locale'
import type { ShowcaseRelease } from '../lib/showcase-release'

export function TryShowcase({
  locale = 'en',
  baseUrl = '',
  release,
}: {
  locale?: Locale
  baseUrl?: string
  release?: ShowcaseRelease
}) {
  const copy = tryShowcase[locale]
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
