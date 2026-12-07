// A small badge in a corner of the video: "⏩ 3×" while steps run sped up, "⏩ 2 minutes later" after a long wait
// that was cut. In the theme colors; a layer of our own, so the review and the guide leave it out.

/** @param {import('playwright').Page} page @param {string | null} text  null removes it */
export const setBadge = (page, text) =>
  page.evaluate(text => {
    let b = document.getElementById('tw-badge')
    if (!text) return void b?.remove()
    if (!b) {
      b = document.createElement('div')
      b.id = 'tw-badge'
      Object.assign(b.style, {
        position: 'fixed', top: '3vh', right: '3vw', zIndex: '2147483646', padding: '.55em 1.1em', borderRadius: '999px',
        font: '800 clamp(16px, 1.5vw, 30px)/1 var(--tw-font, system-ui)', color: 'var(--tw-bg, #0b1020)', background: 'var(--tw-accent, #F5A524)',
        boxShadow: '0 8px 28px rgba(0,0,0,.28)', pointerEvents: 'none', transition: 'opacity .25s, transform .25s', opacity: '0', transform: 'translateY(-8px)',
      })
      document.body.appendChild(b)
      requestAnimationFrame(() => Object.assign(b.style, { opacity: '1', transform: 'none' }))
    }
    b.textContent = text
  }, text)
