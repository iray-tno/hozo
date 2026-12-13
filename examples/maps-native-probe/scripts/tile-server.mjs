// Serves the probe's raster tiles, and writes each request's URL and headers
// to a file, one JSON line each. `/raw/`, which the app asks for, is a 404:
// only the URL `requestTransforms` writes, under `/tiles/`, has a tile.
//
// A process of its own, because the driver blocks on `simctl` and `idb`
// while the map is asking for tiles.

import { appendFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { crc32, deflateSync } from 'node:zlib'

const [log, port = '8787'] = process.argv.slice(2)

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

/** One solid orange tile, so a screenshot shows whether tiles were drawn. */
function tile(size = 256) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bits per channel
  header[9] = 2 // RGB
  const row = Buffer.concat([
    Buffer.from([0]),
    ...Array.from({ length: size }, () => Buffer.from([249, 115, 22])),
  ])
  const rows = Buffer.concat(Array.from({ length: size }, () => row))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const png = tile()
createServer((request, response) => {
  appendFileSync(
    log,
    `${JSON.stringify({ url: request.url, probe: request.headers['x-hozo-probe'] ?? null })}\n`,
  )
  if (request.url.startsWith('/tiles/')) {
    response.writeHead(200, { 'content-type': 'image/png' }).end(png)
  } else {
    response.writeHead(404).end()
  }
}).listen(Number(port), () => console.log(`tiles on ${port}`))
