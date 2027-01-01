import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import {
  SOUND_PRESETS,
  SUBDIVISIONS,
  type SoundPreset,
  type Subdivision,
  type TimeSignature,
} from '../audio/tempo'
import type { TempoPreset } from '../storage/library'

interface SavePresetDialogProps {
  bpm: number
  signature: TimeSignature
  subdivision: Subdivision
  sound: SoundPreset
  activePreset: TempoPreset | null
  onClose: () => void
  onSaveNew: (title: string) => void
  onOverwrite: (presetId: string, title: string) => void
}

export function SavePresetDialog({
  bpm,
  signature,
  subdivision,
  sound,
  activePreset,
  onClose,
  onSaveNew,
  onOverwrite,
}: SavePresetDialogProps) {
  const [title, setTitle] = useState(() => (activePreset ? activePreset.title : ''))
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [])

  const subSymbol =
    SUBDIVISIONS.find((s) => s.value === subdivision)?.symbol ?? '♩'
  const soundLabel =
    SOUND_PRESETS.find((s) => s.value === sound)?.label ?? 'Click'

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (activePreset) {
      onOverwrite(activePreset.id, title)
    } else {
      onSaveNew(title)
    }
    onClose()
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-dialog-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="save-dialog-title" className="modal-title">
            テンポを保存
          </h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="閉じる"
          >
            <X size={16} />
          </button>
        </div>

        <div className="preset-summary-bar">
          <span className="summary-chip summary-chip--accent">{bpm} BPM</span>
          <span className="summary-chip">
            {signature.beats}/{signature.unit}
          </span>
          <span className="summary-chip">{subSymbol}</span>
          <span className="summary-chip">{soundLabel}</span>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="preset-title-input">
            タイトル（曲名や練習メニュー名）
          </label>
          <input
            ref={inputRef}
            id="preset-title-input"
            type="text"
            maxLength={48}
            className="text-input"
            placeholder="例: 新曲A / サビ、基礎練習 16分"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="modal-actions">
            {activePreset ? (
              <>
                <button
                  id="preset-save-as-new"
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    onSaveNew(title)
                    onClose()
                  }}
                >
                  新規保存
                </button>
                <button
                  id="preset-overwrite"
                  type="submit"
                  className="primary-btn"
                >
                  上書き保存
                </button>
              </>
            ) : (
              <button id="preset-save-confirm" type="submit" className="primary-btn">
                保存する
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
