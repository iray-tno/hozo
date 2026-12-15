// The text colour around a Native chart, for its axis text and lines when
// `textColor` is not given. On the Web the SVG's `currentColor` inherits it;
// React Native has no such inheritance, and an SVG's `currentColor` there is
// black whatever the theme, which a dark screen cannot show.
// What a Hozo `text-*` class on an enclosing View publishes is the closest
// thing, and it follows dark mode where the class does.

import { HozoInheritedPaintContext } from '@hozo/engine/generated/text-inheritance-protocol'
import { useContext } from 'react'

export function useSurroundingInk(): string | undefined {
  const color = useContext(HozoInheritedPaintContext).color
  // A platform colour is a number or an object; `ink` is an SVG paint string.
  return typeof color === 'string' ? color : undefined
}
