import { Heading } from '@hozo/core'
import { Button, Dialog, Field, Input, Stack } from '@hozo/ui'
import { useState } from 'react'

export function DialogDemo() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('Lighthouse')
  return (
    <>
      <Button onPress={() => setOpen(true)}>Rename project</Button>
      <Dialog open={open} onClose={() => setOpen(false)} accessibilityLabel="Rename the project">
        <Stack gap="normal">
          <Heading level={3} className="text-lg font-bold text-hozo-text">
            Rename the project
          </Heading>
          <Field label="Name">
            {(control) => <Input {...control} value={name} onChangeText={setName} />}
          </Field>
          <Stack direction="row" gap="tight">
            <Button tone="accent" onPress={() => setOpen(false)}>
              Save
            </Button>
            <Button tone="quiet" onPress={() => setOpen(false)}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </Dialog>
    </>
  )
}
