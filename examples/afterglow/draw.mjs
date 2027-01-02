// Afterglow · run from the repository root and redirect stdout to an SVG file.
import { readFileSync } from 'node:fs'
import { uniform } from 'ren/signal'
import { fixture } from '../handoff/fixture.mjs'

const options = process.argv.slice(2)
if (options.some(option => !['--dark', '--fold'].includes(option))) {
  throw new Error('Usage: node examples/afterglow/draw.mjs [--dark] [--fold]')
}
const dark = options.includes('--dark')
const paper = dark ? '#111116' : '#f8f7f2'
const ink = dark ? '#f8f7f2' : '#191916'

// Map the same six seconds of RMS readings as Resonance to the size of each ellipse.
const sound = uniform(fixture().level)
const gain = sound.map([0, 0.5], [0, 1], { clamp: true })
const size = options.includes('--fold') ? gain.scale(0.25, { range: [2, 4] }) : gain

// Walk once around the ring and draw from back to front.
const { cos, sin, PI } = Math
const sections = []
const count = 240
for (let i = 0; i < count; i++) {
  const a = i / count * 2 * PI
  const time = 6 * i / count
  const level = size.at(time)
  const x = 1084 + 267 * cos(a) + 30 * sin(2 * a)
  const y = 228 + 115 * sin(a) - 65 * cos(a) + 35 * sin(3 * a)
  const angle = 2 * a + 0.65 * sin(3 * a) - 0.55
  const rx = 132 + 106 * level + 40 * cos(3 * a)
  const ry = 7 + 16 * level + 17 * (1 + sin(4 * a))
  const color = cos(a - 0.83) > 0 ? 'fire' : 'wine'
  sections.push({
    depth: sin(a - 0.52),
    svg: `<ellipse data-time="${time}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(angle * 180 / PI).toFixed(2)})" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" fill="url(#${color})"/>`
  })
}

// Embed the site identity so the result also works offline as a standalone SVG.
function artwork(name) {
  const svg = readFileSync(new URL('../../site/public/' + name + '.svg', import.meta.url), 'utf8')
  return svg.replace(/^<svg[^>]*>\s*(?:<title>.*?<\/title>)?/, '').replace(/<\/svg>\s*$/, '').trim()
}

console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 460" width="1440" height="460">
<title>Ren · The New Renaissance.</title>
<defs>
  <radialGradient id="fire" cx="15%" cy="74%" r="97%">
    <stop stop-color="#4b0b22"/><stop offset=".42" stop-color="#bd2220"/>
    <stop offset=".77" stop-color="#fd6115"/><stop offset=".95" stop-color="#ffc985"/><stop offset="1" stop-color="#fff4c6"/>
  </radialGradient>
  <radialGradient id="wine" cx="30%" cy="40%" r="83%">
    <stop stop-color="#151329"/><stop offset=".43" stop-color="#41203d"/>
    <stop offset=".73" stop-color="#a01b32"/><stop offset=".95" stop-color="#fb7b55"/><stop offset="1" stop-color="#ffcca5"/>
  </radialGradient>
</defs>
<rect width="1440" height="460" fill="${paper}"/>
<g stroke="#ffe7c1" stroke-width="1.15" stroke-opacity=".72">
${sections.sort((p, q) => p.depth - q.depth).map(s => s.svg).join('\n')}
</g>
<g transform="translate(84 101) scale(1.62)">
  ${artwork(dark ? 'mark-dark' : 'mark')}
  <g transform="translate(120 17.5) scale(.625)">${artwork('wordmark').replace('#191916', ink)}</g>
</g>
<text x="85" y="334" font-size="50" fill="${ink}" font-family="Georgia, 'Times New Roman', serif" letter-spacing="-2.2">The New <tspan font-style="italic">Renaissance</tspan><tspan fill="#f95410">.</tspan></text>
</svg>`)
