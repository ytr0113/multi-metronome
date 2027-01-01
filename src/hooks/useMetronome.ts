import { useCallback, useEffect, useRef, useState } from 'react'
import { type BeatTickEvent, MetronomeEngine } from '../audio/metronomeEngine'
import {
  type BeatAccent,
  type BeatUnit,
  DEFAULT_BPM,
  DEFAULT_TIME_SIGNATURE,
  type SoundPreset,
  type Subdivision,
  type TimeSignature,
  calculateTapTempo,
  clampBeats,
  clampBpm,
  createDefaultAccents,
  cycleBeatAccent,
  isValidBeatUnit,
  resizeAccents,
} from '../audio/tempo'

interface PersistedSettings {
  bpm: number
  beats: number
  unit: BeatUnit
  subdivision: Subdivision
  sound: SoundPreset
  volume: number
}

const STORAGE_KEY = 'multi-metronome:v1'

function loadSettings(): PersistedSettings {
  const fallback: PersistedSettings = {
    bpm: DEFAULT_BPM,
    beats: DEFAULT_TIME_SIGNATURE.beats,
    unit: DEFAULT_TIME_SIGNATURE.unit,
    subdivision: 1,
    sound: 'click',
    volume: 0.85,
  }
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PersistedSettings> & {
      signatureLabel?: string
    }

    let beats = fallback.beats
    let unit: BeatUnit = fallback.unit

    if (typeof parsed.beats === 'number') {
      beats = clampBeats(parsed.beats)
    } else if (typeof parsed.signatureLabel === 'string') {
      const [numRaw, denRaw] = parsed.signatureLabel.split('/').map(Number)
      if (Number.isFinite(numRaw)) beats = clampBeats(numRaw)
      if (isValidBeatUnit(denRaw)) unit = denRaw
    }

    if (isValidBeatUnit(parsed.unit)) {
      unit = parsed.unit
    }

    const validSub: Subdivision =
      parsed.subdivision === 1 ||
      parsed.subdivision === 2 ||
      parsed.subdivision === 3 ||
      parsed.subdivision === 4
        ? parsed.subdivision
        : fallback.subdivision
    const validSound: SoundPreset =
      parsed.sound === 'click' || parsed.sound === 'wood' || parsed.sound === 'beep'
        ? parsed.sound
        : fallback.sound
    const validVolume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : fallback.volume
    return {
      bpm: clampBpm(parsed.bpm ?? fallback.bpm),
      beats,
      unit,
      subdivision: validSub,
      sound: validSound,
      volume: validVolume,
    }
  } catch {
    return fallback
  }
}

