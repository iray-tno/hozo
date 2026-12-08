// `@hozo/ui`'s BottomSheet on its own, one story per way of setting its
// detents. The gallery has the sheet once, open at full height; what a reader
// of the docs most often wants to see is the half-height sheet, and that only
// shows when `defaultDetent` says so.
//
// Every story opens on load, so axe, the appearance check and the virtual
// reader see the sheet and not just the button that opens it. The button is
// still there for opening it again after a dismiss.

import { PortalProvider } from '@hozo/behaviors'
import { Heading, Paragraph } from '@hozo/typography'
import { BottomSheet, Button, Checkbox, Stack } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

const CUISINES = [
  'Chinese',
  'French',
  'Indian',
  'Italian',
  'Japanese',
  'Korean',
  'Mexican',
  'Thai',
  'Turkish',
  'Vietnamese',
]

interface SheetDemoProps {
  detents?: readonly number[]
  defaultDetent?: number
  dismissBelow?: number
}

function SheetDemo({ detents, defaultDetent, dismissBelow }: SheetDemoProps) {
  const [open, setOpen] = useState(true)
  // A portal host inside the story, as in the gallery: the screen-reader walk
  // reads from `#storybook-root`, and a sheet portalled to `body` is outside it.
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <Button tone="neutral" onPress={() => setOpen(true)}>
        Filters
      </Button>
      <div ref={setHost} />
      <PortalProvider container={host}>
        <BottomSheet
          open={open}
          onClose={() => setOpen(false)}
          accessibilityLabel="Filters"
          detents={detents}
          defaultDetent={defaultDetent}
          dismissBelow={dismissBelow}
        >
          <Heading level={3} className="text-lg font-bold text-hozo-text">
            Filters
          </Heading>
          <Paragraph className="text-sm text-hozo-text-muted">
            Drag the handle to change the height, or press it or use the arrow keys when there is
            more than one. Escape and the scrim close the sheet.
          </Paragraph>
          {/*
            Enough rows to make the sheet tall. A detent is a fraction of the
            sheet's own height, not the window's, so a short sheet at 0.5 shows
            little more than its handle and would not look half open at all.
          */}
          <Stack gap="tight">
            {CUISINES.map((cuisine) => (
              <Checkbox key={cuisine}>{cuisine}</Checkbox>
            ))}
          </Stack>
          <Stack direction="row" gap="tight">
            <Button tone="accent" onPress={() => setOpen(false)}>
              Apply
            </Button>
            <Button tone="quiet" onPress={() => setOpen(false)}>
              Cancel
            </Button>
          </Stack>
        </BottomSheet>
      </PortalProvider>
    </>
  )
}

const meta = {
  title: 'UI/Bottom Sheet',
  component: SheetDemo,
} satisfies Meta<typeof SheetDemo>

export default meta

/**
 * A half modal: two detents, opening at the lower one. The handle is a
 * button named "Resize", since a sheet that can be half open needs a way to
 * change its size without dragging.
 */
export const Half: StoryObj<typeof meta> = {
  args: { detents: [0.5, 1], defaultDetent: 0.5 },
}

/**
 * The same two detents opening at full height, which is where a sheet opens
 * when `defaultDetent` is left out: at its largest detent.
 */
export const HalfThenFull: StoryObj<typeof meta> = {
  args: { detents: [0.5, 1] },
}

/** Three resting heights; pressing the handle steps through them. */
export const ThreeDetents: StoryObj<typeof meta> = {
  args: { detents: [0.25, 0.5, 1], defaultDetent: 0.25 },
}

/**
 * The default, `[1]`: one height, so dragging it down only dismisses it, and
 * the handle is decoration rather than a button.
 */
export const FullOnly: StoryObj<typeof meta> = {
  args: {},
}
