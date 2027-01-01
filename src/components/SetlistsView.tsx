import { useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ListPlus,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import type { Setlist, TempoPreset } from '../storage/library'

interface SetlistsViewProps {
  setlists: Setlist[]
  presets: TempoPreset[]
  activeSetlistId: string | null
  onCreateSetlist: (title: string) => Setlist
  onDeleteSetlist: (setlistId: string) => void
  onAddPreset: (setlistId: string, presetId: string) => void
  onRemoveEntry: (setlistId: string, entryId: string) => void
  onMoveEntry: (setlistId: string, entryId: string, direction: 'up' | 'down') => void
  onStartSetlist: (setlistId: string, startIndex?: number) => void
  onGoToPresets: () => void
}

export function SetlistsView({
  setlists,
  presets,
  activeSetlistId,
  onCreateSetlist,
  onDeleteSetlist,
  onAddPreset,
  onRemoveEntry,
  onMoveEntry,
  onStartSetlist,
  onGoToPresets,
}: SetlistsViewProps) {
  const [newTitle, setNewTitle] = useState('')
  const [selectedSetlistId, setSelectedSetlistId] = useState<string | null>(null)

  const presetMap = new Map(presets.map((p) => [p.id, p]))
  const currentSetlist =
    setlists.find((s) => s.id === selectedSetlistId) ?? null

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const created = onCreateSetlist(newTitle)
    setNewTitle('')
    if (created) {
      setSelectedSetlistId(created.id)
    }
  }

  // Detail / Editor view for a selected setlist
  if (currentSetlist) {
    const resolvedItems = currentSetlist.items
      .map((item) => {
        const preset = presetMap.get(item.presetId)
        return preset ? { entryId: item.entryId, preset } : null
      })
      .filter((x): x is { entryId: string; preset: TempoPreset } => x !== null)

    return (
      <section className="library-view" aria-label="セットリスト編集">
        <div className="detail-header">
          <button
            id="setlist-back"
            type="button"
            className="back-btn"
            onClick={() => setSelectedSetlistId(null)}
          >
            <ArrowLeft size={15} />
            <span>一覧</span>
          </button>

          <h2 className="detail-title">{currentSetlist.title}</h2>

          <button
            id="setlist-launch"
            type="button"
            className="compact-primary-btn"
            disabled={resolvedItems.length === 0}
            onClick={() => onStartSetlist(currentSetlist.id, 0)}
          >
            <Play size={13} fill="currentColor" />
            <span>使う</span>
          </button>
        </div>

        <div className="section-subhead">
          <span>曲順（{resolvedItems.length}曲）</span>
          <span className="subhead-note">タップでその曲から開始</span>
        </div>

        {resolvedItems.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <p className="empty-title">まだ曲が追加されていません</p>
            <p className="empty-desc">
              下の「保存済みテンポから追加」でセットリストを組み立てられます。
            </p>
          </div>
        ) : (
          <ol className="library-list">
            {resolvedItems.map(({ entryId, preset }, idx) => (
              <li key={entryId} className="library-item">
                <button
                  type="button"
                  className="library-item-main library-item-main--indexed"
                  onClick={() => onStartSetlist(currentSetlist.id, idx)}
                >
                  <span className="order-badge">{idx + 1}</span>
                  <span className="library-item-body">
                    <span className="library-item-title">{preset.title}</span>
                    <span className="library-item-meta">
                      <strong className="meta-bpm">{preset.bpm}</strong> BPM ·{' '}
                      {preset.beats}/{preset.unit}
                    </span>
                  </span>
                </button>

                <div className="library-item-actions">
                  <button
                    type="button"
                    className="mini-icon-btn"
                    disabled={idx === 0}
                    onClick={() => onMoveEntry(currentSetlist.id, entryId, 'up')}
                    aria-label="上へ移動"
                    title="上へ移動"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="mini-icon-btn"
                    disabled={idx === resolvedItems.length - 1}
                    onClick={() => onMoveEntry(currentSetlist.id, entryId, 'down')}
                    aria-label="下へ移動"
                    title="下へ移動"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="mini-icon-btn mini-icon-btn--danger"
                    onClick={() => onRemoveEntry(currentSetlist.id, entryId)}
                    aria-label="セットリストから外す"
                    title="外す"
                  >
                    <X size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}

        <div className="picker-block">
          <div className="section-subhead">
            <span>保存済みテンポから追加</span>
          </div>

          {presets.length === 0 ? (
            <div className="empty-state empty-state--compact">
              <p className="empty-desc">
                先にテンポをタイトル付きで保存すると、ここに表示されます。
              </p>
              <button
                type="button"
                className="secondary-btn"
                onClick={onGoToPresets}
              >
                保存済みタブへ
              </button>
            </div>
          ) : (
            <ul className="picker-list">
              {presets.map((preset) => (
                <li key={preset.id} className="picker-item">
                  <div className="picker-info">
                    <span className="picker-title">{preset.title}</span>
                    <span className="picker-meta">
                      {preset.bpm} BPM · {preset.beats}/{preset.unit}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="add-chip-btn"
                    onClick={() => onAddPreset(currentSetlist.id, preset.id)}
                  >
                    <Plus size={13} />
                    <span>追加</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    )
  }

  // List of setlists
  return (
    <section className="library-view" aria-label="セットリスト一覧">
      <form className="quick-create-card" onSubmit={handleCreate}>
        <div className="quick-create-meta">
          <span className="quick-create-label">新しいセットリストを作成</span>
        </div>
        <div className="quick-create-row">
          <input
            id="new-setlist-title"
            type="text"
            maxLength={48}
            className="text-input"
            placeholder="例: ライブ本番 / 基礎練メニュー"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button
            id="create-setlist-btn"
            type="submit"
            className="compact-primary-btn"
          >
            <ListPlus size={15} />
            <span>作成</span>
          </button>
        </div>
      </form>

      {setlists.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">セットリストはまだありません</p>
          <p className="empty-desc">
            保存したテンポを曲順に並べて、メトロノーム画面からワンタップで次曲へ切り替えられます。
          </p>
        </div>
      ) : (
        <ul className="library-list">
          {setlists.map((setlist) => {
            const isActive = setlist.id === activeSetlistId
            return (
              <li
                key={setlist.id}
                className={`library-item ${isActive ? 'is-active' : ''}`}
              >
                <button
                  type="button"
                  className="library-item-main"
                  onClick={() => setSelectedSetlistId(setlist.id)}
                >
                  <span className="library-item-title">{setlist.title}</span>
                  <span className="library-item-meta">
                    {setlist.items.length}曲 · タップして編集
                  </span>
                </button>

                <div className="library-item-actions">
                  {setlist.items.length > 0 && (
                    <button
                      type="button"
                      className="mini-icon-btn mini-icon-btn--accent"
                      onClick={() => onStartSetlist(setlist.id, 0)}
                      aria-label={`${setlist.title}をメトロノームで使う`}
                      title="メトロノームで使う"
                    >
                      <Play size={13} fill="currentColor" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="mini-icon-btn mini-icon-btn--danger"
                    onClick={() => onDeleteSetlist(setlist.id)}
                    aria-label={`${setlist.title}を削除`}
                    title="削除"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
