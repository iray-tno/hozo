import { defineRouteMiddleware } from '@astrojs/starlight/route-data'

// Starlight localizes all internal links, including Explore links to demos
// served once at the site root. Keep the translated home and docs paths.
export const onRequest = defineRouteMiddleware(({ locals }) => {
  const route = locals.starlightRoute
  if (!route.locale) return
  // Fallback articles should only appear in the English search index.
  if (route.isFallback) route.entry.data.pagefind = false

  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const prefix = `${base}/${route.locale}/`
  function fixLinks(entries: typeof route.sidebar) {
    for (const item of entries) {
      if (item.type === 'group') fixLinks(item.entries)
      else if (item.href.startsWith(prefix)) {
        const path = item.href.slice(prefix.length)
        if (path && !path.startsWith('docs/')) item.href = `${base}/${path}`
      }
    }
  }
  fixLinks(route.sidebar)
})
