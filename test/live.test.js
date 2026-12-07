import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { loadConfig } from '#core/config.js'
import { fillVars, lateNames } from '#script/expand.js'
import { fromData } from '#script/load.js'
import { launchChromium, findChromium } from '#render/browser/chromium.js'
import { answerFor, fulfillment, installMocks } from '#render/browser/mocks.js'
import { forbiddenIn, scanPage } from '#render/page/review.js'
import { runSteps } from '#render/steps/index.js'
import { cleanUp, runFixtures } from '#render/walkthrough/fixtures.js'

test('variables from capture and before stay as {{name}} until their step runs', () => {
  const loaded = fromData({
    vars: { site: 'https://example.com' },
    before: [{ http: { url: '{{site}}/seed', pick: { orderId: 'data.id' } } }],
    after: [{ http: { url: '{{site}}/orders/{{orderId}}', method: 'DELETE' } }],
    steps: [
      { goto: '{{site}}/orders/{{orderId}}' },
      { capture: { as: 'link', target: '#link', attribute: 'href' } },
      { goto: '{{link}}' },
    ],
  })
  const s = /** @type {any} */ (loaded.script)
  assert.equal(s.steps[0].goto, 'https://example.com/orders/{{orderId}}')
  assert.equal(s.steps[2].goto, '{{link}}')
  assert.equal(s.after[0].http.url, 'https://example.com/orders/{{orderId}}')
  // A name nobody gives a value to is still an error
  assert.throws(() => fromData({ steps: [{ goto: '{{nope}}' }] }), /nope.*not defined/)
})

test('fillVars puts in only the variables it knows, keeping types for a whole value', () => {
  assert.deepEqual(fillVars({ goto: '/o/{{id}}', n: '{{n}}', other: '{{x}}' }, { id: 7, n: 3 }), { goto: '/o/7', n: 3, other: '{{x}}' })
  assert.equal(fillVars('{{user.name}}!', { user: { name: 'Ana' } }), 'Ana!')
  assert.deepEqual([...(/** @type {Set<string>} */ (lateNames({ steps: [{ if: { then: [{ capture: { as: 'a' } }] } }] })))], ['a'])
  assert.equal(lateNames({ before: [{ module: { file: 'x.js' } }], steps: [] }), true)
})

test('capture needs a target or the url', () => {
  assert.throws(() => fromData({ steps: [{ capture: { as: 'x' } }] }), /capture needs target or url/)
})

test('a mock sequence answers by call count, or by time when it says after', () => {
  const byCall = { url: '*', sequence: [{ json: 1 }, { json: 2 }] }
  assert.deepEqual([0, 1, 2, 5].map(c => answerFor(byCall, c, 0).json), [1, 2, 2, 2])
  const byTime = { url: '*', sequence: [{ json: 'pending' }, { after: 6000, json: 'done' }] }
  assert.equal(answerFor(byTime, 9, 5999).json, 'pending')
  assert.equal(answerFor(byTime, 1, 6000).json, 'done')
  assert.deepEqual(fulfillment({ json: { a: 1 } }), { status: 200, headers: {}, contentType: 'application/json', body: '{"a":1}' })
  assert.equal(fulfillment({ status: 404, body: 'no' }).contentType, 'text/plain')
})

test('forbidden words are found whatever their case', () => {
  assert.equal(forbiddenIn('Pague con OldPay hoy', ['oldpay']), 'oldpay')
  assert.equal(forbiddenIn('nada aquí', ['oldpay']), null)
})

/** A tiny app API: a seed that returns an id, a delete that records what it removed */
const serve = async () => {
  const removed = []
  const server = createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/seed') {
      let body = ''
      req.on('data', c => (body += c))
      req.on('end', () => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ data: { id: 42, sent: JSON.parse(body) } }))
      })
      return
    }
    if (req.method === 'DELETE' && req.url?.startsWith('/orders/')) {
      removed.push(req.url)
      res.writeHead(204).end()
      return
    }
    res.writeHead(500).end('broken')
  })
  await new Promise(r => server.listen(0, '127.0.0.1', () => r(undefined)))
  const address = /** @type {import('node:net').AddressInfo} */ (server.address())
  return { url: `http://127.0.0.1:${address.port}`, removed, close: () => server.close() }
}

