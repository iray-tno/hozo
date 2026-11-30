import { Svg } from '@hozo/svg'
import { Arrow, ArrowHead, Box } from './diagram.tsx'

const HEAD = 'architecture-arrow'

// Diagnostics are reported to the caller, not fed to the target backends.
export function ArchitectureDiagram() {
  return (
    <Svg
      viewBox="0 0 640 436"
      accessibilityLabel="Hozo compiler passes shared style and semantic information to Web and Native backends and reports diagnostics separately"
      className="block w-full h-auto max-w-[640px] my-6"
    >
      <ArrowHead id={HEAD} />
      <Box
        x={190}
        y={8}
        width={260}
        height={56}
        title="Application source"
        lines={['Components · styles · theme']}
        centered
      />

      <Arrow d="M320 64V108" marker={HEAD} />
      <Box
        x={200}
        y={108}
        width={240}
        height={56}
        title="Hozo Compiler"
        lines={['Reads source and context']}
        accent
        centered
      />

      <Arrow d="M440 136H480" marker={HEAD} />
      <Box x={480} y={116} width={150} height={40} title="Diagnostics" centered />
      <Arrow d="M320 164V218" marker={HEAD} />
      <Box
        x={190}
        y={218}
        width={260}
        height={56}
        title="Shared information"
        lines={['Styles and semantics']}
        centered
      />

      <Arrow d="M320 274V310H185V348" marker={HEAD} />
      <Arrow d="M320 310H455V348" marker={HEAD} />
      <Box
        x={70}
        y={348}
        width={230}
        height={72}
        title="Web backend"
        lines={['DOM + CSS + ARIA', 'semantic HTML']}
        centered
      />
      <Box
        x={340}
        y={348}
        width={230}
        height={72}
        title="Native backend"
        lines={['React Native', 'View / Text, StyleSheet']}
        centered
      />
    </Svg>
  )
}
