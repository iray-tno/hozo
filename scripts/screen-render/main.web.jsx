import { createRoot } from 'react-dom/client'
import Bench from './Bench'
import './hand.css'

const press = () => {}
function Hand({ active, label }) {
  return (
    <div className="row">
      <div
        role="button"
        tabIndex={0}
        onClick={press}
        onKeyDown={press}
        onKeyUp={press}
        className={active ? 'on' : 'off'}
      >
        <span>{label}</span>
      </div>
    </div>
  )
}
const height = (host) => host.getBoundingClientRect().height
function finish(result) {
  globalThis.screenSamples = result
}
// biome-ignore lint/suspicious/noUndeclaredEnvVars: constant supplied by Vite
if (!import.meta.env.PROD) throw new Error('Expected a production build')
createRoot(document.getElementById('root')).render(
  <Bench Host="div" Hand={Hand} height={height} finish={finish} />,
)
