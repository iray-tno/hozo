import { useHozoMessage } from '@hozo/behaviors'
import { hozoScrollable } from '@hozo/engine'
import { CodeLines, codeKey, useNormalizedCodeLines } from '@hozo/typography/code/lines'
import { codeText } from '@hozo/typography/code/model'
import { type CSSProperties, useId, useImperativeHandle, useRef } from 'react'
import {
  type CodeBlockOptions,
  codeBlockLabels,
  codeBlockWindowed,
  codeLineStart,
} from './code-block-types.ts'
import { CodeCopy } from './code-copy.tsx'

export interface CodeBlockProps extends CodeBlockOptions {
  className?: string
  lineClassName?: string
  gutterClassName?: string
  insClassName?: string
  delClassName?: string
  markClassName?: string
  copyClassName?: string
  captionClassName?: string
  style?: CSSProperties
  lineStyle?: CSSProperties
  gutterStyle?: CSSProperties
  insStyle?: CSSProperties
  delStyle?: CSSProperties
  markStyle?: CSSProperties
  copyStyle?: CSSProperties
  captionStyle?: CSSProperties
}

/**
 * How many frames `scrollToLine` re-aims for. A windowed block's estimate
 * settles once the lines around the target are measured, which is a frame
 * or two; past this, the block stays where the last aim put it.
 */
const AIM_FRAMES = 10

export function CodeBlock(props: CodeBlockProps) {
  const message = useHozoMessage()
  const id = useId()
  const scroller = useRef<HTMLDivElement>(null)
  const { title, name, captionNamesFigure } = codeBlockLabels(props, message('hozo.code.label'))
  const lines = useNormalizedCodeLines(props.lines, props.tabSize)
  const start = codeLineStart(props.lineNumbers)
  const hasMarks = lines.some((line) => line.mark)
  const gutter = Boolean(props.lineNumbers || hasMarks)
  // Either axis makes the lines a region a keyboard has to be able to scroll.
  const scrolls = !props.wrap || props.maxHeight !== undefined
  const scrollable = scrolls ? hozoScrollable() : undefined
  const width = `${(props.lineNumbers ? String(start + lines.length - 1).length : 0) + (hasMarks ? 2 : 0) + 1}ch`
  const windowed = codeBlockWindowed(props, lines.length)
  const lineOffset = useRef<((index: number) => number | undefined) | null>(null)
  useImperativeHandle(
    props.ref,
    () => ({
      scrollToLine(line: number) {
        const root = scroller.current
        if (!root || lines.length === 0) return
        const index = Math.min(Math.max(Math.round(line) - start, 0), lines.length - 1)
        const rowOf = () => root.querySelector<HTMLElement>(`[data-code-line="${index}"]`)
        // A block with no height of its own scrolls with the page.
        if (props.maxHeight === undefined) {
          rowOf()?.scrollIntoView({ block: 'center' })
          return
        }
        // A line that is not mounted has an estimated offset, from the lines
        // measured so far. Scrolling there mounts and measures its
        // neighbours, which corrects the estimate, so it is aimed again on
        // the next frames until the line itself is drawn and centred.
        const aim = (frame: number) => {
          const row = rowOf()
          const box = row?.getBoundingClientRect()
          const top = box
            ? box.top - root.getBoundingClientRect().top + root.scrollTop
            : lineOffset.current?.(index)
          if (top === undefined) return
          const target = Math.max(0, top + (box?.height ?? 0) / 2 - root.clientHeight / 2)
          const moved = Math.abs(root.scrollTop - target) >= 1
          if (moved) root.scrollTop = target
          if ((row && !moved) || frame >= AIM_FRAMES) return
          requestAnimationFrame(() => aim(frame + 1))
        }
        aim(0)
      },
    }),
    [lines.length, start, props.maxHeight],
  )
  return (
    <figure
      className={props.className}
      style={{ margin: 0, ...props.style }}
      aria-labelledby={captionNamesFigure ? id : undefined}
      aria-label={captionNamesFigure ? undefined : name}
    >
      <figcaption id={id} className={props.captionClassName} style={props.captionStyle}>
        {title}
      </figcaption>
      <div
        // One ref for both: spread after it, the scrollable's replaced it,
        // and the windowed lines never heard the region scroll.
        ref={(element) => {
          scroller.current = element
          scrollable?.ref(element)
        }}
        role={scrolls ? 'region' : undefined}
        aria-label={scrolls ? message('hozo.code.contents', { title: name }) : undefined}
        style={{
          overflowX: props.wrap ? undefined : 'auto',
          overflowY: props.maxHeight === undefined ? undefined : 'auto',
          maxHeight: props.maxHeight,
          minWidth: 0,
        }}
      >
        <CodeLines
          {...props}
          lines={lines}
          className={undefined}
          scroller={windowed ? scroller : undefined}
          lineOffset={lineOffset}
          style={{ fontFamily: 'monospace', lineHeight: 1.5 }}
          gutterKey={codeKey([
            start,
            width,
            hasMarks,
            props.lineNumbers,
            props.gutterClassName,
            props.insClassName,
            props.delClassName,
            props.markClassName,
            props.gutterStyle,
          ])}
          renderGutter={
            gutter
              ? (line, index) => (
                  <span
                    aria-hidden="true"
                    data-code-mark={line.mark}
                    className={
                      [
                        props.gutterClassName,
                        line.mark ? props[`${line.mark}ClassName`] : undefined,
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined
                    }
                    style={{
                      flex: `0 0 ${width}`,
                      textAlign: 'right',
                      whiteSpace: 'pre',
                      userSelect: 'none',
                      ...props.gutterStyle,
                    }}
                  >
                    {hasMarks
                      ? `${line.mark === 'ins' ? '+' : line.mark === 'del' ? '−' : line.mark === 'mark' ? '•' : ' '} `
                      : ''}
                    {props.lineNumbers ? start + index : ''}
                  </span>
                )
              : undefined
          }
        />
      </div>
      {props.copy ? (
        <CodeCopy
          text={typeof props.copy === 'object' ? props.copy.text : codeText(props.lines)}
          className={props.copyClassName}
          style={props.copyStyle}
        />
      ) : null}
    </figure>
  )
}
