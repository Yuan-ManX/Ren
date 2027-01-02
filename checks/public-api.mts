import { downmix, rms } from 'ren/audio'
import { uniform, type Signal } from 'ren/signal'
import { events } from 'ren/events'

const pcm = downmix([new Float32Array(960)])
const level = rms(pcm, {sampleRate: 48000, windowSize: 480})
const lamp: Signal = uniform(level).map([0, 1], [1, 0]).scale(0.5, {range: [0, 0.01]})
const trace = lamp.explain(0)
const track = events({timeBase: level.timeBase, points: [trace.source]})
const held: number | undefined = track.atTick(0)
const frame: number = track.frames([30000, 1001])[0].frame
// @ts-expect-error A frame rate must include its denominator.
track.frames(24)
// @ts-expect-error A range must have two endpoints.
lamp.scale(2, {range: [1]})
