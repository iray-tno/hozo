import {
  CHIDORI_PATTERNS,
  type ChidoriPattern,
  configureChidoriRenderer,
  createChidoriScene,
} from '@hozo/example-three-chidori'
import { useState } from 'react'
import { StudyFrame } from './StudyFrame.tsx'
import { useStudy } from './use-study.ts'

const PATTERNS: Record<ChidoriPattern, { label: string; note: string; picture: string }> = {
  plain: {
    label: 'Plain',
    note: 'Every bar goes in front of one and behind the next.',
    picture: 'light and dark by turns',
  },
  hozo: {
    label: 'Hozo',
    note: 'The light bars come to the front where a letter needs them.',
    picture: 'with the word Hozo in light wood',
  },
  houndstooth: {
    label: 'Houndstooth',
    note: 'In front of two, behind two. This check is a chidori-goshi as well.',
    picture: 'in a houndstooth check',
  },
}

export function Chidori() {
  const player = useStudy(createChidoriScene, (study) => study?.pattern ?? 'plain')
  const { study, choice: pattern } = player
  const [open, setOpen] = useState(false)

  return (
    <StudyFrame
      player={player}
      id="chidori"
      name="Chidori-goshi"
      kanji="千鳥格子"
      onCreated={configureChidoriRenderer}
      picture={`Wooden bars being woven into a lattice, ${PATTERNS[pattern].picture}${open ? ', and sawn through to show the notches' : ''}`}
      press={{
        object: study?.lattice,
        label: open ? 'Put it back together' : 'Saw it open',
        act: () => {
          setOpen(!open)
          player.change((weave) => weave.cutOpen(!open))
        },
      }}
      choices={{
        label: 'Pattern',
        options: CHIDORI_PATTERNS.map((value) => ({ value, label: PATTERNS[value].label })),
      }}
      onChoice={(to) => player.change((weave) => weave.go(to), { stay: true })}
      note={PATTERNS[pattern].note}
      drawn="1361 pieces · five draw calls"
      source="three-chidori"
    >
      A lattice of solid wooden bars, woven like cloth. Where two of them cross, each has a notch
      two thirds deep, and that leaves a third of the depth to move in: enough to let the next bar
      through. Press the lattice to look inside.
    </StudyFrame>
  )
}
