'use client'

import { Button } from '@hozo/core'
import { useState } from 'react'

export function Counter() {
  const [count, setCount] = useState(0)
  return (
    <Button
      className="self-start rounded-lg bg-brand px-4 py-2 text-white"
      onPress={() => setCount(count + 1)}
    >
      Pressed {count} times
    </Button>
  )
}
