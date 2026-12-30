import {
  type BeatAccent,
  type SoundPreset,
  type Subdivision,
  clampBpm,
  getStepDurationSeconds,
} from './tempo'

export interface MetronomeConfig {
  bpm: number
  accents: BeatAccent[]
  subdivision: Subdivision
  sound: SoundPreset
  volume: number
}

export interface BeatTickEvent {
  beatIndex: number
  subdivisionIndex: number
  accent: BeatAccent
  isMainBeat: boolean
  stepSequence: number
}

interface ScheduledVisualTick extends BeatTickEvent {
  time: number
}

const LOOKAHEAD_INTERVAL_MS = 25
const SCHEDULE_AHEAD_SECONDS = 0.1

/**
 * Sample-accurate Web Audio API metronome engine using a lookahead scheduler.
 * Audio clicks are scheduled directly on the AudioContext timeline while UI ticks
 * are synchronized via requestAnimationFrame against AudioContext.currentTime.
 */
export class MetronomeEngine {
  private audioCtx: AudioContext | null = null
  private config: MetronomeConfig
  private onTick: (event: BeatTickEvent) => void

  private isRunning = false
  private schedulerTimerId: number | null = null
  private rafId: number | null = null

  private nextNoteTime = 0
  private currentBeat = 0
  private currentSubdivision = 0
  private stepSequence = 0
  private visualQueue: ScheduledVisualTick[] = []

  constructor(config: MetronomeConfig, onTick: (event: BeatTickEvent) => void) {
    this.config = { ...config, accents: [...config.accents] }
    this.onTick = onTick
  }

  public updateConfig(next: Partial<MetronomeConfig>): void {
    this.config = {
      ...this.config,
      ...next,
      bpm: next.bpm !== undefined ? clampBpm(next.bpm) : this.config.bpm,
      accents: next.accents ? [...next.accents] : this.config.accents,
    }
    if (this.currentBeat >= this.config.accents.length) {
      this.currentBeat = 0
    }
    if (this.currentSubdivision >= this.config.subdivision) {
      this.currentSubdivision = 0
    }
  }

  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioContextCtor) return null

    if (!this.audioCtx) {
      this.audioCtx = new AudioContextCtor()
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume()
    }

    // Play an inaudible 1-sample buffer to reliably unlock iOS Safari audio
    try {
      const buffer = this.audioCtx.createBuffer(1, 1, 22050)
      const source = this.audioCtx.createBufferSource()
      source.buffer = buffer
      source.connect(this.audioCtx.destination)
      source.start(0)
    } catch {
      // Ignore if context is already active or restricted
    }

    return this.audioCtx
  }

  public start(): void {
    if (this.isRunning) return
    const ctx = this.unlock()
    if (!ctx) return

    this.isRunning = true
    this.currentBeat = 0
    this.currentSubdivision = 0
    this.stepSequence = 0
    this.visualQueue = []
    this.nextNoteTime = ctx.currentTime + 0.04

    this.scheduler()
    this.schedulerTimerId = window.setInterval(
      () => this.scheduler(),
      LOOKAHEAD_INTERVAL_MS,
    )
    this.pumpVisualTicks()
  }

  public stop(): void {
    this.isRunning = false
    if (this.schedulerTimerId !== null) {
      window.clearInterval(this.schedulerTimerId)
      this.schedulerTimerId = null
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    this.visualQueue = []
  }

  public dispose(): void {
    this.stop()
    if (this.audioCtx) {
      void this.audioCtx.close()
      this.audioCtx = null
    }
  }

  private scheduler(): void {
    if (!this.isRunning || !this.audioCtx) return

    while (
      this.nextNoteTime <
      this.audioCtx.currentTime + SCHEDULE_AHEAD_SECONDS
    ) {
      this.scheduleStep(
        this.currentBeat,
        this.currentSubdivision,
        this.nextNoteTime,
      )
      this.advanceStep()
    }
  }

  private advanceStep(): void {
    const stepDuration = getStepDurationSeconds(
      this.config.bpm,
      this.config.subdivision,
    )
    this.nextNoteTime += stepDuration

    this.currentSubdivision += 1
    if (this.currentSubdivision >= this.config.subdivision) {
      this.currentSubdivision = 0
      this.currentBeat =
        (this.currentBeat + 1) % Math.max(1, this.config.accents.length)
    }
  }

  private scheduleStep(
    beatIndex: number,
    subdivisionIndex: number,
    time: number,
  ): void {
    const accent = this.config.accents[beatIndex] ?? 'normal'
    const isMainBeat = subdivisionIndex === 0
    this.stepSequence += 1

    this.visualQueue.push({
      beatIndex,
      subdivisionIndex,
      accent,
      isMainBeat,
      stepSequence: this.stepSequence,
      time,
    })

    if (accent === 'muted' || this.config.volume <= 0.001) {
      return
    }

    if (this.audioCtx) {
      this.synthesizeClick(this.audioCtx, time, accent, isMainBeat)
    }
  }

  private synthesizeClick(
    ctx: AudioContext,
    time: number,
    accent: BeatAccent,
    isMainBeat: boolean,
  ): void {
    const masterVolume = Math.max(0, Math.min(1, this.config.volume))
    const level = !isMainBeat ? 0.34 : accent === 'accent' ? 1.0 : 0.66
    const gainPeak = Math.max(0.001, masterVolume * level * 0.72)

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    if (this.config.sound === 'wood') {
      // Warm resonant woodblock-like percussive click
      const baseFreq = !isMainBeat ? 620 : accent === 'accent' ? 1180 : 840
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(baseFreq * 1.15, time)
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.75, time + 0.035)

      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(baseFreq, time)
      filter.Q.setValueAtTime(2.8, time)

      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.linearRampToValueAtTime(gainPeak * 1.25, time + 0.002)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)

      osc.start(time)
      osc.stop(time + 0.06)
      return
    }

    if (this.config.sound === 'beep') {
      // Clean studio sine ping
      const freq = !isMainBeat ? 660 : accent === 'accent' ? 1320 : 880
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, time)

      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.linearRampToValueAtTime(gainPeak * 0.85, time + 0.003)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.065)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(time)
      osc.stop(time + 0.07)
      return
    }

    // Default: crisp digital studio click (tight pitch drop + short transient)
    const startFreq = !isMainBeat ? 920 : accent === 'accent' ? 1960 : 1280
    const endFreq = !isMainBeat ? 480 : accent === 'accent' ? 980 : 680

    osc.type = 'sine'
    osc.frequency.setValueAtTime(startFreq, time)
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.018)

    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.linearRampToValueAtTime(gainPeak, time + 0.0015)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.036)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(time)
    osc.stop(time + 0.04)
  }

  private pumpVisualTicks = (): void => {
    if (!this.isRunning || !this.audioCtx) return

    const currentTime = this.audioCtx.currentTime
    let latestDueTick: ScheduledVisualTick | null = null

    while (
      this.visualQueue.length > 0 &&
      this.visualQueue[0].time <= currentTime + 0.015
    ) {
      latestDueTick = this.visualQueue.shift() ?? null
    }

    if (latestDueTick) {
      this.onTick({
        beatIndex: latestDueTick.beatIndex,
        subdivisionIndex: latestDueTick.subdivisionIndex,
        accent: latestDueTick.accent,
        isMainBeat: latestDueTick.isMainBeat,
        stepSequence: latestDueTick.stepSequence,
      })
    }

    this.rafId = window.requestAnimationFrame(this.pumpVisualTicks)
  }
}
