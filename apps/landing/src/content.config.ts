import { defineCollection } from 'astro:content'
import { docsLoader } from '@astrojs/starlight/loaders'
import { docsSchema } from '@astrojs/starlight/schema'
import { z } from 'astro/zod'

// Every page lives under `docs/`, so Starlight's routes are `/docs/...` and
// leave the landing's own pages (`/`, `/repl/`, `/tailwind/`, …) alone.
export const collections = {
  docs: defineCollection({
    loader: docsLoader(),
    schema: docsSchema({
      extend: z.object({
        // Stories in the deployed Storybook that show this page's component,
        // by story id. `scripts/storybook-links.test.mjs` checks that each
        // one exists in examples/storybook-demo.
        storybook: z.array(z.object({ story: z.string(), label: z.string() })).optional(),
      }),
    }),
  }),
}
