import type { Pair } from './signal.mjs'
export type Cue = Readonly<{ tick: number, value: number }>
export interface EventTrack {
  atTick(tick: number): number | undefined
  between(start: number, end: number): Cue[]
  frames(fps: Pair): (Cue & {frame: number})[]
}
export function events(data: { timeBase: Pair, points: readonly Cue[] }): EventTrack
