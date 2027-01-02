// A stand-in for an agent, so the example runs without a server or an API key.
// It answers with A2UI v1.0 messages as JSONL, which is what `fetch()` to a
// real agent would stream back. Replace `askAgent` with that request.

import type { AgentToRendererMessage, RendererToAgentActionMessage } from '@hozo/a2ui'
import { HOZO_A2UI_CATALOG_ID } from '@hozo/a2ui/schemas'

export const SURFACE_ID = 'booking'

/** The form the agent opens with. */
const FORM: AgentToRendererMessage[] = [
  {
    version: '1.0',
    createSurface: {
      surfaceId: SURFACE_ID,
      catalogId: HOZO_A2UI_CATALOG_ID,
      components: [
        { id: 'root', component: 'Card', child: 'body' },
        { id: 'body', component: 'Column', children: ['title', 'name', 'seats', 'book'] },
        { id: 'title', component: 'Text', text: '## Book a table' },
        {
          id: 'name',
          component: 'TextField',
          label: 'Name',
          value: { '@path': '/name' },
          '@checks': [
            {
              condition: { '@call': 'required', args: { value: { '@path': '/name' } } },
              message: 'Enter a name for the booking.',
            },
          ],
        },
        {
          id: 'seats',
          component: 'Select',
          label: 'Table',
          value: { '@path': '/seats' },
          options: [
            { label: 'For two', value: '2' },
            { label: 'For four', value: '4' },
          ],
        },
        { id: 'book_label', component: 'Text', text: 'Book' },
        {
          id: 'book',
          component: 'Button',
          child: 'book_label',
          variant: 'primary',
          action: {
            event: {
              name: 'book',
              context: { name: { '@path': '/name' }, seats: { '@path': '/seats' } },
            },
          },
        },
      ],
      dataModel: { name: 'Aki', seats: '2' },
    },
  },
]

/** What it sends once the user presses Book: a new body for the same card. */
function confirmation({ name, seats }: Record<string, unknown>): AgentToRendererMessage[] {
  return [
    {
      version: '1.0',
      updateComponents: {
        surfaceId: SURFACE_ID,
        components: [
          { id: 'body', component: 'Column', children: ['done'] },
          {
            id: 'done',
            component: 'Alert',
            live: 'polite',
            text: `Booked a table for ${seats}, under ${name}.`,
          },
        ],
      },
    },
  ]
}

export async function* askAgent(action?: RendererToAgentActionMessage['action']) {
  for (const message of action ? confirmation(action.context) : FORM) {
    await new Promise((resolve) => setTimeout(resolve, 300))
    yield `${JSON.stringify(message)}\n`
  }
}
