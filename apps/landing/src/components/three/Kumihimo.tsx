import {
  configureKumihimoRenderer,
  createKumihimoScene,
  KUMIHIMO_PATTERNS,
  type KumihimoPattern,
} from '@hozo/example-three-kumihimo'
import { useState } from 'react'
import { StudyFrame } from './StudyFrame.tsx'
import { useStudy } from './use-study.ts'

const PATTERNS: Record<KumihimoPattern, { label: string; note: string; picture: string }> = {
  dots: {
    label: 'Dots',
    note: 'Two of the eight strands are gold.',
    picture: 'indigo with gold dots',
  },
  swirl: {
    label: 'Swirl',
    note: 'Four strands are ivory, two vermilion and two indigo.',
    picture: 'ivory, vermilion and indigo winding round it',
  },
  stripes: {
    label: 'Stripes',
    note: 'Every other strand is green.',
    picture: 'green and ivory in stripes',
  },
}

export function Kumihimo() {
  const player = useStudy(createKumihimoScene, (study) => study?.pattern ?? 'dots')
  const { study, choice: pattern } = player
  const [through, setThrough] = useState(false)

  return (
    <StudyFrame
      player={player}
      id="kumihimo"
      name="Kumihimo"
      kanji="組紐"
      onCreated={configureKumihimoRenderer}
      picture={`Eight strands braided into a cord, ${PATTERNS[pattern].picture}${through ? ', drawn as thin threads to show how each one runs' : ''}`}
      press={{
        object: study?.cord,
        label: through ? 'Look at the silk again' : 'Look through the silk',
        act: () => {
          setThrough(!through)
          player.change((braid) => braid.lookThrough(!through))
        },
      }}
      choices={{
        label: 'Pattern',
        options: KUMIHIMO_PATTERNS.map((value) => ({ value, label: PATTERNS[value].label })),
      }}
      onChoice={(to) => player.change((braid) => braid.go(to), { stay: true })}
      note={PATTERNS[pattern].note}
      drawn="8 strands · one draw call"
      source="three-kumihimo"
    >
      Silk braided into a cord: it once laced armour, and it still ties the sash of a kimono. Two
      strands at a time cross over the middle, always by the same rule, so the pattern is only a
      matter of which ones are dyed. Press the cord to see how they run.
    </StudyFrame>
  )
}
