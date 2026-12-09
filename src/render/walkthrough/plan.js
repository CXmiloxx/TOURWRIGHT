// What a walkthrough render will be, decided before the browser opens: the size and shape of the video, the
// device, the voice, how it is captured, how big the page is drawn. Every mistake the script or the command can
// make here fails now, not halfway through the recording.
import { qualityOf } from '#video/quality.js'
import { log, UserError } from '#core/util.js'
import { autoVoice, parseVoice } from '#voice/index.js'
import { pickCapture } from '#render/browser/capture.js'
import { resolveTheme } from '#render/page/theme.js'
import { FRAMES } from '#render/page/frame.js'

// `device` in a script: the browser of Playwright's list it borrows (user agent, touch, mobile, its width), whether
// it is a phone or a tablet (the shape of its video) and its system (the bars drawn around it with frame: device)
export const DEVICES = {
  iphone: { playwright: 'iPhone 15', kind: 'phone', os: 'ios' },
  'iphone-se': { playwright: 'iPhone SE', kind: 'phone', os: 'ios', home: true },
  'iphone-pro-max': { playwright: 'iPhone 16 Pro Max', kind: 'phone', os: 'ios' },
  android: { playwright: 'Pixel 7', kind: 'phone', os: 'android' },
  galaxy: { playwright: 'Galaxy S24', kind: 'phone', os: 'android' },
  ipad: { playwright: 'iPad (gen 7)', kind: 'tablet', os: 'ios' },
  'ipad-pro': { playwright: 'iPad Pro 11', kind: 'tablet', os: 'ios' },
  'android-tablet': { playwright: 'Galaxy Tab S9', kind: 'tablet', os: 'android' },
}

// The video a device gets when nothing else chooses one: a phone's 9:16, a tablet's 3:4, turned when held on its side
const DEVICE_VIDEO = {
  phone: { quality: 'vertical', turned: 'fullhd' },
  tablet: { quality: 'vertical', size: { width: 1080, height: 1440 }, turned: 'fullhd', turnedSize: { width: 1440, height: 1080 } },
}

/**
 * A device by name, held one way or the other: what Playwright calls it, and the video it gets by default
 * @param {string} name @param {string} [orientation]
 */
export const deviceOf = (name, orientation = 'portrait') => {
  const entry = DEVICES[name]
  if (!entry) throw new UserError(`device "${name}" does not exist: use ${Object.keys(DEVICES).join(', ')}`)
  if (orientation !== 'portrait' && orientation !== 'landscape') throw new UserError(`orientation "${orientation}" does not exist: use portrait or landscape`)
  const landscape = orientation === 'landscape'
  const video = DEVICE_VIDEO[entry.kind]
  return {
    name,
    ...entry,
    landscape,
    playwright: landscape ? `${entry.playwright} landscape` : entry.playwright,
    quality: landscape ? video.turned : video.quality,
    size: landscape ? video.turnedSize : video.size,
  }
}

const even = n => Math.round(n / 2) * 2

/** The language a voice speaks, from its id (es_MX-claude-high, es-CO-GonzaloNeural) */
export const voiceLanguage = spec => /(?:^|[:_-])(es|en|pt|fr|de|it)[_-]/i.exec(spec)?.[1]?.toLowerCase()

/**
 * @param {import('#script/load.js').Loaded & { kind: 'browser' }} loaded
 * @param {Record<string, any>} script  the script with its secrets in place
 * @param {Record<string, any>} opts    the options of render()
 * @param {Record<string, any>} config
 */
