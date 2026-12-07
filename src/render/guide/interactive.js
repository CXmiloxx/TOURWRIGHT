// `export: interactive`: the guide as a tour to click through, in one .html file with its pictures inside. Each
// step shows the page as it was, with the place to click: in "guided" mode it pulses, in "practice" mode the viewer
// finds it (a hint after two misses). Chapters, search, progress kept in the browser, and a message to the page
// that embeds it (a course platform) when it is finished: { source: 'tourwright', event: 'complete', … }.
import { writeFileSync } from 'node:fs'
import { escapeHtml } from '#core/util.js'

const WORDS = {
  es: { guided: 'Guiado', practice: 'Práctica', next: 'Siguiente', back: 'Atrás', search: 'Buscar…', clickHere: 'Haz clic aquí', hint: 'Pista: aquí',
    done: '¡Listo!', doneText: (n, miss) => `Completaste los ${n} pasos${miss ? ` con ${miss} intento${miss === 1 ? '' : 's'} fallido${miss === 1 ? '' : 's'}` : ' sin fallar'}.`,
    again: 'Empezar de nuevo', step: (i, n) => `Paso ${i} de ${n}`, chapters: 'Capítulos', made: 'Hecho con Tourwright' },
  en: { guided: 'Guided', practice: 'Practice', next: 'Next', back: 'Back', search: 'Search…', clickHere: 'Click here', hint: 'Hint: here',
    done: 'Done!', doneText: (n, miss) => `You completed the ${n} steps${miss ? ` with ${miss} missed click${miss === 1 ? '' : 's'}` : ' without a miss'}.`,
    again: 'Start over', step: (i, n) => `Step ${i} of ${n}`, chapters: 'Chapters', made: 'Made with Tourwright' },
}

const dataUrl = image => (image ? `data:image/jpeg;base64,${Buffer.from(image).toString('base64')}` : null)

/**
 * The slides of the tour from the guide's entries: a step with a picture is a slide (clickable when it has an element),
 * a paragraph is said on the slide that follows it, a section starts a chapter.
 * @param {Record<string, any>[]} entries
 */
export const tourSlides = entries => {
  const slides = []
  let chapter = null
  let pending = []
  for (const e of entries) {
    if (e.kind === 'section') {
      chapter = e.text
      continue
    }
    if (e.kind === 'text' && !e.image) {
      if (e.text) pending.push(e.text)
      continue
    }
    if (!['step', 'text', 'shot'].includes(e.kind) || !(e.plain ?? e.image)) continue
    const size = e.size ?? null
    const box = e.box && size ? {
      x: (e.box.x / size.width) * 100, y: (e.box.y / size.height) * 100,
      w: (e.box.width / size.width) * 100, h: (e.box.height / size.height) * 100,
    } : null
    const act = e.kind === 'step' && box && !['press'].includes(e.action)
    slides.push({
      chapter,
      intro: pending.join(' '),
      text: e.kind === 'shot' ? (e.caption ?? '') : e.text,
      detail: e.detail ?? '',
      image: dataUrl(e.kind === 'step' ? (e.plain ?? e.image) : e.image),
      box,
      click: Boolean(act),
    })
    pending = []
  }
  if (pending.length && slides.length) slides.at(-1).outro = pending.join(' ')
  return slides
}

/**
 * Writes <out>.tour.html.
 * @param {{ title: string, language?: string, entries: Record<string, any>[], out: string, theme?: Record<string, any> | null }} p
 */
