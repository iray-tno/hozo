import { Svg } from '@hozo/svg'
import type { Locale } from '../../lib/locale.ts'
import { Arrow, ArrowHead, Box } from './diagram.tsx'

const HEAD = 'architecture-arrow'

// Diagnostics are reported to the caller, not fed to the target backends.
export function ArchitectureDiagram({ locale = 'en' }: { locale?: Locale }) {
  const ja = locale === 'ja'
  return (
    <Svg
      viewBox="0 0 640 436"
      accessibilityLabel={
        ja
          ? 'Hozo コンパイラはスタイルと意味情報を Web と Native の両方に渡し、診断結果を別途返します'
          : 'Hozo compiler passes shared style and semantic information to Web and Native backends and reports diagnostics separately'
      }
      className="block w-full h-auto max-w-[640px] my-6"
    >
      <ArrowHead id={HEAD} />
      <Box
        x={190}
        y={8}
        width={260}
        height={56}
        title={ja ? 'アプリのソース' : 'Application source'}
        lines={[ja ? 'コンポーネント・スタイル・テーマ' : 'Components · styles · theme']}
        centered
      />

      <Arrow d="M320 64V108" marker={HEAD} />
      <Box
        x={200}
        y={108}
        width={240}
        height={56}
        title={ja ? 'Hozo コンパイラ' : 'Hozo Compiler'}
        lines={[ja ? 'ソースとコンテキストを読み取る' : 'Reads source and context']}
        accent
        centered
      />

      <Arrow d="M440 136H480" marker={HEAD} />
      <Box
        x={480}
        y={116}
        width={150}
        height={40}
        title={ja ? '診断結果' : 'Diagnostics'}
        centered
      />
      <Arrow d="M320 164V218" marker={HEAD} />
      <Box
        x={190}
        y={218}
        width={260}
        height={56}
        title={ja ? '共通の情報' : 'Shared information'}
        lines={[ja ? 'スタイルと意味情報' : 'Styles and semantics']}
        centered
      />

      <Arrow d="M320 274V310H185V348" marker={HEAD} />
      <Arrow d="M320 310H455V348" marker={HEAD} />
      <Box
        x={70}
        y={348}
        width={230}
        height={72}
        title={ja ? 'Web 向けの出力' : 'Web backend'}
        lines={['DOM + CSS + ARIA', ja ? '意味に沿った HTML' : 'semantic HTML']}
        centered
      />
      <Box
        x={340}
        y={348}
        width={230}
        height={72}
        title={ja ? 'Native 向けの出力' : 'Native backend'}
        lines={['React Native', 'View / Text, StyleSheet']}
        centered
      />
    </Svg>
  )
}
