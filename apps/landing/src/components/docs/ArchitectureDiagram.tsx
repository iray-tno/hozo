import { Svg } from '@hozo/svg'
import { architectureDiagram } from '../../i18n/architectureDiagram.ts'
import type { Locale } from '../../lib/locale.ts'
import { Arrow, ArrowHead, Box } from './diagram.tsx'

const HEAD = 'architecture-arrow'

// Diagnostics are reported to the caller, not fed to the target backends.
export function ArchitectureDiagram({ locale = 'en' }: { locale?: Locale }) {
  const copy = architectureDiagram[locale]
  return (
    <Svg
      viewBox="0 0 640 436"
      accessibilityLabel={copy.label}
      className="block w-full h-auto max-w-[640px] my-6"
    >
      <ArrowHead id={HEAD} />
      <Box
        x={190}
        y={8}
        width={260}
        height={56}
        title={copy.source}
        lines={[copy.sourceDetail]}
        centered
      />

      <Arrow d="M320 64V108" marker={HEAD} />
      <Box
        x={200}
        y={108}
        width={240}
        height={56}
        title={copy.compiler}
        lines={[copy.compilerDetail]}
        accent
        centered
      />

      <Arrow d="M440 136H480" marker={HEAD} />
      <Box x={480} y={116} width={150} height={40} title={copy.diagnostics} centered />
      <Arrow d="M320 164V218" marker={HEAD} />
      <Box
        x={190}
        y={218}
        width={260}
        height={56}
        title={copy.shared}
        lines={[copy.sharedDetail]}
        centered
      />

      <Arrow d="M320 274V310H185V348" marker={HEAD} />
      <Arrow d="M320 310H455V348" marker={HEAD} />
      <Box
        x={70}
        y={348}
        width={230}
        height={72}
        title={copy.web}
        lines={['DOM + CSS + ARIA', copy.html]}
        centered
      />
      <Box
        x={340}
        y={348}
        width={230}
        height={72}
        title={copy.native}
        lines={['React Native', 'View / Text, StyleSheet']}
        centered
      />
    </Svg>
  )
}
