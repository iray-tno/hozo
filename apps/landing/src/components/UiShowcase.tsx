import { Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@hozo/core'
import { Button, Card, Field, Input } from '@hozo/ui'
import { type Locale, localBase } from '../lib/locale'

const en = {
  title: 'Components to Start From',
  description:
    'A styled component library written in the same primitives as your code, shipped as source and compiled with it, for the Web and Native.',
  weekly: 'Weekly report',
  subscribe: 'Subscribe',
  preview: 'Preview',
  later: 'Not now',
  panel:
    'This panel is plain HTML and CSS, rendered by Hozo at build time. Each component has a page in the docs with a live preview to press and type into, and the source beside it.',
  all: 'All components and how to install them',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    title: 'すぐに使えるコンポーネント',
    description:
      'アプリと同じ基本要素で作った、スタイル付きの UI ライブラリです。ソース形式で配布し、アプリと一緒に Web とネイティブ向けにコンパイルします。',
    weekly: '週次レポート',
    subscribe: '登録',
    preview: 'プレビュー',
    later: 'あとで',
    panel:
      'このパネルは Hozo がビルド時に生成した HTML と CSS です。各コンポーネントのドキュメントでは、ソースを見ながら入力やボタン操作を試せます。',
    all: 'コンポーネント一覧と導入方法',
  },
}

export interface UiShowcaseProps {
  locale?: Locale
  baseUrl?: string
}

// @hozo/ui on the home page, rendered by Hozo at build time and shipped as
// HTML and CSS only. The page keeps one island (Kumimono), so these do not
// respond here; the component pages in /docs are where they do, and each
// link below goes to one.
export function UiShowcase({ locale = 'en', baseUrl = '' }: UiShowcaseProps) {
  const copy = messages[locale]
  const docs = `${localBase(baseUrl.replace(/\/$/, ''), locale)}/docs/components`
  const pages = [
    [locale === 'ja' ? 'ボタン' : 'Button', 'button'],
    [locale === 'ja' ? '入力欄' : 'Input', 'input'],
    [locale === 'ja' ? 'カード' : 'Card', 'card'],
    [locale === 'ja' ? 'ダイアログ' : 'Dialog', 'dialog'],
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
                <Field
                  label={locale === 'ja' ? 'メールアドレス' : 'Email'}
                  description={
                    locale === 'ja' ? 'レポートの送信先です。' : 'Where the report goes.'
                  }
                >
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
