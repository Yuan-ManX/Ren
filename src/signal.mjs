// Portable scalar signals. No files, clocks, network or rendering dependencies.
function pair(value, name) {
  if (!Array.isArray(value) || value.length !== 2 ||
      !Number.isFinite(value[0]) || !Number.isFinite(value[1])) {
    throw new TypeError(name + ' must contain two finite numbers')
  }
  return value
}

export function uniform({values, timeBase, start = 0, step, unit}) {
  const [p, q] = pair(timeBase, 'timeBase')
  if (![p, q, start, step].every(Number.isSafeInteger) || p <= 0 || q <= 0 || step <= 0) {
    throw new RangeError('Use integer ticks, a positive time base and a positive step')
  }
  if (!Array.isArray(values) || values.length === 0 || typeof unit !== 'string' || !unit.trim()) {
    throw new TypeError('Provide nonempty values and a unit')
  }
  const data = Array.from(values)
  if (!data.every(Number.isFinite)) throw new TypeError('All samples must be finite')
  const tick = i => start + step * i
  const seconds = i => tick(i) * p / q
  if (![step * data.length, start * p, tick(data.length) * p].every(Number.isSafeInteger)) {
    throw new RangeError('Tick span exceeds safe integer precision')
  }

  // Hold each value until the next tick. Compare in seconds at exact boundaries
  // so a round trip like 0.29 * 100 = 28.999… does not select the previous bin.
  function index(t) {
    if (!Number.isFinite(t) || t < seconds(0) || t >= seconds(data.length)) {
      throw new RangeError('Time is outside the signal')
    }
    let i = Math.floor((t * q / p - start) / step)
    if (t < seconds(i)) i--
    else if (t >= seconds(i + 1)) i++
    return i
  }

  function derive(ops) {
    function evaluate(t, trace) {
      const i = index(t)
      let value = data[i]
      if (trace) trace.source = {unit, tick: tick(i), timeBase: [p, q], step, value}
      for (const op of ops) {
        const active = op.kind === 'map' || (op.begin <= t && t < op.end)
        if (active) value = op.apply(value)
        if (!Number.isFinite(value)) throw new RangeError('Non-finite signal result')
        if (trace) trace.steps.push({op: op.kind, ...op.parameters(), active, value})
      }
      return value
    }

    return Object.freeze({
      at(t) { return evaluate(t) },
      explain(t) {
        const trace = {time: t, steps: []}
        trace.value = evaluate(t, trace)
        return trace
      },
      map(from, to, {clamp = false} = {}) {
        const [a, b] = pair(from, 'from')
        const [c, d] = pair(to, 'to')
        if (a === b) throw new RangeError('Zero input span')
        if (typeof clamp !== 'boolean') throw new TypeError('clamp must be boolean')
        const parameters = () => ({from: [a, b], to: [c, d], clamp})
        return derive([...ops, {kind: 'map', parameters, apply(x) {
          const u = (x - a) / (b - a)
          return c + (d - c) * (clamp ? Math.min(1, Math.max(0, u)) : u)
        }}])
      },
      scale(factor, {range}) {
        const [begin, end] = pair(range, 'range')
        if (!Number.isFinite(factor) || begin >= end || begin < seconds(0) || end > seconds(data.length)) {
          throw new RangeError('Invalid factor or interval outside signal')
        }
        const parameters = () => ({factor, range: [begin, end]})
        return derive([...ops, {kind: 'scale', parameters, begin, end, apply: x => x * factor}])
      }
    })
  }
  return derive([])
}
