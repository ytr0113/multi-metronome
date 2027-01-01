import { ChevronDown } from 'lucide-react'
import {
  BEAT_DENOMINATORS,
  BEAT_NUMERATORS,
  type BeatUnit,
  SUBDIVISIONS,
  type Subdivision,
  type TimeSignature,
} from '../audio/tempo'

interface RhythmBarProps {
  signature: TimeSignature
  subdivision: Subdivision
  onChangeBeats: (beats: number) => void
  onChangeUnit: (unit: BeatUnit) => void
  onSelectSubdivision: (sub: Subdivision) => void
}

export function RhythmBar({
  signature,
  subdivision,
  onChangeBeats,
  onChangeUnit,
  onSelectSubdivision,
}: RhythmBarProps) {
  return (
    <section className="rhythm-section" aria-label="拍子と音符分割">
      <div className="control-group">
        <span className="control-label">拍子</span>
        <div className="signature-picker" role="group" aria-label="拍子の分子と分母を選択">
          <div className="select-wrap">
            <select
              id="sig-numerator"
              className="sig-select"
              value={signature.beats}
              onChange={(e) => onChangeBeats(Number(e.target.value))}
              aria-label="拍子の分子（1小節の拍数）"
            >
              {BEAT_NUMERATORS.map((beats) => (
                <option key={beats} value={beats}>
                  {beats}
                </option>
              ))}
            </select>
            <ChevronDown className="select-chevron" size={14} aria-hidden="true" />
          </div>

          <span className="sig-slash" aria-hidden="true">
            /
          </span>

          <div className="select-wrap">
            <select
              id="sig-denominator"
              className="sig-select"
              value={signature.unit}
              onChange={(e) => onChangeUnit(Number(e.target.value) as BeatUnit)}
              aria-label="拍子の分母（音符の単位）"
            >
              {BEAT_DENOMINATORS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
            <ChevronDown className="select-chevron" size={14} aria-hidden="true" />
          </div>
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