export function useMetronome() {
  const [initial] = useState<PersistedSettings>(loadSettings)

  const [bpm, setBpmState] = useState<number>(initial.bpm)
  const [signature, setSignatureState] = useState<TimeSignature>({
    beats: initial.beats,
    unit: initial.unit,
  })
  const [accents, setAccents] = useState<BeatAccent[]>(() =>
    createDefaultAccents(initial.beats),
  )
  const [subdivision, setSubdivision] = useState<Subdivision>(initial.subdivision)
  const [sound, setSound] = useState<SoundPreset>(initial.sound)
  const [volume, setVolume] = useState<number>(initial.volume)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [activeTick, setActiveTick] = useState<BeatTickEvent | null>(null)
  const [tapCount, setTapCount] = useState<number>(0)

  const engineRef = useRef<MetronomeEngine | null>(null)
  const tapTimestampsRef = useRef<number[]>([])
  const tapResetTimerRef = useRef<number | null>(null)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new MetronomeEngine(
        {
          bpm,
          accents,
          subdivision,
          sound,
          volume,
        },
        (tick) => {
          setActiveTick(tick)
        },
      )
    }
    return engineRef.current
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Sync live configuration updates into the audio engine
  useEffect(() => {
    engineRef.current?.updateConfig({
      bpm,
      accents,
      subdivision,
      sound,
      volume,
    })
  }, [bpm, accents, subdivision, sound, volume])

  // Persist lightweight user settings
  useEffect(() => {
    try {
      const payload: PersistedSettings = {
        bpm,
        beats: signature.beats,
        unit: signature.unit,
        subdivision,
        sound,
        volume,
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [bpm, signature.beats, signature.unit, subdivision, sound, volume])

  // Keep mobile screen awake while metronome is actively running
  useEffect(() => {
    const requestWakeLock = async () => {
      if (!isPlaying || !('wakeLock' in navigator)) return
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen')
      } catch {
        // Wake lock may be denied by power saver or unsupported browser
      }
    }

    const releaseWakeLock = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release()
        } catch {
          // Ignore release failure
        }
        wakeLockRef.current = null
      }
    }

    if (isPlaying) {
      void requestWakeLock()
    } else {
      void releaseWakeLock()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isPlaying) {
        void requestWakeLock()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      void releaseWakeLock()
    }
  }, [isPlaying])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (tapResetTimerRef.current !== null) {
        window.clearTimeout(tapResetTimerRef.current)
      }
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [])

  const setBpm = useCallback((next: number | ((prev: number) => number)) => {
    setBpmState((prev) =>
      clampBpm(typeof next === 'function' ? next(prev) : next),
    )
  }, [])

  const nudgeBpm = useCallback((delta: number) => {
    setBpmState((prev) => clampBpm(prev + delta))
  }, [])

  const setBeats = useCallback((nextBeats: number) => {
    const safeBeats = clampBeats(nextBeats)
    setSignatureState((prev) => ({ ...prev, beats: safeBeats }))
    setAccents((prev) => resizeAccents(prev, safeBeats))
  }, [])

  const setUnit = useCallback((nextUnit: BeatUnit) => {
    if (!isValidBeatUnit(nextUnit)) return
    setSignatureState((prev) => ({ ...prev, unit: nextUnit }))
  }, [])

  const toggleBeatAccent = useCallback((index: number) => {
    setAccents((prev) =>
      prev.map((item, i) => (i === index ? cycleBeatAccent(item) : item)),
    )
  }, [])

  const applyPreset = useCallback(
    (preset: {
      bpm: number
      beats: number
      unit: BeatUnit
      accents: BeatAccent[]
      subdivision: Subdivision
      sound: SoundPreset
    }) => {
      const safeBeats = clampBeats(preset.beats)
      const safeUnit = isValidBeatUnit(preset.unit) ? preset.unit : 4
      setBpmState(clampBpm(preset.bpm))
      setSignatureState({ beats: safeBeats, unit: safeUnit })
      setAccents(
        preset.accents.length === safeBeats
          ? [...preset.accents]
          : createDefaultAccents(safeBeats),
      )
      setSubdivision(preset.subdivision)
      setSound(preset.sound)
    },
    [],
  )

  const togglePlay = useCallback(() => {
    const engine = getEngine()
    engine.updateConfig({ bpm, accents, subdivision, sound, volume })

    setIsPlaying((prev) => {
      if (prev) {
        engine.stop()
        setActiveTick(null)
        return false
      }
      engine.start()
      return true
    })
  }, [accents, bpm, getEngine, sound, subdivision, volume])

  const tapTempo = useCallback(() => {
    const now = performance.now()
    const result = calculateTapTempo(tapTimestampsRef.current, now)
    tapTimestampsRef.current = result.timestamps
    setTapCount(result.timestamps.length)

    if (result.bpm !== null) {
      setBpmState(result.bpm)
    }

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10)
      } catch {
        // Ignore on unsupported devices
      }
    }

    if (tapResetTimerRef.current !== null) {
      window.clearTimeout(tapResetTimerRef.current)
    }
    tapResetTimerRef.current = window.setTimeout(() => {
      tapTimestampsRef.current = []
      setTapCount(0)
    }, 2000)
  }, [])

  // Keyboard shortcuts for desktop convenience
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        togglePlay()
      } else if (event.key === 'ArrowUp' || event.key === '+') {
        event.preventDefault()
        nudgeBpm(1)
      } else if (event.key === 'ArrowDown' || event.key === '-') {
        event.preventDefault()
        nudgeBpm(-1)
      } else if (event.key.toLowerCase() === 't') {
        event.preventDefault()
        tapTempo()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [nudgeBpm, tapTempo, togglePlay])

  const getPendulumSnapshot = useCallback(() => {
    if (!engineRef.current) {
      return {
        position: 0,
        centerImpact: 0,
        accent: 'normal' as const,
        isRunning: false,
      }
    }
    return engineRef.current.getPendulumSnapshot()
  }, [])

  return {
    bpm,
    setBpm,
    nudgeBpm,
    signature,
    setBeats,
    setUnit,
    accents,
    toggleBeatAccent,
    subdivision,
    setSubdivision,
    sound,
    setSound,
    volume,
    setVolume,
    isPlaying,
    togglePlay,
    activeTick,
    tapTempo,
    tapCount,
    getPendulumSnapshot,
    applyPreset,
  }
}
