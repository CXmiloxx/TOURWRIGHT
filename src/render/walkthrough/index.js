// Browser walkthroughs: a real Chromium follows the script while it is filmed; the narration, captions,
// chapters and cuts are assembled afterwards by compose(). This module runs the stages in order; each one lives
// next to it (`tourwright guide` collects its pictures with render/guide/):
//
//   plan.js      what the video will be (size, device, voice, capture), checked before anything opens
//   studio.js    the browser, the off-camera login, the dressed page and the recording
//   clock.js     the recording's clock: captions, chapters, cuts, narration, effects
//   stage.js     what every filmed step shares: the way to an element, the cursor, the voice, the sounds
//   helpers/     the helpers `v` the steps run on (navigation, narration, pointer, camera)
//   deliver.js   the finished video, its review and, with --keep, its source
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { loadConfig } from '#core/config.js'
import { interpolate, secretsShown } from '#script/load.js'
import { hash, log, mapLimit, UserError } from '#core/util.js'
import { narrate, withProsody } from '#voice/index.js'
import { lineProsody } from '#voice/lively.js'
import { writeGuide } from '#render/guide/write.js'
import { urlResolver } from '#render/browser/launch.js'
import { createGuard } from '#render/browser/network.js'
import { watchPage } from '#render/page/review.js'
import { reportFindings } from '#video/review.js'
import { sessionPath } from '#render/browser/session.js'
import { plainHelpers } from '#render/steps/quick.js'
import { dismissing, runSteps, spokenLines } from '#render/steps/index.js'
import { markOffered } from '#render/steps/targets.js'
import { safePath, toDataUrl } from '#render/page/theme.js'
import { checkMusic } from '#voice/music.js'
import { createClock } from './clock.js'
import { fillVars } from '#script/expand.js'
import { cleanUp, runFixtures } from './fixtures.js'
import { deliver } from './deliver.js'
import { collectGuide } from '#render/guide/collect.js'
import { createHelpers } from './helpers/index.js'
import { planWalkthrough } from './plan.js'
import { createStage } from './stage.js'
import { openStudio } from './studio.js'

export { launch, urlResolver } from '#render/browser/launch.js'
export { DEVICES } from './plan.js'

/**
 * Every line the script says is made ahead, a few at once, while the browser starts and logs in: on camera each
 * one is ready, or already on its way. A line that fails here fails again where it is said, with its step.
 * @returns {() => void} stops it
 */
const warmVoices = (script, plan, opts, config) => {
  let warming = true
  const filmed = opts.steps ? script.steps.slice(opts.steps[0] - 1, opts.steps[1]) : script.steps
  mapLimit(spokenLines(filmed), config.tts.parallel, async ([text, prosody, line = text]) => {
    // A line with a value read while filming ({{captured}}) is made when it is said
    if (!warming || text.includes('{{')) return
    await narrate(text, withProsody(prosody.voice ?? plan.voice, lineProsody(line, prosody, plan.audio)), config, plan.speech).catch(e => log.debug(`voice ahead: ${e.message}`))
  })
  return () => {
    warming = false
  }
}

/** The steps of the script on the helpers: all of them, a preview of some (--step), or a JavaScript script */
const runScript = async ({ loaded, script, v, page, opts, resolveUrl, uploads }) => {
  if (loaded.run) return loaded.run({ page, context: v.context, v })
  if (!opts.steps) return runSteps(script.steps, v, page)
  // A preview of some steps: the ones before run fast and off camera (like `setup`), then these are filmed
  const [from, to] = opts.steps
  if (from > script.steps.length) throw new UserError(`--step ${from}: the script has ${script.steps.length} steps`)
  const quick = plainHelpers(page, resolveUrl, uploads, f => safePath(f, loaded.dir, loaded.sandboxed))
  await v.offCamera(() => runSteps(script.steps.slice(0, from - 1), quick, page, false))
  await runSteps(script.steps.slice(from - 1, to), v, page, true, from - 1)
}

/**
 * @param {import('#script/load.js').Loaded & { kind: 'browser' }} loaded
 * @param {Record<string, any>} opts     { out, voice, quality, capture, dryRun, safe, keep, timeout, onProgress, sessionNamespace, workDir }
 */
