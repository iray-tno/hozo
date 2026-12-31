import { Button, Heading, Link, Paragraph, Section, Text, useReducedMotion, View } from '@hozo/core'
import { configureKumimonoRenderer, createKumimonoScene } from '@hozo/example-three-kumimono'
import { Slider } from '@hozo/patterns'
import { ThreeCanvas, type ThreeCanvasFrame } from '@hozo/three/webgl'
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../lib/locale'

type Study = ReturnType<typeof createKumimonoScene>

const en = {
  title: 'Interactive 3D, from the same React',
  study: 'Kumimono — a Japanese roof-bracket set, 56 parts',
  description:
    'A 3D study of Japanese timber roof brackets. Use the button or assembly slider to separate and rejoin its 56 parts.',
  docs: '3D Documentation →',
  source: 'View source ↗',
  parts: ' parts · procedural geometry',
  assembly: 'Assembly',
  reverse: 'Reverse',
  assemble: 'Assemble',
  disassemble: 'Disassemble',
  error: 'The 3D study needs WebGL. You can still explore the source.',
  loading: 'Kumimono · 3D assembly study',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    title: '同じ React で動かす 3D',
    study: '組物 ― 屋根を支える 56 個の部材',
    description:
      '日本の木造建築で屋根を支える組物を 3D で再現しました。ボタンやスライダーで 56 個の部材を分解したり、組み直したりできます。',
    docs: '3D のドキュメント →',
    source: 'ソースを見る ↗',
    parts: ' 個の部材（形状は自動生成）',
    assembly: '組み立て',
    reverse: '逆再生',
    assemble: '組み立てる',
    disassemble: '分解する',
    error: '3D 表示には WebGL が必要です。ソースコードは閲覧できます。',
    loading: '組物の 3D モデル',
  },
}

