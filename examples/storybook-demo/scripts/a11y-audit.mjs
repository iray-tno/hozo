// Contrast is measured after finite entrance transitions finish, not halfway
// through a fade. Chrome's dump-dom virtual timers can outrun its compositor:
// the old 500ms wait reported different blended colours in the same build.
// Nothing is disabled or restyled here. A paused/stuck entrance fails, and a
// persistent contrast defect is still handed to axe at its actual final colour.
import { captureAuditState } from '../../../scripts/browser-audit-diagnostics.mjs'
import { hasArrived, LATE_STORY_MS } from './late-stories.mjs'

export async function waitForSettledStory(timeout = 10000) {
  // A separate object per invocation prevents a late, failed waiter from
  // changing the phase recorded for a later audit in the same document.
  const startedAt = performance.now()
  const preparation = {
    phase: 'root',
    phaseStartedAt: startedAt,
    failurePhase: null,
    failedAt: null,
    failureState: null,
    framesRequested: 0,
    framesCompleted: 0,
  }
  window.__hozoAuditPreparation = preparation
  const frames = () =>
    new Promise((resolve) => {
      preparation.framesRequested++
      requestAnimationFrame(() => {
        preparation.framesCompleted++
        preparation.framesRequested++
        requestAnimationFrame(() => {
          preparation.framesCompleted++
          resolve()
        })
      })
    })
  const phase = (value) => {
    preparation.phase = value
    preparation.phaseStartedAt = performance.now()
  }
  const fail = () => {
    if (preparation.failedAt !== null) return
    preparation.failurePhase = preparation.phase
    preparation.failedAt = performance.now()
    // Playwright's later capture can see a late render or a finished animation.
    // Retain the state the deadline actually rejected before yielding to it.
    try {
      const root = document.getElementById('storybook-root')
      const animations = document.getAnimations()
      const render = window.__STORYBOOK_PREVIEW__?.currentRender
      preparation.failureState = {
        phase: preparation.phase,
        elapsedMs: Math.round(preparation.failedAt - startedAt),
        phaseElapsedMs: Math.round(preparation.failedAt - preparation.phaseStartedAt),
        framesRequested: preparation.framesRequested,
        framesCompleted: preparation.framesCompleted,
        url: location.href,
        readyState: document.readyState,
        visibility: document.visibilityState,
        rootPresent: Boolean(root),
        rootChildren: root?.childElementCount ?? null,
        fonts: document.fonts.status,
        renderedStory: render?.story?.id ?? null,
        renderPhase: render?.phase ?? null,
        stylesheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => ({
          url: link.href,
          loaded: Boolean(link.sheet),
        })),
        animationCount: animations.length,
        animationsTruncated: Math.max(0, animations.length - 50),
        animations: animations.slice(0, 50).map((animation) => {
          const timing = animation.effect?.getComputedTiming()
          const target = animation.effect?.target
          return {
            playState: animation.playState,
            pending: animation.pending,
            currentTime: animation.currentTime == null ? null : String(animation.currentTime),
            endTime: timing?.endTime == null ? null : String(timing.endTime),
            transitionProperty: animation.transitionProperty ?? null,
            animationName: animation.animationName ?? null,
            target: target ? { tag: target.tagName, id: target.id } : null,
          }
        }),
      }
    } catch (error) {
      preparation.failureState = { captureError: error.message }
    }
  }
  let timer
  try {
    await Promise.race([
      (async () => {
        while (!document.getElementById('storybook-root')?.childElementCount) {
          // The error template is always in iframe.html, hidden until this
          // body state selects it. Its mere existence is not a failed story.
          if (document.body.classList.contains('sb-show-errordisplay'))
            throw new Error('Storybook failed to render')
          await frames()
        }
        phase('fonts')
        await document.fonts.ready
        while (true) {
          phase('frames')
          await frames()
          const finite = document.getAnimations().filter((animation) => {
            const end = animation.effect?.getComputedTiming().endTime
            return (
              Number.isFinite(end) &&
              (animation.pending ||
                animation.playState === 'running' ||
                animation.playState === 'paused')
            )
          })
          if (finite.length === 0) {
            phase('settled')
            return
          }
          // Cancelled transitions may be replaced by a new one; inspect again.
          phase('animations')
          await Promise.all(finite.map((animation) => animation.finished.catch(() => {})))
        }
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          fail()
          reject(new Error('story did not settle before the accessibility audit'))
        }, timeout)
      }),
    ])
  } catch (error) {
    fail()
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export async function auditPage(
  page,
  axeSource,
  timeout = 10000,
  onStage = () => {},
  late = undefined,
) {
  onStage('preparation')
  try {
    if (late)
      await page.waitForFunction(
        `(${hasArrived.toString()})(document, ${JSON.stringify(late)})`,
        undefined,
        { timeout: LATE_STORY_MS },
      )
    await page.evaluate(waitForSettledStory, timeout)
  } catch (error) {
    error.diagnostics = { browser: await captureAuditState(page) }
    throw error
  }
  return runAxe(page, axeSource, onStage)
}

// This message doesn't exist on the initial page. Exercise the shipped editor
// and validator so the check sees the theme, font and surface users get.
export async function auditGridError(page, axeSource, onStage) {
  onStage('preparation')
  await page.evaluate(waitForSettledStory)
  onStage('invalid seats')
  const root = page.locator('#storybook-root')
  await root.getByRole('button', { name: 'Row 1 Seats: 5', exact: true }).press('Enter')
  const editor = root.getByRole('textbox', { name: 'Edit row 1 Seats', exact: true })
  await editor.fill('0')
  await editor.press('Enter')
  const message = root.getByRole('status').getByText('Seats must be at least 1.', { exact: true })
  await message.waitFor({ state: 'visible' })
  await page.evaluate(waitForSettledStory)
  return runAxe(page, axeSource, onStage, await message.elementHandle())
}

async function runAxe(page, axeSource, onStage, contrastTarget = null) {
  // Storybook's a11y addon owns a separate axe instance. Retain ours before an
  // addon render can replace window.axe and race this explicitly awaited audit.
  onStage('axe')
  await page.addScriptTag({ content: `${axeSource}\nwindow.__hozoAuditAxe = window.axe;` })
  return page.evaluate(async (target) => {
    const result = await window.__hozoAuditAxe.run(
      target ?? document.getElementById('storybook-root'),
      target ? { runOnly: ['color-contrast'] } : { resultTypes: ['violations'] },
    )
    if (
      target &&
      !result.violations.length &&
      (result.incomplete.length ||
        !result.passes.some((rule) => rule.id === 'color-contrast' && rule.nodes.length))
    ) {
      throw new Error('axe could not determine the contrast of the DataGrid validation message')
    }
    return {
      dark: matchMedia('(prefers-color-scheme: dark)').matches,
      found: result.violations.flatMap((violation) =>
        violation.nodes.map((node) => ({
          impact: violation.impact,
          rule: violation.id,
          target: node.target.join(' '),
          help: violation.help,
          details: node.failureSummary,
        })),
      ),
    }
  }, contrastTarget)
}
