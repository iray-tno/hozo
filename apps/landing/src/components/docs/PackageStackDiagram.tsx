import { Svg } from '@hozo/svg'
import { packageStackDiagram } from '../../i18n/packageStackDiagram.ts'
import type { Locale } from '../../lib/locale.ts'
import { Arrow, ArrowHead, Box } from './diagram.tsx'

const HEAD = 'package-stack-arrow'

// Arrows point from a package to what it depends on, so they run down and
// the bottom box depends on nothing. Patterns skip primitives and engine.
export function PackageStackDiagram({ locale = 'en' }: { locale?: Locale }) {
  const copy = packageStackDiagram[locale]
  return (
    <Svg
      viewBox="0 0 640 568"
      accessibilityLabel={copy.label}
      className="block w-full h-auto max-w-[640px] my-6"
    >
      <ArrowHead id={HEAD} />
      <Box x={8} y={8} width={624} height={60} title="@hozo/ui" lines={[copy.ui]} />
      <Arrow d="M320 68V96" marker={HEAD} />
      <Box x={8} y={96} width={624} height={60} title="@hozo/core" lines={[copy.core]} />
      <Arrow d="M160 156V184" marker={HEAD} />
      <Arrow d="M480 156V184" marker={HEAD} />
      <Box
        x={8}
        y={184}
        width={304}
        height={132}
        title={copy.primitives}
        lines={[
          '@hozo/primitives · @hozo/semantics',
          '@hozo/typography',
          copy.lowering,
          copy.reference,
        ]}
      />
      <Box
        x={328}
        y={184}
        width={304}
        height={132}
        title={copy.patterns}
        lines={[
          '@hozo/patterns · @hozo/form',
          'Dialog · Tabs · Menu · Combobox ·',
          'Popover · Chip · DatePicker …',
          copy.host,
        ]}
      />
      <Arrow d="M160 316V344" marker={HEAD} />
      <Box
        x={8}
        y={344}
        width={304}
        height={96}
        title="@hozo/engine"
        lines={[copy.compiled, copy.runtime, copy.hooks]}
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
          copy.behaviors,
          'FocusScope · RovingFocus · LiveRegion · Portal · FloatingPositioner ·',
          copy.dependencies,
        ]}
      />
    </Svg>
  )
}
