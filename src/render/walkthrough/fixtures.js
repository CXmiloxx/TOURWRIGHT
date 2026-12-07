// `before` and `after`: the data a video needs, prepared off camera before the browser opens and put back at the
// end, even when the render fails. An HTTP call (an app's own reset or seed endpoint) or a module next to the
// script; what they return becomes variables for the steps ({{requestId}}), so the same video can be made again
// on fresh data instead of using up a real case every time.
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fillVars } from '#script/expand.js'
import { log, UserError } from '#core/util.js'
import { safePath } from '#render/page/theme.js'

const read = (value, path) => path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), value)

/** One HTTP call; through the sandbox's guard when the script came from the API */
const callHttp = async (http, { guard, where }) => {
  if (!/^https?:\/\//i.test(http.url)) throw new UserError(`${where}: http.url must start with http:// or https:// (got ${http.url})`)
  if (guard && !(await guard(http.url))) throw new UserError(`${where}: ${http.url} is not allowed here (TOURWRIGHT_ALLOWED_HOSTS)`, { code: 'forbidden' })
  const method = http.method ?? (http.body === undefined ? 'GET' : 'POST')
  const body = http.body === undefined ? undefined : typeof http.body === 'string' ? http.body : JSON.stringify(http.body)
  const headers = { ...(body !== undefined && typeof http.body !== 'string' ? { 'content-type': 'application/json' } : {}), ...http.headers }
  let response
  try {
    response = await fetch(http.url, { method, headers, body, redirect: guard ? 'manual' : 'follow', signal: AbortSignal.timeout(http.timeout ?? 30_000) })
  } catch (error) {
    throw new UserError(`${where}: ${method} ${http.url} failed (${error.cause?.code ?? error.message})`, { code: 'fixture_failed' })
  }
  const text = await response.text()
  if (!response.ok) throw new UserError(`${where}: ${method} ${http.url} answered ${response.status}${text ? `: ${text.slice(0, 200)}` : ''}`, { code: 'fixture_failed' })
  let data = text
  try {
    data = text ? JSON.parse(text) : null
  } catch {}
  const vars = {}
  if (http.as) vars[http.as] = data
  for (const [name, path] of Object.entries(http.pick ?? {})) {
    const value = read(data, path)
    if (value === undefined) throw new UserError(`${where}: the answer of ${http.url} has no ${path} (for {{${name}}})`, { code: 'fixture_failed' })
    vars[name] = value
  }
  return vars
}

/** A module next to the script: its default export gets the variables and may return more */
const callModule = async (module, { loaded, vars, where }) => {
  if (loaded.sandboxed) throw new UserError(`${where}: modules cannot run in a script from the API (use http)`, { code: 'forbidden' })
  const file = safePath(module.file, loaded.dir, false)
  if (!['.js', '.mjs'].includes(extname(file).toLowerCase())) throw new UserError(`${where}: ${module.file} is not a .js or .mjs file`)
  const mod = await import(pathToFileURL(file).href)
  if (typeof mod.default !== 'function') throw new UserError(`${where}: ${module.file} exports no default function`)
  const out = await mod.default({ vars: { ...vars } })
  if (out !== undefined && (out === null || typeof out !== 'object' || Array.isArray(out))) throw new UserError(`${where}: ${module.file} returned something that is not an object of variables`)
  return out ?? {}
}

/**
 * Runs the fixtures of one list in order. Each one sees the variables of the ones before it.
 * @param {any[] | undefined} list @param {'before' | 'after'} which
 * @param {{ loaded: any, guard: any, vars: Record<string, unknown> }} p
 * @returns {Promise<Record<string, unknown>>} the variables, with what this list added
 */
export const runFixtures = async (list, which, { loaded, guard, vars }) => {
  const all = { ...vars }
  for (const [i, raw] of (list ?? []).entries()) {
    const where = `${which}[${i + 1}]`
    const f = fillVars(raw, all)
    const got = f.http ? await callHttp(f.http, { guard, where }) : await callModule(f.module, { loaded, vars: all, where })
    Object.assign(all, got)
    const names = Object.keys(got)
    log.info(`${where}: done${names.length ? ` ({{${names.join('}}, {{')}}})` : ''}`)
  }
  return all
}

/**
 * `after` at the end, whatever happened: a failure here is said, never hides the render's own error.
 * @param {any[] | undefined} list @param {{ loaded: any, guard: any, vars: Record<string, unknown> }} p
 */
export const cleanUp = async (list, p) => {
  if (!list?.length) return
  try {
    await runFixtures(list, 'after', p)
  } catch (error) {
    log.warn(`after: ${error.message} — the data the video used may not be back the way it was`)
  }
}
