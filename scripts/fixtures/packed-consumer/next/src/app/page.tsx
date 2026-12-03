'use client'

import { Badge, Card } from '@hozo/ui'
import { useState } from 'react'

// No @hozo/core JSX: startup manifest candidates still need to get to this page.
export default function Page() {
  // The complete utility comes from the UI manifest, not a literal the app
  // scanner can see or a class that Badge may now compile statically.
  const [surface] = useState('sunken')
  const badgeClass = ['bg', 'hozo', 'surface', surface].join('-')
  return (
    <Card>
      <h1>Installed Hozo UI</h1>
      <Badge className={badgeClass}>Ready</Badge>
    </Card>
  )
}
