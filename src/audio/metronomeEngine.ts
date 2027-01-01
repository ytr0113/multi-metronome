import {
  type BeatAccent,
  type SoundPreset,
  type Subdivision,
  clampBpm,
  computePendulumPosition,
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

export interface PendulumSnapshot {
  position: number
  centerImpact: number
  accent: BeatAccent
  isRunning: boolean
}

interface ScheduledVisualTick extends BeatTickEvent {
  time: number
}

interface ScheduledMainBeat {
  beatNumber: number
  time: number
  duration: number
  accent: BeatAccent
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
  private mainBeatCounter = 0
  private visualQueue: ScheduledVisualTick[] = []
  private mainBeatTimeline: ScheduledMainBeat[] = []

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
    this.mainBeatCounter = 0
    this.visualQueue = []
    this.mainBeatTimeline = []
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
    this.mainBeatTimeline = []
  }

  public dispose(): void {
    this.stop()
    if (this.audioCtx) {
      void this.audioCtx.close()
      this.audioCtx = null
    }
  }

  public getPendulumSnapshot(): PendulumSnapshot {
    if (
      !this.isRunning ||
      !this.audioCtx ||
      this.mainBeatTimeline.length === 0
    ) {
      return {
        position: 0,
        centerImpact: 0,
        accent: 'normal',
        isRunning: false,
      }
    }

    const now = this.audioCtx.currentTime
    while (
      this.mainBeatTimeline.length > 1 &&
      this.mainBeatTimeline[1].time <= now
    ) {
      this.mainBeatTimeline.shift()
    }

    const current = this.mainBeatTimeline[0]
    const next = this.mainBeatTimeline[1]

    if (now < current.time) {
      return {
        position: 0,
        centerImpact: 0,
        accent: current.accent,
        isRunning: true,
      }
    }

    const endTime = next ? next.time : current.time + current.duration
    const interval = Math.max(0.05, endTime - current.time)
    const progress = Math.max(0, Math.min(1, (now - current.time) / interval))
    const position = computePendulumPosition(progress, current.beatNumber)
    const timeSinceBeat = now - current.time
    const centerImpact =
      current.accent === 'muted' ? 0 : Math.max(0, 1 - timeSinceBeat / 0.15)

    return {
      position,
      centerImpact,
      accent: current.accent,
      isRunning: true,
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

    if (isMainBeat) {
      this.mainBeatTimeline.push({
        beatNumber: this.mainBeatCounter,
        time,
        duration: 60 / clampBpm(this.config.bpm),
        accent,
      })
      this.mainBeatCounter += 1
    }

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
