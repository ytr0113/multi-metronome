import { useCallback, useEffect, useRef } from 'react'
import { BookmarkPlus } from 'lucide-react'
import { MAX_BPM, MIN_BPM, getTempoMarking } from '../audio/tempo'

interface TempoDialProps {
  bpm: number
  isPlaying: boolean
  isDownbeatFlash: boolean
  activePresetTitle?: string | null
  onChangeBpm: (bpm: number) => void
  onNudgeBpm: (delta: number) => void
  onSaveClick: () => void
}

function useHoldRepeat(callback: () => void) {
  const timeoutRef = useRef<number | null>(null)
  const intervalRef = useRef<number | null>(null)
  const callbackRef = useRef(callback)
  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  const stop = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const start = useCallback(() => {
    stop()
    callbackRef.current()
    timeoutRef.current = window.setTimeout(() => {
      intervalRef.current = window.setInterval(() => {
        callbackRef.current()
      }, 75)
    }, 340)
  }, [stop])

  useEffect(() => stop, [stop])

  return { start, stop }
}

interface NudgeButtonProps {
  id: string
  delta: number
  label: string
  onNudge: (delta: number) => void
}

function NudgeButton({ id, delta, label, onNudge }: NudgeButtonProps) {
  const { start, stop } = useHoldRepeat(() => onNudge(delta))

  return (
    <button
      id={id}
      type="button"
      className="nudge-btn"
      onPointerDown={(e) => {
        e.preventDefault()
        start()
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onNudge(delta)
        }
      }}
      aria-label={`BPMを${delta > 0 ? `+${delta}` : delta}変更`}
    >
      {label}
    </button>
  )
}

export function TempoDial({
  bpm,
  isPlaying,
  isDownbeatFlash,
  activePresetTitle,
  onChangeBpm,
  onNudgeBpm,
  onSaveClick,
}: TempoDialProps) {
  const marking = getTempoMarking(bpm)
  const progressPercent = ((bpm - MIN_BPM) / (MAX_BPM - MIN_BPM)) * 100

  return (
    <section className="tempo-section" aria-label="テンポ調整">
      <button
        id="open-save-preset"
        type="button"
        className="tempo-save-btn"
        onClick={onSaveClick}
        aria-label="現在のテンポを保存"
        title="現在のテンポをタイトル付きで保存"
      >
        <BookmarkPlus size={14} />
        <span>保存</span>
      </button>

      <div className="tempo-readout">
        <div className="tempo-meta">
          <span
            className={`status-dot ${isPlaying ? 'is-running' : ''} ${isDownbeatFlash ? 'is-flash' : ''}`}
            aria-hidden="true"
          />
          <span className="tempo-marking">
            {activePresetTitle ? activePresetTitle : marking}
          </span>
        </div>

        <div className="bpm-display" aria-live="polite">
          <span className="bpm-value" id="bpm-value">
            {bpm}
          </span>
          <span className="bpm-unit">BPM</span>
        </div>
      </div>

      <div className="slider-wrap">
        <input
          id="bpm-slider"
          type="range"
          min={MIN_BPM}
          max={MAX_BPM}
          step={1}
          value={bpm}
          onChange={(e) => onChangeBpm(Number(e.target.value))}
          className="bpm-slider"
          style={{ '--slider-progress': `${progressPercent}%` } as React.CSSProperties}
          aria-label="BPMスライダー"
        />
        <div className="slider-scale" aria-hidden="true">
          <span>{MIN_BPM}</span>
          <span>120</span>
          <span>{MAX_BPM}</span>
        </div>
      </div>

      <div className="nudge-row">
        <NudgeButton id="bpm-minus-5" delta={-5} label="-5" onNudge={onNudgeBpm} />
        <NudgeButton id="bpm-minus-1" delta={-1} label="-1" onNudge={onNudgeBpm} />
        <NudgeButton id="bpm-plus-1" delta={1} label="+1" onNudge={onNudgeBpm} />
        <NudgeButton id="bpm-plus-5" delta={5} label="+5" onNudge={onNudgeBpm} />
      </div>
    </section>
  )
}
