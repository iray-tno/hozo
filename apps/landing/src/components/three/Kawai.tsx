import {
  configureKawaiRenderer,
  createKawaiScene,
  KAWAI_SHAPES,
  type KawaiShape,
} from '@hozo/example-three-kawai'
import { useState } from 'react'
import { StudyFrame } from './StudyFrame.tsx'
import { useStudy } from './use-study.ts'

const SHAPES: Record<KawaiShape, { label: string; note: string; picture: string }> = {
  frame: {
    label: 'Frame',
    note: 'Four of its joints go straight on, and four turn a corner.',
    picture: 'Eight timbers, light and dark by turns, in a long frame on a polished floor',
  },
  chair: {
    label: 'Chair',
    note: 'Two of its joints go straight on, and six turn a corner.',
    picture: 'The same eight timbers as a low chair, one frame for its seat and one for its back',
  },
  cube: {
    label: 'Cube',
    note: 'All eight turn a corner, one at each corner of the cube.',
    picture: 'The same eight timbers around a cube, four of them upright',
  },
}

export function Kawai() {
  const player = useStudy(createKawaiScene, (study) => study?.shape ?? 'frame')
  const { study, choice: shape } = player
  const [open, setOpen] = useState(false)

  return (
    <StudyFrame
      player={player}
      id="kawai"
      name="Kawai-tsugite"
      kanji="河合継手"
      onCreated={configureKawaiRenderer}
      picture={`${SHAPES[shape].picture}${open ? ', a little apart, with light in every joint' : ''}`}
      press={{
        object: study?.ring,
        label: open ? 'Let the joints close' : 'Keep the joints open',
        act: () => {
          setOpen(!open)
          player.change((ring) => ring.keepOpen(!open))
        },
      }}
      choices={{
        label: 'Shape',
        options: KAWAI_SHAPES.map((value) => ({ value, label: SHAPES[value].label })),
      }}
      onChoice={(to) => player.change((ring) => ring.go(to), { stay: true })}
      note={SHAPES[shape].note}
      drawn="one solid, eight times"
      source="three-kawai"
    >
      A joint from the 1970s or 80s, devised by Professor Kawai. Both ends of a timber are cut to
      the same shape, and two of them join straight on or around a corner. Eight make a ring, which
      changes its shape without ever coming apart: each joint opens, turns and closes. Press the
      wood to keep them open.
    </StudyFrame>
  )
}
