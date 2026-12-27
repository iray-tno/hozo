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
  accessibilityLanguage?: string
  /** A decorative character or string, not announced. Defaults to "/". */
  separator?: string
  /** Style the visible text, keeping the same label and returning no interactive content. */
  renderText?: (text: string, part: BreadcrumbTextPart) => ReactNode
  /** Tailwind classes for the trail. Read by the compiler. */
  className?: string
  /**
   * Tailwind classes for each parent link, where a theme puts its focus
   * ring (#2644). The links are drawn here, so this is the only way a class
   * reaches them. On React Native the compiler turns it into a style the
   * component resolves from each link's own hover, press and focus;
   * uncompiled it is ignored there, as `className` is.
   */
  linkClassName?: string
  /** A style for each parent link, after `linkClassName`'s. */
  linkStyle?: Style
  style?: Style
  testID?: string
}
