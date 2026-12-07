// What is said and shown in words: title cards, chapters, captions with their voice, sounds.
import { plainText } from '#core/util.js'
import { durationOf, stripMarks } from '#voice/index.js'
import { sceneHtml, sceneLength, startScene } from '#render/page/scenes.js'
import { titleHtml } from '#render/page/theme.js'
import { hideTitle, setCaption, showTitle } from '#render/page/visuals.js'

/** @param {import('#render/walkthrough/stage.js').Stage} s @param {Record<string, any>} v */
export const narrationHelpers = (s, v) => {
  const { page, clock, plan, config } = s
  const { theme } = plan
  const speakNow = async (text, prosody) => {
    const n = await s.synth(text, prosody)
    if (n) clock.play(n, v.step)
  }
  // A card followed by another card stays up: the next one replaces it on the same background, so the page
  // never shows between them
  const leave = async () => {
    const next = v.next && typeof v.next === 'object' ? Object.keys(v.next)[0] : undefined
    if (next === 'title' || next === 'scene') return
    await hideTitle(page)
    await clock.wait(450)
  }
  return {
    // look: { kicker, animation, background }; the theme's titleAnimation and titleBackground are the defaults
    // With a voice the card only holds a beat after it: the viewer has just heard what it says
    title: async (text, subtitle = '', ms = undefined, speak = undefined, prosody = undefined, look = {}) => {
      ms ??= speak ? 700 : 2500
      s.heard(`${text} ${subtitle}`)
      await clock.waitVoice()
      await showTitle(page, titleHtml({ text, subtitle, kicker: look.kicker, animation: look.animation ?? theme.titleAnimation, background: look.background ?? theme.titleBackground, logo: theme.logo }))
      // `audio.transitions`: a sound as the card comes in (true = whoosh)
      if (s.transitionSound) s.effect(s.transitionSound, 0.7, 'sound')
      await page.waitForTimeout(150)
      clock.markStart()
      clock.addMark(text)
      if (speak) {
        await speakNow(speak, prosody)
        await clock.waitVoice()
      }
      await clock.wait(ms)
      await leave()
    },
    // An animated scene: it draws itself while the voice explains it, then holds a beat (`ms`)
    scene: async (scene, prosody = {}) => {
      const { say, ms = 1200 } = scene
      s.heard([scene.title, scene.subtitle, say].filter(Boolean).join(' '))
      await clock.waitVoice()
      await showTitle(page, sceneHtml(scene, { background: scene.background ?? theme.titleBackground, logo: theme.logo }))
      await startScene(page, s.script.language)
      clock.markStart()
      if (s.transitionSound) s.effect(s.transitionSound, 0.7, 'sound')
      const drawn = clock.now() + sceneLength(scene) / 1000
      if (say) await speakNow(say, prosody)
      await clock.waitVoice()
      await clock.wait(Math.max(0, (drawn - clock.now()) * 1000) + ms)
      await leave()
    },
    // A chapter of the video starting here, with nothing on screen
    chapter: async name => {
      clock.markStart()
      clock.addMark(name)
    },
    say: async (html, options = {}) => {
      const { speak, ms = 0, silent = false, ...prosody } = typeof options === 'number' ? { ms: options } : options
      await clock.waitVoice()
      // Text and voice start together: the voice is synthesized before the caption shows (instant when
      // cached). The time it takes is cut from the video: the screen is still meanwhile.
      const narration = html && !silent ? await s.synth(speak ?? plainText(html), prosody) : null
      if (html) html = stripMarks(html)
      if (html) s.heard(plainText(html))
      await setCaption(page, html)
      clock.closeCaption()
      clock.markStart()
      if (html) clock.addCaption(plainText(html))
      if (narration) clock.play(narration, v.step)
      if (ms) await clock.wait(ms)
    },
    sound: async ({ file, volume = 1, wait: hold = false }) => {
      if (s.dryRun) return
      const path = await s.soundFile(file)
      s.effect(path, volume, 'sound')
      if (hold) await clock.wait((await durationOf(path, config)) * 1000)
    },
  }
}
