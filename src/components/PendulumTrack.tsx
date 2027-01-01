import { useEffect, useRef } from 'react'
import type { PendulumSnapshot } from '../audio/metronomeEngine'

interface PendulumTrackProps {
  isPlaying: boolean
  getPendulumSnapshot: () => PendulumSnapshot
}

const ORB_EDGE_PADDING_PX = 24

export function PendulumTrack({
  isPlaying,
  getPendulumSnapshot,
}: PendulumTrackProps) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const orbRef = useRef<HTMLDivElement | null>(null)
  const centerRingRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const orb = orbRef.current
    const centerRing = centerRingRef.current
    if (!orb || !centerRing) return

    if (!isPlaying) {
      orb.style.transform = 'translate3d(-50%, -50%, 0) scale(1)'
      orb.dataset.state = 'idle'
      centerRing.style.opacity = '0.32'
      centerRing.style.transform = 'translate3d(-50%, -50%, 0) scale(1)'
      centerRing.dataset.accent = 'normal'
      return
    }

    let rafId = 0

    const renderFrame = () => {
      const track = trackRef.current
      const snapshot = getPendulumSnapshot()
      const halfTravel = track
        ? Math.max(0, track.clientWidth / 2 - ORB_EDGE_PADDING_PX)
        : 120

      const xPx = snapshot.position * halfTravel
      const impact = snapshot.centerImpact
      const scale = 1 + impact * 0.16

      orb.style.transform = `translate3d(calc(-50% + ${xPx.toFixed(2)}px), -50%, 0) scale(${scale.toFixed(3)})`
      orb.dataset.state =
        impact > 0.12
          ? snapshot.accent === 'accent'
            ? 'accent-hit'
            : 'hit'
          : 'moving'

      centerRing.style.opacity = (0.32 + impact * 0.68).toFixed(3)
      centerRing.style.transform = `translate3d(-50%, -50%, 0) scale(${(1 + impact * 0.34).toFixed(3)})`
      centerRing.dataset.accent = snapshot.accent

      rafId = window.requestAnimationFrame(renderFrame)
    }

    rafId = window.requestAnimationFrame(renderFrame)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [getPendulumSnapshot, isPlaying])

  return (
    <section
      className={`pendulum-section ${isPlaying ? 'is-running' : ''}`}
      aria-label="メトロノーム振り子"
    >
      <div className="pendulum-track" ref={trackRef} id="pendulum-track">
        <div className="pendulum-rail" aria-hidden="true" />
        <div className="pendulum-ticks" aria-hidden="true">
          <span className="pendulum-tick pendulum-tick--end" />
          <span className="pendulum-tick" />
          <span className="pendulum-tick pendulum-tick--center" />
          <span className="pendulum-tick" />
          <span className="pendulum-tick pendulum-tick--end" />
        </div>
        <div
          className="pendulum-center-ring"
          ref={centerRingRef}
          aria-hidden="true"
        />
        <div
          className="pendulum-orb"
          ref={orbRef}
          id="pendulum-orb"
          data-state="idle"
          aria-hidden="true"
        />
      </div>
    </section>
  )
}
