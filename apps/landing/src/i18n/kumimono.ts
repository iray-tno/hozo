import type { Locale } from '../lib/locale.ts'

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
  progress: (percent: number) => `${percent}% assembled`,
}
const ja: typeof en = {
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
  progress: (percent: number) => `組み立て ${percent}%`,
}

export const kumimono = { en, ja } satisfies Record<Locale, typeof en>
