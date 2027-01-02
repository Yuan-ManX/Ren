// One radial cross-section per 1/24 s. The same curve also drives the light.
export function poster(gain, {manual = false} = {}) {
  const tau = 2 * Math.PI
  const lines = []
  for (let n = 0; n < 144; n++) {
    const t = n / 24
    const a = tau * n / 144
    const e = gain.at(t)
    const x = 898 + 203 * Math.cos(a)
    const y = 344 + 148 * Math.sin(a)
    const angle = 180 * (a / Math.PI + 0.36 * Math.sin(3*a))
    const rx = 95 + 86 * e
    const ry = 34 + 32 * e + 24 * (1 + Math.sin(4*a))
    const color = n >= 48 && n < 96 ? '#dd4c2b' : '#1f3ca0'
    lines.push(`<ellipse transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle.toFixed(2)})" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" stroke="${color}"/>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1344" height="672" viewBox="0 0 1344 672">
<title>Ren — Resonance. Six seconds of ${manual ? 'gesture' : 'energy'}, drawn in 144 lines.</title>
<rect width="1344" height="672" fill="#f7f5ee"/>
<g font-family="Helvetica Neue,Arial,sans-serif" fill="#121d34">
  <g transform="translate(85 84)" stroke="#dd4c2b" stroke-width="5">
    ${Array.from({length:6},(_,i)=>'<path transform="rotate('+i*30+')" d="M0 -19V19"/>').join('')}
  </g>
  <text x="117" y="96" font-size="34" font-weight="bold" letter-spacing="-1">Ren</text>
  <text x="68" y="273" font-size="16" letter-spacing="3">SIGNAL STUDY   /   01</text>
  <text x="63" y="378" font-family="Georgia,serif" font-size="98" letter-spacing="-5">Resonance</text>
  <path d="M70 416H468" stroke="#121d34" stroke-width="2"/>
  <text x="69" y="459" font-size="22">Six seconds, drawn in 144 lines.</text>
  <text x="68" y="603" font-size="15" letter-spacing="3">${manual ? 'GESTURE' : 'SOUND'}     /     FORM</text>
</g>
<g fill="none" stroke-width="1.65">${lines.join('\n')}</g>
</svg>\n`
}
