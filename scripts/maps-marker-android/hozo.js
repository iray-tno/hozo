import { Camera, Map as MapView, Marker, Popup } from '@hozo/maps'
import {
  Camera as RawCamera,
  Map as RawMap,
  Marker as RawMarker,
} from '@maplibre/maplibre-react-native'

const raw = { Camera: RawCamera, MapView: RawMap, Marker: RawMarker }
const mapLabels = { accessibilityLabel: 'Office map', accessibilityListLabel: 'Places' }
const hozo = { Camera, MapView, Marker, mapLabels, markerLabels: { accessibilityLabel: 'Office' } }
export const screens = [
  { name: 'hozo', ...hozo },
  { name: 'passive', ...hozo, passive: true },
  { name: 'disabled', ...hozo, disabled: true },
  { name: 'transparent', ...hozo, passive: true, pointerEvents: 'none' },
  { name: 'raw', ...raw },
  // Isolate the one change Hozo makes to propagation from the rest of its map.
  { name: 'raw-stop', ...raw, stop: true },
  { name: 'popup', Camera, MapView, Popup, mapLabels },
]
