import { Children, cloneElement, Fragment, isValidElement, type ReactNode } from 'react'

/**
 * The children a parent lays out, as the DOM has them: a fragment is no box,
 * so what is inside it counts and it does not. `Children.toArray` alone keeps
 * a fragment as one child, and `<>{items}</>` then took one grid cell, or no
 * spacing at all.
 */
export function laidOutChildren(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? laidOutChildren(child.props.children).map((inner) =>
          // Both fragments of `<><A /></><><A /></>` number theirs from zero.
          isValidElement(inner) ? cloneElement(inner, { key: `${child.key}${inner.key}` }) : inner,
        )
      : [child],
  )
}
