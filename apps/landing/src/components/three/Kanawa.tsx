import {
  configureKanawaRenderer,
  createKanawaScene,
  KANAWA_STEPS,
  type KanawaStep,
} from '@hozo/example-three-kanawa'
import { useState } from 'react'
import { StudyFrame } from './StudyFrame.tsx'
import { useStudy } from './use-study.ts'

const STEPS: Record<KanawaStep, { label: string; note: string; picture: string }> = {
  apart: {
    label: 'Apart',
    note: 'Both ends are cut to the same shape.',
    picture: 'Two timbers with the same stepped, T-ended cut, one above the other',
  },
  beside: {
    label: 'Beside',
    note: 'They close a little way apart, so that the stubs can pass each other.',
    picture: 'One timber beside the other, with light in the gap between them',
  },
  home: {
    label: 'Home',
    note: 'Pushed along, each stub goes into the other timber, and a square hole is left.',
    picture: 'The two timbers pushed together, with a key in front of the hole between them',
  },
  locked: {
    label: 'Locked',
    note: 'The key fills the hole, and nothing can slide back.',
    picture: 'One beam, with a fine seam and the end of a key in its side',
  },
}

export function Kanawa() {
  const player = useStudy(createKanawaScene, (study) => study?.step ?? 'apart')
  const { study, choice: step } = player
  const [inside, setInside] = useState(false)

  return (
    <StudyFrame
      player={player}
      id="kanawa"
      name="Kanawa-tsugi"
      kanji="金輪継ぎ"
      onCreated={configureKanawaRenderer}
      picture={`${STEPS[step].picture}${inside ? ', the wood around the joint like glass' : ''}`}
      press={{
        object: study?.timbers,
        label: inside ? 'Look at the wood again' : 'Look inside the joint',
        act: () => {
          setInside(!inside)
          player.change((beam) => beam.lookInside(!inside))
        },
      }}
      choices={{
        label: 'Step',
        options: KANAWA_STEPS.map((value) => ({ value, label: STEPS[value].label })),
      }}
      onChoice={(to) => player.change((beam) => beam.go(to), { stay: true })}
      note={STEPS[step].note}
      drawn="cut in code · no model file"
      source="three-kanawa"
    >
      The joint that makes one long beam out of short ones, or gives an old post a new foot. Two
      ends of the same shape close on each other, and a key driven through the middle locks them.
      Press the wood to look inside.
    </StudyFrame>
  )
}
