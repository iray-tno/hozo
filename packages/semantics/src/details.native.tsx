import type { ComponentProps } from 'react'
import { HozoDetails, HozoSummary } from './disclosure.native.tsx'
import type { SemanticsNativeProps } from './elements.native.tsx'

export interface DetailsNativeProps extends SemanticsNativeProps {
  open?: boolean
  defaultOpen?: boolean
  onToggle?: (open: boolean) => void
}

/**
 * The disclosure the Native backend emits, under the names this package
 * publishes.
 *
 * One implementation rather than two. The package-owned pair below is
 * what a compiled `<Details>` becomes; the old copy beside it had the same
 * bug the compiled path had, which
 * is how a second implementation goes wrong: it rendered every child
 * whether it was open or not, so the body never actually hid.
 */
/**
 * The one place a Native style has to be handed over as if it were a Web
 * one, and it is a resolver's limit rather than a claim about the value.
 *
 * A package resolves the component's Web types while checking both platform
 * entries
 * whichever platform it is building for, because `exports` carries a
 * single `types` and this package compiles both halves in one `tsc` run.
 * so the cast below is the boundary between CSS and Native style shapes.
 *
 * The alternative was a second disclosure in this file, which is what
 * used to be here: it rendered every child whether it was open or not, so
 * the body never hid. A cast at a known boundary beats a copy that drifts.
 */
const asWeb = (style: DetailsNativeProps['style']) =>
  style as unknown as ComponentProps<typeof HozoDetails>['style']

export function Details({
  open,
  defaultOpen,
  onToggle,
  children,
  style,
  ...props
}: DetailsNativeProps) {
  return (
    <HozoDetails
      open={open}
      defaultOpen={defaultOpen}
      onToggle={onToggle}
      style={asWeb(style)}
      {...props}
    >
      {children}
    </HozoDetails>
  )
}

export function Summary({ children, style, ...props }: SemanticsNativeProps) {
  return (
    <HozoSummary style={asWeb(style)} {...props}>
      {children}
    </HozoSummary>
  )
}
