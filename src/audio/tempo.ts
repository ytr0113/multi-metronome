export const MIN_BPM = 30
export const MAX_BPM = 260
export const DEFAULT_BPM = 120

export type BeatAccent = 'accent' | 'normal' | 'muted'
export type Subdivision = 1 | 2 | 3 | 4
export type SoundPreset = 'click' | 'wood' | 'beep'

export interface TimeSignature {
  beats: number
  unit: 4 | 8
  label: string
}

export const TIME_SIGNATURES: readonly TimeSignature[] = [
  { beats: 2, unit: 4, label: '2/4' },
  { beats: 3, unit: 4, label: '3/4' },
  { beats: 4, unit: 4, label: '4/4' },
  { beats: 5, unit: 4, label: '5/4' },
  { beats: 6, unit: 8, label: '6/8' },
  { beats: 7, unit: 8, label: '7/8' },
] as const

export const SUBDIVISIONS: readonly { value: Subdivision; label: string; symbol: string }[] = [
  { value: 1, label: '4分音符', symbol: '♩' },
  { value: 2, label: '8分音符', symbol: '♫' },
  { value: 3, label: '3連符', symbol: '3' },
  { value: 4, label: '16分音符', symbol: '♬' },
] as const

export const SOUND_PRESETS: readonly { value: SoundPreset; label: string }[] = [
  { value: 'click', label: 'Click' },
  { value: 'wood', label: 'Wood' },
  { value: 'beep', label: 'Beep' },
] as const

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return DEFAULT_BPM
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)))
}

export function getTempoMarking(bpm: number): string {
  if (bpm < 50) return 'Largo'
  if (bpm < 66) return 'Adagio'
  if (bpm < 78) return 'Andante'
  if (bpm < 104) return 'Moderato'
  if (bpm < 120) return 'Allegretto'
  if (bpm < 152) return 'Allegro'
  if (bpm < 176) return 'Vivace'
  if (bpm < 200) return 'Presto'
  return 'Prestissimo'
}

export function createDefaultAccents(beats: number): BeatAccent[] {
  const safeBeats = Math.max(1, Math.min(12, Math.floor(beats)))
  return Array.from({ length: safeBeats }, (_, index) =>
    index === 0 ? 'accent' : 'normal',
  )
}

export function cycleBeatAccent(current: BeatAccent): BeatAccent {
  switch (current) {
    case 'accent':
      return 'normal'
    case 'normal':
      return 'muted'
    case 'muted':
      return 'accent'
  }
}

export function getStepDurationSeconds(
  bpm: number,
  subdivision: Subdivision,
): number {
  const safeBpm = clampBpm(bpm)
  return 60 / safeBpm / subdivision
}

export interface TapTempoResult {
  bpm: number | null
  timestamps: number[]
}

export function calculateTapTempo(
  previousTimestamps: readonly number[],
  nowMs: number,
  resetThresholdMs = 2000,
  maxSamples = 5,
): TapTempoResult {
  const lastTap = previousTimestamps[previousTimestamps.length - 1]
  const activeTaps =
    lastTap !== undefined && nowMs - lastTap > resetThresholdMs
      ? [nowMs]
      : [...previousTimestamps, nowMs].slice(-maxSamples)

  if (activeTaps.length < 2) {
    return { bpm: null, timestamps: activeTaps }
  }

  let totalInterval = 0
  for (let i = 1; i < activeTaps.length; i += 1) {
    totalInterval += activeTaps[i] - activeTaps[i - 1]
  }
  const averageIntervalMs = totalInterval / (activeTaps.length - 1)
  if (averageIntervalMs <= 0) {
    return { bpm: null, timestamps: activeTaps }
  }

  return {
    bpm: clampBpm(60000 / averageIntervalMs),
    timestamps: activeTaps,
  }
}

/**
 * Computes normalized horizontal pendulum position in [-1, 1] for a beat cycle.
 * Crosses exact center (0) at progress = 0 and 1 (on each main beat click),
 * alternating rightward (+1) on even beats and leftward (-1) on odd beats.
 */
export function computePendulumPosition(
  progress: number,
  mainBeatNumber: number,
): number {
  const clamped = Math.max(0, Math.min(1, progress))
  const direction = mainBeatNumber % 2 === 0 ? 1 : -1
  return direction * Math.sin(Math.PI * clamped)
}

