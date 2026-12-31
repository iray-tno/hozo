// Keep the compiler's code spans intact. Show the original diagnostic for new messages.
const translations: Record<string, string> = {
  'React Native has no such style': 'React Native にはこのスタイルがありません。',
  'React Native has one `overflow` for both axes':
    'React Native では縦横の両方に共通の `overflow` を指定します。',
  "React Native's position is relative or absolute":
    'React Native の位置指定は relative または absolute です。',
  "React Native's layout engine supports only flex, none and contents":
    'React Native のレイアウトエンジンが対応するのは flex、none、contents のみです。',
  'React Native has no intrinsic sizing and no viewport unit that tracks browser chrome -- there is nothing to resolve it against':
    'React Native ではコンテンツ固有のサイズやブラウザの操作領域に応じたビューポート単位を使えず、値を計算する基準がありません。',
  'React Native has no viewport units and no font-relative lengths outside text, so there is nothing here to resolve this against -- and resolving it to zero, which is what happened before this refusal existed, is a layout that looks deliberate':
    'React Native にはビューポート単位がなく、テキスト以外ではフォントに対する相対単位も使えません。以前は基準がない値をゼロとして扱いましたが、意図的なレイアウトと見分けが付かないため、現在は変換を拒否します。',
}

export function nativeReasonJa(reason: string) {
  if (reason === '`open:` needs an open state Details does not share')
    return '`open:` に必要な開閉状態を Details が共有していません。'
  if (reason === '`backdrop:` styles a pseudo-element, which React Native does not have')
    return '`backdrop:` の対象となる疑似要素が React Native にはありません。'
  const at = reason.indexOf('`: ')
  if (at < 0) return reason
  const translation = translations[reason.slice(at + 3)]
  return translation ? `${reason.slice(0, at + 1)}：${translation}` : reason
}
