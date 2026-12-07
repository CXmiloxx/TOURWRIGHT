import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromData } from '#script/load.js'
import { sceneHtml, sceneLength } from '#render/page/scenes.js'
import { tourSlides } from '#render/guide/interactive.js'
import { createClock } from '#render/walkthrough/clock.js'
import { normalizeCuts, toOutput } from '#video/timeline.js'

test('a scene is checked by its kind, in a walkthrough and on a slide', () => {
  assert.throws(() => fromData({ steps: [{ scene: { kind: 'flow', nodes: ['only one'] } }] }), /at least 2 nodes/)
  assert.throws(() => fromData({ steps: [{ scene: { kind: 'compare', before: { items: ['a'] } } }] }), /needs before and after/)
  assert.throws(() => fromData({ steps: [{ scene: { kind: 'counter' } }] }), /needs to/)
  const ok = fromData({ steps: [{ scene: { kind: 'counter', to: 2800000, format: 'currency', currency: 'COP', say: 'Capital' } }] })
  assert.equal(/** @type {any} */ (ok.script).steps[0].scene.to, 2800000)
  const slides = fromData({ type: 'slides', slides: [{ scene: { kind: 'stats', stats: [{ value: '3 min', label: 'to sign up' }] } }] })
  assert.equal(slides.kind, 'slides')
})

test('a scene is drawn from data, escaped, with the boxes it lights up', () => {
  const html = sceneHtml({ kind: 'flow', title: 'A <b>flow</b>', nodes: ['One', 'Two', '<x>'], highlight: ['Two'] })
  assert.match(html, /^<div id="tw-title" class="tw-scene/)
  assert.match(html, /A &lt;b&gt;flow&lt;\/b&gt;/)
  assert.match(html, /tw-node tw-in tw-on" style="--i:2">Two</)
  assert.doesNotMatch(html, /<x>/)
  const steps = sceneHtml({ kind: 'steps', items: ['a', 'b', 'c'], current: 2 })
  assert.match(steps, /tw-step-i tw-in tw-done[^>]*><span class="tw-dot">✓<\/span>a/)
  assert.match(steps, /tw-now/)
  assert.ok(sceneLength({ kind: 'counter', to: 5 }) > sceneLength({ kind: 'stats', stats: [{ value: 1, label: 'x' }] }))
})

test('a stretch sped up keeps one frame of every `speed` and drops its sounds', () => {
  const clock = createClock(/** @type {any} */ ({}), { dryRun: true, startedAt: Date.now() })
  clock.effects.push({ at: 1.5, file: 'click', volume: 1, kind: 'click' }, { at: 5, file: 'ding', volume: 1, kind: 'sound' })
  clock.speedUp(1, 4, 3, 30)
  const cuts = normalizeCuts(clock.cuts)
  const kept = 3 - cuts.reduce((sum, [a, b]) => sum + (b - a), 0)
  assert.ok(Math.abs(kept - 1) < 0.05, `3 s at 3× last about 1 s (got ${kept})`)
  assert.ok(Math.abs(toOutput(4, cuts) - 2) < 0.05)
  assert.deepEqual(clock.effects.map(e => e.file), ['ding'])
})

test('the interactive tour: sections become chapters, paragraphs go with the next picture, boxes become percentages', () => {
  const image = Buffer.from('x')
  const slides = tourSlides([
    { kind: 'section', text: 'Log in' },
    { kind: 'text', text: 'First, your user.' },
    { kind: 'step', text: 'Type in "User".', image, plain: image, box: { x: 100, y: 50, width: 200, height: 40 }, size: { width: 1000, height: 500 }, action: 'type', detail: 'For example: "ana".' },
    { kind: 'step', text: 'Press Enter.', image, action: 'press' },
    { kind: 'text', text: 'That is all.' },
  ])
  assert.equal(slides.length, 2)
  assert.deepEqual({ ...slides[0], image: undefined }, { chapter: 'Log in', intro: 'First, your user.', text: 'Type in "User".', detail: 'For example: "ana".', image: undefined, box: { x: 10, y: 10, w: 20, h: 8 }, click: true })
  assert.equal(slides[1].click, false)
  assert.equal(slides[1].outro, 'That is all.')
  assert.match(slides[0].image, /^data:image\/jpeg;base64,/)
})
