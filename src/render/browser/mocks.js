// `mocks`: services the page calls, answered by the script instead of the network. A status that changes while
// the video runs (pending, then done) is a `sequence`: each call gets the next answer, or the one whose `after`
// has passed since the first call. Nothing leaves the browser for a mocked address, sandbox or not.

/** The answer a mock gives now: by time when its answers say `after`, else by how many calls came before */
export const answerFor = (mock, calls, elapsed) => {
  const list = mock.sequence
  if (!list?.length) return mock
  if (list.some(a => a.after !== undefined)) {
    let pick = list[0]
    for (const a of list) if ((a.after ?? 0) <= elapsed) pick = a
    return pick
  }
  return list[Math.min(calls, list.length - 1)]
}

/** What Playwright's route.fulfill gets for an answer */
export const fulfillment = answer => {
  const hasJson = answer.json !== undefined
  return {
    status: answer.status ?? 200,
    headers: answer.headers ?? {},
    contentType: answer.contentType ?? (hasJson ? 'application/json' : 'text/plain'),
    body: hasJson ? JSON.stringify(answer.json) : (answer.body ?? ''),
  }
}

/**
 * Installs the script's mocks on a browser context. Routes added later are tried first, so these answer before
 * the network rules (`hosts`, the sandbox) see the request.
 * @param {import('playwright').BrowserContext} context @param {any[] | undefined} mocks
 */
export const installMocks = async (context, mocks) => {
  for (const mock of mocks ?? []) {
    let calls = 0
    let first = 0
    await context.route(mock.url, async route => {
      if (mock.method && route.request().method() !== mock.method) return route.fallback()
      if (!calls) first = Date.now()
      const answer = answerFor(mock, calls, Date.now() - first)
      calls++
      if (answer.delay) await new Promise(r => setTimeout(r, answer.delay))
      await route.fulfill(fulfillment(answer)).catch(() => {})
    })
  }
}
