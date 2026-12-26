import { Button, Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import { RadioGroup } from '@hozo/patterns'
import { ThreeCanvas } from '@hozo/three/webgl'
import { type ReactNode, useState } from 'react'
import type { Object3D, Vector3, WebGLRenderer } from 'three'
import type { StudyPlayer, StudyScene } from './use-study.ts'

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#e0c195]'

interface StudyFrameProps<S extends StudyScene, Choice extends string> {
  player: StudyPlayer<S, Choice>
  id: string
  name: string
  /** The name again, as it is written. */
  kanji: string
  /** What it is and what to do with it. */
  children: ReactNode
  onCreated: (renderer: WebGLRenderer) => void
  /** What the picture shows, for someone who does not see it. */
  picture: string
  /** The one object that a press can land on, and what that does. */
  press: { object?: Object3D; label: string; act: (at?: Vector3) => void }
  choices: { label: string; options: readonly { value: Choice; label: string }[] }
  onChoice: (choice: Choice) => void
  /** About what is chosen. */
  note: string
  /** What is drawn, as a caption to the picture. */
  drawn: string
  /** Its directory under `examples/`. */
  source: string
}

/** A Three.js scene on the page, with what it is above it and its controls below. */
export function StudyFrame<S extends StudyScene, Choice extends string>({
  player,
  id,
  name,
  kanji,
  children,
  onCreated,
  picture,
  press,
  choices,
  onChoice,
  note,
  drawn,
  source,
}: StudyFrameProps<S, Choice>) {
  const { stage, study, ready, failed, playing, moving, choice } = player
  const [pressable, setPressable] = useState(false)

  return (
    <Section
      nativeID={id}
      aria-labelledby={`${id}-heading`}
      className="mb-12 rounded-2xl border border-hinoki/18 bg-yakisugi-900/60 p-4 sm:p-8 backdrop-blur-sm shadow-xl"
    >
      <View className="mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <View className="shrink">
          <Heading
            level={2}
            nativeID={`${id}-heading`}
            className="text-xl sm:text-2xl font-bold text-shikkui"
          >
            Continuous Animation:{' '}
            {/* The kanji say the word before them again, and an English voice
                cannot read them. They stay on its line where a phone has room. */}
            <Text className="inline-block">
              {name}{' '}
              <Text aria-hidden className="whitespace-nowrap">
                ({kanji})
              </Text>
            </Text>
          </Heading>
          <Paragraph className="text-xs sm:text-sm text-stone-400 mt-1 max-w-3xl leading-relaxed">
            {children}
          </Paragraph>
        </View>
        <View className="shrink-0 flex flex-row items-center gap-2 text-xs font-mono text-hinoki">
          <View
            className={
              moving
                ? 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse'
                : 'w-2 h-2 rounded-full bg-stone-600'
            }
          />
          <Text>frameloop="{moving ? 'always' : 'demand'}"</Text>
        </View>
      </View>
      {/* `data-*` is what the browser check reads. */}
      <View
        ref={stage}
        className="relative h-[360px] sm:h-[480px] overflow-hidden bg-[#080806] border border-[#c8a06a26] rounded-t-xl"
        data-moving={moving}
        data-choice={choice}
      >
        {study && !failed ? (
          <ThreeCanvas
            scene={study.scene}
            camera={study.camera}
            accessibilityLabel={picture}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              cursor: pressable ? 'pointer' : undefined,
            }}
            pixelRatio={Math.min(globalThis.devicePixelRatio || 1, 2)}
            rendererOptions={{ antialias: true }}
            frameloop={moving ? 'always' : 'demand'}
            revision={`${choice} ${press.label} ${moving}`}
            onFrame={({ delta }) => player.frame(delta)}
            onCreated={onCreated}
            onResize={({ width, height }) => study.fit(width, height)}
            onError={player.fail}
            onObjectPress={({ intersection }) => press.act(intersection?.point)}
            onObjectActiveChange={(event) => setPressable(event !== undefined)}
            getAccessibilityLabel={(object) => (object === press.object ? press.label : undefined)}
            controlClassName={`min-h-11 px-3.5 border border-[#c8a06a66] rounded bg-[#100f0b] text-xs text-[#e0c195] ${FOCUS}`}
          />
        ) : (
          <Paragraph className="absolute inset-0 grid place-items-center p-6 text-center text-[#a39a88]">
            {failed ? 'The animation needs WebGL. You can still explore the source.' : name}
          </Paragraph>
        )}
      </View>
      <View className="p-4 sm:px-6 sm:py-[18px] border border-t-0 border-[#c8a06a26] rounded-b-xl bg-[#100f0b] text-xs">
        <View className="mb-3.5 flex flex-col-reverse sm:flex-row sm:justify-between gap-1.5 sm:gap-5 text-[#a39a88]">
          {/* As tall as the longest note is until there is room for it on one line, so
              that a scene that plays does not move the page under it. */}
          <Paragraph className="min-h-8 md:min-h-4">{note}</Paragraph>
          <Text className="shrink-0 font-mono text-[10px]">{drawn}</Text>
        </View>
        <View className="flex flex-row flex-wrap items-center gap-3.5 sm:gap-5">
          <Button
            disabled={!ready}
            onPress={player.toggle}
            className={`min-h-11 min-w-28 px-3.5 py-[9px] border border-[#c8a06a66] rounded text-[#e0c195] disabled:opacity-50 ${FOCUS}`}
          >
            {ready && playing ? 'Pause' : 'Play'}
          </Button>
          <RadioGroup
            accessibilityLabel={choices.label}
            orientation="horizontal"
            options={choices.options.map((option) => ({ ...option, disabled: !ready }))}
            value={choice}
            onValueChange={onChoice}
            className="flex flex-row flex-wrap gap-1.5"
            optionClassName="min-h-11 px-3 flex items-center rounded-lg font-semibold text-stone-400 border border-transparent cursor-pointer hover:text-shikkui aria-checked:bg-hinoki/20 aria-checked:text-hinoki aria-checked:border-hinoki/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hinoki"
          />
          <Link
            href={`https://github.com/iray-tno/hozo/tree/main/examples/${source}`}
            className={`sm:ml-auto text-[#c8a06a] whitespace-nowrap hover:underline ${FOCUS}`}
          >
            View source ↗
          </Link>
        </View>
      </View>
    </Section>
  )
}
