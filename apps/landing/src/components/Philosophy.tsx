import { Code, Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import type { CodeSnippet } from '../lib/code-snippets.ts'
import { type Locale, localBase } from '../lib/locale'
import { StaticCodeSnippet } from './StaticCodeSnippet.tsx'

const en = {
  why: 'Why Hozo',
  title: 'Keep the source. Lose the runtime.',
  description:
    'React Native on the Web usually means React Native for Web: a runtime that turns components and styles into DOM in the browser, on every render. Hozo does that work at build time wherever the source says enough, and leaves a runtime only where it does not.',
  existing: 'Existing Source First',
  imports: 'Write standard components imported from',
  or: ' or',
  adopt:
    '. No proprietary DSL, no framework rewrites. Adopt it file by file, and run the migration audit first to see what changes before anything does.',
  add: 'Add it to your bundler →',
  accessible: 'First-Class Accessibility',
  aria: 'ARIA is not an afterthought or runtime patch. Hozo checks roles and their required attributes against the WAI-ARIA data in',
  diagnostics: ' on every build, and names the file and line of each problem it finds.',
  checks: 'Build-time ARIA checks + semantic elements from semantic primitives',
  learn: 'How accessibility is checked →',
  static: 'Zero-Runtime Static Paths',
  classes:
    'Class names the build can read compile to CSS classes on the Web and precomputed StyleSheets on Native, with no style work left at runtime. A conditional class compiles each branch, so only the condition is left to run.',
  paths: 'Static (0 JS) → Structural (Boolean fold) → Dynamic fallback',
  styles: 'How styles compile →',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    why: 'Hozo を選ぶ理由',
    title: '今のコードを活かして、実行時の処理を減らす',
    description:
      'React Native for Web は、描画のたびにブラウザでコンポーネントとスタイルを DOM に変換します。Hozo はソースから判断できる処理をビルド時に済ませ、残りだけを実行時に処理します。',
    existing: '既存のコードから始める',
    imports: 'コンポーネントの読み込み元は',
    or: 'または',
    adopt:
      'です。専用の構文を覚えたり、アプリ全体を書き直したりする必要はありません。移行前に変更点を確認し、ファイル単位で導入できます。',
    add: 'バンドラーに追加する →',
    accessible: 'アクセシビリティを標準に',
    aria: 'Hozo はビルドのたびに、各要素のロールと必須属性を',
    diagnostics: 'の WAI-ARIA データと照合し、問題のあるファイル名と行番号を示します。',
    checks: 'ARIA の検証と、役割に合った HTML 要素への変換',
    learn: 'アクセシビリティの検証方法 →',
    static: '静的なスタイルはビルド時に確定',
    classes:
      'クラス名を事前に読み取れる場合は Web の CSS クラスやネイティブの StyleSheet に変換します。条件付きのクラスも分岐ごとに変換し、実行時には条件の判定だけを残します。',
    paths: '静的（JS なし）→ 条件の簡約 → 動的な処理',
    styles: 'スタイルのコンパイル方法 →',
  },
}

export interface PhilosophyProps {
  snippet: CodeSnippet
  locale?: Locale
  baseUrl?: string
}

export function Philosophy({ locale = 'en', baseUrl = '', snippet }: PhilosophyProps) {
  const copy = messages[locale]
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
