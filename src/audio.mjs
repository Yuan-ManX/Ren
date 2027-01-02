// Average channels at each sample before measuring the resulting mono signal.
export function downmix(channels) {
  if (!Array.isArray(channels) || !channels.length) throw new TypeError('Expected PCM channels')
  const size = channels[0]?.length
  if (!size || !channels.every(c => (c instanceof Float32Array || c instanceof Float64Array) && c.length === size)) {
    throw new TypeError('Expected nonempty, equally sized floating-point channels')
  }
  const mono = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    let sum = 0
    for (const c of channels) sum += c[i]
    mono[i] = sum / channels.length
    if (!Number.isFinite(mono[i])) throw new RangeError('Invalid PCM at sample ' + i)
  }
  return mono
}

// One non-overlapping RMS value per complete window of mono PCM.
export function rms(pcm, {sampleRate, windowSize}) {
  if (!(pcm instanceof Float32Array || pcm instanceof Float64Array)) {
    throw new TypeError('Expected mono floating-point PCM')
  }
  if (![sampleRate, windowSize].every(n => Number.isSafeInteger(n) && n > 0) ||
      !pcm.length || pcm.length % windowSize) {
    throw new RangeError('Provide a positive rate and a whole number of windows')
  }
  const values = []
  for (let i = 0; i < pcm.length; i += windowSize) {
    let sum = 0
    for (let j = i; j < i + windowSize; j++) sum += pcm[j] ** 2
    if (!Number.isFinite(sum)) throw new RangeError('Invalid PCM energy at sample ' + i)
    values.push(Math.sqrt(sum / windowSize))
  }
  return {unit: 'rms', timeBase: [1, sampleRate], start: 0, step: windowSize, values}
}
