import {
  configureOtemonRenderer,
  createOtemonScene,
  OTEMON_STEPS,
  type OtemonStep,
} from '@hozo/example-three-otemon'
import { useState } from 'react'
import { StudyFrame } from './StudyFrame.tsx'
import { useStudy } from './use-study.ts'

const STEPS: Record<OtemonStep, { label: string; note: string; picture: string }> = {
  dovetail: {
    label: 'Dovetail',
    note: 'A dovetail on two sides: the foot cannot have come from below.',
    picture: 'An old pillar on stone paving, whose new foot ends in a dovetail on this side',
  },
  peak: {
    label: 'Peak',
    note: 'A peak on the other two: it cannot have come from a side.',
    picture: 'The same pillar from another side, where its new foot ends in a peak',
  },
  apart: {
    label: 'Apart',
    note: 'It went in on a slant, and the weight of the pillar keeps it there.',
    picture: 'The pillar raised off its foot, which stands before it with a tongue on a slant',
  },
}

export function Otemon() {
  const player = useStudy(createOtemonScene, (study) => study?.step ?? 'dovetail')
  const { study, choice: step } = player
  const [xray, setXray] = useState(false)

  return (
    <StudyFrame
      player={player}
      id="otemon"
      name="Otemon splice"
      kanji="大手門柱継手"
      onCreated={configureOtemonRenderer}
      picture={`${STEPS[step].picture}${xray ? ', and an X-ray of the joint' : ''}`}
      press={{
        object: study?.post,
        label: xray ? 'Look at the wood again' : 'Take an X-ray',
        act: () => {
          setXray(!xray)
          player.change((gate) => gate.xray(!xray))
        },
      }}
      choices={{
        label: 'Step',
        options: OTEMON_STEPS.map((value) => ({ value, label: STEPS[value].label })),
      }}
      onChoice={(to) => player.change((gate) => gate.go(to), { stay: true })}
      note={STEPS[step].note}
      drawn="an X-ray worked out per pixel"
      source="three-otemon"
    >
      A pillar at the main gate of Osaka Castle, whose rotten foot was replaced in 1923. From
      outside there seems to be no way that the new one could have gone in, and how it did was a
      riddle until somebody took an X-ray in 1983. Press the pillar for an X-ray of this one.
    </StudyFrame>
  )
}
