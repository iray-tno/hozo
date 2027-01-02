import { Svg } from '@hozo/svg'
import type { Locale } from '../../lib/locale.ts'
import { Arrow, ArrowHead, Box } from './diagram.tsx'

const HEAD = 'package-stack-arrow'

// Arrows point from a package to what it depends on, so they run down and
// the bottom box depends on nothing. Patterns skip primitives and engine.
export function PackageStackDiagram({ locale = 'en' }: { locale?: Locale }) {
  const ja = locale === 'ja'
  return (
    <Svg
      viewBox="0 0 640 568"
      accessibilityLabel={
        ja ? 'Hozo のパッケージ間の依存関係' : "How Hozo's packages depend on each other"
      }
      className="block w-full h-auto max-w-[640px] my-6"
    >
      <ArrowHead id={HEAD} />
      <Box
        x={8}
        y={8}
        width={624}
        height={60}
        title="@hozo/ui"
        lines={[
          ja
            ? '下位層にクラスを指定して外観を定義。ソースで配布し、アプリのビルド時にコンパイル。'
            : 'Looks: classes over the layers below. Shipped as source, compiled by your build.',
        ]}
      />
      <Arrow d="M320 68V96" marker={HEAD} />
      <Box
        x={8}
        y={96}
        width={624}
        height={60}
        title="@hozo/core"
        lines={[
          ja
            ? '設定なしで使えるように各機能を再エクスポート。独自の実装は持たない。'
            : 'Re-exports, for zero-setup authoring. Owns no implementation.',
        ]}
      />
      <Arrow d="M160 156V184" marker={HEAD} />
      <Arrow d="M480 156V184" marker={HEAD} />
      <Box
        x={8}
        y={184}
        width={304}
        height={132}
        title={ja ? 'プリミティブ（コンパイル時）' : 'Primitives (compiled)'}
        lines={[
          '@hozo/primitives · @hozo/semantics',
          '@hozo/typography',
          ja ? 'コンパイラが変換する要素。' : 'Lowered by the compiler;',
          ja ? '一覧は docs/primitives.md を参照。' : 'listed in docs/primitives.md',
        ]}
      />
      <Box
        x={328}
        y={184}
        width={304}
        height={132}
        title={ja ? 'パターン（実行時）' : 'Patterns (runtime)'}
        lines={[
          '@hozo/patterns · @hozo/form',
          'Dialog · Tabs · Menu · Combobox ·',
          'Popover · Chip · DatePicker …',
          ja ? 'ホスト要素を直接記述' : 'Write host elements directly',
        ]}
      />
      <Arrow d="M160 316V344" marker={HEAD} />
      <Box
        x={8}
        y={344}
        width={304}
        height={96}
        title="@hozo/engine"
        lines={[
          ja ? 'コンパイル後のコードが' : 'What compiled output calls at',
          ja ? '実行時に呼び出す環境、' : 'runtime: environment, animation',
          ja ? 'アニメーション、クラス用のフック' : 'and class hooks',
        ]}
      />
      <Arrow d="M160 440V468" marker={HEAD} />
      <Arrow d="M480 316V468" marker={HEAD} />
      <Box
        x={8}
        y={468}
        width={624}
        height={92}
        title="@hozo/behaviors"
        lines={[
          ja
            ? 'アクセシビリティと国際化の基本機能を提供。'
            : 'Accessibility and internationalisation as first-class behaviours:',
          'FocusScope · RovingFocus · LiveRegion · Portal · FloatingPositioner ·',
          ja
            ? 'usePresence · HozoI18nProvider。ほかの層への依存なし。'
            : 'usePresence · HozoI18nProvider. Depends on nothing.',
        ]}
      />
    </Svg>
  )
}
