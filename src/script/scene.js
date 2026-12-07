// `scene`: an animated explainer drawn from data, between the screens of a walkthrough or as a slide. A flow of
// boxes, a line of steps, a number that counts up, a before and after, a few figures. render/page/scenes.js draws them.
import { z } from 'zod'

export const SCENE_KINDS = /** @type {const} */ (['flow', 'steps', 'counter', 'compare', 'stats'])

const label = z.string().min(1).max(80)
const side = z.object({ title: z.string().max(80).optional(), items: z.array(z.string().min(1).max(160)).min(1).max(8) }).strict()

const need = {
  flow: s => s.nodes?.length >= 2 || 'a flow scene needs at least 2 nodes',
  steps: s => s.items?.length >= 2 || 'a steps scene needs at least 2 items',
  counter: s => typeof s.to === 'number' || 'a counter scene needs to',
  compare: s => Boolean(s.before && s.after) || 'a compare scene needs before and after',
  stats: s => s.stats?.length >= 1 || 'a stats scene needs stats',
}

/** The scene's own fields; `extra` adds what the place it is used in needs (narration, timing) */
export const sceneSchema = (extra = {}) =>
  z.object({
    kind: z.enum(SCENE_KINDS).describe('flow (boxes joined by arrows), steps (a line of steps), counter (a number counting up), compare (before and after), stats (figures)'),
    title: z.string().max(120).optional(),
    subtitle: z.string().max(200).optional(),
    nodes: z.array(label).max(8).optional().describe('flow: the boxes, in order'),
    highlight: z.array(label).max(8).optional().describe('flow: the boxes to light up; the others stay dim'),
    items: z.array(label).max(12).optional().describe('steps: the steps, in order'),
    current: z.number().int().min(1).max(12).optional().describe('steps: the step the viewer is at (the ones before are done)'),
    from: z.number().optional().describe('counter: where it starts (default 0)'),
    to: z.number().optional().describe('counter: where it ends'),
    format: z.enum(['number', 'currency', 'percent']).optional().describe('counter: how the number is written (in the script language)'),
    currency: z.string().regex(/^[A-Z]{3}$/).optional().describe('counter: the currency of format currency, like USD, EUR, COP'),
    label: z.string().max(120).optional().describe('counter: the text under the number'),
    before: side.optional().describe('compare: the left side'),
    after: side.optional().describe('compare: the right side'),
    stats: z.array(z.object({ value: z.union([z.string().max(30), z.number()]), label: label }).strict()).max(6).optional()
      .describe('stats: the figures, like { value: "3 min", label: "to sign up" }'),
    ...extra,
  }).strict().superRefine((s, ctx) => {
    const ok = need[s.kind](s)
    if (ok !== true) ctx.addIssue({ code: 'custom', message: ok })
  })