export const planWalkthrough = async (loaded, script, opts, config) => {
  const { dir, sandboxed } = loaded
  // The command, then the script, then the person's own default (tourwright config set quality …)
  // A device films the app as that phone or tablet shows it: its width in CSS pixels, its browser (user agent,
  // touch, mobile layout) and, unless a size is chosen, a video in its own shape. With frame: device the device is
  // drawn around the app: the video (canvas) is the size chosen, fullhd by default, and the recording is the
  // device's screen, in its own shape, sharp enough to fill it
  const deviceName = opts.device ?? script.device
  const device = deviceName ? deviceOf(deviceName, opts.orientation ?? script.orientation) : null
  if (!device && (opts.orientation ?? script.orientation)) log.warn('orientation works with a device (`device: iphone`): it is left out')
  const theme = resolveTheme(script.theme, config.theme, dir, { sandboxed })
  if (opts.frame) {
    if (!FRAMES.includes(opts.frame)) throw new UserError(`frame "${opts.frame}" does not exist: use ${FRAMES.join(', ')}`)
    theme.frame = opts.frame
  }
  const framed = theme.frame === 'device'
  if (framed && !device) throw new UserError('theme.frame: device draws the phone or tablet of `device`: add one (device: iphone)')
  const browserOf = device ? (await import('playwright')).devices[device.playwright] : null
  const named = opts.quality ?? script.quality
  const qualityName = named ?? (framed ? 'fullhd' : device ? device.quality : config.render.quality)
  const quality = qualityOf(qualityName)
  const sized = (/** @type {'width' | 'height'} */ side) => opts[side] ?? script[side] ?? (device && !named && !framed ? device.size?.[side] : undefined) ?? quality[side]
  const canvas = framed ? { width: sized('width'), height: sized('height') } : null
  const screenScale = framed ? (script.scale ?? Math.min(4, Math.max(1, 1080 / Math.min(browserOf.viewport.width, browserOf.viewport.height)))) : null
  const width = framed ? even(browserOf.viewport.width * screenScale) : sized('width')
  const height = framed ? even(browserOf.viewport.height * screenScale) : sized('height')
  const fps = script.fps ?? config.render.fps
  // A safe dry run finds every element without pressing, typing or choosing anything: nothing real happens in the app
  const safe = Boolean(opts.safe)
  const dryRun = Boolean(opts.dryRun) || safe
  // Only declarative steps can be held back: a JavaScript script uses the page itself, and the steps before a
  // --step preview run for real
  if (safe && loaded.run) throw new UserError('--safe works with YAML and JSON scripts: a JavaScript script uses the page directly')
  if (safe && opts.steps) throw new UserError('--safe and --step together: the steps before the preview would run for real; use --safe alone')
  // Nobody chose one: the most natural voice this machine has for the script's language
  const voiceSpec = opts.voice ?? script.voice ?? (dryRun ? config.tts.defaultVoice : await autoVoice(script.language, config))
  const voice = dryRun || voiceSpec === 'none' ? null : voiceSpec
  // How big the page is drawn: a vertical video is filmed the way a phone shows the app, half as wide in CSS pixels at
  // twice the density, so the app uses its own mobile layout, filling the screen, big and sharp; `scale` chooses
  // another size. The frames still come out at width x height. The virtual display of capture "screen" draws at
  // 1x: `auto` films any other density as a screencast.
  const wanted = screenScale ?? script.scale ?? (browserOf ? Math.min(4, Math.max(1, width / browserOf.viewport.width)) : height > width ? 2 : 1)
  const mode = dryRun ? 'dry' : pickCapture(opts.capture ?? config.render.capture, config, { portrait: wanted !== 1 || Boolean(device) })
  if (mode === 'screen' && wanted !== 1) log.warn(`scale ${wanted}: capture "screen" draws the page at 1x; use --capture screencast for a bigger page`)
  if (mode === 'screen' && device) log.warn(`device ${device.name}: capture "screen" films a desktop browser; use --capture screencast to film it as the device`)
  const density = mode === 'screen' ? 1 : wanted
  const audio = script.audio ?? {}
  // Unknown voices fail now, not halfway through the recording
  if (!dryRun) for (const spec of [voice, ...Object.values(script.voices ?? {})]) if (spec && spec !== 'none') parseVoice(spec, config, script.voices)
  if (sandboxed && script.hosts && Object.keys(script.hosts).length) throw new UserError('`hosts` is not available for API jobs')
  if (!dryRun && !config.ffmpeg) throw new Error('ffmpeg not found (install ffmpeg or set TOURWRIGHT_FFMPEG)')
  return {
    device,
    browserOf,
    quality,
    qualityName,
    width,
    height,
    fps,
    safe,
    dryRun,
    voice,
    mode,
    density,
    pageSize: { width: Math.round(width / density), height: Math.round(height / density), scale: density },
    theme,
    /** frame: device: the size of the finished video, the device drawn in it around the recording */
    canvas,
    // No colors in the script or the settings: the site's own are read before filming (studio.js)
    brandFromSite: !['accent', 'background', 'gradient'].some(k => script.theme?.[k] || config.theme?.[k]),
    audio,
    speech: { aliases: script.voices, pause: audio.pause, pronounce: script.pronounce, language: script.language },
    locale: script.language === 'en' ? 'en-US' : script.language ?? 'es-CO',
    title: script.title ?? loaded.name,
    language: script.language ?? (voice ? voiceLanguage(voice) : undefined),
  }
}

/** @typedef {Awaited<ReturnType<typeof planWalkthrough>>} Plan */
