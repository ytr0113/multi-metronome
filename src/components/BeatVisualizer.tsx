import type { CSSProperties } from 'react'
import type { BeatTickEvent } from '../audio/metronomeEngine'
import type { BeatAccent } from '../audio/tempo'

interface BeatVisualizerProps {
  accents: BeatAccent[]
  activeTick: BeatTickEvent | null
  isPlaying: boolean
  onToggleAccent: (index: number) => void
}

const ACCENT_LABEL: Record<BeatAccent, string> = {
  accent: '強拍',
  normal: '通常',
  muted: 'ミュート',
}

export function BeatVisualizer({
  accents,
  activeTick,
  isPlaying,
  onToggleAccent,
}: BeatVisualizerProps) {
  const isCompact = accents.length > 6
  const columns = isCompact ? Math.ceil(accents.length / 2) : accents.length

  return (
    <section className="beat-section" aria-label="拍インジケーター">
      <div
        className={`beat-grid ${isCompact ? 'is-compact' : ''}`}
        style={{ '--beat-cols': columns } as CSSProperties}
        role="group"
        aria-label="各拍のアクセント設定"
      >
        {accents.map((accent, index) => {
          const isCurrent = isPlaying && activeTick?.beatIndex === index
          const isMainPulse = isCurrent && activeTick?.isMainBeat
          const isSubPulse = isCurrent && !activeTick?.isMainBeat

          return (
            <button
              key={index}
              id={`beat-pad-${index + 1}`}
              type="button"
              onClick={() => onToggleAccent(index)}
              className={[
                'beat-pad',
                `beat-pad--${accent}`,
                isMainPulse ? 'is-active' : '',
                isSubPulse ? 'is-sub-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-label={`${index + 1}拍目: ${ACCENT_LABEL[accent]}（タップで切替）`}
              title="タップで 強拍 / 通常 / ミュート を切替"
            >
              <span className="beat-led" aria-hidden="true" />
              <span className="beat-bars" aria-hidden="true">
                <span className="beat-bar beat-bar--top" />
                <span className="beat-bar beat-bar--bottom" />
              </span>
              <span className="beat-number">{index + 1}</span>
            </button>
          )
        })}
      </div>
      <p className="beat-hint">タップで各拍のアクセント（強 / 通常 / 無音）を切替</p>
    </section>
  )
}
