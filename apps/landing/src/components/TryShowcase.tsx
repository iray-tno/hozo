import { Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import type { ShowcaseRelease } from '../lib/showcase-release'

export function TryShowcase({
  baseUrl = '',
  release,
}: {
  baseUrl?: string
  release?: ShowcaseRelease
}) {
  const base = baseUrl.replace(/\/$/, '')
  return (
    <Section nativeID="try-hozo" className="py-20 border-t border-hinoki/18 bg-yakisugi-900">
      <View className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            Showcase
          </Text>
          <Heading
            level={2}
            className="text-3xl sm:text-5xl font-extrabold text-shikkui tracking-tight mb-4"
          >
            Try Hozo
          </Heading>
          <Paragraph className="text-shikkui-muted text-base sm:text-lg leading-relaxed">
            Explore the components, SVG effects and 3D scenes in the browser or the native showcase,
            or edit a working app online.
          </Paragraph>
        </View>
        <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full max-w-6xl mx-auto">
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              Web
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">
              Open the component catalogue. No install needed.
            </Paragraph>
            <Link
              href={`${base}/storybook/`}
              className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-bengara hover:bg-bengara-hover text-shikkui text-sm font-semibold"
            >
              Open Web Storybook
            </Link>
          </View>
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              StackBlitz
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">
              A sales dashboard with charts and forms, to edit in the browser. No install needed.
            </Paragraph>
            <Link
              href="https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/dashboard"
              className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
            >
              Open the dashboard
            </Link>
          </View>
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              Android
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">
              Standalone APK for an Android phone. No Metro server or Expo Go needed.
            </Paragraph>
            {release ? (
              <Link
                href={release.android}
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                Download Android APK
              </Link>
            ) : (
              <Link
                href="https://github.com/iray-tno/hozo/releases"
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                Check native releases
              </Link>
            )}
          </View>
          <View className="p-6 rounded-2xl timber-panel flex flex-col gap-4">
            <Heading level={3} className="text-xl font-bold text-shikkui">
              iOS Simulator
            </Heading>
            <Paragraph className="text-sm text-shikkui-muted leading-relaxed">
              For a Mac with Xcode. Simulator app only—not an iPhone app or TestFlight build.
            </Paragraph>
            {release ? (
              <Link
                href={release.ios}
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                Download Simulator app
              </Link>
            ) : (
              <Link
                href="https://github.com/iray-tno/hozo/tree/main/examples/native-showcase"
                className="showcase-action mt-auto inline-flex flex-row items-center justify-center rounded-lg px-4 py-3 bg-yakisugi-800 border border-hinoki/18 hover:border-hinoki/35 text-hinoki-light text-sm font-semibold"
              >
                Build the native showcase
              </Link>
            )}
          </View>
        </View>
        <View className="flex flex-row flex-wrap items-center justify-center gap-x-6 gap-y-3 mt-6 text-sm text-shikkui-muted text-center">
          {release ? (
            <>
              <Link href={release.url} className="underline hover:text-shikkui">
                <Text>{release.tag} release notes &amp; checksums</Text>
              </Link>
              <Link href={release.instructions} className="underline hover:text-shikkui">
                Installation instructions
              </Link>
            </>
          ) : (
            <Paragraph>
              Native downloads appear here when a release includes both apps and installation
              instructions.
            </Paragraph>
          )}
          <Link href={`${base}/docs/getting-started/`} className="underline hover:text-shikkui">
            Use Hozo in your project
          </Link>
        </View>
      </View>
    </Section>
  )
}
