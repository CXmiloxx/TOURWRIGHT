// The device frame (`theme.frame: device`): the phone or tablet of `device` drawn around the recording, with its
// status bar, its browser's address bar and its camera, on the wallpaper of the studio frame. Tourwright draws two
// still pictures, the wallpaper with the device and the mask of its screen, and compose() puts the recording in,
// as it does for the window frame.
import { join } from 'node:path'
import { escapeHtml } from '#core/util.js'
import { WALLPAPER, wallpaperCss } from './frame.js'

const even = n => Math.round(n / 2) * 2

/**
 * Where everything goes, in CSS pixels of the device: the bars around its screen, the bezel, the corners. What the
 * browser shows between the bars is the recording.
 * @param {{ kind: string, os: string, landscape: boolean, home?: boolean }} d
 */
export const deviceParts = d => {
  const phone = d.kind === 'phone'
  const ios = d.os === 'ios'
  // A phone on its side hides its status bar and its browser's bars float: only the screen is seen
  const bars = phone && d.landscape
    ? { status: 0, top: 0, bottom: 0 }
    : phone && ios
      ? { status: d.home ? 20 : 54, top: 0, bottom: d.home ? 44 : 78 }
      : phone
        ? { status: 32, top: 56, bottom: 22 }
        : { status: ios ? 24 : 28, top: ios ? 50 : 56, bottom: ios ? 0 : 22 }
  const bezel = phone ? (d.home ? 14 : 12) : 22
  return {
    bars,
    bezel,
    // The iPhone SE's forehead and chin: its speaker and its home button
    chin: d.home ? 62 : 0,
    radius: phone ? (d.home ? 50 : ios ? 58 : 44) : 34,
    screenRadius: phone ? (d.home ? 0 : ios ? 47 : 34) : 16,
    camera: d.home ? 'speaker' : phone && ios ? 'island' : phone ? 'hole' : 'dot',
  }
}

/**
 * The device fitted on the canvas, in its pixels
 * @param {{ width: number, height: number }} canvas the finished video
 * @param {{ width: number, height: number }} screen what the browser shows, in CSS pixels
 * @param {{ kind: string, os: string, landscape: boolean, home?: boolean }} device
 */
export const deviceLayout = (canvas, screen, device) => {
  const p = deviceParts(device)
  const { status, top, bottom } = p.bars
  // On its side the chin goes left and right; upright, above and below
  const turned = device.landscape
  const display = { width: screen.width, height: status + top + screen.height + bottom }
  const body = {
    width: display.width + 2 * p.bezel + (turned ? 2 * p.chin : 0),
    height: display.height + 2 * p.bezel + (turned ? 0 : 2 * p.chin),
  }
  // As big as fits, with room for the shadow
  const f = Math.min((canvas.height * 0.88) / body.height, (canvas.width * 0.9) / body.width)
  const x = (canvas.width - body.width * f) / 2
  const y = (canvas.height - body.height * f) / 2
  const inset = { x: p.bezel + (turned ? p.chin : 0), y: p.bezel + (turned ? 0 : p.chin) }
  return {
    parts: p,
    f,
    body: { x, y, width: body.width * f, height: body.height * f },
    display: { x: x + inset.x * f, y: y + inset.y * f, width: display.width * f, height: display.height * f },
    // The recording, on even pixels for the encoder
    screen: {
      x: even(x + inset.x * f),
      y: even(y + (inset.y + status + top) * f),
      width: even(screen.width * f),
      height: even(screen.height * f),
    },
  }
}

const SIGNAL = '<svg viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>'
const WIFI = '<svg viewBox="0 0 16 12" fill="currentColor"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.3-1.4A10.6 10.6 0 0 0 8 .3 10.6 10.6 0 0 0 .7 3.2L2 4.6a8.6 8.6 0 0 1 6-2.4zm0 3.7c1.3 0 2.5.5 3.4 1.3l1.3-1.4A7 7 0 0 0 8 4a7 7 0 0 0-4.7 1.8l1.3 1.4C5.5 6.4 6.7 5.9 8 5.9zm0 3.6c-.5 0-1 .2-1.3.5L8 11.6 9.3 10c-.3-.3-.8-.5-1.3-.5z"/></svg>'
const BATTERY = '<svg viewBox="0 0 27 13" fill="none"><rect x=".5" y=".5" width="23" height="12" rx="3.5" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="18" height="9" rx="2" fill="currentColor"/><path d="M25 4.5v4c.8-.3 1.4-1 1.4-2s-.6-1.7-1.4-2z" fill="currentColor" opacity=".45"/></svg>'
const LOCK = '<svg viewBox="0 0 10 13" fill="currentColor"><path d="M2 5V3.6a3 3 0 0 1 6 0V5h.6c.8 0 1.4.6 1.4 1.4v5.2c0 .8-.6 1.4-1.4 1.4H1.4C.6 13 0 12.4 0 11.6V6.4C0 5.6.6 5 1.4 5H2zm1.3 0h3.4V3.6a1.7 1.7 0 0 0-3.4 0V5z"/></svg>'

