/**
 * An icon a caller passes, as data or as an element, at the size a component
 * gives it. Apart from `button-icon.tsx`, so that a field with an icon does not
 * bring `Button` with it.
 */

// Apart from the value: where a build keeps `import { type … }` as an import,
// the package's entry would load Skia.
import type { IconNode } from '@hozo/svg'
import { Icon } from '@hozo/svg'
import { cloneElement, isValidElement, type ReactElement } from 'react'

/**
 * An icon as data, the shape `lucide` exports for every icon, or an element for
 * anything else.
 */
export type HozoButtonIcon = IconNode | ReactElement

/** `icon` at `size`, unless it has a size of its own or cannot take one. */
export function sizedIcon(icon: HozoButtonIcon, size: number) {
  if (!isValidElement<{ size?: number | string }>(icon))
    return <Icon icon={icon as IconNode} size={size} />
  return typeof icon.type !== 'string' && icon.props.size === undefined
    ? cloneElement(icon, { size })
    : icon
}
