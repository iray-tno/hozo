import { useReducedMotion } from '@hozo/behaviors'
import { Text, View } from '@hozo/core'
import { ThreeCanvas } from '@hozo/three/r3f-native'
import { Badge, Button } from '@hozo/ui'
import { useFrame, useThree } from '@react-three/fiber/native'
import { useCallback, useEffect, useState } from 'react'
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { useNativeAppActive } from './use-native-app-active.ts'

export interface NativeStudyScene {
  scene: Scene
  camera: PerspectiveCamera
  fit(width: number, height: number): void
  show(): void
  play(seconds: number): void
  advance(seconds: number): boolean
  dispose(): void
}

export interface ThreeStudyOption<Choice extends string> {
  value: Choice
  label: string
}

export interface ThreeStudyProps<S extends NativeStudyScene, Choice extends string> {
  name: string
  kanji: string
  drawn: string
  description: string
  create: () => S
  readChoice: (study?: S) => Choice
  configure: (renderer: WebGLRenderer) => void
  choicesLabel: string
  choices: readonly ThreeStudyOption<Choice>[]
  onSelectChoice: (study: S, choice: Choice) => void
  actionLabel: string | ((choice: Choice) => string)
  onAction: (study: S, choice: Choice) => void
  note: (choice: Choice) => string
  accessibilityLabel: string
}

function StudyLoop<S extends NativeStudyScene>({
  study,
  playing,
  arriving,
  reducedMotion,
  active,
  onSync,
  onSettled,
}: {
  study: S
  playing: boolean
  arriving: boolean
  reducedMotion: boolean
  active: boolean
  onSync: () => void
  onSettled: () => void
}) {
  const invalidate = useThree((state) => state.invalidate)
  const size = useThree((state) => state.size)

  useEffect(() => {
    if (size.width > 0 && size.height > 0) {
      study.fit(size.width, size.height)
      if (reducedMotion && !arriving) study.show()
      invalidate()
    }
  }, [study, size.width, size.height, reducedMotion, arriving, invalidate])

  useFrame((_, delta) => {
    if (!active) return
    const seconds = Math.min(delta, 0.1)
    if (playing) {
      study.play(seconds)
      onSync()
    } else if (arriving) {
      const stillMoving = study.advance(seconds)
      onSync()
      if (!stillMoving) onSettled()
      else invalidate()
    }
  })

  return null
}

export function ThreeStudy<S extends NativeStudyScene, Choice extends string>({
  name,
  kanji,
  drawn,
  description,
  create,
  readChoice,
  configure,
  choicesLabel,
  choices,
  onSelectChoice,
  actionLabel,
  onAction,
  note,
  accessibilityLabel,
}: ThreeStudyProps<S, Choice>) {
  const [study] = useState<S>(() => create())
  const active = useNativeAppActive()
  const reducedMotion = useReducedMotion()
  const [playing, setPlaying] = useState(!reducedMotion)
  const [arriving, setArriving] = useState(false)
  const [choice, setChoice] = useState<Choice>(() => readChoice(study))

  useEffect(() => {
    setPlaying(!reducedMotion)
    setArriving(false)
    if (reducedMotion) study.show()
  }, [study, reducedMotion])

  useEffect(() => () => study.dispose(), [study])

  const syncChoice = useCallback(() => {
    setChoice(readChoice(study))
  }, [study, readChoice])

  const handleSettled = useCallback(() => {
    setArriving(false)
  }, [])

  const applyChange = (act: (s: S) => void, stay = false) => {
    const animated = playing || !reducedMotion
    act(study)
    if (!animated) study.show()
    setArriving(animated)
    if (stay) setPlaying(false)
    setChoice(readChoice(study))
  }

  const frameloop = !active ? 'never' : playing || arriving ? 'always' : 'demand'

  return (
    <View className="flex flex-1 flex-col gap-3 bg-hozo-surface p-4 text-hozo-text">
      <View className="flex flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex flex-row items-baseline gap-2">
          <Text className="text-xl font-bold text-hozo-text">{kanji}</Text>
          <Text className="text-sm font-medium text-hozo-text-muted">{name}</Text>
        </View>
        <Badge tone="neutral">{drawn}</Badge>
      </View>

      <Text className="text-sm text-hozo-text-body">{description}</Text>

      <ThreeCanvas
        scene={study.scene}
        camera={study.camera}
        style={{ height: 340, flex: 0 }}
        accessibilityLabel={accessibilityLabel}
        frameloop={frameloop}
        onCreated={({ gl }) => {
          configure(gl)
        }}
      >
        <StudyLoop
          study={study}
          playing={playing}
          arriving={arriving}
          reducedMotion={reducedMotion}
          active={active}
          onSync={syncChoice}
          onSettled={handleSettled}
        />
      </ThreeCanvas>

      <View className="flex flex-col gap-2">
        <Text className="text-xs font-semibold text-hozo-text-muted">{choicesLabel}</Text>
        <View className="flex flex-row flex-wrap gap-2">
          {choices.map((option) => (
            <Button
              key={option.value}
              size="sm"
              tone={choice === option.value ? 'accent' : 'neutral'}
              aria-pressed={choice === option.value}
              onPress={() => applyChange((s) => onSelectChoice(s, option.value), true)}
            >
              {option.label}
            </Button>
          ))}
        </View>
      </View>

      <View className="flex flex-row flex-wrap gap-2">
        <Button size="sm" tone="neutral" onPress={() => applyChange((s) => onAction(s, choice))}>
          {typeof actionLabel === 'function' ? actionLabel(choice) : actionLabel}
        </Button>
        <Button
          size="sm"
          tone="quiet"
          onPress={() => {
            setPlaying((value) => !value)
            setArriving(false)
          }}
        >
          {playing ? 'Pause' : 'Play'}
        </Button>
      </View>

      <Text accessibilityLiveRegion="polite" className="text-sm text-hozo-text-muted">
        {note(choice)}
      </Text>
    </View>
  )
}
