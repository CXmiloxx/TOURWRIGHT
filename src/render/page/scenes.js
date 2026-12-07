// Draws a `scene` (script/scene.js): HTML and CSS in the theme's colors, animated with CSS alone so it films
// the same at any speed, except the counter, which counts in the page (startScene). It lives in #tw-title, so it
// hides the cursor and the caption and leaves the way a title card does.
import { escapeHtml } from '#core/util.js'

const esc = v => escapeHtml(String(v ?? ''))

const CSS = `
#tw-title.tw-scene { gap: 4vh; padding: 0 6vw; box-sizing: border-box; }
#tw-title.tw-scene h1 { font-size: min(4.2vw, 6.5vh); }
#tw-title.tw-scene h1::after { display: none; }
.tw-scene .tw-in { opacity: 0; animation: tw-scene-in .6s cubic-bezier(.2,.8,.2,1) forwards; animation-delay: calc(.25s + var(--i) * .35s); }
@keyframes tw-scene-in { from { opacity: 0; transform: translateY(18px) scale(.96); } to { opacity: 1; transform: none; } }
.tw-flow { display: flex; align-items: center; gap: 1.2vw; flex-wrap: nowrap; }
.tw-node { padding: 1.8vh 2vw; border-radius: 18px; font: 700 min(2.3vw, 3.9vh)/1.2 var(--tw-font); color: var(--tw-text);
  border: 2px solid color-mix(in srgb, var(--tw-text) 22%, transparent); background: color-mix(in srgb, var(--tw-bg) 70%, transparent); }
.tw-node.tw-on { border-color: var(--tw-accent); background: color-mix(in srgb, var(--tw-accent) 22%, var(--tw-bg)); box-shadow: 0 0 0 6px color-mix(in srgb, var(--tw-accent) 18%, transparent); }
.tw-flow.tw-some .tw-node:not(.tw-on) { opacity: .4 !important; }
.tw-arrow { width: 3vw; height: 3px; background: color-mix(in srgb, var(--tw-text) 45%, transparent); position: relative; }
.tw-arrow::after { content: ''; position: absolute; right: -2px; top: -6px; border: 7.5px solid transparent; border-left: 11px solid color-mix(in srgb, var(--tw-text) 45%, transparent); border-right: 0; }
.tw-steps { display: flex; align-items: flex-start; width: 100%; max-width: 1400px; }
.tw-step-i { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 1.4vh; position: relative; font: 600 min(1.7vw, 2.9vh)/1.25 var(--tw-font); color: var(--tw-muted); text-align: center; }
.tw-step-i::before { content: ''; position: absolute; top: 2.9vh; left: -50%; width: 100%; height: 4px; background: color-mix(in srgb, var(--tw-text) 18%, transparent); z-index: -1; }
.tw-step-i:first-child::before { display: none; }
.tw-step-i.tw-done::before, .tw-step-i.tw-now::before { background: var(--tw-accent); }
.tw-dot { width: 5.8vh; height: 5.8vh; border-radius: 50%; display: grid; place-items: center; font: 800 min(1.6vw, 2.7vh)/1 var(--tw-font);
  border: 3px solid color-mix(in srgb, var(--tw-text) 30%, transparent); background: var(--tw-bg); color: var(--tw-text); }
.tw-done .tw-dot { background: var(--tw-accent); border-color: var(--tw-accent); color: var(--tw-bg); }
.tw-now .tw-dot { border-color: var(--tw-accent); box-shadow: 0 0 0 0 var(--tw-accent); animation: tw-ping 1.6s ease-out infinite; animation-delay: 1.5s; }
.tw-now { color: var(--tw-text); }
@keyframes tw-ping { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--tw-accent) 70%, transparent); } to { box-shadow: 0 0 0 2.2vh transparent; } }
.tw-count { font: 800 min(9vw, 15vh)/1 var(--tw-font); color: var(--tw-accent); font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
.tw-clock { position: absolute; width: 0; height: 0; overflow: hidden; animation: tw-clock var(--ms) linear .25s both; }
@keyframes tw-clock { from { opacity: 0; } to { opacity: 0; } }
.tw-count-label { font: 600 min(2vw, 3.4vh)/1.3 var(--tw-font); color: var(--tw-muted); }
.tw-compare { display: grid; grid-template-columns: 1fr 1fr; gap: 3vw; width: 100%; max-width: 1400px; text-align: left; }
.tw-side { padding: 3vh 2.2vw; border-radius: 20px; background: color-mix(in srgb, var(--tw-bg) 72%, transparent); border: 2px solid color-mix(in srgb, var(--tw-text) 16%, transparent); }
.tw-side.tw-after { border-color: var(--tw-accent); }
.tw-side h2 { margin: 0 0 2vh; font: 800 min(2.8vw, 4.6vh)/1.2 var(--tw-font); color: var(--tw-text); }
.tw-side.tw-after h2 { color: var(--tw-accent); }
.tw-side li { font: 500 min(2vw, 3.4vh)/1.5 var(--tw-font); color: var(--tw-text); margin: .6vh 0; list-style: none; }
.tw-side li::before { content: '✕'; color: var(--tw-muted); margin-right: .7em; }
.tw-side.tw-after li::before { content: '✓'; color: var(--tw-accent); }
.tw-side ul { margin: 0; padding: 0; }
.tw-stats { display: flex; gap: 2.4vw; flex-wrap: wrap; justify-content: center; }
.tw-stat { min-width: 14vw; padding: 3vh 2vw; border-radius: 20px; background: color-mix(in srgb, var(--tw-bg) 72%, transparent);
  border: 2px solid color-mix(in srgb, var(--tw-accent) 40%, transparent); display: flex; flex-direction: column; gap: 1vh; }
.tw-stat b { font: 800 min(5.4vw, 9vh)/1 var(--tw-font); color: var(--tw-accent); }
.tw-stat span { font: 600 min(1.9vw, 3.2vh)/1.3 var(--tw-font); color: var(--tw-muted); }
`

