import {
  SUBDIVISIONS,
  type Subdivision,
  TIME_SIGNATURES,
  type TimeSignature,
} from '../audio/tempo'

interface RhythmBarProps {
  signature: TimeSignature
  subdivision: Subdivision
  onSelectSignature: (sig: TimeSignature) => void
  onSelectSubdivision: (sub: Subdivision) => void
}

export function RhythmBar({
  signature,
  subdivision,
  onSelectSignature,
  onSelectSubdivision,
}: RhythmBarProps) {
  return (
    <section className="rhythm-section" aria-label="拍子と音符分割">
      <div className="control-group">
        <span className="control-label">拍子</span>
        <div className="pill-row" role="radiogroup" aria-label="拍子を選択">
          {TIME_SIGNATURES.map((sig) => {
            const active = sig.label === signature.label
            return (
              <button
                key={sig.label}
                id={`sig-${sig.label.replace('/', '-')}`}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectSignature(sig)}
                className={`pill-btn ${active ? 'is-selected' : ''}`}
              >
                {sig.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="control-group">
        <span className="control-label">分割</span>
        <div className="pill-row pill-row--sub" role="radiogroup" aria-label="音符分割を選択">
          {SUBDIVISIONS.map((item) => {
            const active = item.value === subdivision
            return (
              <button
                key={item.value}
                id={`sub-${item.value}`}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={item.label}
                title={item.label}
                onClick={() => onSelectSubdivision(item.value)}
                className={`pill-btn pill-btn--symbol ${active ? 'is-selected' : ''}`}
              >
                {item.symbol}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