/** @param {ReturnType<typeof deviceLayout>} l @param {Record<string, any>} theme @param {{ width: number, height: number }} canvas */
const page = (l, theme, canvas, device, host) => {
  const { parts: p, f } = l
  const px = n => `${(n * f).toFixed(2)}px`
  const { status, top, bottom } = p.bars
  const ios = device.os === 'ios'
  const turned = device.landscape
  const address = `<span class="lock">${LOCK}</span><span>${escapeHtml(host || 'localhost')}</span>`
  const statusBar = status
    ? `<div class="status"><span class="time">9:41</span><span class="icons">${SIGNAL}${WIFI}${BATTERY}</span></div>`
    : ''
  // Safari puts the address at the bottom of a phone and at the top of a tablet; Chrome always at the top
  const topBar = top ? `<div class="bar top"><div class="field${ios ? ' center' : ''}">${address}</div></div>` : ''
  const bottomBar = bottom
    ? ios && device.kind === 'phone'
      ? `<div class="bar bottom"><div class="field center">${address}</div>${device.home ? '' : '<i class="indicator"></i>'}</div>`
      : '<div class="bar bottom gestures"><i class="indicator"></i></div>'
    : ''
  const camera = {
    island: `<i class="island" style="${turned ? `left:${px(11)};top:50%;width:${px(37)};height:${px(126)};transform:translateY(-50%)` : `top:${px(11)};left:50%;width:${px(126)};height:${px(37)};transform:translateX(-50%)`}"></i>`,
    hole: `<i class="island" style="${turned ? `left:${px(10)};top:50%;transform:translateY(-50%)` : `top:${px(10)};left:50%;transform:translateX(-50%)`};width:${px(12)};height:${px(12)}"></i>`,
    dot: '',
    speaker: '',
  }[p.camera]
  const b = l.body
  const d = l.display
  // The iPhone SE: a speaker above the screen and the home button below
  const chin = p.chin
    ? `<i class="speaker" style="${turned ? `left:${px(p.chin / 2 + p.bezel - 3)};top:50%;width:${px(6)};height:${px(46)};transform:translate(-50%,-50%)` : `top:${px(p.chin / 2 + p.bezel - 3)};left:50%;width:${px(46)};height:${px(6)};transform:translate(-50%,-50%)`}"></i>
       <i class="home" style="${turned ? `right:${px(p.chin / 2 + p.bezel)};top:50%;transform:translate(50%,-50%)` : `bottom:${px(p.chin / 2 + p.bezel)};left:50%;transform:translate(-50%,50%)`};width:${px(44)};height:${px(44)}"></i>`
    : p.camera === 'dot' ? `<i class="dotcam" style="${turned ? `left:${px(p.bezel / 2)};top:50%;transform:translate(-50%,-50%)` : `top:${px(p.bezel / 2)};left:50%;transform:translate(-50%,-50%)`};width:${px(6)};height:${px(6)}"></i>` : ''
  // The buttons on the side, so it reads as a device and not a rounded box
  const side = turned ? '' : `<i class="button" style="left:${px(-3)};top:${px(110)};height:${px(30)}"></i>
    <i class="button" style="left:${px(-3)};top:${px(160)};height:${px(56)}"></i><i class="button" style="right:${px(-3)};top:${px(180)};height:${px(84)}"></i>`
  return `<!doctype html><html><head><meta charset="utf-8"><style>${wallpaperCss(theme, canvas.width, canvas.height)}
  .body { position: absolute; left: ${b.x}px; top: ${b.y}px; width: ${b.width}px; height: ${b.height}px; border-radius: ${px(p.radius)}; box-sizing: border-box;
    background: linear-gradient(145deg, #3a3d44, #111317 38%, #0a0b0d 70%, #2b2e34);
    box-shadow: 0 ${canvas.height * 0.035}px ${canvas.height * 0.09}px rgba(0,0,0,.6), inset 0 0 0 ${px(1.5)} rgba(255,255,255,.18), inset 0 0 0 ${px(4)} #050506; }
  .display { position: absolute; left: ${d.x - b.x}px; top: ${d.y - b.y}px; width: ${d.width}px; height: ${d.height}px; border-radius: ${px(p.screenRadius)};
    overflow: hidden; background: #fff; display: flex; flex-direction: column; font-family: -apple-system, 'SF Pro Text', Roboto, 'Segoe UI', sans-serif; color: #111; }
  .status { height: ${px(status)}; flex: none; display: flex; align-items: center; justify-content: space-between; box-sizing: border-box;
    padding: ${ios && device.kind === 'phone' && !device.home ? `${px(14)} ${px(34)} 0 ${px(42)}` : `0 ${px(16)}`}; font-weight: 600; font-size: ${px(ios ? 16 : 13)}; background: #fff; }
  .icons { display: flex; gap: ${px(5)}; align-items: center; } .icons svg { height: ${px(11)}; width: auto; }
  .screen { flex: none; height: ${px(l.screen.height / f)}; background: ${status + top ? '#fff' : '#000'}; }
  .bar { flex: none; display: flex; align-items: center; justify-content: center; box-sizing: border-box; position: relative; }
  .bar.top { height: ${px(top)}; padding: ${px(8)} ${px(12)}; background: ${ios ? '#F6F6F8' : '#fff'}; border-bottom: ${px(0.6)} solid rgba(0,0,0,.12); }
  .bar.bottom { height: ${px(bottom)}; flex-direction: column; justify-content: flex-start; padding: ${px(8)} ${px(14)} 0; background: #F6F6F8; border-top: ${px(0.6)} solid rgba(0,0,0,.12); }
  .bar.gestures { justify-content: center; padding: 0; background: #fff; border: 0; }
  .field { width: 100%; height: 100%; max-height: ${px(40)}; border-radius: ${px(ios ? 12 : 20)}; background: ${ios ? '#E9E9EC' : '#F1F3F4'}; display: flex; align-items: center;
    gap: ${px(6)}; padding: 0 ${px(14)}; box-sizing: border-box; font-size: ${px(15)}; color: #333; white-space: nowrap; overflow: hidden; }
  .field.center { justify-content: center; } .lock svg { height: ${px(11)}; width: auto; display: block; color: #555; }
  .indicator { display: block; width: ${px(device.kind === 'phone' && ios ? 134 : 108)}; height: ${px(5)}; border-radius: ${px(3)}; background: #111; margin-top: auto; margin-bottom: ${px(8)}; }
  .gestures .indicator { margin: 0; }
  .island { position: absolute; z-index: 2; border-radius: 999px; background: #000; display: block; }
  .speaker { position: absolute; border-radius: 999px; background: #3b3f47; box-shadow: inset 0 1px 1px rgba(0,0,0,.6); display: block; }
  .home { position: absolute; border-radius: 50%; display: block; box-shadow: inset 0 0 0 ${px(2.2)} rgba(255,255,255,.22); background: radial-gradient(circle, #15171b 60%, #1f2227); }
  .dotcam { position: absolute; border-radius: 50%; background: #1d2026; display: block; }
  .button { position: absolute; width: ${px(3)}; border-radius: ${px(2)}; background: #23262b; display: block; }
</style></head><body>${WALLPAPER}
<div class="body">${side}${chin}<div class="display">${statusBar}${topBar}<div class="screen"></div>${bottomBar}${camera}</div></div></body></html>`
}

