// Going somewhere and moving around the page: pages, scrolling, pauses, the cursor, what is cut or blurred.
import { UserError } from '#core/util.js'
import { BLOCKED_HEADER } from '#render/browser/guard-proxy.js'
import { gotoRetrying } from '#render/browser/goto.js'
import { setBadge } from '#render/page/badge.js'
import { swipe } from '#render/page/visuals.js'

const blocked = path => new UserError(`${path}: blocked by the network policy of this server (TOURWRIGHT_ALLOWED_HOSTS / TOURWRIGHT_BLOCK_PRIVATE)`)

/** @param {import('#render/walkthrough/stage.js').Stage} s @param {Record<string, any>} v the helpers, for the ones each step calls */
export const navigationHelpers = (s, v) => {
  const { page, clock, resolveUrl, settle } = s
  return {
    goto: async path => {
      // A try that failed (an error page, the wait before the next) is cut from the video
      const response = await gotoRetrying(page, resolveUrl(path), {}, clock.offClock).catch(error => {
        if (/ERR_BLOCKED_BY_CLIENT|ERR_TUNNEL_CONNECTION_FAILED/.test(error.message)) throw blocked(path)
        throw error
      })
      // The sandbox's proxy refused the page, or a page it was redirected to
      if (response?.headers()[BLOCKED_HEADER]) throw blocked(path)
      await settle()
    },
    back: async () => {
      await page.goBack({ waitUntil: 'domcontentloaded' })
      await settle()
    },
    reload: async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await settle()
    },
    // On a phone or tablet a finger swipes the page (swipe does nothing on a desktop one)
    scrollTo: async locator => {
      const dy = await locator.first().evaluate(el => {
        const r = el.getBoundingClientRect()
        return r.top + r.height / 2 - innerHeight / 2
      })
      if (!s.dryRun) await swipe(page, dy)
      await locator.first().evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      await clock.wait(900)
    },
    scroll: async dy => {
      if (!s.dryRun) await swipe(page, dy)
      await page.evaluate(dy => window.scrollBy({ top: dy, behavior: 'smooth' }), dy)
      await clock.wait(900)
    },
    pause: ms => clock.wait(ms),
    // What happens inside `fn` is cut from the video: wait minutes without boring anyone
    offCamera: fn => clock.offCamera(fn),
    // A badge for a moment, after a cut: the viewer knows time went by
    badge: async (text, ms = 1600) => {
      if (s.dryRun) return
      clock.markStart()
      await setBadge(page, text)
      await clock.wait(ms)
      await setBadge(page, null)
    },
    // Steps shown `speed` times faster, under a badge. The voice finishes first: a line said inside waits for the end
    fast: async (speed, badge, fn) => {
      await clock.waitVoice()
      clock.markStart()
      const label = badge === false ? null : (badge ?? `⏩ ${Number(speed.toFixed(1))}×`)
      if (label && !s.dryRun) await setBadge(page, label)
      const from = clock.now()
      try {
        await fn()
      } finally {
        if (!s.dryRun) {
          clock.speedUp(from, clock.now(), speed, s.plan.fps)
          if (label) await setBadge(page, null)
        }
      }
    },
    cursor: async visible => {
      s.state.cursorHidden = !visible
      await page.evaluate(hidden => document.documentElement.classList.toggle('tw-no-cursor', hidden), s.state.cursorHidden)
    },
    blur: locator => locator.evaluateAll(els => els.forEach(el => el.classList.add('tw-blur'))),
    // A safe dry run: the element is found and could be used, but nothing is pressed
    skipped: [],
    skip: async (action, locator = null) => {
      if (locator) await s.center(locator, ['click', 'check', 'uncheck', 'select', 'type', 'fill'].includes(action))
      v.skipped.push({ step: v.step, action })
      // What comes after it may never show up (nothing was pressed): later steps look briefly, not 5 s each
      s.onSkip()
    },
  }
}
