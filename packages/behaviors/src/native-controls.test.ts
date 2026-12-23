import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  type HozoNativeControls,
  HozoNativeControlsProvider,
  mergeHozoNativeControls,
  useHozoNativeControls,
} from './index.ts'

test('useHozoNativeControls returns null outside any provider', () => {
  let seen: HozoNativeControls | null | undefined
  function Probe() {
    seen = useHozoNativeControls()
    return null
  }
  renderToStaticMarkup(createElement(Probe))
  assert.equal(seen, null)
})

test('HozoNativeControlsProvider passes controls through and nests with inheritance', () => {
  const switchA = () => createElement('span', null, 'switch-a')
  const sliderA = () => createElement('span', null, 'slider-a')
  const sliderB = () => createElement('span', null, 'slider-b')

  let inherited: HozoNativeControls | null = null
  let clearedOne: HozoNativeControls | null = null
  let isolated: HozoNativeControls | null = null
  let resetAll: HozoNativeControls | null = null

  function Read({ onRead }: { onRead: (c: HozoNativeControls | null) => void }) {
    onRead(useHozoNativeControls())
    return null
  }

  renderToStaticMarkup(
    createElement(
      HozoNativeControlsProvider,
      { controls: { switch: switchA, slider: sliderA } },
      createElement(
        HozoNativeControlsProvider,
        { controls: { slider: sliderB } },
        createElement(Read, { onRead: (c) => (inherited = c) }),
      ),
      createElement(
        HozoNativeControlsProvider,
        { controls: { switch: null } },
        createElement(Read, { onRead: (c) => (clearedOne = c) }),
      ),
      createElement(
        HozoNativeControlsProvider,
        { controls: { slider: sliderB }, inherit: false },
        createElement(Read, { onRead: (c) => (isolated = c) }),
      ),
      createElement(
        HozoNativeControlsProvider,
        { controls: null },
        createElement(Read, { onRead: (c) => (resetAll = c) }),
      ),
    ),
  )

  assert.equal((inherited as HozoNativeControls | null)?.switch, switchA)
  assert.equal((inherited as HozoNativeControls | null)?.slider, sliderB)

  assert.equal((clearedOne as HozoNativeControls | null)?.switch, undefined)
  assert.equal((clearedOne as HozoNativeControls | null)?.slider, sliderA)

  assert.equal((isolated as HozoNativeControls | null)?.switch, undefined)
  assert.equal((isolated as HozoNativeControls | null)?.slider, sliderB)

  assert.equal(resetAll, null)
})

test('mergeHozoNativeControls handles empty, partial, and explicit null overrides', () => {
  const sw = () => null
  const sl = () => null
  assert.equal(mergeHozoNativeControls(null, null), null)
  assert.equal(mergeHozoNativeControls(null, {}), null)
  assert.equal(mergeHozoNativeControls(null, { switch: null }), null)
  assert.deepEqual(mergeHozoNativeControls(null, { switch: sw }), { switch: sw })
  assert.deepEqual(mergeHozoNativeControls({ switch: sw }, { slider: sl }), {
    switch: sw,
    slider: sl,
  })
  assert.equal(mergeHozoNativeControls({ switch: sw }, { switch: null }), null)
  assert.equal(mergeHozoNativeControls({ switch: sw }, null), null)
})
