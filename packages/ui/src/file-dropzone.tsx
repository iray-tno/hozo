/**
 * A file dropzone with a look, wearing `@hozo/form`.
 *
 * The behaviour is the form package's: a button that opens the picker, a
 * drop target on top of it on the Web, the same rules and the same sentence
 * after every pick. This file draws a dashed box that fills with the accent
 * while something is dragged over it.
 */

import { FileDropzone, type FileDropzoneProps } from '@hozo/form'

export type HozoFileDropzoneProps = FileDropzoneProps

// On the Web the resting colours are for a zone with nothing over it, as the
// grey is for the dots in `carousel.tsx`: they would win over `active` there.
const zone =
  'flex w-full flex-col items-center justify-center gap-2 rounded-hozo-surface border-2 border-dashed native:border-hozo-border-strong native:bg-hozo-surface native:hover:bg-hozo-surface-hover web:[:where(&:not([data-hozo-drag-active]))]:border-hozo-border-strong web:[:where(&:not([data-hozo-drag-active]))]:bg-hozo-surface web:[:where(&:not([data-hozo-drag-active]))]:hover:bg-hozo-surface-hover px-6 py-8 text-center text-sm text-hozo-text-body cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle'
// Both are dropped in a contrast theme, where the border stops being dashed.
const active =
  'border-hozo-accent bg-hozo-accent-subtle web:forced-colors:border-solid web:forced-colors:border-[Highlight]'

// Not named `HozoFileDropzone` here, as the others in this package are not:
// the local binding stays free for compiled output's runtime import.
function StyledFileDropzone({ className, activeClassName, ...rest }: HozoFileDropzoneProps) {
  return (
    <FileDropzone
      {...rest}
      className={className ? `${zone} ${className}` : zone}
      activeClassName={activeClassName ? `${active} ${activeClassName}` : active}
    />
  )
}

export {
  type HozoFileDropzoneProps as FileDropzoneProps,
  StyledFileDropzone as FileDropzone,
  StyledFileDropzone as HozoFileDropzone,
}
