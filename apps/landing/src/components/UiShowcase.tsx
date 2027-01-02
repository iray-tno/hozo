import { Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@hozo/core'
import { Button, Card, Field, Input } from '@hozo/ui'
import { uiShowcase } from '../i18n/uiShowcase.ts'
import { type Locale, localBase } from '../lib/locale'

export interface UiShowcaseProps {
  locale?: Locale
  baseUrl?: string
}

// @hozo/ui on the home page, rendered by Hozo at build time and shipped as
// HTML and CSS only. The page keeps one island (Kumimono), so these do not
// respond here; the component pages in /docs are where they do, and each
// link below goes to one.
export function UiShowcase({ locale = 'en', baseUrl = '' }: UiShowcaseProps) {
  const copy = uiShowcase[locale]
  const docs = `${localBase(baseUrl.replace(/\/$/, ''), locale)}/docs/components`
  const pages = [
    [copy.button, 'button'],
    [copy.input, 'input'],
    [copy.card, 'card'],
    [copy.dialog, 'dialog'],
  ] as const

  return (
    <Section nativeID="ui-components" className="py-20 border-t border-hinoki/18 bg-yakisugi-950">
      <View className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-0">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            @hozo/ui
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

        <View className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* The package's own surface, as in /docs, so the components are
              seen against the page they were drawn for. */}
          <View className="rounded-2xl overflow-hidden border border-hinoki/18 bg-hozo-surface p-6 sm:p-8 text-hozo-text">
            <Card>
              <View className="gap-4">
                <Heading level={3} className="text-lg font-bold text-hozo-text">
                  {copy.weekly}
                </Heading>
                <Field label={copy.email} description={copy.emailHint}>
                  {(control) => (
                    <Input {...control} inputMode="email" placeholder="you@example.com" />
                  )}
                </Field>
                <View className="flex-row flex-wrap gap-2">
                  <Button tone="accent">{copy.subscribe}</Button>
                  <Button tone="neutral">{copy.preview}</Button>
                  <Button tone="quiet">{copy.later}</Button>
                </View>
              </View>
            </Card>
          </View>

          <View className="flex flex-col justify-center gap-6">
            <Paragraph className="text-shikkui-muted leading-relaxed">{copy.panel}</Paragraph>
            <List className="grid grid-cols-2 gap-3 list-none p-0 m-0">
              {pages.map(([name, slug]) => (
                <ListItem key={slug} className="flex">
                  <Link
                    href={`${docs}/${slug}/`}
                    className="w-full px-4 py-3 rounded-xl timber-panel border border-hinoki/18 hover:border-hinoki/50 transition-colors text-sm font-semibold text-shikkui"
                  >
                    {`${name} →`}
                  </Link>
                </ListItem>
              ))}
            </List>
            <Link
              href={`${docs}/`}
              className="text-sm font-semibold text-hinoki-light underline hover:text-shikkui"
            >
              {copy.all}
            </Link>
          </View>
        </View>
      </View>
    </Section>
  )
}
