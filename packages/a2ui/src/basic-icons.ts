// The icons the Basic Catalog names, drawn for this package.
//
// Hozo bundles no icon set, and this is not one: it is the closed list an
// agent may name, and an app replaces any of them with its own set's
// (`createA2uiBasicCatalogs({ icons })`). All are strokes on a 24-unit grid.

import type { IconNode } from '@hozo/svg'
import type { A2uiBasicIconName } from './basic-schemas.ts'

type Shape = IconNode[number]
const path = (d: string): Shape => ['path', { d }]
const solid = (d: string): Shape => ['path', { d, fill: 'currentColor' }]
const circle = (cx: number, cy: number, r: number): Shape => ['circle', { cx, cy, r }]
const dot = (cx: number, cy: number): Shape => ['circle', { cx, cy, r: 1, fill: 'currentColor' }]
const rect = (x: number, y: number, width: number, height: number, rx = 2): Shape => [
  'rect',
  { x, y, width, height, rx },
]

const RING = circle(12, 12, 9)
const SLASH = path('M4 4l16 16')
const CALENDAR = [rect(4, 5, 16, 16), path('M4 10h16M8 3v4M16 3v4')]
const HANDSET = [
  path(
    'M5 4h4l1.5 4.5L8 10.5a13 13 0 0 0 5.5 5.5l2-2.5L20 15v4a1.5 1.5 0 0 1-1.5 1.5C10.5 20.5 3.5 13.5 3.5 5.5A1.5 1.5 0 0 1 5 4z',
  ),
]
const HEART =
  'M12 20C6 15.5 3.5 12.5 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 3.5-2.5 6.5-8.5 11z'
const STAR = 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3-5.6 3 1.2-6.2L3 9.5l6.3-.8z'
const BELL = path('M6 17v-6a6 6 0 0 1 12 0v6M4 17h16M10 20.5h4')
const EYE = path('M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z')
const SPEAKER = path('M4 9.5v5h3.5l4.5 4v-13l-4.5 4z')
const NEAR = path('M15.5 9.5a3.5 3.5 0 0 1 0 5')
const PADLOCK = rect(5, 11, 14, 9)

export const BASIC_ICONS: Readonly<Record<A2uiBasicIconName, IconNode>> = {
  accountCircle: [RING, circle(12, 10, 3), path('M6.5 18.5a6.5 6.5 0 0 1 11 0')],
  add: [path('M12 5v14M5 12h14')],
  arrowBack: [path('M19 12H5M11 6l-6 6 6 6')],
  arrowForward: [path('M5 12h14M13 6l6 6-6 6')],
  attachFile: [path('M18 8v8a6 6 0 0 1-12 0V7a4 4 0 0 1 8 0v8.5a2 2 0 0 1-4 0V8')],
  calendarToday: CALENDAR,
  call: HANDSET,
  camera: [
    path('M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z'),
    circle(12, 13, 3.5),
  ],
  check: [path('M5 12.5l4.5 4.5L19 7.5')],
  close: [path('M6 6l12 12M18 6L6 18')],
  delete: [path('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5')],
  download: [path('M12 4v11M7.5 10.5L12 15l4.5-4.5M4 20h16')],
  edit: [path('M4 20l1-4.5L16 4.5 19.5 8l-11 11zM13.5 7l3.5 3.5')],
  event: [...CALENDAR, rect(12.5, 13, 4, 4, 0.5)],
  error: [RING, path('M12 7.5V13M12 16.5v.01')],
  fastForward: [path('M4 6l7 6-7 6zM13 6l7 6-7 6z')],
  favorite: [solid(HEART)],
  favoriteOff: [path(HEART), SLASH],
  folder: [
    path(
      'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z',
    ),
  ],
  help: [RING, path('M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.01')],
  home: [path('M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6')],
  info: [RING, path('M12 11v5.5M12 7.5v.01')],
  locationOn: [
    path('M12 21c-4.5-4.5-7-8-7-11a7 7 0 0 1 14 0c0 3-2.5 6.5-7 11z'),
    circle(12, 10, 2.5),
  ],
  lock: [PADLOCK, path('M8 11V8a4 4 0 0 1 8 0v3')],
  lockOpen: [PADLOCK, path('M8 11V7a4 4 0 0 1 7.7-1.5')],
  mail: [rect(3, 5, 18, 14), path('M3.5 7l8.5 6 8.5-6')],
  menu: [path('M4 6h16M4 12h16M4 18h16')],
  moreVert: [dot(12, 5), dot(12, 12), dot(12, 19)],
  moreHoriz: [dot(5, 12), dot(12, 12), dot(19, 12)],
  notificationsOff: [BELL, SLASH],
  notifications: [BELL],
  pause: [path('M8 5v14M16 5v14')],
  payment: [rect(3, 5, 18, 14), path('M3 10h18M7 15h3')],
  person: [circle(12, 8, 4), path('M4.5 20a7.5 7.5 0 0 1 15 0')],
  phone: HANDSET,
  photo: [rect(3, 4, 18, 16), circle(8.5, 9, 1.5), path('M3.5 17l5-4.5 3.5 3 4-4 4.5 4.5')],
  play: [path('M7 5l12 7-12 7z')],
  print: [
    path('M7 8V4h10v4M7 17H4V9.5A1.5 1.5 0 0 1 5.5 8h13A1.5 1.5 0 0 1 20 9.5V17h-3M7 14h10v6H7z'),
  ],
  refresh: [path('M20 12a8 8 0 1 1-2.5-5.8L20 8.5M20 4v4.5h-4.5')],
  rewind: [path('M20 6l-7 6 7 6zM11 6l-7 6 7 6z')],
  search: [circle(10.5, 10.5, 6.5), path('M15.5 15.5l5 5')],
  send: [path('M21 3L3 10.5l7 3.5 3.5 7zM21 3L10 14')],
  settings: [
    circle(12, 12, 6.5),
    circle(12, 12, 2.5),
    path(
      'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1',
    ),
  ],
  share: [
    circle(6, 12, 2.5),
    circle(17.5, 5.5, 2.5),
    circle(17.5, 18.5, 2.5),
    path('M8.2 10.8l7.1-4M8.2 13.2l7.1 4'),
  ],
  shoppingCart: [path('M3 4h2.5L8 15h10l2-8H6.2'), circle(9, 19, 1.25), circle(17, 19, 1.25)],
  skipNext: [path('M6 5l9 7-9 7zM18 5v14')],
  skipPrevious: [path('M18 5l-9 7 9 7zM6 5v14')],
  star: [solid(STAR)],
  starHalf: [path(STAR), solid('M12 3v14l-5.6 3 1.2-6.2L3 9.5l6.3-.8z')],
  starOff: [path(STAR)],
  stop: [rect(6, 6, 12, 12, 1)],
  upload: [path('M12 15V4M7.5 8.5L12 4l4.5 4.5M4 20h16')],
  visibility: [EYE, circle(12, 12, 3)],
  visibilityOff: [EYE, circle(12, 12, 3), SLASH],
  volumeDown: [SPEAKER, NEAR],
  volumeMute: [SPEAKER],
  volumeOff: [SPEAKER, path('M16 9.5l5 5M21 9.5l-5 5')],
  volumeUp: [SPEAKER, NEAR, path('M18 6.5a8 8 0 0 1 0 11')],
  warning: [path('M12 4L2.5 20h19zM12 10v4.5M12 17v.01')],
}
