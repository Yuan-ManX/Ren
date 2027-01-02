export type Pair = readonly [number, number]
export interface UniformData {
  unit: string
  timeBase: Pair
  start?: number
  step: number
  values: readonly number[]
}
export type TraceStep = { active: boolean, value: number } & (
  | { op: 'scale', range: Pair, factor: number }
  | { op: 'map', from: Pair, to: Pair, clamp: boolean }
)
export interface Signal {
  at(seconds: number): number
  explain(seconds: number): {
    time: number
    source: { unit: string, tick: number, timeBase: Pair, step: number, value: number }
    steps: TraceStep[]
    value: number
  }
  map(from: Pair, to: Pair, options?: { clamp?: boolean }): Signal
  scale(factor: number, options: { range: Pair }): Signal
}
export function uniform(data: UniformData): Signal
