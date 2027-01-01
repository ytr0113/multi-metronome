import { useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { SOUND_PRESETS } from './audio/tempo'
import { BeatVisualizer } from './components/BeatVisualizer'
import { PendulumTrack } from './components/PendulumTrack'
import { PresetsView } from './components/PresetsView'
import { RhythmBar } from './components/RhythmBar'
import { SavePresetDialog } from './components/SavePresetDialog'
import { SetlistsView } from './components/SetlistsView'
import { TempoDial } from './components/TempoDial'
import { useLibrary } from './hooks/useLibrary'
import { useMetronome } from './hooks/useMetronome'
import type { TempoPreset } from './storage/library'
import './App.css'

type ActiveTab = 'metronome' | 'presets' | 'setlists'

export function App() {
  const {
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
  } = useMetronome()

  const {
    presets,
    setlists,
    saveNewPreset,
    savePresetUpdate,
    removePreset,
    addSetlist,
    removeSetlist,
    appendPresetToSetlist,
    removeEntryFromSetlist,
    reorderSetlistEntry,
  } = useLibrary()

  const [activeTab, setActiveTab] = useState<ActiveTab>('metronome')
  const [isSaveOpen, setIsSaveOpen] = useState(false)
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
  const [activeSetlistState, setActiveSetlistState] = useState<{
    setlistId: string
    index: number
  } | null>(null)

  const activePreset =
    presets.find((preset) => preset.id === activePresetId) ?? null

  const activeSetlist = activeSetlistState
    ? (setlists.find((s) => s.id === activeSetlistState.setlistId) ?? null)
    : null

  const resolvedSetlistPresets: TempoPreset[] = activeSetlist
    ? activeSetlist.items
        .map((item) => presets.find((p) => p.id === item.presetId) ?? null)
        .filter((p): p is TempoPreset => p !== null)
    : []

  const safeSetlistIndex =
    activeSetlistState && resolvedSetlistPresets.length > 0
      ? Math.min(activeSetlistState.index, resolvedSetlistPresets.length - 1)
      : 0

  const currentSetlistPreset =
    resolvedSetlistPresets.length > 0
      ? resolvedSetlistPresets[safeSetlistIndex]
      : null

  const isMuted = volume === 0
  const isDownbeatFlash =
    isPlaying &&
    activeTick?.beatIndex === 0 &&
    activeTick.isMainBeat &&
    activeTick.accent !== 'muted'

  const handleSaveNewPreset = (title: string) => {
    const created = saveNewPreset({
      title,
      bpm,
      beats: signature.beats,
      unit: signature.unit,
      accents,
      subdivision,
      sound,
    })
    setActivePresetId(created.id)
  }

  const handleOverwritePreset = (presetId: string, title: string) => {
    savePresetUpdate(presetId, {
      title,
      bpm,
      beats: signature.beats,
      unit: signature.unit,
      accents,
      subdivision,
      sound,
    })
  }

  const handleSelectPreset = (preset: TempoPreset) => {
    applyPreset(preset)
    setActivePresetId(preset.id)
    setActiveSetlistState(null)
    setActiveTab('metronome')
  }

  const handleStartSetlist = (setlistId: string, startIndex = 0) => {
    const setlist = setlists.find((s) => s.id === setlistId)
    if (!setlist) return
    const resolved = setlist.items
      .map((item) => presets.find((p) => p.id === item.presetId) ?? null)
      .filter((p): p is TempoPreset => p !== null)
    if (resolved.length === 0) return

    const clampedIndex = Math.max(0, Math.min(startIndex, resolved.length - 1))
    const targetPreset = resolved[clampedIndex]
    applyPreset(targetPreset)
    setActivePresetId(targetPreset.id)
    setActiveSetlistState({ setlistId, index: clampedIndex })
    setActiveTab('metronome')
  }

  const handleStepSetlist = (delta: number) => {
    if (!activeSetlist || resolvedSetlistPresets.length === 0) return
    const nextIndex = Math.max(
      0,
      Math.min(safeSetlistIndex + delta, resolvedSetlistPresets.length - 1),
    )
    if (nextIndex === safeSetlistIndex) return
    const nextPreset = resolvedSetlistPresets[nextIndex]
    applyPreset(nextPreset)
    setActivePresetId(nextPreset.id)
    setActiveSetlistState({ setlistId: activeSetlist.id, index: nextIndex })
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M7 20L10.5 4H13.5L17 20H7Z"
                stroke="#F4F2EC"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <line
                x1="12"
                y1="17.5"
                x2="17"
                y2="6"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <h1 className="brand-title">Multi Metronome</h1>
        </div>

        <div className="header-actions">
          <div className="sound-switch" role="radiogroup" aria-label="音色を選択">
            {SOUND_PRESETS.map((preset) => (
              <button
                key={preset.value}
                id={`sound-${preset.value}`}
                type="button"
                role="radio"
                aria-checked={sound === preset.value}
                onClick={() => setSound(preset.value)}
                className={`sound-btn ${sound === preset.value ? 'is-selected' : ''}`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            id="mute-toggle"
            type="button"
            className={`icon-btn ${isMuted ? 'is-muted' : ''}`}
            onClick={() => setVolume(isMuted ? 0.85 : 0)}
            aria-label={isMuted ? 'ミュート解除' : 'ミュート'}
            title={isMuted ? 'ミュート解除' : 'ミュート'}
          >
            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      <nav className="mode-tabs" role="tablist" aria-label="画面切替">
        <button
          id="tab-metronome"
          type="button"
          role="tab"
          aria-selected={activeTab === 'metronome'}
          className={`mode-tab ${activeTab === 'metronome' ? 'is-selected' : ''}`}
          onClick={() => setActiveTab('metronome')}
        >
          <span>メトロノーム</span>
          {isPlaying && activeTab !== 'metronome' && (
            <span className="tab-live-dot" aria-label="再生中" />
          )}
        </button>

        <button
          id="tab-presets"
          type="button"
          role="tab"
          aria-selected={activeTab === 'presets'}
          className={`mode-tab ${activeTab === 'presets' ? 'is-selected' : ''}`}
          onClick={() => setActiveTab('presets')}
        >
          <span>保存済み</span>
          {presets.length > 0 && (
            <span className="tab-count">{presets.length}</span>
          )}
        </button>

        <button
          id="tab-setlists"
          type="button"
          role="tab"
          aria-selected={activeTab === 'setlists'}
          className={`mode-tab ${activeTab === 'setlists' ? 'is-selected' : ''}`}
          onClick={() => setActiveTab('setlists')}
        >
          <span>セットリスト</span>
          {setlists.length > 0 && (
            <span className="tab-count">{setlists.length}</span>
          )}
        </button>
      </nav>

      {activeTab === 'metronome' && (
        <>
          <main className="app-main">
            {activeSetlist && currentSetlistPreset && (
              <div className="stage-bar" id="setlist-stage-bar" role="region" aria-label="再生中のセットリスト">
                <button
                  id="setlist-prev"
                  type="button"
                  className="stage-nav-btn"
                  disabled={safeSetlistIndex === 0}
                  onClick={() => handleStepSetlist(-1)}
                  aria-label="前の曲へ"
                >
                  <ChevronLeft size={16} />
                </button>

                <div className="stage-info">
                  <span className="stage-setlist-name">
                    {activeSetlist.title} ({safeSetlistIndex + 1}/
                    {resolvedSetlistPresets.length})
                  </span>
                  <span className="stage-song-title">
                    {currentSetlistPreset.title}
                  </span>
                </div>

                <button
                  id="setlist-next"
                  type="button"
                  className="stage-nav-btn"
                  disabled={safeSetlistIndex >= resolvedSetlistPresets.length - 1}
                  onClick={() => handleStepSetlist(1)}
                  aria-label="次の曲へ"
                >
                  <ChevronRight size={16} />
                </button>

                <button
                  id="setlist-exit"
                  type="button"
                  className="stage-close-btn"
                  onClick={() => setActiveSetlistState(null)}
                  aria-label="セットリスト表示を閉じる"
                  title="セットリストを解除"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <BeatVisualizer
              accents={accents}
              activeTick={activeTick}
              isPlaying={isPlaying}
              onToggleAccent={toggleBeatAccent}
            />

            <PendulumTrack
              isPlaying={isPlaying}
              getPendulumSnapshot={getPendulumSnapshot}
            />

            <TempoDial
              bpm={bpm}
              isPlaying={isPlaying}
              isDownbeatFlash={isDownbeatFlash}
              activePresetTitle={
                activeSetlist && currentSetlistPreset
                  ? null
                  : activePreset?.title ?? null
              }
              onChangeBpm={setBpm}
              onNudgeBpm={nudgeBpm}
              onSaveClick={() => setIsSaveOpen(true)}
            />

            <RhythmBar
              signature={signature}
              subdivision={subdivision}
              onChangeBeats={setBeats}
              onChangeUnit={setUnit}
              onSelectSubdivision={setSubdivision}
            />
          </main>

          <footer className="transport-bar">
            <button
              id="play-toggle"
              type="button"
              className={`play-btn ${isPlaying ? 'is-playing' : ''}`}
              onClick={togglePlay}
              aria-pressed={isPlaying}
            >
              {isPlaying ? (
                <Square size={18} fill="currentColor" />
              ) : (
                <Play size={18} fill="currentColor" />
              )}
              <span>{isPlaying ? 'STOP' : 'START'}</span>
            </button>

            <button
              id="tap-tempo"
              type="button"
              className={`tap-btn ${tapCount > 0 ? 'is-tapping' : ''}`}
              onClick={tapTempo}
              aria-label="タップテンポ"
            >
              <span className="tap-label">TAP</span>
              <span className="tap-sub">
                {tapCount > 1 ? `${tapCount} taps` : 'TEMPO'}
              </span>
            </button>
          </footer>
        </>
      )}

      {activeTab === 'presets' && (
        <main className="app-main app-main--library">
          <PresetsView
            presets={presets}
            activePresetId={activePresetId}
            currentBpm={bpm}
            currentSignature={signature}
            currentSubdivision={subdivision}
            currentSound={sound}
            onSaveCurrent={handleSaveNewPreset}
            onSelectPreset={handleSelectPreset}
            onRenamePreset={(id, title) => savePresetUpdate(id, { title })}
            onDeletePreset={(id) => {
              removePreset(id)
              if (activePresetId === id) setActivePresetId(null)
            }}
          />
        </main>
      )}

      {activeTab === 'setlists' && (
        <main className="app-main app-main--library">
          <SetlistsView
            setlists={setlists}
            presets={presets}
            activeSetlistId={activeSetlist?.id ?? null}
            onCreateSetlist={addSetlist}
            onDeleteSetlist={(id) => {
              removeSetlist(id)
              if (activeSetlistState?.setlistId === id) {
                setActiveSetlistState(null)
              }
            }}
            onAddPreset={appendPresetToSetlist}
            onRemoveEntry={removeEntryFromSetlist}
            onMoveEntry={reorderSetlistEntry}
            onStartSetlist={handleStartSetlist}
            onGoToPresets={() => setActiveTab('presets')}
          />
        </main>
      )}

      {isSaveOpen && (
        <SavePresetDialog
          bpm={bpm}
          signature={signature}
          subdivision={subdivision}
          sound={sound}
          activePreset={activePreset}
          onClose={() => setIsSaveOpen(false)}
          onSaveNew={handleSaveNewPreset}
          onOverwrite={handleOverwritePreset}
        />
      )}
    </div>
  )
}

export default App
