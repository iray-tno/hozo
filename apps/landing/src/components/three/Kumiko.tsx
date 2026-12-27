import {
  configureKumikoRenderer,
  createKumikoScene,
  KUMIKO_PATTERNS,
  type KumikoPattern,
} from '@hozo/example-three-kumiko'
import { StudyFrame } from './StudyFrame.tsx'
import { useStudy } from './use-study.ts'

const PATTERNS: Record<KumikoPattern, { label: string; meaning: string }> = {
  asanoha: { label: 'Asanoha', meaning: 'hemp leaf' },
  goma: { label: 'Goma', meaning: 'sesame' },
  kikko: { label: 'Kikko', meaning: 'tortoiseshell' },
}

export function Kumiko() {
  const player = useStudy(createKumikoScene, (study) => study?.pattern ?? 'asanoha')
  const { study, choice: pattern } = player
  const { label, meaning } = PATTERNS[pattern]
  const next = KUMIKO_PATTERNS[(KUMIKO_PATTERNS.indexOf(pattern) + 1) % KUMIKO_PATTERNS.length]

  return (
    <StudyFrame
      player={player}
      id="kumiko"
      name="Kumiko"
      kanji="組子"
      onCreated={configureKumikoRenderer}
      picture={`A kumiko panel lit from behind, in ${label}, the ${meaning} pattern`}
      press={{
        object: study?.paper,
        label: `Send ${PATTERNS[next].label} across the panel`,
        act: (at) => player.change((panel) => panel.send(next, at)),
      }}
      choices={{
        label: 'Pattern',
        options: KUMIKO_PATTERNS.map((value) => ({ value, label: PATTERNS[value].label })),
      }}
      // A pattern someone picked stays, instead of the next one replacing it.
      onChoice={(to) => player.change((panel) => panel.send(to), { stay: true })}
      note={`${label} is the ${meaning}.`}
      drawn={`${study?.leaves.count ?? 0} leaves · one draw call`}
      source="three-kumiko"
    >
      Thin strips of wood, fitted together without a nail. Light crosses the panel, and each
      triangle it reaches lays its three leaves down again as the next pattern. Press the panel to
      send it out from there.
    </StudyFrame>
  )
}