test('before gets variables from the app, after uses them and never throws', async () => {
  const app = await serve()
  const dir = mkdtempSync(join(tmpdir(), 'tw-fixtures-'))
  try {
    writeFileSync(join(dir, 'more.mjs'), 'export default ({ vars }) => ({ label: `order ${vars.orderId}` })')
    const loaded = { dir, sandboxed: false }
    const vars = await runFixtures([
      { http: { url: `${app.url}/seed`, body: { kind: 'approved' }, pick: { orderId: 'data.id' }, as: 'seed' } },
      { module: { file: 'more.mjs' } },
    ], 'before', { loaded, guard: null, vars: {} })
    assert.equal(vars.orderId, 42)
    assert.deepEqual(/** @type {any} */ (vars.seed).data.sent, { kind: 'approved' })
    assert.equal(vars.label, 'order 42')
    await cleanUp([{ http: { url: `${app.url}/orders/{{orderId}}`, method: 'DELETE' } }], { loaded, guard: null, vars })
    assert.deepEqual(app.removed, ['/orders/42'])
    // A failing `after` is only a warning
    await cleanUp([{ http: { url: `${app.url}/broken` } }], { loaded, guard: null, vars })
    await assert.rejects(runFixtures([{ http: { url: `${app.url}/seed`, body: {}, pick: { x: 'data.nope' } } }], 'before', { loaded, guard: null, vars: {} }), /has no data\.nope/)
    // A script from the API cannot run modules, and its calls go through the guard
    await assert.rejects(runFixtures([{ module: { file: 'more.mjs' } }], 'before', { loaded: { dir, sandboxed: true }, guard: null, vars: {} }), /cannot run/)
    await assert.rejects(runFixtures([{ http: { url: `${app.url}/seed` } }], 'before', { loaded, guard: async () => false, vars: {} }), /not allowed/)
  } finally {
    app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

const config = loadConfig()
const missing = (await findChromium(config)).source === 'missing' && 'no browser'
/** @type {import('playwright').Browser} */
let browser
before(async () => {
  if (!missing) browser = await launchChromium(config, { headless: true })
})
after(async () => {
  await browser?.close()
})

test('capture reads text, a field, an attribute or the address, narrowed by a pattern; later steps use it', { skip: missing }, async () => {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`data:text/html;charset=utf-8,${encodeURIComponent('<p id="n">Solicitud   N.º 1234</p><input id="f" value="abc"><a id="l" href="#next">go</a>')}`)
  const v = { vars: {}, said: [], say: async text => v.said.push(text), pause: async () => {} }
  await runSteps([
    { capture: { as: 'number', target: '#n', pattern: '(\\d+)' } },
    { capture: { as: 'field', target: '#f' } },
    { capture: { as: 'href', target: '#l', attribute: 'href' } },
    { say: 'Request {{number}}, {{field}}, {{href}}' },
  ], v, page)
  assert.deepEqual(v.vars, { number: '1234', field: 'abc', href: '#next' })
  assert.deepEqual(v.said, ['Request 1234, abc, #next'])
  await assert.rejects(runSteps([{ capture: { as: 'x', target: '#n', pattern: '^Z' } }], v, page, false), /does not match/)
  await context.close()
})

test('mocks answer the page instead of the network, a sequence changes over the calls', { skip: missing }, async () => {
  const context = await browser.newContext()
  await installMocks(context, [{ url: '**/api/status', sequence: [{ json: { state: 'pending' } }, { json: { state: 'done' } }] }])
  const page = await context.newPage()
  await page.goto('https://tourwright.invalid/api/status')
  assert.match(await page.textContent('body'), /pending/)
  await page.reload()
  assert.match(await page.textContent('body'), /done/)
  await context.close()
})

test('the review finds personal data and forbidden words on screen, not in blurred or own layers', { skip: missing }, async () => {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`data:text/html;charset=utf-8,${encodeURIComponent(
    '<p>ana.perez@mail.com</p><p style="filter:blur(6px)">hidden@mail.com</p><div id="tw-caption">caption@mail.com</div>' +
    '<p>Cédula 1.234.567.890</p><p>Total $ 1.250.000</p><input value="300 555 1234"><p>Paga con OldPay</p>')}`)
  const found = await scanPage(page, { kinds: ['email', 'phone', 'id'], forbid: ['oldpay'] })
  assert.deepEqual(found.map(f => `${f.kind}:${f.sample}`).sort(), ['email:an…om', 'forbidden:oldpay', 'id:1.…90', 'phone:30…34'])
  await context.close()
})
