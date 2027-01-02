import {readFileSync} from 'node:fs'
import {bind, updateLight} from './bind.mjs'
import {poster} from './poster.mjs'

function replay() {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const patch = JSON.parse(readFileSync(process.argv[2] ?? new URL('./dim.json', import.meta.url), 'utf8'))
  const original = bind(input)
  const {posterGain, lamp} = bind(input, patch)
  const [begin, end] = patch.range

  // The poster has its own binding. Re-evaluate it as a regression oracle.
  const options = {manual: input.level.unit === 'control'}
  const before = poster(original.posterGain, options)
  const after = poster(posterGain, options)
  if (before !== after) throw new Error('POSTER_CHANGED')
  const light = {intensity: 0}
  const samples = [24, 60].map(fps => {
    let changed = 0
    for (let n = 0; n < 6 * fps; n++) {
      const t = n / fps
      const base = original.lamp.at(t)
      updateLight(light, lamp, t)
      const expected = t >= begin && t < end ? base * patch.factor : base
      if (light.intensity !== expected) throw new Error('UNEXPECTED_LIGHT_VALUE')
      if (light.intensity !== base) changed++
    }
    return {fps, changed, unchanged: 6 * fps - changed}
  })
  if (process.argv[3] === '--poster') return process.stdout.write(after)
  console.log(JSON.stringify({
    ok: true, revision: input.revision, patch, samples,
    atThreeSeconds: lamp.explain(3), posterEqual: true,
    unchecked: ['rendered light pixels', 'cross-agent handoff']
  }, null, 2))
}

try {
  replay()
} catch (error) {
  console.log(JSON.stringify({ok: false, error: error.message, field: error.field}))
  process.exitCode = 1
}
