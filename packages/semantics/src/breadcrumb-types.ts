import type { ReactNode } from 'react'

export type BreadcrumbTextPart = 'ancestor' | 'current' | 'separator'

export interface BreadcrumbAncestor {
  label: string
  href: string
  external?: boolean
}

export interface BreadcrumbOptions<Style> {
  /** Parent pages with distinct destinations, outermost first. */
  ancestors?: readonly BreadcrumbAncestor[]
  /** Visible name of the current page. It is not a link. */
  current: string
  /** Overrides the localized name of the breadcrumb navigation. */
  accessibilityLabel?: string
  /** A decorative character or string, not announced. Defaults to "/". */
  separator?: string
  /** Style the visible text, keeping the same label and returning no interactive content. */
  renderText?: (text: string, part: BreadcrumbTextPart) => ReactNode
  style?: Style
  testID?: string
}
