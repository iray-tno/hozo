// Stories whose content arrives after the first render settles, and what says
// it has arrived: every selector matches and the text is there.
//
// A map's region and its list of stations appear once `maplibre-gl` has loaded
// and the style is parsed, a Three object's button once WebGL has mounted the
// object, and a player's slider and status once the media's metadata is in. No
// general rule about fonts, frames or stylesheets sees any of that coming.
//
// Shared by the checks that visit every story, because they fail differently.
// The virtual reader compares with an approved reading order, so a story it
// read too early went red. The axe and appearance audits only look for what is
// wrong, so an empty map had nothing wrong with it and passed.

const SLIDER = '[role="slider"][aria-label="Playback position"]'
const VIDEO_READY = { selectors: [SLIDER], text: 'Video: ready; paused' }

export const LATE_STORIES = {
  'maps-map--default': { selectors: ['ul[aria-label="Stations"]'] },
  'media-audio--default': { selectors: [SLIDER], text: 'Audio: ready; paused' },
  'media-react-three-fiber--animated-scene': { selectors: ['button'] },
  'media-video--custom-controls': VIDEO_READY,
  'media-video--default': { selectors: [], text: 'Video: ready; paused' },
  'media-video--poster': VIDEO_READY,
  'media-video--timed-captions': {
    selectors: [SLIDER, '[role="group"][aria-label="Animation captions"]'],
    text: 'Video: ready; paused',
  },
}

/**
 * How long one of these may take. Loading a WebGL library or media takes
 * seconds on a busy runner, and what is waited for is named above, so they get
 * longer without the other stories getting it too.
 */
export const LATE_STORY_MS = 30_000

/**
 * Whether the story in `doc` has what `late` names; a story that names nothing
 * has. Sent into the page as source by every caller, so it must stay
 * self-contained.
 */
export function hasArrived(doc, late) {
  const root = doc.getElementById('storybook-root')
  return (
    !late ||
    (root !== null &&
      late.selectors.every((selector) => root.querySelector(selector)) &&
      root.textContent.includes(late.text ?? ''))
  )
}

/** Entries for a story that is gone, which would otherwise wait for nothing. */
export function staleLateStories(ids) {
  return Object.keys(LATE_STORIES).filter((id) => !ids.includes(id))
}
