// Every tone, size, shape and state of Button, for `button-heights.test.mjs`.

import { Button, IconButton } from '@hozo/ui'
import { createRoot } from 'react-dom/client'

const mark = <svg width={20} height={20} aria-hidden="true" />

createRoot(document.getElementById('root') as HTMLElement).render(
  (['md', 'sm'] as const).map((size) =>
    (['accent', 'neutral', 'quiet', 'danger'] as const).map((tone) => (
      <div key={size + tone} data-size={size} style={{ display: 'flex', alignItems: 'center' }}>
        {[false, true].map((disabled) =>
          (['square', 'pill'] as const).map((shape) => (
            <div
              key={shape + disabled}
              data-shape={shape}
              style={{ display: 'flex', alignItems: 'center' }}
            >
              <Button {...{ size, tone, shape, disabled }}>Save</Button>
              <Button {...{ size, tone, shape, disabled }} icon={mark}>
                Save
              </Button>
              <Button {...{ size, tone, shape, disabled }} icon={mark} iconPosition="end">
                Save
              </Button>
            </div>
          )),
        )}
        <IconButton accessibilityLabel="Save" {...{ size, tone }} icon={mark} />
      </div>
    )),
  ),
)
