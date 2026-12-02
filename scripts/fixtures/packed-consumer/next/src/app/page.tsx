'use client'

import { Badge, Card } from '@hozo/ui'

// No @hozo/core JSX: startup manifest candidates still need to get to this page.
export default function Page() {
  return (
    <Card>
      <h1>Installed Hozo UI</h1>
      <Badge>Ready</Badge>
    </Card>
  )
}
