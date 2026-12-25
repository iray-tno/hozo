import { Button, Heading, Link, Paragraph, Section, Text, View } from '@hozo/core'
import {
  configureKumikoRenderer,
  createKumikoScene,
  KUMIKO_PATTERNS,
  type KumikoPattern,
} from '@hozo/example-three-kumiko'
import { RadioGroup } from '@hozo/patterns'
import { ThreeCanvas, type ThreeCanvasFrame } from '@hozo/three/webgl'
import { useEffect, useState } from 'react'
import type { Vector3 } from 'three'
import { useStudy } from './use-study.ts'

const PATTERNS: Record<KumikoPattern, { label: string; meaning: string }> = {
  asanoha: { label: 'Asanoha', meaning: 'hemp leaf' },
  goma: { label: 'Goma', meaning: 'sesame' },
  kikko: { label: 'Kikko', meaning: 'tortoiseshell' },
}
const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#e0c195]'

export function Kumiko() {
  const { stage, study, inView, reduced } = useStudy(createKumikoScene)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  // What was sent still crosses the panel when the rest has stopped.
  const [crossing, setCrossing] = useState(false)
  const [pattern, setPattern] = useState<KumikoPattern>('asanoha')
  const [pressable, setPressable] = useState(false)
  const ready = study !== undefined && !failed
  const moving = ready && inView && (playing || crossing)
  const next = KUMIKO_PATTERNS[(KUMIKO_PATTERNS.indexOf(pattern) + 1) % KUMIKO_PATTERNS.length]

  useEffect(() => {
    if (!study) return
    setPlaying(!reduced)
    setCrossing(false)
    if (reduced) study.show(study.pattern)
  }, [study, reduced])

  function change(to: KumikoPattern, from?: Vector3) {
    if (!study) return
    const animated = playing || !reduced
    if (animated) study.send(to, from)
    else study.show(to)
    setCrossing(animated)
    setPattern(to)
  }

  function frame({ delta }: ThreeCanvasFrame) {
    if (!study) return
    // The first frame after a pause off-screen has the whole pause in it.
    const seconds = Math.min(delta, 0.1)
    if (playing) study.play(seconds)
    else if (!study.advance(seconds)) setCrossing(false)
    setPattern(study.pattern)
  }

  return (
    <Section
      nativeID="kumiko"
      aria-labelledby="kumiko-heading"
      className="mb-12 rounded-2xl border border-hinoki/18 bg-yakisugi-900/60 p-4 sm:p-8 backdrop-blur-sm shadow-xl"
    >
      <View className="mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <View className="shrink">
          <Heading
            level={2}
            nativeID="kumiko-heading"
            className="text-xl sm:text-2xl font-bold text-shikkui"
          >
            {/* The kanji say the word before them again, and an English voice
                cannot read them. */}
            Continuous Animation: Kumiko <Text aria-hidden>(組子)</Text>
          </Heading>
          <Paragraph className="text-xs sm:text-sm text-stone-400 mt-1 max-w-3xl leading-relaxed">
            Thin strips of wood, fitted together without a nail. Light crosses the panel, and each
            triangle it reaches lays its three leaves down again as the next pattern. Press the
            panel to send it out from there.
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
        className="kumiko-stage relative h-[360px] sm:h-[480px] overflow-hidden bg-[#080806] border border-[#c8a06a26] rounded-t-xl"
        data-moving={moving}
        data-pattern={pattern}
      >
        {study && !failed ? (
          <ThreeCanvas
            scene={study.scene}
            camera={study.camera}
            accessibilityLabel={`A kumiko panel lit from behind, in ${PATTERNS[pattern].label}, the ${PATTERNS[pattern].meaning} pattern`}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              cursor: pressable ? 'pointer' : undefined,
            }}
            pixelRatio={Math.min(globalThis.devicePixelRatio || 1, 2)}
            rendererOptions={{ antialias: true }}
            frameloop={moving ? 'always' : 'demand'}
            revision={`${pattern} ${moving}`}
            onFrame={frame}
            onCreated={configureKumikoRenderer}
            onResize={({ width, height }) => study.fit(width, height)}
            onError={() => setFailed(true)}
            onObjectPress={({ intersection }) => change(next, intersection?.point)}
            onObjectActiveChange={(event) => setPressable(event !== undefined)}
            getAccessibilityLabel={(object) =>
              object === study.paper ? `Send ${PATTERNS[next].label} across the panel` : undefined
            }
            controlClassName={`min-h-11 px-3.5 border border-[#c8a06a66] rounded bg-[#100f0b] text-xs text-[#e0c195] ${FOCUS}`}
          />
        ) : (
          <Paragraph className="absolute inset-0 grid place-items-center p-6 text-center text-[#a39a88]">
            {failed
              ? 'The animation needs WebGL. You can still explore the source.'
              : 'Kumiko · a lattice of light'}
          </Paragraph>
        )}
        <Text
          aria-hidden
          className="absolute bottom-5 left-6 font-mono text-[10px] text-[#a39a88] pointer-events-none"
        >
          {study?.leaves.count ?? 0} leaves · one draw call
        </Text>
      </View>
      <View className="flex flex-row flex-wrap items-center gap-3.5 sm:gap-5 p-4 sm:px-6 sm:py-[18px] border border-t-0 border-[#c8a06a26] rounded-b-xl bg-[#100f0b] text-xs">
        <Button
          disabled={!ready}
          onPress={() => {
            setPlaying(!playing)
            setCrossing(false)
          }}
          className={`min-h-11 min-w-28 px-3.5 py-[9px] border border-[#c8a06a66] rounded text-[#e0c195] disabled:opacity-50 ${FOCUS}`}
        >
          {ready && playing ? 'Pause' : 'Play'}
        </Button>
        <RadioGroup
          accessibilityLabel="Pattern"
          orientation="horizontal"
          options={KUMIKO_PATTERNS.map((value) => ({
            value,
            label: PATTERNS[value].label,
            disabled: !ready,
          }))}
          value={pattern}
          // A pattern someone picked stays, instead of the next one replacing it.
          onValueChange={(value) => {
            change(value)
            setPlaying(false)
          }}
          className="flex flex-row gap-1.5"
          optionClassName="min-h-11 px-3 flex items-center rounded-lg font-semibold text-stone-400 border border-transparent cursor-pointer hover:text-shikkui aria-checked:bg-hinoki/20 aria-checked:text-hinoki aria-checked:border-hinoki/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hinoki"
        />
        <Text className="text-[#a39a88]">{PATTERNS[pattern].meaning}</Text>
        <Link
          href="https://github.com/iray-tno/hozo/tree/main/examples/three-kumiko"
          className={`sm:ml-auto text-[#c8a06a] whitespace-nowrap hover:underline ${FOCUS}`}
        >
          View source ↗
        </Link>
      </View>
    </Section>
  )
}
