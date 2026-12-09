import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { devices } from 'playwright'
import { loadConfig } from '#core/config.js'
import { deviceLayout } from '#render/page/device-frame.js'
import { DEVICES, deviceOf, planWalkthrough } from '#render/walkthrough/plan.js'

/** @type {any} a loaded browser script: only its folder and sandbox matter here */
const loaded = { dir: tmpdir(), sandboxed: false, name: 'demo' }
const plan = (script, opts = {}) => planWalkthrough(loaded, { steps: [{ goto: '/' }], voice: 'none', ...script }, { dryRun: true, ...opts }, loadConfig())

test('a device held either way: its browser, and a video in its shape', () => {
  assert.deepEqual([deviceOf('iphone').playwright, deviceOf('iphone', 'landscape').playwright], ['iPhone 15', 'iPhone 15 landscape'])
  assert.equal(deviceOf('galaxy').quality, 'vertical')
  assert.equal(deviceOf('galaxy', 'landscape').quality, 'fullhd')
  assert.deepEqual(deviceOf('ipad', 'landscape').size, { width: 1440, height: 1080 })
  assert.throws(() => deviceOf('nokia'), /device "nokia" does not exist/)
  assert.throws(() => deviceOf('iphone', 'sideways'), /orientation "sideways"/)
})

test('a device films its own layout: the command overrides the script', async () => {
  const p = await plan({ device: 'iphone' })
  assert.deepEqual([p.width, p.height, p.pageSize.width, p.canvas], [1080, 1920, 393, null])
  const turned = await plan({ device: 'iphone' }, { device: 'galaxy', orientation: 'landscape' })
  assert.equal(turned.device.name, 'galaxy')
  assert.deepEqual([turned.width, turned.height, turned.pageSize.width], [1920, 1080, 780])
})

test('frame: device films the screen in its own shape and delivers the size asked for', async () => {
  const p = await plan({ device: 'iphone', theme: { frame: 'device' } })
  assert.deepEqual(p.canvas, { width: 1920, height: 1080 })
  assert.equal(p.qualityName, 'fullhd')
  const { width, height } = devices['iPhone 15'].viewport
  for (const n of [p.width, p.height]) assert.equal(n % 2, 0)
  assert.ok(Math.abs(p.width / p.height - width / height) < 0.005, 'the screen keeps the device shape')
  assert.equal(p.pageSize.width, width)
  const tall = await plan({ device: 'android', quality: 'vertical' }, { frame: 'device' })
  assert.deepEqual(tall.canvas, { width: 1080, height: 1920 })
  await assert.rejects(plan({ theme: { frame: 'device' } }), /add one \(device: iphone\)/)
  await assert.rejects(plan({ device: 'iphone' }, { frame: 'polaroid' }), /frame "polaroid" does not exist/)
})

test('the device fits the video, its screen on even pixels inside its body', () => {
  for (const name of Object.keys(DEVICES)) {
    for (const orientation of ['portrait', 'landscape']) {
      const d = deviceOf(name, orientation)
      for (const canvas of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }, { width: 1080, height: 1080 }]) {
        const l = deviceLayout(canvas, devices[d.playwright].viewport, d)
        const what = `${name} ${orientation} ${canvas.width}x${canvas.height}`
        for (const n of [l.screen.x, l.screen.y, l.screen.width, l.screen.height]) assert.equal(n % 2, 0, what)
        assert.ok(l.body.x >= 0 && l.body.y >= 0 && l.body.x + l.body.width <= canvas.width && l.body.y + l.body.height <= canvas.height, what)
        assert.ok(l.screen.x >= l.body.x && l.screen.y >= l.body.y, what)
        assert.ok(l.screen.x + l.screen.width <= l.body.x + l.body.width + 1 && l.screen.y + l.screen.height <= l.body.y + l.body.height + 1, what)
      }
    }
  }
})