export const renderBrowser = async (loaded, opts, config = loadConfig()) => {
  const { name, dir, sandboxed } = loaded
  const shown = secretsShown(loaded.script.steps)
  if (shown.length) log.warn(`${shown.join(', ')}: a secret outside \`type\`/\`fill\` in \`steps\` (a narration, a caption…) can be seen or heard in the video`)
  let script = interpolate(loaded.script, { allowed: !sandboxed || config.api.allowSecrets, config })
  const progress = opts.onProgress ?? (() => {})
  const plan = await planWalkthrough(loaded, script, opts, config)
  const { dryRun, safe } = plan
  // What would fail only after the whole recording is checked now: the music, the cover's logo
  if (!opts.guide) await checkMusic(script.music, file => safePath(file, loaded.dir, loaded.sandboxed), config, { sandboxed: loaded.sandboxed })
  const docOptions = documentOptions(script.document, loaded)

  const { resolveUrl, origin } = urlResolver(script, dir, sandboxed)
  const uploads = new Map()
  const network = { hosts: script.hosts, guard: sandboxed ? createGuard(config.network) : null, uploads, origin }
  const sessionFile = script.session ? sessionPath(config, script.session, opts.sessionNamespace) : null
  // --fresh: log in again instead of reusing the saved session
  if (opts.fresh && sessionFile) rmSync(sessionFile, { force: true })

  // `before`: the data the video needs, made off camera; its variables go into the script. A safe dry run changes
  // nothing in the app, so it leaves them out (and `after` too)
  const fixtures = { loaded, guard: network.guard, vars: {} }
  if (script.before?.length && safe) log.warn('safe dry run: `before` and `after` are not run; steps that use their variables may fail')
  else if (script.before?.length) {
    progress({ stage: 'before' })
    try {
      fixtures.vars = await runFixtures(script.before, 'before', fixtures)
    } catch (error) {
      await cleanUp(script.after, fixtures)
      throw error
    }
    script = { ...fillVars({ ...script, after: undefined }, fixtures.vars), after: script.after }
  }

  const stopWarming = plan.voice && !loaded.run ? warmVoices(script, plan, opts, config) : () => {}
  /** @type {import('./studio.js').Studio | null} */
  let studio = null
  /** @type {Record<string, any>} */
  let v = {}
  try {
    studio = await openStudio({ plan, script, loaded, opts, config, network, resolveUrl, sessionFile, progress })
    // Past the time limit the browser and the recording close, and the steps waiting on them fail and stop
    const opened = studio
    opts.signal?.addEventListener('abort', () => void opened.close(), { once: true })
    const { page, context } = studio
    const blocker = await dismissing(page, script.dismiss)
    const clock = createClock(page, { dryRun, startedAt: studio.startedAt })
    progress({ stage: 'recording' })
    // What goes wrong on the page while it is filmed, for the review at the end
    const watcher = watchPage(page, () => v.step)
    const stage = await createStage({ page, context, loaded, script, plan, clock, watcher, resolveUrl, uploads, config })
    v = createHelpers(stage, { blocker, progress, total: opts.steps ? opts.steps[1] : script.steps.length })
    v.vars = { ...fixtures.vars }
    const guide = opts.guide ? collectGuide(page, v, script.language, { marks: script.document?.marks !== false, phone: plan.device?.kind === 'phone' && !plan.device.landscape, plain: Boolean(opts.interactive) }) : null

    try {
      await runScript({ loaded, script, v, page, opts, resolveUrl, uploads })
    } catch (error) {
      const shot = join(opts.failureDir ?? opts.workDir, `failure-${name}.png`)
      // A missing element: the screenshot marks what the page offers instead, with the target of each
      if (['element_not_found', 'steps_failed'].includes(error.code)) await markOffered(page)
      await page.screenshot({ path: shot }).catch(() => {})
      error.screenshot = shot
      throw error
    }
    await clock.waitVoice()
    await clock.wait(800)
    clock.closeCaption()
    await stage.lookForDates()
    await stage.lookForPrivate()
    const end = clock.now()
    // The address the device frame shows: the site the video ends on
    const host = URL.canParse(page.url()) ? new URL(page.url()).host : ''
    const source = await studio.stop()
    if (studio.recording) log.debug(`recording: ${studio.recording.frames} frames, ${studio.recording.dup} repeated, ${studio.recording.drop} lost`)
    const stutter = stutterOf(studio.recording, plan.fps)
    if (stutter) watcher.add(stutter)

    if (dryRun) {
      reportFindings(watcher.findings)
      // `collect`: the steps and their pictures, for `tourwright narrate`; else the guide's files
      if (guide && opts.guide === 'collect') return { entries: guide, title: plan.title, language: script.language }
      if (guide) return { guide: writeGuide({ title: plan.title, language: script.language, entries: guide, out: opts.out, theme: plan.theme, document: docOptions, docx: opts.docx, interactive: opts.interactive }), title: plan.title }
      if (safe && v.skipped.length) {
        log.info(`safe dry run: ${v.skipped.length} action${v.skipped.length > 1 ? 's' : ''} found but not performed${v.unchecked ? `; ${v.unchecked} step${v.unchecked > 1 ? 's' : ''} after them could not be checked` : ''}`)
      }
      return { dryRun: true, ...(safe ? { safe: true, skipped: v.skipped, unchecked: v.unchecked ?? 0 } : {}), title: plan.title,
        seconds: Number(end.toFixed(1)), chapters: clock.marks.length, captions: clock.captions.length, review: watcher.findings }
    }

    progress({ stage: 'encoding' })
    return await deliver({ source, end, clock, plan, script, loaded, browser: studio.browser, findings: watcher.findings, opts, config, host })
  } finally {
    stopWarming()
    await studio?.close()
    if (!safe) await cleanUp(script.after, { ...fixtures, vars: { ...fixtures.vars, ...v.vars } })
  }
}

/**
 * A recording the machine could not keep up with: ffmpeg repeated (or left out) frames, and the video stutters.
 * Under 1 % (or a second's worth) nobody sees it. More, and too many things ran at once.
 * @param {{ frames: number, dup: number, drop: number } | undefined} stats @param {number} fps
 */
export const stutterOf = (stats, fps) => {
  if (!stats?.frames) return null
  const lost = stats.dup + stats.drop
  if (lost <= fps || lost / stats.frames < 0.01) return null
  return { kind: /** @type {const} */ ('stutter'), message: `the recording stutters: ${lost} of ${stats.frames} frames (${(100 * lost / stats.frames).toFixed(1)} %) were repeated, lost or came too late because the machine was busy. ` +
    'Render fewer videos at once (--slots, TOURWRIGHT_BROWSER_SLOTS) or on a machine with more cores' }
}

export const sessionNamespaceFor = token => (token ? `api-${hash(token, 12)}` : 'local')

// The script's `document` options, its cover logo read like the theme's (a data URL, inside the job folder)
const documentOptions = (document, loaded) => {
  if (!document) return document
  try {
    return { ...document, coverLogo: toDataUrl(document.coverLogo, loaded.dir, { sandboxed: loaded.sandboxed }) }
  } catch (error) {
    throw new UserError(`document.coverLogo: ${error.message}`, { code: 'not_found' })
  }
}
