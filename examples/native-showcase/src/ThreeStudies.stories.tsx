import {
  CHIDORI_PATTERNS,
  type ChidoriPattern,
  configureChidoriRenderer,
  createChidoriScene,
} from '@hozo/example-three-chidori'
import {
  configureKanawaRenderer,
  createKanawaScene,
  KANAWA_STEPS,
  type KanawaStep,
} from '@hozo/example-three-kanawa'
import {
  configureKawaiRenderer,
  createKawaiScene,
  KAWAI_SHAPES,
  type KawaiShape,
} from '@hozo/example-three-kawai'
import {
  configureKumihimoRenderer,
  createKumihimoScene,
  KUMIHIMO_PATTERNS,
  type KumihimoPattern,
} from '@hozo/example-three-kumihimo'
import {
  configureKumikoRenderer,
  createKumikoScene,
  KUMIKO_PATTERNS,
  type KumikoPattern,
} from '@hozo/example-three-kumiko'
import {
  configureOtemonRenderer,
  createOtemonScene,
  OTEMON_STEPS,
  type OtemonStep,
} from '@hozo/example-three-otemon'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { withScene } from './scene.tsx'
import { ThreeStudy } from './ThreeStudy.tsx'

const CHIDORI_LABELS: Record<ChidoriPattern, { label: string; note: string }> = {
  plain: { label: 'Plain', note: 'Every bar goes in front of one and behind the next.' },
  hozo: { label: 'Hozo', note: 'The light bars come to the front where a letter needs them.' },
  houndstooth: {
    label: 'Houndstooth',
    note: 'In front of two, behind two. This check is a chidori-goshi as well.',
  },
}

const readChidori = (study?: ReturnType<typeof createChidoriScene>): ChidoriPattern =>
  study?.pattern ?? 'plain'

function ChidoriDemo() {
  const [open, setOpen] = useState(false)
  return (
    <ThreeStudy
      name="Chidori-goshi"
      kanji="千鳥格子"
      drawn="1361 pieces · five draw calls"
      description="A lattice of solid wooden bars woven like cloth, with two-thirds notches locking each crossing."
      create={createChidoriScene}
      readChoice={readChidori}
      configure={configureChidoriRenderer}
      choicesLabel="Pattern"
      choices={CHIDORI_PATTERNS.map((value) => ({ value, label: CHIDORI_LABELS[value].label }))}
      onSelectChoice={(study, to) => study.go(to)}
      actionLabel={open ? 'Put it back together' : 'Saw it open'}
      onAction={(study) => {
        const next = !open
        setOpen(next)
        study.cutOpen(next)
      }}
      note={(pattern) => CHIDORI_LABELS[pattern].note}
      accessibilityLabel="千鳥格子: wooden lattice woven in real time"
    />
  )
}

const KANAWA_LABELS: Record<KanawaStep, { label: string; note: string }> = {
  cut: { label: 'Cut', note: 'Both ends are cut to the same shape.' },
  lay: { label: 'Lay', note: 'Laid on a little way off, so that the stubs can pass.' },
  slide: { label: 'Slide', note: 'Slid home: the stubs go in, and a square hole is left.' },
  lock: { label: 'Lock', note: 'The key fills the hole, and nothing can slide back.' },
}

const readKanawa = (study?: ReturnType<typeof createKanawaScene>): KanawaStep =>
  study?.step ?? 'cut'

function KanawaDemo() {
  const [inside, setInside] = useState(false)
  return (
    <ThreeStudy
      name="Kanawa-tsugi"
      kanji="金輪継ぎ"
      drawn="cut in code · no model file"
      description="Two identically stepped beam ends close on each other and lock with an oak wedge."
      create={createKanawaScene}
      readChoice={readKanawa}
      configure={configureKanawaRenderer}
      choicesLabel="Step"
      choices={KANAWA_STEPS.map((value) => ({ value, label: KANAWA_LABELS[value].label }))}
      onSelectChoice={(study, to) => study.go(to)}
      actionLabel={inside ? 'Look at the wood again' : 'Look inside the joint'}
      onAction={(study) => {
        const next = !inside
        setInside(next)
        study.lookInside(next)
      }}
      note={(step) => KANAWA_LABELS[step].note}
      accessibilityLabel="金輪継ぎ: locked beam splice joint"
    />
  )
}

const KAWAI_LABELS: Record<KawaiShape, { label: string; note: string }> = {
  frame: { label: 'Frame', note: 'Four joints go straight on, and four turn a corner.' },
  chair: { label: 'Chair', note: 'Two joints go straight on, and six turn a corner.' },
  cube: { label: 'Cube', note: 'All eight turn a corner, one at each corner of the cube.' },
}

const readKawai = (study?: ReturnType<typeof createKawaiScene>): KawaiShape =>
  study?.shape ?? 'frame'

function KawaiDemo() {
  const [open, setOpen] = useState(false)
  return (
    <ThreeStudy
      name="Kawai-tsugite"
      kanji="河合継手"
      drawn="one solid, eight times"
      description="Eight identical timbers form a ring that transforms between a frame, chair, and cube without separating."
      create={createKawaiScene}
      readChoice={readKawai}
      configure={configureKawaiRenderer}
      choicesLabel="Shape"
      choices={KAWAI_SHAPES.map((value) => ({ value, label: KAWAI_LABELS[value].label }))}
      onSelectChoice={(study, to) => study.go(to)}
      actionLabel={open ? 'Let the joints close' : 'Keep the joints open'}
      onAction={(study) => {
        const next = !open
        setOpen(next)
        study.keepOpen(next)
      }}
      note={(shape) => KAWAI_LABELS[shape].note}
      accessibilityLabel="河合継手: transforming ring of eight timbers"
    />
  )
}

