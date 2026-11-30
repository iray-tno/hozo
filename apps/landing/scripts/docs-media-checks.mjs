import assert from 'node:assert/strict'

export async function checkDocsMedia(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 320, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await page.route('**/*', (route) =>
      route.request().url().startsWith(origin) || route.request().url().startsWith('data:')
        ? route.continue()
        : route.abort(),
    )
    const media = `${origin}/hozo/docs/graphics-and-media/media/`
    await page.goto(media)
    await page.getByRole('main').getByRole('link', { name: 'playback examples' }).press('Enter')
    await page.waitForURL(`${media}playback/`)
    const video = page.locator('[data-docs-preview="CaptionedVideo.tsx"]')
    await video.scrollIntoViewIfNeeded()
    const seek = video.getByRole('slider', { name: 'Video position' })
    await seek.waitFor()
    assert.equal(await video.locator('video').evaluate((player) => player.paused), true)
    // Each key is relative to the slider's last observed value. The media
    // element can change currentTime before the seek settles and React
    // publishes the new slider value. Do not issue the next key that early.
    // Check the caption inside its cue, not on the 2s boundary.
    for (const seconds of [1, 2, 3]) {
      await seek.press('ArrowRight')
      await page.waitForFunction((target) => {
        const preview = document.querySelector('[data-docs-preview="CaptionedVideo.tsx"]')
        const player = preview?.querySelector('video')
        const slider = preview?.querySelector('[role="slider"]')
        const value = Number(slider?.getAttribute('aria-valuenow'))
        const text = slider?.getAttribute('aria-valuetext')
        return (
          player?.paused &&
          !player.seeking &&
          Math.abs(player.currentTime - target) < 0.05 &&
          Math.abs(value - target) < 0.05 &&
          text &&
          !text.startsWith('Seek to ')
        )
      }, seconds)
    }
    await video
      .getByText('The purple square continues toward the right.', { exact: true })
      .waitFor()
    await video.getByRole('radio', { name: '日本語' }).check()
    await video.getByText('紫の四角が右に向かって動き続けます。', { exact: true }).waitFor()
    await video.getByRole('radio', { name: 'Captions off' }).check()
    await video
      .getByText('紫の四角が右に向かって動き続けます。', { exact: true })
      .waitFor({ state: 'hidden' })
    assert.ok(
      await video
        .locator('video')
        .evaluate((player) => player.paused && Math.abs(player.currentTime - 3) < 0.05),
    )

    const audio = page.locator('[data-docs-preview="TonePlayer.tsx"]')
    await audio.scrollIntoViewIfNeeded()
    assert.equal(await audio.locator('video').count(), 0)
    await audio.getByRole('button', { name: 'Play audio' }).click()
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [], 'Media previews threw a browser error')
  } finally {
    await page.close()
  }
  console.log(
    'Docs: keyboard seek changes the real video time and captions; local audio plays at 320px',
  )
}
