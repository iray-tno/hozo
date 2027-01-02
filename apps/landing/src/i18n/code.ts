import type { HozoI18n } from '@hozo/core'
import type { Locale } from '../lib/locale.ts'

const japanese: HozoI18n = {
  locale: 'ja',
  translate(key, params, fallback) {
    switch (key) {
      case 'hozo.code.label':
        return 'コード'
      case 'hozo.code.contents':
        return `コードの内容：${params.title}`
      case 'hozo.code.lines':
        return `${params.title}（${params.count} 行）`
      case 'hozo.code.added':
        return '追加'
      case 'hozo.code.removed':
        return '削除'
      case 'hozo.code.highlighted':
        return '強調'
      case 'hozo.code.copy':
        return 'コードをコピー'
      case 'hozo.code.copied':
        return 'コピーしました'
      case 'hozo.code.copyFailed':
        return 'コピーできませんでした'
      default:
        return fallback
    }
  },
}

export const code: Record<Locale, HozoI18n | undefined> = { en: undefined, ja: japanese }
