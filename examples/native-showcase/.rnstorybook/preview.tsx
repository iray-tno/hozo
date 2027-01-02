import type { Preview } from '@storybook/react-native'
import { View } from 'react-native'

export default {
  parameters: {
    options: {
      // What a visitor looks for first, and what only the device checks open last.
      // The component groups are in the order of the docs' sidebar.
      storySort: {
        order: [
          'Components',
          [
            'Buttons and menus',
            'Forms and text fields',
            'Choices',
            'Dates and times',
            'Overlays',
            'Navigation',
            'Status and feedback',
            'Layout and content',
          ],
          'Primitives',
          'Patterns',
          'Data',
          'Media',
          'SVG',
          'Maps',
          'Three',
          'A2UI',
          'Diagnostics',
        ],
      },
    },
  },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, backgroundColor: '#f8fafc', padding: 16 }}>
        <Story />
      </View>
    ),
  ],
} satisfies Preview
