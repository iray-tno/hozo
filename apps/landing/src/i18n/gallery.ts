import type { Locale } from '../lib/locale.ts'
import type { GalleryThemeId } from '../themes/index.ts'

const summariesJa: Record<GalleryThemeId, string> = {
  timber:
    '栗色をアクセントに、ライトでは温かみのある石色、ダークでは炭のような濃い色を背景に使います。',
  forest: 'すっきりした亜鉛色の背景に、ライトでは深いエメラルド、ダークでは松葉色を合わせます。',
  ocean: '青みのある石板色の背景に、シーグラスの淡い色と深い空色を組み合わせます。',
  rose: 'ライトでもダークでも、無彩色の背景に鮮やかなローズ色が映えます。',
  graphite: '亜鉛色のモノトーンを基調に、墨の黒とチョークの白でコントラストを強めています。',
  dusk: '青みのある石板色の背景に、ライトではすみれ色、ダークではラベンダー色を合わせます。',
}

const en = {
  scheme: 'Preview colour scheme',
  failed: (file: string) => `Could not copy ${file}. Open View ${file} to copy manually.`,
  success: (file: string) => `Copied ${file} to clipboard.`,
  view: (file: string) => `View ${file}`,
  light: 'Light',
  dark: 'Dark',
  summary: (_id: GalleryThemeId, description: string) => description,
  copy: (file: string) => `Copy ${file}`,
  copied: (file: string) => `Copied ${file}`,
}
const ja: typeof en = {
  scheme: 'プレビューの配色',
  failed: (file: string) =>
    `${file} をコピーできませんでした。「${file} を表示」を開いて手動でコピーしてください。`,
  success: (file: string) => `${file} をクリップボードにコピーしました。`,
  view: (file: string) => `${file} を表示`,
  light: 'ライト',
  dark: 'ダーク',
  summary: (id: GalleryThemeId) => summariesJa[id],
  copy: (file: string) => `${file} をコピー`,
  copied: (file: string) => `${file} をコピーしました`,
}

export const gallery = { en, ja } satisfies Record<Locale, typeof en>
