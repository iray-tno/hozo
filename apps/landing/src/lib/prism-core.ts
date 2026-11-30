import Prism from 'prismjs'

// Evaluate Prism core before the legacy grammar modules read its global.
// The REPL and studio both render tokens explicitly, not by scanning the DOM.
Prism.manual = true

export default Prism
