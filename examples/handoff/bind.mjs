import { uniform } from '../../src/signal.mjs'

function checkSource(level) {
  function invalid(field) {
    throw Object.assign(new Error('INVALID_SOURCE'), {field})
  }
  if (!level || typeof level !== 'object') invalid('level')
  if (!['rms', 'control'].includes(level.unit)) invalid('level.unit')
  if (level.start !== 0) invalid('level.start')
  if (level.step !== 480) invalid('level.step')
  if (!Array.isArray(level.timeBase) || level.timeBase.length !== 2 ||
      level.timeBase[0] !== 1 || level.timeBase[1] !== 48000) invalid('level.timeBase')
  if (!Array.isArray(level.values) || level.values.length !== 600) invalid('level.values')
  const index = level.values.findIndex(v => !Number.isFinite(v) || v < 0 || (level.unit === 'control' && v > 1))
  if (index >= 0) invalid('level.values[' + index + ']')
}

// These two outputs and their edit policy belong to this artwork.
export function bind(project, patch) {
  const {revision, level} = project ?? {}
  if (revision !== 1 || (patch !== undefined && patch?.baseRevision !== revision)) {
    throw new Error('REVISION_CONFLICT')
  }
  checkSource(level)
  const gain = uniform(level).map([0, level.unit === 'control' ? 1 : 0.5], [0, 1], {clamp: true})
  if (patch === undefined) return {posterGain: gain, lamp: gain}
  if (patch.target !== 'stage.key.intensity' ||
      Object.keys(patch).some(k => !['baseRevision', 'target', 'range', 'factor'].includes(k))) {
    throw new Error('UNSUPPORTED_EDIT')
  }
  if (!Number.isFinite(patch.factor) || patch.factor < 0 || patch.factor > 1) {
    throw new Error('INVALID_BINDING')
  }
  const lamp = gain.scale(patch.factor, {range: patch.range})
  return {posterGain: gain, lamp}
}

// The host retains its own renderer and clock.
export function updateLight(light, lamp, seconds) {
  light.intensity = lamp.at(seconds)
}
