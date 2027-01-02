import { verifyPixels } from '../../showcase/src/png-pixels.ts'

export async function checkCanvasSvg(page, origin) {
  await page.goto(`${origin}/iframe.html?id=media-canvas-svg--default&viewMode=story`)
  await page.waitForFunction(() => {
    const context = document.querySelector('#storybook-root canvas')?.getContext('2d')
    return context && context.getImageData(105, 27, 1, 1).data[1] > 160
  })
  const { width, height, pixels } = await page.evaluate(async () => {
    const surface = document.querySelector('#storybook-root canvas')
    const preview = document.querySelector('#storybook-root img')
    const link = document.querySelector('#storybook-root a[download="harbour.svg"]')
    if (!link || link.href !== preview.src || !link.href.startsWith('data:image/svg+xml;'))
      throw new Error('Missing standalone SVG download')
    await preview.decode()
    await document.fonts.ready
    const { naturalWidth: width, naturalHeight: height } = preview
    if (width !== surface.width || height !== surface.height)
      throw new Error('SVG dimensions differ from PNG')
    const copy = document.createElement('canvas')
    copy.width = width
    copy.height = height
    const ctx = copy.getContext('2d')
    function raster(source) {
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(source, 0, 0)
      return ctx.getImageData(0, 0, width, height).data
    }
    const bitmap = await createImageBitmap(
      await new Promise((resolve) => surface.toBlob(resolve, 'image/png')),
    )
    const png = raster(bitmap)
    bitmap.close()
    const svg = raster(preview)
    // Compare the shapes pixel by pixel. Font hinting can differ, so
    // verify ink in the label region separately with the PNG samples.
    for (let i = 0; i < width * 60 * 4; i++) {
      // Canvas antialiases each half of the 40px square independently.
      // Only on their shared diagonal can two half-covered triangles
      // yield 75% alpha instead of the opaque SVG image.
      const x = Math.floor(i / 4) % width
      const y = Math.floor(i / (4 * width))
      if (i % 4 === 3 && y >= 10 && y < 50 && x === y + 80 && svg[i] === 255 && png[i] >= 191)
        continue
      if (Math.abs(svg[i] - png[i]) > 6)
        throw new Error(`SVG differs from PNG at channel ${i}: ${svg[i]} vs ${png[i]}`)
    }
    return { width, height, pixels: Array.from(svg) }
  })
  verifyPixels(width, height, 1, Uint8Array.from(pixels))
  console.log('[canvas] SVG download matches PNG geometry and decoded samples')
}
