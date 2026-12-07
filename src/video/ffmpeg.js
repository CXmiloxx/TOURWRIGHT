// Running ffmpeg: quiet when it works, its last words when it does not, and its report when one is needed.
import { spawn, spawnSync } from 'node:child_process'
import { loadConfig } from '#core/config.js'
import { UserError } from '#core/util.js'

// The encoders each ffmpeg has, asked once per binary
const known = new Map()
/** @param {string} binary @returns {Set<string> | null} null when ffmpeg cannot be asked */
const encodersOf = binary => {
  if (!known.has(binary)) {
    const out = spawnSync(binary, ['-hide_banner', '-encoders'], { encoding: 'utf8', timeout: 15_000 })
    known.set(binary, out.status === 0 ? new Set([...out.stdout.matchAll(/^\s*[VAS][\w.]{5}\s+(\S+)/gm)].map(m => m[1])) : null)
  }
  return known.get(binary) ?? null
}

/**
 * The encoders of `wanted` this ffmpeg lacks. Some builds cannot make an .mp4 at all: the ffmpeg Playwright
 * downloads only writes WebM (VP8), and some distributions leave libx264 out.
 * @param {any} config @param {string[]} [wanted]
 */
export const missingEncoders = (config, wanted = ['libx264']) => {
  if (!config.ffmpeg) return wanted
  const have = encodersOf(config.ffmpeg)
  return have ? wanted.filter(e => !have.has(e)) : []
}

/**
 * Before a render starts, not after the browser has filmed it all: an ffmpeg that cannot make what was asked
 * for is said at once, with the fix.
 * @param {any} config @param {string[]} [wanted]
 */
export const requireEncoders = (config, wanted = ['libx264']) => {
  if (!config.ffmpeg) throw new UserError('ffmpeg not found: run `tourwright install` (a full ffmpeg for this machine), or set TOURWRIGHT_FFMPEG', { code: 'ffmpeg_missing' })
  const missing = missingEncoders(config, wanted)
  if (missing.length) {
    throw new UserError(`the ffmpeg at ${config.ffmpeg} has no ${missing.join(', ')} encoder, so it cannot make this video` +
      ' (the ffmpeg that comes with Playwright only writes WebM). Run `tourwright install` for a full ffmpeg, or point TOURWRIGHT_FFMPEG at one', { code: 'ffmpeg_incomplete' })
  }
}

export const ffmpeg = (args, config = loadConfig()) =>
  new Promise((resolve, reject) => {
    if (!config.ffmpeg) return reject(new Error('ffmpeg not found (install ffmpeg or set TOURWRIGHT_FFMPEG)'))
    const child = spawn(config.ffmpeg, ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', c => (stderr = (stderr + c).slice(-4000)))
    child.on('error', reject)
    child.on('exit', code => (code === 0 ? resolve(undefined) : reject(new Error(`ffmpeg failed (${code}): ${stderr.trim()}`))))
  })

/**
 * A color for an ffmpeg filter option: #RGB, #RRGGBB or #RRGGBBAA, or a plain color name. Anything else (text from a
 * script that could close the option and add filters of its own, like `movie=` reading a file) becomes `fallback`.
 */
export const ffmpegColor = (value, fallback = 'black') => {
  const text = String(value ?? '').trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text)?.[1]
  if (hex) return `0x${hex.length === 3 ? [...hex].map(c => c + c).join('') : hex}`
  return /^[a-z]{3,24}$/i.test(text) ? text : fallback
}

// ffmpeg's report on stderr (loudnorm's measure is printed at info level)
export const ffmpegReport = (args, config) =>
  new Promise((resolve, reject) => {
    if (!config.ffmpeg) return reject(new Error('ffmpeg not found (install ffmpeg or set TOURWRIGHT_FFMPEG)'))
    const child = spawn(config.ffmpeg, ['-hide_banner', '-nostats', ...args], { stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', c => (stderr = (stderr + c).slice(-8000)))
    child.on('error', reject)
    child.on('exit', code => (code === 0 ? resolve(stderr) : reject(new Error(`ffmpeg failed (${code}): ${stderr.trim().slice(-600)}`))))
  })
