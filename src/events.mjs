// Numeric cues on an integer clock. Simultaneous cues retain input order.
function positivePair(pair) {
  if (!Array.isArray(pair) || pair.length !== 2 ||
      !Array.from(pair).every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new RangeError('Expected a positive integer ratio')
  }
  return pair
}

export function events({timeBase, points}) {
  const [p, q] = positivePair(timeBase)
  if (!Array.isArray(points)) throw new TypeError('Expected an array of cues')
  const ordered = Array.from(points, point => {
    if (!Number.isSafeInteger(point?.tick) || point.tick < 0 || !Number.isFinite(point.value)) {
      throw new RangeError('Expected a nonnegative tick and a finite value')
    }
    return Object.freeze({tick: point.tick, value: point.value})
  }).sort((a, b) => a.tick - b.tick)

  function bound(tick, inclusive) {
    if (!Number.isSafeInteger(tick)) throw new RangeError('Expected an integer tick')
    let lo = 0, hi = ordered.length
    while (lo < hi) {
      const mid = Math.floor((hi + lo) / 2)
      const t = ordered[mid].tick
      if (t < tick || (inclusive && t === tick)) lo = mid + 1
      else hi = mid
    }
    return lo
  }

  return Object.freeze({
    atTick(tick) { return ordered[bound(tick, true) - 1]?.value },
    between(start, end) {
      if (end < start) throw new RangeError('Reversed tick interval')
      return ordered.slice(bound(start, false), bound(end, false))
    },
    // First frame whose start is at or after the cue. Never round via a preview fps.
    frames(rate) {
      const [n, d] = positivePair(rate)
      const multiplier = BigInt(p) * BigInt(n)
      const divisor = BigInt(q) * BigInt(d)
      return ordered.map(point => {
        const frame = Number((BigInt(point.tick) * multiplier + divisor - 1n) / divisor)
        if (!Number.isSafeInteger(frame)) throw new RangeError('Frame index exceeds safe range')
        return {...point, frame}
      })
    }
  })
}
