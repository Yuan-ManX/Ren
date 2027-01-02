import { languages, resolveLanguage } from './languages.mjs'
import { initial, duration, tints, recording, stroke, drawing, renderPoster, save, open } from './score.mjs'
import { bind } from '../handoff/bind.mjs'

const $ = id => document.getElementById(id)
const all = selector => document.querySelectorAll(selector)
const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'
for (const el of all('[data-i]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.i))
const options = new URLSearchParams(location.search)
const picker = $('language')
for (const [key, {tag, name}] of Object.entries(languages)) {
  const option = new Option(name, key)
  option.lang = tag
  picker.add(option)
}
let locale = resolveLanguage(options.get('lang'))
let {default: words} = await import(`./locales/${locale}.mjs`)
let score = initial(), current, view, original = false, printing = false
let time = 3, playing = false, loop = true, audio, clip, player, muted = true
let startTime, raf, sourceName, messageTimer, imageURL
const fraction = t => t * 100 / duration + '%'
const fixed = n => n.toFixed(2)
const limit = (n, min, max) => Math.min(max, Math.max(min, n))
const pressed = (id, value) => $(id).setAttribute('aria-pressed', value)

function translate() {
  const {tag, code, label} = languages[locale]
  document.documentElement.lang = tag
  picker.value = locale
  picker.setAttribute('aria-label', label)
  $('locale-code').textContent = code
  for (const el of all('[data-text]')) el.textContent = words[el.dataset.text]
  for (const el of all('[data-tip]')) {
    el.title = words[el.dataset.tip]
    el.setAttribute('aria-label', el.title)
  }
  const manual = score.source.level.unit === 'control'
  $('unit').textContent = manual ? words.drawn : 'RMS'
  $('source').textContent = sourceName || (manual ? words.drawnSignal : words.demoSignal)
}
// Swap only text. The score, audio buffer, playhead and camera stay live.
picker.onchange = async () => {
  const next = resolveLanguage(picker.value)
  try {
    const messages = await import(`./locales/${next}.mjs`)
    if (picker.value !== next) return
    locale = next
    words = messages.default
    $('notice').hidden = true
    translate()
    const url = new URL(location.href)
    url.searchParams.set('lang',locale)
    history.replaceState(null,'',url)
  } catch (error) {
    picker.value = locale
    console.error(error)
  }
}
function notify(text) {
  clearTimeout(messageTimer)
  $('notice').textContent = text
  $('notice').hidden = false
  messageTimer = setTimeout(() => { $('notice').hidden = true }, 4200)
}
function modal(pick) {
  $('drawing').hidden = true
  $('title').textContent = pick ? words.importTitle : 'light.explain(' + time.toFixed(3) + ')'
  $('pick').hidden = !pick
  $('trace').hidden = pick
  $('modal').showModal()
}
$('close').onclick = () => $('modal').close()
$('modal').onclick = e => {
  if (e.target === $('modal')) {
    const {left, top, right, bottom} = e.target.getBoundingClientRect()
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) e.target.close()
  }
}

function waveform() {
  const canvas = $('waveform'), w = canvas.clientWidth, h = canvas.clientHeight
  if (w === 0) return
  const dpr = devicePixelRatio
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  const values = score.source.level.values
  const [a, b] = score.patch.range
  const count = Math.min(values.length, Math.floor(w / 4))
  for (let i = 0; i < count; i++) {
    const v = Math.max(...values.slice(Math.floor(i*values.length/count), Math.floor((i+1)*values.length/count)))
    const height = Math.max(2, h * Math.min(0.95, score.source.level.unit === 'control' ? v : 2*v))
    const t = (i+0.5) * duration / count
    ctx.fillStyle = t >= a && t < b ? '#ff895d' : '#757880'
    ctx.fillRect((i+0.5)*w/count - 1.1, (h-height)/2, 2.2, height)
  }
  $('region').style.left = fraction(a)
  $('region').style.width = fraction(b-a)
}

function frame(t) {
  time = limit(t, 0, duration - 0.000001)
  const trace = current.lamp.explain(time)
  $('rms').textContent = trace.source.value.toFixed(3)
  $('base').textContent = current.posterGain.at(time).toFixed(3)
  $('value').textContent = trace.value.toFixed(3)
  $('head').style.left = fraction(time)
  $('time').textContent = fixed(Math.floor(time*100+1e-7)/100).padStart(5, '0')
  $('seek').value = time
  if (!printing) view?.draw(current.lamp, time, score.tint)
}
function refresh() {
  current = bind(score.source, original ? undefined : score.patch)
  $('badge').hidden = !original
  pressed('original', original)
  const {factor, range} = score.patch
  $('amount').value = factor*100
  $('amount').style.setProperty('--fill', factor*100 + '%')
  $('percent').value = Number((factor*100).toFixed(2)) + '%'
  $('start').value = fixed(range[0])
  $('end').value = fixed(range[1])
  $('hex').textContent = score.tint
  for (const el of $('colors').children) el.setAttribute('aria-pressed', el.title === score.tint)
  waveform()
  frame(time)
}
function setPoster() {
  if (imageURL) URL.revokeObjectURL(imageURL)
  imageURL = URL.createObjectURL(new Blob([renderPoster(score)], {type: 'image/svg+xml'}))
  $('poster').src = imageURL
}
function showPoster(value) {
  printing = value
  $('stage').classList.toggle('show-poster', value)
  $('poster').hidden = !value
  pressed('print', value)
  pressed('scene', !value)
  if (!printing) frame(time)
}

for (const color of tints) {
  const button = document.createElement('button')
  button.title = color
  button.setAttribute('aria-label', color)
  button.style.background = color
  button.onclick = () => { score.tint = color; refresh() }
  $('colors').append(button)
}
$('amount').oninput = e => {
  score.patch.factor = e.target.valueAsNumber / 100
  original = false
  refresh()
}
function boundary(i, value) {
  const pair = score.patch.range
  if (Number.isFinite(value)) {
    const n = limit(Math.round(100*value), i ? Math.round(100*pair[0])+1 : 0, i ? 600 : Math.round(100*pair[1])-1)
    pair[i] = n / 100
  }
  original = false
  refresh()
}
function drag(el, move) {
  let x, y
  el.onpointerdown = event => {
    if (event.button !== 0) return
    el.setPointerCapture(event.pointerId)
    x = event.clientX
    y = event.clientY
  }
  el.onpointermove = event => {
    if (!el.hasPointerCapture(event.pointerId)) return
    move(event.clientX - x, event.clientY - y, event.clientX)
    x = event.clientX
    y = event.clientY
  }
}
for (const [i, name] of ['left', 'right'].entries()) {
  $(i ? 'end' : 'start').onchange = e => boundary(i, e.target.valueAsNumber)
  drag($(name), (dx, dy, x) => {
    const rect = $('timeline').getBoundingClientRect()
    boundary(i, duration*(x - rect.left)/rect.width)
  })
  $(name).onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      boundary(i, score.patch.range[i] + (e.key === 'ArrowLeft' ? -0.01 : 0.01))
    }
  }
}
drag($('canvas'), (dx, dy) => { view?.rotate(dx, dy); frame(time) })
$('home').onclick = () => { view?.reset(); frame(time) }
$('expand').onclick = () => $('stage').classList.toggle('big')
$('original').onclick = () => { original = !original; refresh() }
$('restore').onclick = () => { original = false; score = initial(score.source); refresh() }
$('print').onclick = () => showPoster(true)
$('scene').onclick = () => showPoster(false)
new ResizeObserver(() => { view?.size(); frame(time) }).observe($('stage'))
new ResizeObserver(waveform).observe($('timeline'))

