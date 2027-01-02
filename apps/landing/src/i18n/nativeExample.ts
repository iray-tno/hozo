import type { Locale } from '../lib/locale.ts'
import { nativeReasonJa } from '../lib/native-reason-ja.ts'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 'es'}`

const en = {
  separator: ' and ',
  label: 'React Native:',
  available: (count: number) =>
    'no class in this look is Web-only' +
    (count ? `, apart from ${plural(count, 'class')} for a cursor or a CSS transition` : '') +
    '.',
  summary: (unapplied: number, missing: number, cosmetic: number) =>
    `${[
      unapplied > 0 &&
        `${unapplied === 1 ? 'one class prop' : `${unapplied} class props`} of this look ${unapplied === 1 ? 'is' : 'are'} not applied there yet`,
      missing > 0 &&
        `${plural(missing, 'class')} ${missing === 1 ? 'has' : 'have'} no effect there`,
      cosmetic > 0 &&
        `${plural(cosmetic, 'class')} for a cursor or a CSS transition ${cosmetic === 1 ? 'does' : 'do'} not apply`,
    ]
      .filter(Boolean)
      .join('; ')}.`,
  beforeProps: "Not applied on React Native yet: the component's Native half accepts ",
  afterProps: (count: number) =>
    `and does not use ${count === 1 ? 'it' : 'them'}, so that part of the look is missing there whatever its classes are.`,
  reason: (reason: string) => reason,
  failure: (platforms: string) => `On ${platforms}, this demo threw an error`,
  screenshots: (platforms: string, count: number) =>
    `Screenshot${count > 1 ? 's' : ''} on ${platforms}`,
  alt: (component: string, platform: string, failed: boolean) =>
    failed
      ? `The error the ${component} demo threw on ${platform}`
      : `The ${component} demo on ${platform}`,
}
const ja: typeof en = {
  separator: ' と ',
  label: 'React Native：',
  available: (count: number) =>
    count
      ? `カーソルや CSS トランジションを指定する ${count} 個を除き、すべてのクラスが使えます。`
      : 'この例のクラスはすべて使えます。',
  summary: (unapplied: number, missing: number, cosmetic: number) =>
    `${[
      unapplied > 0 && `未適用のクラス指定プロパティが ${unapplied} 個`,
      missing > 0 && `効果のないクラスが ${missing} 個`,
      cosmetic > 0 && `対象外のカーソルや CSS トランジションのクラスが ${cosmetic} 個`,
    ]
      .filter(Boolean)
      .join('、')}あります。`,
  beforeProps: 'React Native 版は ',
  afterProps: () =>
    'を受け取りますが、まだ使用していません。どのクラスを指定しても、その部分の外観には反映されません。',
  reason: nativeReasonJa,
  failure: (platforms: string) => `${platforms} でデモの実行中にエラーが発生しました`,
  screenshots: (platforms: string) => `${platforms} のスクリーンショット`,
  alt: (component: string, platform: string, failed: boolean) =>
    `${platform} での ${component} のデモ${failed ? 'のエラー' : ''}`,
}

export const nativeExample = { en, ja } satisfies Record<Locale, typeof en>
