// What `round-ends.test.mjs` measures: a round button in the round end of a pill.

import { View } from '@hozo/primitives'
import { Chip, Combobox } from '@hozo/ui'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

const remove = () => {}
const PILLS: Record<string, ReactNode> = {
  'Chip: removable': <Chip onRemove={remove}>Design</Chip>,
  'Chip: selectable and removable': (
    <Chip defaultSelected onRemove={remove}>
      Design
    </Chip>
  ),
  // A column stretches what is in it, and the button has to go to the end.
  'Chip: stretched': (
    <View>
      <Chip onRemove={remove}>Design</Chip>
    </View>
  ),
  'Chip: selectable and stretched': (
    <View>
      <Chip defaultSelected onRemove={remove}>
        Design
      </Chip>
    </View>
  ),
  'Combobox: a chosen option': (
    <Combobox
      accessibilityLabel="Topics"
      multiple
      options={[{ value: 'design', label: 'Design' }]}
      value={['design']}
    />
  ),
}

createRoot(document.getElementById('root') as HTMLElement).render(
  Object.entries(PILLS).map(([name, pill]) => (
    <div key={name} data-pill={name}>
      {pill}
    </div>
  )),
)