// The imported clip and the rendering loop use the same audio clock.
function clock() { return clip ? audio.currentTime : performance.now() / 1000 }
function stop() {
  playing = false
  cancelAnimationFrame(raf)
  player?.stop()
  player?.disconnect()
  player = undefined
  $('toggle').innerHTML = icon('play')
}
function tick() {
  const t = clock() - startTime
  if (!loop && t >= duration) {
    stop()
    frame(0)
    return
  }
  frame(t % duration)
  raf = requestAnimationFrame(tick)
}
function play() {
  if (clip) {
    audio ??= new AudioContext()
    audio.resume().catch(() => { stop(); notify(words.soundError) })
    player = audio.createBufferSource()
    player.buffer = clip
    player.loop = loop
    if (!muted) player.connect(audio.destination)
    player.start(0, time)
  }
  playing = true
  startTime = clock() - time
  $('toggle').innerHTML = icon('pause')
  tick()
}
function seek(t) {
  const resume = playing
  stop()
  frame(t)
  if (resume) play()
}
$('toggle').onclick = () => playing ? stop() : play()
$('rewind').onclick = () => seek(0)
$('seek').oninput = e => seek(e.target.valueAsNumber)
$('repeat').onclick = () => {
  loop = !loop
  pressed('repeat', loop)
  if (playing) seek(time)
}
$('mute').onclick = () => {
  muted = !muted
  pressed('mute', muted)
  $('mute').innerHTML = icon(muted ? 'muted' : 'speaker')
  if (player) muted ? player.disconnect() : player.connect(audio.destination)
}
document.onvisibilitychange = () => { if (document.hidden) stop() }
$('explain').onclick = () => {
  stop()
  $('trace').textContent = JSON.stringify(current.lamp.explain(time), null, 2)
  modal(false)
}

