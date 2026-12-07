// Several renders on one machine: browser slots, subtitles that never overwrite each other, a recording that
// stutters because the machine was busy, and an ffmpeg that cannot make an .mp4.
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { slotsOf } from '#core/config.js'
import { acquireLock } from '#core/lock.js'
import { frameStats } from '#render/browser/capture.js'
import { stutterOf } from '#render/walkthrough/index.js'
import { captionsBase } from '#video/compose.js'
import { missingEncoders, requireEncoders } from '#video/ffmpeg.js'

test('slots: that many browsers at once, the next one waits for a free slot', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-slots-'))
  try {
    const file = join(dir, 'browsers.lock')
    const a = await acquireLock(file, 2)
    const b = await acquireLock(file, 2)
    let third = false
    const c = acquireLock(file, 2).then(release => {
      third = true
      return release
    })
    await new Promise(r => setTimeout(r, 400))
    assert.equal(third, false)
    b()
    const release = await c
    assert.equal(third, true)
    a()
    release()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('slots are a whole number or auto (one per two cores)', () => {
  assert.equal(slotsOf(undefined), 1)
  assert.equal(slotsOf('auto', 8), 4)
  assert.equal(slotsOf('auto', 1), 1)
  assert.equal(slotsOf('3'), 3)
  assert.throws(() => slotsOf('0'), /from 1 to 64/)
  assert.throws(() => slotsOf('two'), /or auto/)
})

test('subtitles: captions in a video\'s own folder, captions-<name> in a folder videos share', () => {
  assert.equal(captionsBase(join('/v', 'tour', 'tour'), false), join('/v', 'tour', 'captions'))
  assert.equal(captionsBase(join('/out', 'app'), true), join('/out', 'captions-app'))
  assert.equal(captionsBase(join('/out', 'slides'), true), join('/out', 'captions-slides'))
})

test('a recording with repeated frames is reported; a few are not', () => {
  const stats = frameStats('frame= 100 fps=30\rframe= 3000 fps= 30 q=-1.0 size= 1kB time=00:01:40.00 bitrate=1k dup=180 drop=6 speed=1x\n')
  assert.deepEqual(stats, { frames: 3000, dup: 180, drop: 6 })
  assert.match(stutterOf(stats, 30)?.message ?? '', /186 of 3000 frames \(6\.2 %\).*--slots/)
  assert.equal(stutterOf({ frames: 3000, dup: 20, drop: 0 }, 30), null)
  assert.equal(stutterOf({ frames: 300, dup: 2, drop: 0 }, 30), null)
  assert.equal(stutterOf(undefined, 30), null)
})

test('an ffmpeg without libx264 (like Playwright\'s) is refused before the render, with the fix', { skip: process.platform === 'win32' && 'a shell script stands in for ffmpeg' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-ffmpeg-'))
  try {
    const fake = join(dir, 'ffmpeg')
    writeFileSync(fake, '#!/bin/sh\nprintf "Encoders:\\n ------\\n V....D libvpx               libvpx VP8\\n A....D aac                  AAC\\n"\n')
    chmodSync(fake, 0o755)
    const config = { ffmpeg: fake }
    assert.deepEqual(missingEncoders(config, ['libx264', 'aac']), ['libx264'])
    assert.throws(() => requireEncoders(config), { code: 'ffmpeg_incomplete', message: /only writes WebM.*tourwright install/ })
    assert.throws(() => requireEncoders({ ffmpeg: undefined }), { code: 'ffmpeg_missing' })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
