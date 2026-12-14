// How far the popup trails the map, read from a screen recording. The map
// draws a magenta circle in its own frame and the popup carries a green
// swatch, so one frame of the recording holds both and no clock is compared.

import { execFileSync } from 'node:child_process'

/** The middle of the green swatch and the magenta circle in an RGB frame. */
export function marks(pixels, width, height) {
  const green = { count: 0, x: 0, y: 0 }
  const magenta = { count: 0, x: 0, y: 0 }
  for (let at = 0, pixel = 0; pixel < width * height; at += 3, pixel += 1) {
    const [r, g, b] = [pixels[at], pixels[at + 1], pixels[at + 2]]
    const mark =
      g > 170 && r < 110 && b < 110 ? green : r > 170 && b > 170 && g < 110 ? magenta : undefined
    if (!mark) continue
    mark.count += 1
    mark.x += pixel % width
    mark.y += Math.floor(pixel / width)
  }
  const middle = ({ count, x, y }) =>
    count > 60 ? { x: x / count, y: y / count, count } : undefined
  return { popup: middle(green), map: middle(magenta) }
}

/** Every frame of a recording, with its time in ms and one pixel per point. */
export function readRecording(file, width) {
  const probe = (entries) =>
    JSON.parse(
      execFileSync(
        'ffprobe',
        ['-v', 'error', '-select_streams', 'v:0', '-show_entries', entries, '-of', 'json', file],
        { maxBuffer: 64 * 1024 * 1024 },
      ),
    )
  const [stream] = probe('stream=width,height').streams
  const height = Math.round((stream.height * width) / stream.width)
  const times = probe('frame=best_effort_timestamp_time').frames.map(
    (frame) => Number(frame.best_effort_timestamp_time) * 1000,
  )
  const size = width * height * 3
  const pixels = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      file,
      '-fps_mode',
      'passthrough',
      '-vf',
      `scale=${width}:${height}`,
    ].concat(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']),
    { maxBuffer: size * (times.length + 1) },
  )
  if (pixels.length !== size * times.length) {
    throw new Error(`${times.length} frame times but ${pixels.length / size} frames in ${file}`)
  }
  return times.map((time, index) => ({
    time,
    ...marks(pixels.subarray(index * size, (index + 1) * size), width, height),
  }))
}

const between = (frames, time, read) => {
  const after = frames.findIndex((frame) => frame.time >= time)
  if (after <= 0) return read(after === 0 ? frames[0] : frames.at(-1))
  const [a, b] = [frames[after - 1], frames[after]]
  return read(a) + ((read(b) - read(a)) * (time - a.time)) / (b.time - a.time)
}

/**
 * What the recording shows of one vertical gesture. `delay` is the single
 * delay that best turns the map's path into the popup's, and `unexplained`
 * the largest distance it leaves: a popup that stands still and then jumps
 * has no delay that fits.
 */
export function trail(recorded) {
  const frames = recorded.filter(({ popup, map }) => popup && map)
  if (frames.length < 3) throw new Error(`only ${frames.length} frames show both marks`)
  const rest = frames[0].popup.y - frames[0].map.y
  const mapAt = (frame) => frame.map.y
  const gap = (frame) => frame.popup.y - frame.map.y - rest
  const moves = (read) =>
    frames.filter((frame, i) => i > 0 && Math.abs(read(frame) - read(frames[i - 1])) > 0.5).length

  let speed = 0
  for (let i = 1; i < frames.length; i += 1) {
    const past = frames.findLast((frame) => frame.time <= frames[i].time - 50)
    if (past) {
      speed = Math.max(
        speed,
        (Math.abs(mapAt(frames[i]) - mapAt(past)) / (frames[i].time - past.time)) * 1000,
      )
    }
  }

  let best = { delay: 0, error: Number.POSITIVE_INFINITY, unexplained: 0 }
  for (let delay = 0; delay <= 1000; delay += 1) {
    let error = 0
    let unexplained = 0
    for (const frame of frames) {
      const off = frame.popup.y - rest - between(frames, frame.time - delay, mapAt)
      error += off * off
      unexplained = Math.max(unexplained, Math.abs(off))
    }
    if (error < best.error) best = { delay, error, unexplained }
  }
  const round = (value) => Math.round(value * 10) / 10
  return {
    frames: frames.length,
    travelled: round(mapAt(frames.at(-1)) - mapAt(frames[0])),
    fastest: Math.round(speed),
    mapMoves: moves(mapAt),
    popupMoves: moves((frame) => frame.popup.y),
    furthest: round(Math.max(...frames.map((frame) => Math.abs(gap(frame))))),
    delay: best.delay,
    unexplained: round(best.unexplained),
    atRest: round(gap(frames.at(-1))),
  }
}