// White where the recording shows, black around it: the screen's own corners where no bar covers them
const mask = (l, screenRadius) => {
  const { status, top, bottom } = l.parts.bars
  const r = n => `${(n * l.f).toFixed(2)}px`
  const t = status + top > 0 ? '0' : r(screenRadius)
  const bt = bottom >= screenRadius ? '0' : r(screenRadius)
  // With no bar above it (a phone on its side) the camera sits over the app, as on the real one: cut out of the screen
  const size = { island: [37, 126], hole: [12, 12] }[l.parts.camera]
  const camera = status + top === 0 && size
    ? `<i style="position:absolute;left:${r(l.parts.camera === 'island' ? 11 : 10)};top:50%;width:${r(size[0])};height:${r(size[1])};transform:translateY(-50%);border-radius:999px;background:#000"></i>`
    : ''
  return `<!doctype html><html><head><style>html, body { margin: 0; width: ${l.screen.width}px; height: ${l.screen.height}px; background: #000; overflow: hidden; }
  div { width: 100%; height: 100%; background: #fff; border-radius: ${t} ${t} ${bt} ${bt}; }</style></head><body><div></div>${camera}</body></html>`
}

/**
 * Draws the wallpaper with the device and the mask of its screen, and returns what compose() needs
 * @param {import('playwright').Browser} browser
 * @param {{ canvas: { width: number, height: number }, screen: { width: number, height: number },
 *   device: { kind: string, os: string, landscape: boolean, home?: boolean }, theme: Record<string, any>, host?: string, workDir: string }} p
 */
export const drawDeviceFrame = async (browser, { canvas, screen, device, theme, host, workDir }) => {
  const l = deviceLayout(canvas, screen, device)
  const files = { background: join(workDir, 'frame-background.png'), mask: join(workDir, 'frame-mask.png') }
  const tab = await browser.newPage({ viewport: { width: canvas.width, height: canvas.height }, deviceScaleFactor: 1 })
  try {
    await tab.setContent(page(l, theme, canvas, device, host))
    await tab.screenshot({ path: files.background })
    await tab.setViewportSize({ width: l.screen.width, height: l.screen.height })
    await tab.setContent(mask(l, l.parts.screenRadius))
    await tab.screenshot({ path: files.mask })
  } finally {
    await tab.close()
  }
  return { ...files, x: l.screen.x, y: l.screen.y, width: l.screen.width, height: l.screen.height }
}