const KUMIHIMO_LABELS: Record<KumihimoPattern, { label: string; note: string }> = {
  dots: { label: 'Dots', note: 'Two of the eight strands are gold.' },
  swirl: { label: 'Swirl', note: 'Four strands are ivory, two vermilion and two indigo.' },
  stripes: { label: 'Stripes', note: 'Every other strand is green.' },
}

const readKumihimo = (study?: ReturnType<typeof createKumihimoScene>): KumihimoPattern =>
  study?.pattern ?? 'dots'

function KumihimoDemo() {
  const [through, setThrough] = useState(false)
  return (
    <ThreeStudy
      name="Kumihimo"
      kanji="組紐"
      drawn="8 strands · one draw call"
      description="Eight silk strands braided by one repeating rule; only strand dye determines the cord pattern."
      create={createKumihimoScene}
      readChoice={readKumihimo}
      configure={configureKumihimoRenderer}
      choicesLabel="Pattern"
      choices={KUMIHIMO_PATTERNS.map((value) => ({ value, label: KUMIHIMO_LABELS[value].label }))}
      onSelectChoice={(study, to) => study.go(to)}
      actionLabel={through ? 'Look at the silk again' : 'Look through the silk'}
      onAction={(study) => {
        const next = !through
        setThrough(next)
        study.lookThrough(next)
      }}
      note={(pattern) => KUMIHIMO_LABELS[pattern].note}
      accessibilityLabel="組紐: eight-strand silk cord braid"
    />
  )
}

const KUMIKO_LABELS: Record<KumikoPattern, { label: string; note: string }> = {
  asanoha: { label: 'Asanoha', note: 'Asanoha is the hemp leaf pattern.' },
  goma: { label: 'Goma', note: 'Goma is the sesame pattern.' },
  kikko: { label: 'Kikko', note: 'Kikko is the tortoiseshell pattern.' },
}

const readKumiko = (study?: ReturnType<typeof createKumikoScene>): KumikoPattern =>
  study?.pattern ?? 'asanoha'

function nextKumikoPattern(pattern: KumikoPattern): KumikoPattern {
  return (
    KUMIKO_PATTERNS[(KUMIKO_PATTERNS.indexOf(pattern) + 1) % KUMIKO_PATTERNS.length] ?? 'asanoha'
  )
}

function KumikoDemo() {
  return (
    <ThreeStudy
      name="Kumiko"
      kanji="組子"
      drawn="one draw call · backlit paper"
      description="Thin wooden strips fitted without nails; a wave turns each triangle's three leaves into the next pattern."
      create={createKumikoScene}
      readChoice={readKumiko}
      configure={configureKumikoRenderer}
      choicesLabel="Pattern"
      choices={KUMIKO_PATTERNS.map((value) => ({ value, label: KUMIKO_LABELS[value].label }))}
      onSelectChoice={(study, to) => study.send(to)}
      actionLabel={(pattern) =>
        `Send ${KUMIKO_LABELS[nextKumikoPattern(pattern)].label} across the panel`
      }
      onAction={(study, pattern) => study.send(nextKumikoPattern(pattern))}
      note={(pattern) => KUMIKO_LABELS[pattern].note}
      accessibilityLabel="組子: backlit wooden lattice panel"
    />
  )
}

const OTEMON_LABELS: Record<OtemonStep, { label: string; note: string }> = {
  dovetail: {
    label: 'Dovetail',
    note: 'A dovetail on two sides: the foot cannot have come from below.',
  },
  peak: { label: 'Peak', note: 'A peak on the other two: it cannot have come from a side.' },
  apart: {
    label: 'Apart',
    note: 'It went in on a slant, and the weight of the pillar keeps it there.',
  },
}

const readOtemon = (study?: ReturnType<typeof createOtemonScene>): OtemonStep =>
  study?.step ?? 'dovetail'

function OtemonDemo() {
  const [xray, setXray] = useState(false)
  return (
    <ThreeStudy
      name="Otemon splice"
      kanji="大手門柱継手"
      drawn="an X-ray worked out per pixel"
      description="Osaka Castle gate pillar splice: dovetail on two faces, peak on the other two, slid in diagonally."
      create={createOtemonScene}
      readChoice={readOtemon}
      configure={configureOtemonRenderer}
      choicesLabel="Step"
      choices={OTEMON_STEPS.map((value) => ({ value, label: OTEMON_LABELS[value].label }))}
      onSelectChoice={(study, to) => study.go(to)}
      actionLabel={xray ? 'Look at the wood again' : 'Take an X-ray'}
      onAction={(study) => {
        const next = !xray
        setXray(next)
        study.xray(next)
      }}
      note={(step) => OTEMON_LABELS[step].note}
      accessibilityLabel="大手門柱継手: Osaka Castle pillar splice with X-ray view"
    />
  )
}

const meta = {
  title: 'Three/3D scenes',
  decorators: [withScene],
} satisfies Meta
export default meta
type Story = StoryObj

export const Chidori: Story = { render: () => <ChidoriDemo /> }
export const Kanawa: Story = { render: () => <KanawaDemo /> }
export const Kawai: Story = { render: () => <KawaiDemo /> }
export const Kumihimo: Story = { render: () => <KumihimoDemo /> }
export const Kumiko: Story = { render: () => <KumikoDemo /> }
export const Otemon: Story = { render: () => <OtemonDemo /> }
