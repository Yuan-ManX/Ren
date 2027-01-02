import { downmix, rms } from '../../src/audio.mjs'
import { events } from '../../src/events.mjs'
import { fixture } from '../handoff/fixture.mjs'
import { bind } from '../handoff/bind.mjs'
import { poster } from '../handoff/poster.mjs'

export const format = 'ren.resonance/1'
export const duration = 6
export const tints = ['#ff8454', '#ffcf85', '#baf4d9', '#89bcff', '#d6a6ff', '#fff6ed']
const defaultEdit = () => ({baseRevision: 1, target: 'stage.key.intensity', range: [2, 4], factor: 0.5})

export function initial(source = fixture()) {
  return {source, patch: defaultEdit(), tint: tints[0]}
}

// The browser decodes at 48 kHz. A short recording leaves a silent tail.
export function recording(channels) {
  const pcm = downmix(channels.map(c => c.subarray(0, 48000 * duration)))
  const clip = new Float32Array(48000 * duration)
  clip.set(pcm)
  return initial({revision: 1, level: rms(clip, {sampleRate: 48000, windowSize: 480})})
}

// Resolve a sparse gesture into the same 100 Hz grid as the audio envelope.
// Linear interpolation fills gaps even when the pointer moves backwards.
export function stroke(values, previous, next) {
  const from = previous ?? next
  const steps = Math.abs(next.tick - from.tick)
  for (let i = 0; i < steps; i++) {
    values[from.tick + i * Math.sign(next.tick - from.tick)] =
      from.value + (next.value - from.value) * (i / steps)
  }
  values[next.tick] = next.value
}

export function drawing(values) {
  const source = {revision: 1, level: {
    unit: 'control', timeBase: [1, 48000], step: 480, start: 0, values: [...values]
  }}
  bind(source)
  return initial(source)
}

function fields(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.split(' ').length ||
      !keys.split(' ').every(k => Object.hasOwn(value, k))) {
    throw new Error('INVALID_FORMAT')
  }
}

// Persist no binary media, filenames, paths, executable code or view state.
function canonical({source, patch, tint}) {
  fields(source, 'revision level')
  fields(source.level, 'unit start step timeBase values')
  fields(patch, 'baseRevision target range factor')
  bind(source, patch)
  if (!tints.includes(tint)) throw new Error('INVALID_TINT')
  const {unit, start, step, timeBase, values} = source.level
  const {baseRevision, target, range, factor} = patch
  if (!range.every(t => Number(t.toFixed(2)) === t)) throw new Error('USE_CENTISECONDS')
  return {format, source: {revision: 1, level: {unit, start, step, timeBase: [...timeBase], values: [...values]}},
    patch: {baseRevision, target, range: [...range], factor}, tint}
}

// A content revision detects stale edits. It does not authenticate the author.
export async function save(score) {
  const content = canonical(score)
  const bytes = new TextEncoder().encode(JSON.stringify(content))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const version = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('')
  return {...content, version}
}

export async function open(data) {
  fields(data, 'format source patch tint version')
  if (data.format !== format) throw new Error('UNSUPPORTED_FORMAT')
  const file = await save(data)
  if (file.version !== data.version) throw new Error('CONTENT_CHANGED')
  return file
}

export async function edit(file, request) {
  fields(request, 'version patch')
  const current = await open(file)
  if (request.version !== current.version) throw new Error('REVISION_CONFLICT')
  return save({...current, patch: request.patch})
}

export function inspect(file, t) {
  const {source, patch, version, tint} = file
  const {lamp, posterGain} = bind(source, patch)
  return {format, version, tint, seconds: t, duration, edit: {version, patch},
    posterGain: posterGain.at(t), light: lamp.explain(t)}
}

export function renderPoster(score) {
  return poster(bind(score.source, score.patch).posterGain, {manual: score.source.level.unit === 'control'})
}

export function verify(file) {
  const {source, patch} = file
  const base = bind(source)
  const {lamp} = bind(source, patch)
  const [begin, end] = patch.range
  const cues = events({timeBase: [1, 100], points: [
    {tick: Math.round(begin * 100), value: patch.factor},
    {tick: Math.round(end * 100), value: 1}
  ]})
  const samples = [[24, 1], [60, 1], [30000, 1001]].map(fps => {
    const [{frame: from}, {frame: until}] = cues.frames(fps)
    const frames = Math.ceil(duration * fps[0] / fps[1])
    let changed = 0
    for (let n = 0; n < frames; n++) {
      const time = n * fps[1] / fps[0]
      const original = base.lamp.at(time)
      const expected = n >= from && n < until ? original * patch.factor : original
      const actual = lamp.at(time)
      if (actual !== expected) throw new Error('LIGHT_MISMATCH')
      if (actual !== original) changed++
    }
    return {fps, frames, from, until, changed, unchanged: frames - changed}
  })
  if (renderPoster({source}) !== renderPoster(file)) throw new Error('POSTER_CHANGED')
  return {ok: true, version: file.version, samples, posterEqual: true,
    unchecked: ['rendered pixels', 'audio content', 'cross-agent handoff']}
}
