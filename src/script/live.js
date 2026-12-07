// What a script does with live data: values read off the page while it is filmed (`capture`), the data an app
// needs before it is filmed and gets back after (`before`, `after`), the services it calls answered by the script
// (`mocks`), and what the review looks for in the finished video (`review`).
import { z } from 'zod'
import { MASK_KINDS } from './mask-rule.js'

const name = z.string().regex(/^\w+$/).max(60)
const ms = z.number().int().min(0).max(600_000)
const json = z.unknown()

/**
 * The `capture` step; `target` is the schema's, passed in to avoid a cycle.
 * @param {z.ZodTypeAny} target
 */
export const captureStep = target =>
  z.object({
    as: name.describe('The variable it goes into: {{name}} in any later step'),
    target: target.optional().describe('The element to read: its text, or the value of a field'),
    attribute: z.string().regex(/^[\w:-]+$/).max(60).optional().describe('Read this attribute instead of the text (href, src, data-id…)'),
    url: z.boolean().optional().describe('Read the address of the page instead of an element'),
    pattern: z.string().min(1).max(500).optional().describe('Keep only what this regular expression matches (its first group, when it has one)'),
  }).strict()
    .refine(c => c.target || c.url, 'capture needs target or url')
    .describe('Read a value off the page (a link, a request number, an id) into a variable for later steps. Off camera, nothing is filmed')

// An HTTP call made before or after the video: an app's own reset or seed endpoint
const httpCall = z.object({
  url: z.string().min(1),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).optional(),
  headers: z.record(z.string(), z.string()).optional(),
  body: json.optional().describe('Sent as JSON (a string is sent as it is)'),
  as: name.optional().describe('The whole JSON answer goes into this variable'),
  pick: z.record(name, z.string().regex(/^[\w.]+$/)).optional().describe('Variables from parts of the answer: { requestId: data.id }'),
  timeout: ms.optional(),
}).strict()

// A JavaScript module next to the script (never from the API): its default export gets the variables and returns more
const moduleCall = z.object({
  file: z.string().min(1).describe('A .js or .mjs file next to the script; its default export gets { vars } and may return an object of variables'),
}).strict()

export const fixture = z.union([
  z.object({ http: httpCall }).strict(),
  z.object({ module: moduleCall }).strict(),
])

export const fixtures = {
  before: z.array(fixture).max(50).optional()
    .describe('Off camera, before the browser opens: HTTP calls or modules that prepare the data the video needs (a fresh order, a reset). What they return becomes {{variables}}'),
  after: z.array(fixture).max(50).optional()
    .describe('Off camera, always at the end (even when the render fails): put the data back the way it was, so the video can be made again'),
}

// One answer of a mock: what the app gets
const answer = {
  status: z.number().int().min(100).max(599).optional(),
  json: json.optional(),
  body: z.string().max(1_000_000).optional(),
  contentType: z.string().max(200).optional(),
  headers: z.record(z.string(), z.string()).optional(),
  delay: ms.optional().describe('Wait this long before answering'),
}

export const mock = z.object({
  url: z.string().min(1).describe('The address it answers: a glob like **/api/status* or a full URL'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).optional(),
  ...answer,
  sequence: z.array(z.object({ after: ms.optional().describe('From this long after the first call'), ...answer }).strict()).min(1).max(50).optional()
    .describe('Answers that change: each call gets the next one (the last one repeats), or the one whose `after` has passed'),
}).strict()

export const review = z.object({
  forbid: z.array(z.string().min(1).max(200)).max(200).optional()
    .describe('Words that must never be seen or heard (an old product name, a competitor): any one in a caption, the narration or the page is a finding'),
  personal: z.array(z.enum(MASK_KINDS.filter(k => k !== 'date'))).optional()
    .describe('Personal data to look for on screen and report when it is not masked (default [email]): email, phone, id'),
}).strict().describe('What the review of the video looks for, beyond what it always checks')
