import type { UniformData } from './signal.mjs'
export type PCM = Float32Array | Float64Array

export function downmix(channels: readonly PCM[]): Float32Array
export function rms(pcm: PCM, options: { sampleRate: number, windowSize: number }):
  UniformData & { unit: 'rms', start: 0, values: number[], timeBase: [1, number] }
