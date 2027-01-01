import { describe, expect, it } from 'vitest'
import {
  MAX_BPM,
  MIN_BPM,
  calculateTapTempo,
  clampBpm,
  computePendulumPosition,
  createDefaultAccents,
  cycleBeatAccent,
  getStepDurationSeconds,
  getTempoMarking,
} from './tempo'

describe('tempo utilities', () => {
  it('clamps BPM to valid range and rounds to integer', () => {
    expect(clampBpm(10)).toBe(MIN_BPM)
    expect(clampBpm(999)).toBe(MAX_BPM)
    expect(clampBpm(120.6)).toBe(121)
    expect(clampBpm(Number.NaN)).toBe(120)
  })

  it('returns standard Italian tempo markings', () => {
    expect(getTempoMarking(44)).toBe('Largo')
    expect(getTempoMarking(72)).toBe('Andante')
    expect(getTempoMarking(96)).toBe('Moderato')
    expect(getTempoMarking(120)).toBe('Allegro')
    expect(getTempoMarking(210)).toBe('Prestissimo')
  })

  it('creates default beat accents with beat 1 accented', () => {
    expect(createDefaultAccents(4)).toEqual(['accent', 'normal', 'normal', 'normal'])
    expect(createDefaultAccents(3)).toEqual(['accent', 'normal', 'normal'])
  })

  it('cycles beat accent states cleanly', () => {
    expect(cycleBeatAccent('accent')).toBe('normal')
    expect(cycleBeatAccent('normal')).toBe('muted')
    expect(cycleBeatAccent('muted')).toBe('accent')
  })

  it('computes accurate subdivision step durations', () => {
    expect(getStepDurationSeconds(120, 1)).toBeCloseTo(0.5, 6)
    expect(getStepDurationSeconds(120, 2)).toBeCloseTo(0.25, 6)
    expect(getStepDurationSeconds(120, 3)).toBeCloseTo(1 / 6, 6)
    expect(getStepDurationSeconds(120, 4)).toBeCloseTo(0.125, 6)
  })

  it('computes rolling tap tempo and resets after silence threshold', () => {
    const t1 = calculateTapTempo([], 1000)
    expect(t1.bpm).toBeNull()
    expect(t1.timestamps).toEqual([1000])

    const t2 = calculateTapTempo(t1.timestamps, 1500)
    expect(t2.bpm).toBe(120)

    const t3 = calculateTapTempo(t2.timestamps, 2000)
    expect(t3.bpm).toBe(120)

    // After > 2000ms gap, sequence resets
    const t4 = calculateTapTempo(t3.timestamps, 5000)
    expect(t4.bpm).toBeNull()
    expect(t4.timestamps).toEqual([5000])
  })

  it('positions pendulum at exact center on beats and alternates right/left', () => {
    // Even beat: center -> right (+1) -> center
    expect(computePendulumPosition(0, 0)).toBeCloseTo(0, 6)
    expect(computePendulumPosition(0.5, 0)).toBeCloseTo(1, 6)
    expect(computePendulumPosition(1, 0)).toBeCloseTo(0, 6)

    // Odd beat: center -> left (-1) -> center
    expect(computePendulumPosition(0, 1)).toBeCloseTo(0, 6)
    expect(computePendulumPosition(0.5, 1)).toBeCloseTo(-1, 6)
    expect(computePendulumPosition(1, 1)).toBeCloseTo(0, 6)
  })
})
