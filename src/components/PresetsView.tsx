import { useState } from 'react'
import { BookmarkPlus, Check, Pencil, Trash2 } from 'lucide-react'
import {
  SOUND_PRESETS,
  SUBDIVISIONS,
  type SoundPreset,
  type Subdivision,
  type TimeSignature,
} from '../audio/tempo'
import type { TempoPreset } from '../storage/library'

interface PresetsViewProps {
  presets: TempoPreset[]
  activePresetId: string | null
  currentBpm: number
  currentSignature: TimeSignature
  currentSubdivision: Subdivision
  currentSound: SoundPreset
  onSaveCurrent: (title: string) => void
  onSelectPreset: (preset: TempoPreset) => void
  onRenamePreset: (presetId: string, title: string) => void
  onDeletePreset: (presetId: string) => void
}

export function PresetsView({
  presets,
  activePresetId,
  currentBpm,
  currentSignature,
  currentSubdivision,
  currentSound,
  onSaveCurrent,
  onSelectPreset,
  onRenamePreset,
  onDeletePreset,
}: PresetsViewProps) {
  const [newTitle, setNewTitle] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')

  const handleQuickSave = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveCurrent(newTitle)
    setNewTitle('')
  }

  const startEditing = (preset: TempoPreset) => {
    setEditingId(preset.id)
    setEditingTitle(preset.title)
  }

  const commitEditing = (presetId: string) => {
    if (editingTitle.trim()) {
      onRenamePreset(presetId, editingTitle)
    }
    setEditingId(null)
  }

  const currentSubSymbol =
    SUBDIVISIONS.find((s) => s.value === currentSubdivision)?.symbol ?? '♩'
  const currentSoundLabel =
    SOUND_PRESETS.find((s) => s.value === currentSound)?.label ?? 'Click'

  return (
    <section className="library-view" aria-label="保存済みテンポ一覧">
      <form className="quick-create-card" onSubmit={handleQuickSave}>
        <div className="quick-create-meta">
          <span className="quick-create-label">現在の設定を保存</span>
          <span className="quick-create-specs">
            {currentBpm} BPM · {currentSignature.beats}/{currentSignature.unit}{' '}
            · {currentSubSymbol} · {currentSoundLabel}
          </span>
        </div>
        <div className="quick-create-row">
          <input
            id="quick-preset-title"
            type="text"
            maxLength={48}
            className="text-input"
            placeholder="タイトルを入力（例: Intro / 曲名）"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button
            id="quick-preset-save"
            type="submit"
            className="compact-primary-btn"
          >
            <BookmarkPlus size={15} />
            <span>保存</span>
          </button>
        </div>
      </form>

      {presets.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">保存済みのテンポはまだありません</p>
          <p className="empty-desc">
            上の入力欄からタイトルを付けて保存すると、ワンタップで呼び出したりセットリストに追加できます。
          </p>
        </div>
      ) : (
        <ul className="library-list">
          {presets.map((preset) => {
            const isSelected = preset.id === activePresetId
            const subSymbol =
              SUBDIVISIONS.find((s) => s.value === preset.subdivision)?.symbol ?? '♩'
            const isEditing = editingId === preset.id

            return (
              <li
                key={preset.id}
                className={`library-item ${isSelected ? 'is-active' : ''}`}
              >
                {isEditing ? (
                  <div className="inline-edit-row">
                    <input
                      type="text"
                      maxLength={48}
                      className="text-input text-input--sm"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEditing(preset.id)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="mini-icon-btn mini-icon-btn--accent"
                      onClick={() => commitEditing(preset.id)}
                      aria-label="タイトルを確定"
                    >
                      <Check size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      className="library-item-main"
                      onClick={() => onSelectPreset(preset)}
                    >
                      <span className="library-item-title">{preset.title}</span>
                      <span className="library-item-meta">
                        <strong className="meta-bpm">{preset.bpm}</strong> BPM ·{' '}
                        {preset.beats}/{preset.unit} · {subSymbol}
                      </span>
                    </button>

                    <div className="library-item-actions">
                      <button
                        type="button"
                        className="mini-icon-btn"
                        onClick={() => startEditing(preset)}
                        aria-label={`${preset.title}の名前を編集`}
                        title="名前を編集"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn mini-icon-btn--danger"
                        onClick={() => onDeletePreset(preset.id)}
                        aria-label={`${preset.title}を削除`}
                        title="削除"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
