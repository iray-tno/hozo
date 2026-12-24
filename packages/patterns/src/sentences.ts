/** Sentences, so a reader pauses between them. */
export const sentences = (parts: readonly (string | undefined)[]) =>
  parts
    .filter((part): part is string => part !== undefined && part !== '')
    .reduce((text, part) => {
      if (!text) return part
      return `${text}${/[.!?。]$/.test(text) ? ' ' : '. '}${part}`
    }, '')
