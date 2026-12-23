/**
 * A field and what sits inside its border with it, on React Native (#2930).
 *
 * The box is a `Pressable` that is not accessible: `accessible` would make the
 * group one element to a reader and hide the field and the buttons in it. A
 * press on a button inside goes to the button, which is React Native's own
 * rule for nested responders.
 */

import { hozoClasses } from '@hozo/engine/project'
import type { ReactNode } from 'react'
import { Pressable } from 'react-native'
import { nonControlClassFacts } from './class-facts.native.ts'
import {
  HozoInputGroupContext,
  type HozoInputGroupState,
  useInputGroup,
} from './input-group-context.ts'

export interface HozoInputGroupProps {
  /** One field, and an `InputGroupStart` or `InputGroupEnd` beside it. */
  children: ReactNode
  /** The look for the state the field is in. */
  className?: (state: HozoInputGroupState) => string
  testID?: string
}

export function HozoInputGroup({ children, className, testID }: HozoInputGroupProps) {
  const { state, context, focusField } = useInputGroup()
  return (
    <HozoInputGroupContext.Provider value={context}>
      <Pressable
        accessible={false}
        focusable={false}
        disabled={state.disabled}
        onPress={focusField}
        testID={testID}
        style={hozoClasses(className?.(state), nonControlClassFacts)}
      >
        {children}
      </Pressable>
    </HozoInputGroupContext.Provider>
  )
}

export {
  HozoInputGroup as InputGroup,
  type HozoInputGroupProps as InputGroupProps,
  type HozoInputGroupState,
  type HozoInputGroupState as InputGroupState,
}
