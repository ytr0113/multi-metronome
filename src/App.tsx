import { Play, Square, Volume2, VolumeX } from 'lucide-react'
import { SOUND_PRESETS } from './audio/tempo'
import { BeatVisualizer } from './components/BeatVisualizer'
import { PendulumTrack } from './components/PendulumTrack'
import { RhythmBar } from './components/RhythmBar'
import { TempoDial } from './components/TempoDial'
import { useMetronome } from './hooks/useMetronome'
import './App.css'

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
  } = useMetronome()

  const isMuted = volume === 0
  const isDownbeatFlash =
    isPlaying &&
    activeTick?.beatIndex === 0 &&
    activeTick.isMainBeat &&
    activeTick.accent !== 'muted'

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

      <main className="app-main">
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
          onChangeBpm={setBpm}
          onNudgeBpm={nudgeBpm}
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
          {isPlaying ? <Square size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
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
    </div>
  )
}

export default App
