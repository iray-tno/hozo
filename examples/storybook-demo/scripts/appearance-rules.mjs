// This function is embedded in the audit runner and the browser regression
// test. Keep its dependencies inside the function so both use the same rules.
export function appearanceRules(doc) {
  const targets =
    'a[href], button, input, select, textarea, summary, [role=button],' +
    ' [role=link], [role=checkbox], [role=radio], [role=switch], [role=tab],' +
    ' [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option],' +
    ' [role=treeitem], [role=gridcell], [role=slider], [role=spinbutton]'

  // The catalogue asks for an authored indicator. A reset is a rule we
  // successfully read, but only a replacement can count as a candidate.
  const rings = []
  let readFocus = false
  const reset = /^(none|hidden|initial|unset|revert|revert-layer)$/
  function collect(rule) {
    // A nested CSSStyleRule can have both a selector and children.
    for (const child of rule.cssRules ?? []) collect(child)
    const selector = rule.selectorText
    if (!selector?.includes(':focus')) return
    readFocus = true
    const value = (name) => rule.style.getPropertyValue(name).trim()
    const shadow = value('box-shadow')
    const style = value('outline-style')
    const width = value('outline-width')
    const outline = value('outline')
    const hasOutline =
      (outline || style || width || value('outline-color')) &&
      !reset.test(outline) &&
      !reset.test(style) &&
      !/^0(?:px)?$/.test(width)
    if (!hasOutline && (!shadow || reset.test(shadow))) return

    // Test the subject without moving focus. A field can draw the ring
    // around its input on a :focus-within ancestor.
    rings.push({
      selector: selector.replace(/:focus-visible|:focus-within|:focus/g, ''),
      ancestor: selector.includes(':focus-within'),
    })
  }
  for (const sheet of doc.styleSheets) {
    let rules
    try {
      rules = sheet.cssRules
    } catch {
      continue
    }
    for (const rule of rules) collect(rule)
  }

  function ringed(el) {
    return rings.some((ring) => {
      try {
        return el.matches(ring.selector) || (ring.ancestor && el.closest(ring.selector) !== null)
      } catch {
        return false
      }
    })
  }

  function undersized(el, box) {
    if (box.width >= 24 && box.height >= 24) return false
    const parent = el.parentElement
    if (!parent || doc.defaultView.getComputedStyle(el).display !== 'inline') return true
    // Only surrounding prose counts. In a run of links every sibling's
    // label belongs to another target, even if wrapped in a span.
    const walker = doc.createTreeWalker(parent, NodeFilter.SHOW_TEXT)
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      if (/[\p{L}\p{N}]/u.test(text.data) && !text.parentElement.closest(targets)) return false
    }
    return true
  }

  return { targets, readFocus, ringed, undersized }
}
