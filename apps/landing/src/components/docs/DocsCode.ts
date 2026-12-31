import { type HozoI18n, HozoI18nProvider } from '@hozo/core'
import { CodeBlock } from '@hozo/patterns'
import type { CodeLine } from '@hozo/typography/code/model'
import { createElement } from 'react'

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

export interface DocsCodeData {
  locale?: 'en' | 'ja'
  code: string
  title: string
  language: string
  lines: CodeLine[]
  wrap?: boolean
  lineNumbers?: boolean | { start: number }
  unknown: string[]
}

/** The same component owns the initial text and hydrated Copy/overflow behavior. */
export function DocsCode({ data }: { data: DocsCodeData }) {
  const block = createElement(CodeBlock, {
    lines: data.lines,
    title: data.title,
    language: data.language,
    wrap: data.wrap,
    lineNumbers: data.lineNumbers,
    copy: { text: data.code },
    className: 'hozo-docs-code-figure',
    captionClassName: 'hozo-docs-code-caption',
    lineClassName: 'hozo-docs-code-line',
    gutterClassName: 'hozo-docs-code-gutter',
    insClassName: 'hozo-docs-code-ins',
    delClassName: 'hozo-docs-code-del',
    markClassName: 'hozo-docs-code-mark',
    copyClassName: 'hozo-docs-code-copy',
    lineStyle: { fontFamily: 'var(--sl-font-mono), ui-monospace, monospace', lineHeight: 1.625 },
    gutterStyle: { fontFamily: 'var(--sl-font-mono), ui-monospace, monospace', lineHeight: 1.625 },
  })
  return data.locale === 'ja' ? createElement(HozoI18nProvider, { value: japanese }, block) : block
}
