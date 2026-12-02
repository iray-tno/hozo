// `data-*` attributes: the DOM's own metadata channel, which tests, scroll
// restoration and `data-[state=…]:` variants select on. The compiler already
// writes them through to the element it lowers to; these let the authored
// props say so, and let the uncompiled components do the same.

export interface HozoDataProps {
  [name: `data-${string}`]: string | number | boolean | undefined
}

/** Only the `data-*` props: never forward arbitrary leftover props to the DOM. */
export function hozoDataProps(props: object): HozoDataProps {
  const data: HozoDataProps = {}
  for (const name in props) {
    if (Object.hasOwn(props, name) && name.startsWith('data-')) {
      data[name as `data-${string}`] = (props as HozoDataProps)[name as `data-${string}`]
    }
  }
  return data
}
