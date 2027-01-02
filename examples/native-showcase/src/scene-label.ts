/**
 * What a package's screen is called, for a screen reader and for the
 * `ui-docs` walk, which waits for it: `Charts pie and donut demo`, and
 * `Map demo` for a default story. The app and the walk both call this.
 */
export function sceneLabel(title: string, id: string): string {
  const name = title.slice(title.lastIndexOf('/') + 1)
  const story = id.slice(id.indexOf('--') + 2).replaceAll('-', ' ')
  return story === 'default' ? `${name} demo` : `${name} ${story} demo`
}
