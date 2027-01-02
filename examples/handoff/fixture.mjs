import { rms } from '../../src/audio.mjs'

// Six seconds of deterministic test noise. The preview only needs its envelope.
export function fixture() {
  const sampleRate = 48000
  const pcm = new Float32Array(sampleRate * 6)
  let seed = 17
  for (let i = 0; i < pcm.length; i++) {
    const t = i / sampleRate
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const amplitude = 0.46 + 0.24 * Math.sin(2 * Math.PI * t) + 0.16 * Math.sin(5 * Math.PI * t)
    pcm[i] = amplitude * (seed / 2 ** 31 - 1)
  }
  return {revision: 1, level: rms(pcm, {sampleRate, windowSize: 480})}
}