const BODY = {
  flow: s => {
    const on = new Set(s.highlight ?? [])
    const parts = []
    s.nodes.forEach((n, i) => {
      if (i) parts.push(`<div class="tw-arrow tw-in" style="--i:${i * 2 - 0.5}"></div>`)
      parts.push(`<div class="tw-node tw-in${on.has(n) ? ' tw-on' : ''}" style="--i:${i * 2}">${esc(n)}</div>`)
    })
    return `<div class="tw-flow${on.size ? ' tw-some' : ''}">${parts.join('')}</div>`
  },
  steps: s => {
    const now = s.current ?? 0
    return `<div class="tw-steps">${s.items.map((item, i) => {
      const state = i + 1 < now ? ' tw-done' : i + 1 === now ? ' tw-now' : ''
      return `<div class="tw-step-i tw-in${state}" style="--i:${i * 0.6}"><span class="tw-dot">${i + 1 < now ? '✓' : i + 1}</span>${esc(item)}</div>`
    }).join('')}</div>`
  },
  counter: s => `<div class="tw-count tw-in" style="--i:0" data-tw-from="${Number(s.from ?? 0)}" data-tw-to="${Number(s.to)}" data-tw-format="${esc(s.format ?? 'number')}"` +
    ` data-tw-currency="${esc(s.currency ?? 'USD')}"><span class="tw-n">${esc(s.from ?? 0)}</span><span class="tw-clock" style="--ms:${COUNT_MS}ms"></span></div>${s.label ? `<div class="tw-count-label tw-in" style="--i:1">${esc(s.label)}</div>` : ''}`,
  compare: s => {
    const side = (x, cls, i) => `<div class="tw-side ${cls} tw-in" style="--i:${i}">${x.title ? `<h2>${esc(x.title)}</h2>` : ''}<ul>${x.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`
    return `<div class="tw-compare">${side(s.before, 'tw-before', 0)}${side(s.after, 'tw-after', 1.5)}</div>`
  },
  stats: s => `<div class="tw-stats">${s.stats.map((x, i) => `<div class="tw-stat tw-in" style="--i:${i}"><b>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join('')}</div>`,
}

/**
 * The scene as HTML for #tw-title.
 * @param {Record<string, any>} scene @param {{ background?: string, logo?: string | null }} [look]
 */
export const sceneHtml = (scene, { background = 'gradient', logo = null } = {}) =>
  `<div id="tw-title" class="tw-scene tw-bg-${esc(background)}"><style>${CSS}</style><div class="tw-bg"></div>` +
  (logo ? `<img src="${esc(logo)}" alt="">` : '') +
  (scene.title ? `<h1>${esc(scene.title)}</h1>` : '') +
  (scene.subtitle ? `<p>${esc(scene.subtitle)}</p>` : '') +
  BODY[scene.kind](scene) +
  '</div>'

/** How long the scene takes to draw itself, in ms: it holds at least this long */
export const sceneLength = scene => {
  const n = { flow: (scene.nodes?.length ?? 1) * 2, steps: (scene.items?.length ?? 1) * 0.6, counter: 1, compare: 2, stats: scene.stats?.length ?? 1 }[scene.kind] ?? 1
  return Math.round(250 + n * 350 + 600 + (scene.kind === 'counter' ? COUNT_MS : 0))
}

const COUNT_MS = 1800

/**
 * What CSS cannot do: the counter's number, written the way the language writes numbers. It follows a CSS
 * animation (.tw-clock), so a slide drawn frame by frame with its animations paused counts exactly like a live
 * page: `window.__twCount()` writes the number of the animation's present moment. `live`: it also runs on its own.
 * @param {import('playwright').Page} page @param {string | undefined} language @param {{ live?: boolean }} [options]
 */
export const startScene = (page, language, { live = true } = {}) =>
  page.evaluate(([lang, isLive]) => {
    const counters = [...document.querySelectorAll('#tw-title [data-tw-to]')].map(el => {
      const from = Number(el.getAttribute('data-tw-from'))
      const to = Number(el.getAttribute('data-tw-to'))
      const format = el.getAttribute('data-tw-format')
      const whole = Number.isInteger(from) && Number.isInteger(to)
      const options = format === 'currency'
        ? { style: 'currency', currency: el.getAttribute('data-tw-currency') ?? 'USD', maximumFractionDigits: whole ? 0 : 2 }
        : format === 'percent' ? { style: 'percent', maximumFractionDigits: 1 } : { maximumFractionDigits: whole ? 0 : 2 }
      let nf
      try {
        nf = new Intl.NumberFormat(lang || undefined, /** @type {Intl.NumberFormatOptions} */ (options))
      } catch {
        nf = new Intl.NumberFormat()
      }
      const text = /** @type {HTMLElement} */ (el.querySelector('.tw-n'))
      const clock = el.querySelector('.tw-clock')?.getAnimations()[0]
      return () => {
        const t = Number(clock?.effect?.getComputedTiming().progress ?? 1)
        const x = from + (to - from) * (1 - (1 - t) ** 3)
        text.textContent = nf.format((format === 'percent' ? 0.01 : 1) * (whole ? Math.round(x) : x))
        return t >= 1
      }
    })
    window.__twCount = () => counters.map(c => c()).every(Boolean)
    window.__twCount()
    if (!isLive) return
    const tick = () => {
      if (!window.__twCount() && document.getElementById('tw-title')) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, /** @type {[string, boolean]} */ ([language ?? '', live]))