export const writeInteractive = ({ title, language = 'es', entries, out, theme = null }) => {
  const w = WORDS[language === 'en' ? 'en' : 'es']
  const slides = tourSlides(entries)
  const file = `${out}.tour.html`
  const accent = theme?.accent ?? '#3B82F6'
  const font = theme?.font ?? 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
  const words = { ...w, doneText: undefined, step: undefined }
  // The data goes in as JSON inside a script: "</" is escaped so no text can close the tag
  const json = JSON.stringify({ title, slides, words }).replace(/<\//g, '<\\/').replace(/[\u2028\u2029]/g, '')
  writeFileSync(file, `<!doctype html><html lang="${escapeHtml(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><style>${css(accent, font)}</style></head><body>
<header><b>${escapeHtml(title)}</b><input id="q" type="search" placeholder="${escapeHtml(w.search)}" aria-label="${escapeHtml(w.search)}">
<div class="modes" role="group"><button data-mode="guided" aria-pressed="true">${escapeHtml(w.guided)}</button><button data-mode="practice" aria-pressed="false">${escapeHtml(w.practice)}</button></div></header>
<main><nav aria-label="${escapeHtml(w.chapters)}"><ol id="toc"></ol></nav>
<section><div id="stage"><img id="shot" alt=""><button id="spot" aria-label="${escapeHtml(w.clickHere)}"></button><div id="tip"></div></div>
<div id="text"><p id="intro"></p><p id="say"></p><p id="detail"></p></div>
<footer><button id="back">← ${escapeHtml(w.back)}</button><span id="count"></span><div id="bar"><i></i></div><button id="next">${escapeHtml(w.next)} →</button></footer></section></main>
<div id="end" hidden><div><h2>${escapeHtml(w.done)}</h2><p id="endText"></p><button id="again">${escapeHtml(w.again)}</button></div></div>
<p class="made">${escapeHtml(w.made)}</p>
<script id="data" type="application/json">${json}</script>
<script>${player(w)}</script></body></html>`)
  return { path: file, slides: slides.length }
}

const css = (accent, font) => `
:root { --a: ${accent}; --f: ${font}; color-scheme: light; }
* { box-sizing: border-box; } body { margin: 0; font-family: var(--f); background: #f4f5f8; color: #111827; }
header { display: flex; align-items: center; gap: 16px; padding: 12px 20px; background: #fff; border-bottom: 1px solid #e5e7eb; position: sticky; top: 0; z-index: 5; }
header b { flex: 1; font-size: 17px; } #q { width: 220px; padding: 8px 12px; border: 1px solid #d1d5db; border-radius: 8px; font: inherit; }
.modes button { font: inherit; padding: 7px 14px; border: 1px solid #d1d5db; background: #fff; cursor: pointer; }
.modes button:first-child { border-radius: 8px 0 0 8px; } .modes button:last-child { border-radius: 0 8px 8px 0; margin-left: -1px; }
.modes button[aria-pressed=true] { background: var(--a); color: #fff; border-color: var(--a); }
main { display: grid; grid-template-columns: 260px 1fr; gap: 20px; padding: 20px; max-width: 1500px; margin: 0 auto; }
nav ol { list-style: none; margin: 0; padding: 0; } nav li { padding: 8px 10px; border-radius: 8px; cursor: pointer; font-size: 14px; color: #374151; }
nav li.on { background: color-mix(in srgb, var(--a) 14%, #fff); color: #111827; font-weight: 600; } nav li.dim { opacity: .35; }
nav li small { display: block; color: #6b7280; font-weight: 400; }
#stage { position: relative; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,.12); background: #fff; }
#shot { display: block; width: 100%; height: auto; user-select: none; } #stage.practice #shot { cursor: crosshair; }
#spot { position: absolute; border: 3px solid var(--a); border-radius: 10px; background: color-mix(in srgb, var(--a) 12%, transparent); cursor: pointer; padding: 0;
  animation: pulse 1.6s ease-out infinite; } #spot[hidden] { display: none; }
#stage.practice #spot { opacity: 0; animation: none; } #stage.practice #spot.hint { opacity: 1; animation: pulse 1.6s ease-out infinite; }
@keyframes pulse { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--a) 60%, transparent); } to { box-shadow: 0 0 0 18px transparent; } }
#tip { position: absolute; padding: 6px 12px; border-radius: 8px; background: #111827; color: #fff; font-size: 14px; pointer-events: none; white-space: nowrap; transform: translate(-50%, -130%); }
#tip:empty { display: none; } #stage.miss { animation: shake .35s; } @keyframes shake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
#text { padding: 14px 4px; font-size: 18px; line-height: 1.5; } #text p { margin: 0 0 6px; } #text p:empty { display: none; } #intro { color: #4b5563; } #detail { color: #6b7280; font-size: 15px; }
footer { display: flex; align-items: center; gap: 14px; } footer button, #again { font: inherit; padding: 9px 16px; border-radius: 8px; border: 1px solid #d1d5db; background: #fff; cursor: pointer; }
#next, #again { background: var(--a); color: #fff; border-color: var(--a); } footer button:disabled { opacity: .4; cursor: default; }
#bar { flex: 1; height: 6px; background: #e5e7eb; border-radius: 3px; overflow: hidden; } #bar i { display: block; height: 100%; background: var(--a); transition: width .3s; }
#count { font-size: 14px; color: #6b7280; min-width: 90px; }
#end { position: fixed; inset: 0; background: rgba(17,24,39,.55); display: grid; place-items: center; z-index: 9; } #end[hidden] { display: none; }
#end > div { background: #fff; padding: 36px 44px; border-radius: 16px; text-align: center; max-width: 440px; } #end h2 { margin: 0 0 8px; color: var(--a); }
.made { text-align: center; color: #9ca3af; font-size: 12px; }
@media (max-width: 900px) { main { grid-template-columns: 1fr; } nav { display: none; } #q { width: 130px; } }
`

// The player, as text that runs in the page. `w.doneText` and `w.step` are functions: they travel as their source
const player = w => `
const { slides, words } = JSON.parse(document.getElementById('data').textContent)
const doneText = ${w.doneText.toString()}
const stepText = ${w.step.toString()}
const $ = id => document.getElementById(id)
const key = 'tourwright:' + document.title
let at = 0, mode = 'guided', misses = 0, missesHere = 0
try { const saved = JSON.parse(localStorage.getItem(key) || '{}'); if (saved.at < slides.length) at = saved.at || 0; if (saved.mode) mode = saved.mode } catch {}
const chapters = []
slides.forEach((s, i) => { if (!chapters.length || chapters.at(-1).name !== s.chapter) chapters.push({ name: s.chapter || document.title, from: i }) })
const toc = $('toc')
chapters.forEach(c => { const li = document.createElement('li'); li.textContent = c.name; li.onclick = () => show(c.from); c.li = li; toc.append(li) })
const tell = (event, extra = {}) => { try { parent !== window && parent.postMessage({ source: 'tourwright', event, title: document.title, step: at + 1, steps: slides.length, misses, ...extra }, '*') } catch {} }
const place = s => {
  const spot = $('spot'), tip = $('tip')
  tip.textContent = ''
  spot.classList.remove('hint')
  if (!s.box || !s.click) { spot.hidden = true; return }
  spot.hidden = false
  Object.assign(spot.style, { left: s.box.x - 0.6 + '%', top: s.box.y - 0.8 + '%', width: s.box.w + 1.2 + '%', height: s.box.h + 1.6 + '%' })
  if (mode === 'guided') { tip.textContent = words.clickHere; Object.assign(tip.style, { left: s.box.x + s.box.w / 2 + '%', top: s.box.y + '%' }) }
}
const show = i => {
  at = Math.max(0, Math.min(i, slides.length - 1)); missesHere = 0
  const s = slides[at]
  $('shot').src = s.image
  $('intro').textContent = s.intro || ''
  $('say').textContent = s.text || ''
  $('detail').textContent = [s.detail, s.outro].filter(Boolean).join(' ')
  $('count').textContent = stepText(at + 1, slides.length)
  $('bar').firstElementChild.style.width = ((at + 1) / slides.length) * 100 + '%'
  $('back').disabled = at === 0
  $('next').hidden = Boolean(s.click && mode === 'practice')
  chapters.forEach((c, k) => c.li.classList.toggle('on', at >= c.from && (k + 1 === chapters.length || at < chapters[k + 1].from)))
  place(s)
  try { localStorage.setItem(key, JSON.stringify({ at, mode })) } catch {}
  tell('step')
}
const advance = () => { if (at + 1 < slides.length) show(at + 1); else finish() }
const finish = () => { $('endText').textContent = doneText(slides.filter(s => s.click).length || slides.length, misses); $('end').hidden = false; tell('complete'); try { localStorage.removeItem(key) } catch {} }
const setMode = m => { mode = m; $('stage').classList.toggle('practice', m === 'practice'); document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m))); show(at) }
$('spot').onclick = e => { e.stopPropagation(); advance() }
$('shot').onclick = () => {
  const s = slides[at]
  if (mode !== 'practice' || !s.click) return
  misses++; missesHere++
  const stage = $('stage'); stage.classList.remove('miss'); void stage.offsetWidth; stage.classList.add('miss')
  if (missesHere >= 2) { $('spot').classList.add('hint'); $('tip').textContent = words.hint; Object.assign($('tip').style, { left: s.box.x + s.box.w / 2 + '%', top: s.box.y + '%' }) }
}
$('next').onclick = advance
$('back').onclick = () => show(at - 1)
$('again').onclick = () => { $('end').hidden = true; misses = 0; show(0) }
document.querySelectorAll('.modes button').forEach(b => (b.onclick = () => setMode(b.dataset.mode)))
document.addEventListener('keydown', e => { if (e.target === $('q')) return; if (e.key === 'ArrowRight' && !(mode === 'practice' && slides[at].click)) advance(); if (e.key === 'ArrowLeft') show(at - 1) })
$('q').oninput = () => {
  const q = $('q').value.trim().toLowerCase()
  chapters.forEach((c, k) => {
    const end = k + 1 < chapters.length ? chapters[k + 1].from : slides.length
    const hit = !q || c.name.toLowerCase().includes(q) || slides.slice(c.from, end).some(s => [s.text, s.intro, s.detail].join(' ').toLowerCase().includes(q))
    c.li.classList.toggle('dim', !hit)
  })
  if (q) { const i = slides.findIndex(s => [s.text, s.intro, s.detail, s.chapter].join(' ').toLowerCase().includes(q)); if (i >= 0) show(i) }
}
setMode(mode)
`
