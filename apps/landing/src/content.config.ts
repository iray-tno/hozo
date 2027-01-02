import { defineCollection } from 'astro:content'
import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders'
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema'
import { z } from 'astro/zod'
import { COMPONENT_GROUPS } from '../scripts/component-pages.mjs'

// Every page lives under `docs/`, so Starlight's routes are `/docs/...` and
// leave the landing's own pages (`/`, `/repl/`, `/tailwind/`, …) alone.
export const collections = {
  i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
  docs: defineCollection({
    loader: docsLoader(),
    schema: docsSchema({
      extend: z.object({
        // Stories in the deployed Storybook that show this page's component,
        // by story id. `scripts/storybook-links.test.mjs` checks that each
        // one exists in examples/storybook-demo.
        storybook: z.array(z.object({ story: z.string(), label: z.string() })).optional(),
        // Where a component's page goes and which exports it is about; see
        // `scripts/component-pages.mjs`.
        component: z
          .object({ group: z.enum(COMPONENT_GROUPS), api: z.array(z.string()).nonempty() })
          .optional(),
      }),
    }),
  }),
}