function load(next, name, buffer) {
  stop()
  $('notice').hidden = true
  score = next
  sourceName = name
  clip = buffer
  muted = true
  $('mute').hidden = !buffer
  $('mute').innerHTML = icon('muted')
  pressed('mute', true)
  original = false
  time = 3
  view?.reset()
  setPoster()
  translate()
  refresh()
}
$('import').onclick = () => { stop(); modal(true) }
const pad = $('pad'), paint = pad.getContext('2d')
let samples, previous
function sketch() {
  const {width, height} = pad
  paint.clearRect(0, 0, width, height)
  paint.fillStyle = '#313338'
  for (let i = 1; i < 6; i++) paint.fillRect(i*width/6, 0, 2, height)
  paint.beginPath()
  samples.forEach((v, i) => paint.lineTo(width*i/599, (1-v)*(height-6)+3))
  paint.lineWidth = 4
  paint.strokeStyle = '#ff875f'
  paint.stroke()
}
$('draw').onclick = $('manual').onclick = () => {
  stop()
  $('title').textContent = words.draw
  $('pick').hidden = $('trace').hidden = true
  $('drawing').hidden = false
  if (!$('modal').open) $('modal').showModal()
  samples = Array.from({length:600}, (_,i) => current.posterGain.at(i/100))
  sketch()
}
function drawPoint(e) {
  const rect = pad.getBoundingClientRect()
  const next = {tick: limit(Math.round(599*(e.clientX-rect.left)/rect.width),0,599),
    value: limit(1-(e.clientY-rect.top)/rect.height,0,1)}
  stroke(samples, previous, next)
  previous = next
  sketch()
}
pad.onpointerdown = e => {
  if (!e.isPrimary) return
  pad.setPointerCapture(e.pointerId)
  previous = undefined
  drawPoint(e)
}
pad.onpointermove = e => { if (pad.hasPointerCapture(e.pointerId)) drawPoint(e) }
$('clear').onclick = () => { samples.fill(0); sketch() }
$('apply').onclick = () => {
  load({...score, source: drawing(samples).source})
  $('modal').close()
}
let importId = 0
$('modal').addEventListener('close', () => {
  importId++
  $('choose').disabled = $('demo').disabled = $('manual').disabled = false
})
$('choose').onclick = () => $('upload').click()
$('demo').onclick = () => { load(initial()); $('modal').close() }
$('upload').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  const request = ++importId
  $('choose').disabled = $('demo').disabled = $('manual').disabled = true
  try {
    const project = /\.json$/i.test(file.name)
    if (file.size > (project ? 0.25 : 20) * 1024 * 1024) {
      throw new Error(project ? 'JSON > 256 KiB' : 'Audio > 20 MiB')
    }
    if (project) {
      const data = await open(JSON.parse(await file.text()))
      if (request !== importId) return
      load(data, file.name)
    } else {
      const decoder = new OfflineAudioContext(1, 1, 48000)
      const data = await decoder.decodeAudioData(await file.arrayBuffer())
      if (request !== importId) return
      const channels = Array.from({length: data.numberOfChannels}, (_, i) => data.getChannelData(i))
      const next = recording(channels)
      const buffer = decoder.createBuffer(data.numberOfChannels, duration * 48000, 48000)
      channels.forEach((c, i) => buffer.copyToChannel(c.subarray(0, buffer.length), i))
      load(next, file.name, buffer)
    }
    $('modal').close()
  } catch (error) {
    if (request !== importId) return
    $('modal').close()
    notify(words.importError + error.message)
  }
}

function menu(visible) {
  $('options').hidden = !visible
  $('export').setAttribute('aria-expanded', visible)
}
document.addEventListener('click', e => {
  if (!e.target.closest('.menu')) menu(false)
})
document.addEventListener('keydown', e => {
  if ($('modal').open) return
  if (e.key === 'Escape') { menu(false); $('stage').classList.remove('big') }
  if (e.code === 'Space' && !e.repeat && !e.target.matches('button,input,select')) {
    e.preventDefault()
    $('toggle').click()
  }
})
$('export').onclick = () => { stop(); menu($('options').hidden) }
function download(name, blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  menu(false)
}
$('svg').onclick = () => download('resonance.svg', new Blob([renderPoster(score)], {type: 'image/svg+xml'}))
$('json').onclick = async () => {
  const file = await save(score)
  download('resonance.ren.json', new Blob([JSON.stringify(file)], {type: 'application/json'}))
}
$('png').onclick = () => {
  view.draw(current.lamp, time, score.tint)
  $('canvas').toBlob(blob => download('resonance.png', blob))
}

// Website deep links only set the built-in study's gain, never an imported project.
const percent = options.get('intensity')
if (/^\d{1,3}$/.test(percent) && Number(percent) <= 100) score.patch.factor = Number(percent) / 100
load(score)
$('png').disabled = true
try {
  const {scene} = await import('./scene.mjs')
  view = scene($('canvas'))
  view.size()
  frame(time)
  $('png').disabled = false
} catch (error) {
  console.warn(error)
  showPoster(true)
  $('scene').disabled = true
  notify(words.webglError)
}