export function Kumimono({
  locale = 'en',
  baseUrl = '',
}: {
  locale?: Locale
  baseUrl?: string
} = {}) {
  const copy = messages[locale]
  const cleanBase = baseUrl ? baseUrl.replace(/\/$/, '') : ''
  const [study, setStudy] = useState<Study>()
  const [error, setError] = useState(false)
  const reduced = useReducedMotion()
  const [progress, setProgress] = useState(1)
  const [playing, setPlaying] = useState(false)
  const animation = useRef({ from: 1, to: 1, elapsed: 0 })

  useEffect(() => {
    let resource: Study | undefined
    try {
      resource = createKumimonoScene()
      resource.update(1)
      setStudy(resource)
    } catch {
      setError(true)
    }
    return () => {
      resource?.dispose()
    }
  }, [])

  useEffect(() => {
    if (!reduced) return
    study?.update(animation.current.to)
    setProgress(animation.current.to)
    setPlaying(false)
  }, [reduced, study])

  function toggle() {
    const to = playing ? 1 - animation.current.to : progress > 0.5 ? 0 : 1
    animation.current = { from: progress, to, elapsed: 0 }
    if (reduced) {
      study?.update(to)
      setProgress(to)
    } else setPlaying(true)
  }

  function frame({ delta }: ThreeCanvasFrame) {
    if (!playing) return
    const motion = animation.current
    motion.elapsed += Math.min(delta, 0.1)
    const fraction = Math.min(1, motion.elapsed / 5)
    const value = motion.from + (motion.to - motion.from) * fraction * fraction * (3 - 2 * fraction)
    study?.update(value)
    setProgress(value)
    if (fraction === 1) setPlaying(false)
  }

  return (
    <Section
      nativeID="kumimono"
      aria-labelledby="kumimono-heading"
      className="py-20 border-t border-hinoki/18 bg-yakisugi-950"
    >
      {/* Headed like every other section on the page: the same label, type
          scale and width, so the last section does not read as another site. */}
      <View className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-0">
        <View className="text-center max-w-3xl mx-auto mb-10 flex flex-col items-center">
          <Text className="text-xs font-bold uppercase tracking-widest text-hinoki mb-3 block">
            @hozo/three · WebGL
          </Text>
          {/* The heading says what the section shows a developer; the subject
              is the line under it. It used to be 組物 Kumimono: a term most
              readers of an English page cannot read, without lang="ja", so a
              screen reader voiced the kanji with an English voice. */}
          <Heading
            level={2}
            nativeID="kumimono-heading"
            className="text-3xl sm:text-5xl font-extrabold text-shikkui tracking-tight mb-4"
          >
            {copy.title}
          </Heading>
          <Paragraph className="text-shikkui-muted text-base sm:text-lg leading-relaxed">
            {copy.study}
          </Paragraph>
          <Paragraph className="sr-only">{copy.description}</Paragraph>
          <View className="flex flex-row flex-wrap justify-center items-center gap-4 mt-4">
            <Link
              href={`${cleanBase}/three/`}
              className="text-xs text-[#c8a06a] whitespace-nowrap hover:underline focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#e0c195]"
            >
              {copy.docs}
            </Link>
            <Link
              href="https://github.com/iray-tno/hozo/tree/main/apps/landing/src/components/Kumimono.tsx"
              className="text-xs text-[#c8a06a] whitespace-nowrap hover:underline focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#e0c195]"
            >
              {copy.source}
            </Link>
          </View>
        </View>
        {/* `data-*` here is what the browser check reads. `ThreeCanvas` pauses
            its `always` loop on its own while scrolled out of view. */}
        <View
          className="kumimono-stage relative h-[360px] sm:h-[480px] overflow-hidden bg-[#080806] border border-[#c8a06a26] rounded-t-xl"
          data-playing={playing}
          data-progress={Math.round(progress * 100)}
        >
          {study && !error ? (
            <ThreeCanvas
              scene={study.scene}
              camera={study.camera}
              decorative
              style={{ width: '100%', height: '100%', display: 'block' }}
              pixelRatio={Math.min(globalThis.devicePixelRatio || 1, 1.5)}
              frameloop={playing ? 'always' : 'demand'}
              revision={progress}
              onFrame={frame}
              onCreated={configureKumimonoRenderer}
              onResize={({ width }) => {
                study.camera.fov = width < 600 ? 50 : 40
                study.camera.updateProjectionMatrix()
              }}
              onError={() => {
                setError(true)
                setPlaying(false)
              }}
            />
          ) : (
            <Paragraph className="absolute inset-0 grid place-items-center p-6 text-center text-[#a39a88]">
              {error ? copy.error : copy.loading}
            </Paragraph>
          )}
          <Text
            aria-hidden
            className="absolute bottom-5 left-6 font-mono text-[10px] text-[#a39a88] pointer-events-none"
          >
            {study?.pieceCount ?? 0}
            {copy.parts}
          </Text>
        </View>
        <View className="flex flex-row flex-wrap sm:flex-nowrap items-center gap-3.5 sm:gap-5 p-4 sm:px-6 sm:py-[18px] border border-t-0 border-[#c8a06a26] rounded-b-xl bg-[#100f0b] text-xs">
          <Button
            disabled={!study || error}
            onPress={toggle}
            className="min-h-11 min-w-28 px-3.5 py-[9px] border border-[#c8a06a66] rounded text-[#e0c195] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#e0c195]"
          >
            {playing ? copy.reverse : progress > 0.5 ? copy.disassemble : copy.assemble}
          </Button>
          {/* Seen, not read: the slider carries the same word as its name. */}
          <Text aria-hidden className="flex-1 sm:flex-none text-[#a39a88]">
            {copy.assembly}
          </Text>
          <Slider
            min={0}
            max={1000}
            step={1}
            bigStep={100}
            value={Math.round(progress * 1000)}
            disabled={!study || error}
            accessibilityLabel={copy.assembly}
            valueText={(value) =>
              locale === 'ja'
                ? `組み立て ${Math.round(value / 10)}%`
                : `${Math.round(value / 10)}% assembled`
            }
            onValueChange={(value) => {
              setPlaying(false)
              const fraction = value / 1000
              animation.current.to = fraction
              study?.update(fraction)
              setProgress(fraction)
            }}
            className="relative mx-2.5 order-1 sm:order-none basis-[calc(100%-80px)] sm:basis-auto flex-1 min-w-0 h-8 cursor-pointer touch-none before:absolute before:inset-x-0 before:top-1/2 before:h-1 before:-translate-y-1/2 before:rounded-full before:bg-[#c8a06a33] data-[hozo-disabled]:opacity-50 data-[hozo-disabled]:cursor-default"
            fillClassName="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#c8a06a]"
            thumbClassName="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e0c195] focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#e0c195]"
          />
          <Text className="order-2 sm:order-none w-[4ch] text-right tabular-nums">
            {Math.round(progress * 100)}%
          </Text>
        </View>
      </View>
    </Section>
  )
}
