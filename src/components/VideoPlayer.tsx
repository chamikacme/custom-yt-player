import { useCallback, useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    onYouTubeIframeAPIReady: (() => void) | undefined
    YT: typeof YT | undefined
  }
}

/**
 * Injects the YouTube IFrame API script once.
 * Resolves when the API is ready (either already loaded or after script load).
 */
function loadYouTubeAPI(): Promise<void> {
  return new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve()
      return
    }
    window.onYouTubeIframeAPIReady = () => resolve()
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    document.head.appendChild(script)
  })
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

interface PlayerState {
  playing: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  playbackRate: number
  buffered: number
  error: string | null
}

/* ── Constants ─────────────────────────────────────────── */

const BLUE = '#3b82f6'
const BLUE_DARK = '#1d4ed8'
const POLL_INTERVAL = 250
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]
const LS_KEY = 'yt-player-settings'

/* ── localStorage persistence ──────────────────────────── */

function loadSettings(): Partial<PlayerState> {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return {}
    return JSON.parse(raw)
  } catch {
    return {}
  }
}
function saveSettings(s: Partial<PlayerState>) {
  try {
    const prev = loadSettings()
    localStorage.setItem(LS_KEY, JSON.stringify({ ...prev, ...s }))
  } catch { /* noop */ }
}

/* ── Reusable control button ───────────────────────────── */

function ToolButton({
  children,
  onClick,
  style,
  ...rest
}: {
  children: React.ReactNode
  onClick: (e: React.MouseEvent) => void
  style?: React.CSSProperties
} & Record<string, unknown>) {
  return (
    <button
      onClick={onClick}
      style={{
        background: 'none',
        border: 'none',
        color: '#fff',
        cursor: 'pointer',
        padding: '4px 6px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 6,
        flexShrink: 0,
        transition: 'background 0.15s',
        ...style,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent'
      }}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ── Main component ────────────────────────────────────── */

export default function VideoPlayer({ videoId }: { videoId: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YT.Player | null>(null)
  const intervalRef = useRef<number | null>(null)

  const [fullscreen, setFullscreen] = useState(false)
  const [uiVisible, setUiVisible] = useState(true)

  /* Auto-hide timer for controls overlay */
  const hideTimerRef = useRef<number | null>(null)

  /* Seek-bar hover state */
  const [hoverTime, setHoverTime] = useState<number | null>(null)
  const [hoverX, setHoverX] = useState(0)
  const barRef = useRef<HTMLDivElement>(null)

  /* ── Controls visibility ──── */

  const showUi = useCallback(() => {
    setUiVisible(true)
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }, [])

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current)
    }
    hideTimerRef.current = window.setTimeout(() => {
      setUiVisible(false)
    }, 2000)
  }, [])

  /* ── Player state (lazy init from localStorage) ──────── */

  const [state, setState] = useState<PlayerState>(() => {
    const saved = loadSettings()
    return {
      playing: false,
      currentTime: 0,
      duration: 0,
      volume: saved.volume ?? 70,
      muted: saved.muted ?? false,
      playbackRate: saved.playbackRate ?? 1,
      buffered: 0,
      error: null,
    }
  })

  /* ── Time / buffered polling ──── */

  const updateTime = useCallback(() => {
    const player = playerRef.current
    if (!player || !player.getCurrentTime) return
    setState((prev) => ({
      ...prev,
      currentTime: player.getCurrentTime(),
      buffered: player.getVideoLoadedFraction?.() ?? prev.buffered,
    }))
  }, [])

  const startPolling = useCallback(() => {
    stopPolling()
    intervalRef.current = window.setInterval(updateTime, POLL_INTERVAL)
  }, [updateTime])

  const stopPolling = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  /* ── Playback controls ──── */

  const togglePlay = useCallback(() => {
    const player = playerRef.current
    if (!player) return
    if (player.getPlayerState() === window.YT.PlayerState.PLAYING) {
      player.pauseVideo()
    } else {
      player.playVideo()
    }
  }, [])

  const setVolume = useCallback((value: number) => {
    const clamped = Math.max(0, Math.min(100, value))
    playerRef.current?.setVolume(clamped)
    setState((prev) => ({ ...prev, volume: clamped, muted: clamped === 0 }))
  }, [])

  const toggleMute = useCallback(() => {
    const player = playerRef.current
    if (!player) return
    if (player.isMuted()) {
      player.unMute()
      setState((prev) => ({ ...prev, muted: false }))
    } else {
      player.mute()
      setState((prev) => ({ ...prev, muted: true }))
    }
  }, [])

  const handleVolume = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setVolume(parseInt(e.target.value, 10)),
    [setVolume]
  )

  const skipBack = useCallback(() => {
    const player = playerRef.current
    if (!player) return
    const t = Math.max(0, player.getCurrentTime() - 10)
    player.seekTo(t, true)
    setState((prev) => ({ ...prev, currentTime: t }))
  }, [])

  const skipForward = useCallback(() => {
    const player = playerRef.current
    if (!player) return
    const t = Math.min(player.getDuration(), player.getCurrentTime() + 10)
    player.seekTo(t, true)
    setState((prev) => ({ ...prev, currentTime: t }))
  }, [])

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (fullscreen) {
      document.exitFullscreen()
    } else {
      el.requestFullscreen()
    }
  }, [fullscreen])

  /* Track fullscreen changes triggered externally (e.g. Escape key) */
  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  const cyclePlaybackRate = useCallback(() => {
    const player = playerRef.current
    if (!player) return
    const current = rateRef.current
    const idx = SPEEDS.indexOf(current)
    const next = SPEEDS[(idx + 1) % SPEEDS.length]
    player.setPlaybackRate(next)
    setState((prev) => ({ ...prev, playbackRate: next }))
  }, [])

  /* ── YouTube IFrame API setup ──── */

  useEffect(() => {
    let player: YT.Player | null = null
    let cancelled = false

    loadYouTubeAPI().then(() => {
      if (cancelled) return

      player = new window.YT.Player('yt-player', {
        videoId,
        playerVars: {
          controls: 0,
          modestbranding: 1,
          rel: 0,
          disablekb: 1,
        },
        events: {
          onReady: () => {
            const p = player!
            const saved = loadSettings()
            const vol = saved.volume ?? 70
            p.setVolume(vol)
            if (saved.muted) p.mute()
            else p.unMute()
            if (saved.playbackRate && saved.playbackRate !== 1) p.setPlaybackRate(saved.playbackRate)
            setState((prev) => ({
              ...prev,
              duration: p.getDuration(),
              volume: vol,
              muted: saved.muted ?? false,
              playbackRate: saved.playbackRate ?? 1,
            }))
          },
          onStateChange: (e) => {
            switch (e.data) {
              case window.YT.PlayerState.PLAYING:
                setState((prev) => ({ ...prev, playing: true }))
                startPolling()
                scheduleHide()
                break
              case window.YT.PlayerState.PAUSED:
              case window.YT.PlayerState.ENDED:
                setState((prev) => ({
                  ...prev,
                  playing: false,
                  currentTime:
                    e.data === window.YT.PlayerState.ENDED
                      ? 0
                      : prev.currentTime,
                }))
                stopPolling()
                break
              case window.YT.PlayerState.CUED:
                setState((prev) => ({
                  ...prev,
                  duration: player!.getDuration(),
                }))
                break
            }
          },
          onError: () => {
            setState((prev) => ({
              ...prev,
              error: 'Failed to load video. It may be private or invalid.',
            }))
          },
        },
      })
      playerRef.current = player
    })

    return () => {
      cancelled = true
      stopPolling()
      player?.destroy()
    }
  }, [videoId, startPolling, stopPolling])

  /* ── Refs for event handlers that need current values without re-subscribing ──── */

  const playingRef = useRef(false)
  playingRef.current = state.playing
  const volumeRef = useRef(state.volume)
  volumeRef.current = state.volume
  const rateRef = useRef(state.playbackRate)
  rateRef.current = state.playbackRate
  const pausedByVisibilityRef = useRef(false)

  /* ── Auto-hide on mouse inactivity ──── */

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onMove = () => {
      showUi()
      if (playingRef.current) scheduleHide()
    }
    const onLeave = () => {
      if (playingRef.current) scheduleHide()
    }

    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
      if (hideTimerRef.current !== null) clearTimeout(hideTimerRef.current)
    }
  }, [showUi, scheduleHide])

  /* ── Pause on tab switch, resume on return ──── */

  useEffect(() => {
    const handler = () => {
      const player = playerRef.current
      if (document.hidden && playingRef.current) {
        player?.pauseVideo()
        pausedByVisibilityRef.current = true
      } else if (!document.hidden && pausedByVisibilityRef.current) {
        player?.playVideo()
        pausedByVisibilityRef.current = false
      }
    }
    document.addEventListener('visibilitychange', handler)
    return () => document.removeEventListener('visibilitychange', handler)
  }, [])

  /* ── Keyboard shortcuts ──── */

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT') return

      const player = playerRef.current
      if (!player) return

      switch (e.key) {
        case ' ':
          e.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          e.preventDefault()
          skipBack()
          break
        case 'ArrowRight':
          e.preventDefault()
          skipForward()
          break
        case 'ArrowUp':
          e.preventDefault()
          setVolume(volumeRef.current + 5)
          break
        case 'ArrowDown':
          e.preventDefault()
          setVolume(volumeRef.current - 5)
          break
        case 'f':
        case 'F':
          e.preventDefault()
          toggleFullscreen()
          break
        case 'm':
        case 'M':
          e.preventDefault()
          toggleMute()
          break
        case '<':
        case ',':
          e.preventDefault()
          cyclePlaybackRate()
          break
        case '>':
        case '.':
          e.preventDefault()
          cyclePlaybackRate()
          break
      }
    }

    el.addEventListener('keydown', handler)
    return () => el.removeEventListener('keydown', handler)
  }, [togglePlay, skipBack, skipForward, setVolume, toggleFullscreen, toggleMute, cyclePlaybackRate])

  /* ── Persist settings on change ──── */

  useEffect(() => { saveSettings({ volume: state.volume, muted: state.muted, playbackRate: state.playbackRate }) }, [state.volume, state.muted, state.playbackRate])

  const controlsOpacity = uiVisible || !state.playing ? 1 : 0

  const progress = state.duration > 0 ? (state.currentTime / state.duration) * 100 : 0

  /* ── Render ──────────────────────────────────────────────────── */

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      style={{
        position: 'relative',
        aspectRatio: '16 / 9',
        width: '100%',
        backgroundColor: '#000',
        borderRadius: 12,
        overflow: 'hidden',
        boxShadow: `0 0 0 1px rgba(59,130,246,0.15), 0 8px 32px rgba(0,0,0,0.4)`,
      }}
    >
      {state.error && (
        /* Error overlay */
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#94a3b8',
            padding: 16,
            textAlign: 'center',
            fontSize: 14,
          }}
        >
          {state.error}
        </div>
      )}

      {/* YouTube IFrame target */}
      <div
        id="yt-player"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
        }}
      />

      {/* Transparent overlay: click toggles play/pause, right-click blocked */}
      <div
        onClick={togglePlay}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          cursor: 'pointer',
          display: state.error ? 'none' : 'block',
        }}
      />

      {/* Centered play button (visible when paused) */}
      {!state.playing && !state.error && (
        <div
          onClick={togglePlay}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.25)',
            transition: 'opacity 0.3s ease',
            opacity: controlsOpacity,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: `linear-gradient(135deg, ${BLUE}, ${BLUE_DARK})`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `0 4px 20px rgba(59,130,246,0.4)`,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
              <polygon points="6,3 20,12 6,21" />
            </svg>
          </div>
        </div>
      )}

      {/* Bottom controls bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 3,
          padding: '24px 12px 8px',
          background: 'linear-gradient(transparent, rgba(0,0,0,0.85))',
          opacity: controlsOpacity,
          transition: 'opacity 0.3s ease',
        }}
      >
        {/* Seek bar */}
        <div
          ref={barRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 12,
            right: 12,
            height: 12,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
          }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            const x = e.clientX - rect.left
            const ratio = Math.max(0, Math.min(1, x / rect.width))
            setHoverX(e.clientX - rect.left)
            setHoverTime(ratio * state.duration)
          }}
          onMouseLeave={() => setHoverTime(null)}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            const x = e.clientX - rect.left
            const ratio = Math.max(0, Math.min(1, x / rect.width))
            const seekTo = ratio * state.duration
            playerRef.current?.seekTo(seekTo, true)
            setState((prev) => ({ ...prev, currentTime: seekTo }))
          }}
        >
          <div
            style={{
              width: '100%',
              height: 4,
              borderRadius: 3,
              background: 'rgba(255,255,255,0.15)',
              position: 'relative',
              overflow: 'visible',
              transition: 'height 0.15s ease',
            }}
            className="seek-track"
          >
            {/* Time tooltip on hover */}
            {hoverTime !== null && (
              <div
                style={{
                  position: 'absolute',
                  top: -30,
                  left: Math.max(0, Math.min(
                    hoverX - 22,
                    (barRef.current?.getBoundingClientRect().width || 0) - 44
                  )),
                  background: '#1a1a2e',
                  color: '#fff',
                  fontSize: 11,
                  fontFamily: 'ui-monospace, monospace',
                  padding: '2px 6px',
                  borderRadius: 4,
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  zIndex: 10,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                }}
              >
                {formatTime(hoverTime)}
              </div>
            )}

            {/* Buffered range indicator */}
            <div
              style={{
                width: `${state.buffered * 100}%`,
                height: '100%',
                borderRadius: 3,
                background: 'rgba(255,255,255,0.12)',
                position: 'absolute',
                top: 0,
                left: 0,
              }}
            />

            {/* Hover preview fill */}
            <div
              style={{
                width: `${hoverTime !== null ? (hoverTime / state.duration) * 100 : 0}%`,
                height: '100%',
                borderRadius: 3,
                background: 'rgba(255,255,255,0.1)',
                position: 'absolute',
                top: 0,
                left: 0,
                transition: 'width 0.05s linear',
              }}
            />

            {/* Playhead progress */}
            <div
              style={{
                width: `${progress}%`,
                height: '100%',
                borderRadius: 3,
                background: `linear-gradient(90deg, ${BLUE}, ${BLUE_DARK})`,
                transition: 'width 0.1s linear',
                position: 'relative',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  right: -6,
                  top: -4,
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: BLUE,
                  boxShadow: `0 0 0 2px rgba(255,255,255,0.3), 0 0 12px ${BLUE}66`,
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                }}
                className="seek-handle"
              />
            </div>
          </div>
        </div>

        {/* Controls row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginTop: 4,
          }}
        >
          <ToolButton
            onClick={(e) => {
              e.stopPropagation()
              togglePlay()
            }}
            style={{ fontSize: 20, lineHeight: 1 }}
            aria-label={state.playing ? 'Pause' : 'Play'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              {state.playing ? (
                <>
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </>
              ) : (
                <polygon points="7,4 19,12 7,20" />
              )}
            </svg>
          </ToolButton>

          <span
            style={{
              color: 'rgba(255,255,255,0.7)',
              fontSize: 12,
              fontFamily: 'ui-monospace, SFMono-Regular, monospace',
              flexShrink: 0,
              whiteSpace: 'nowrap',
              letterSpacing: '0.02em',
            }}
          >
            {formatTime(state.currentTime)}
          </span>

          <div style={{ flex: 1 }} />

          <ToolButton
            onClick={(e) => { e.stopPropagation(); skipBack() }}
            aria-label="Skip back 10s"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" />
              <text x="12" y="18" textAnchor="middle" fontSize="7" fill="currentColor" fontWeight="700">10</text>
            </svg>
          </ToolButton>

          <ToolButton
            onClick={(e) => { e.stopPropagation(); skipForward() }}
            aria-label="Skip forward 10s"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z" />
              <text x="12" y="18" textAnchor="middle" fontSize="7" fill="currentColor" fontWeight="700">10</text>
            </svg>
          </ToolButton>

          <ToolButton
            onClick={(e) => { e.stopPropagation(); cyclePlaybackRate() }}
            aria-label="Playback speed"
            style={{ fontSize: 11, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
          >
            {state.playbackRate}x
          </ToolButton>

          <ToolButton
            onClick={(e) => { e.stopPropagation(); toggleMute() }}
            aria-label={state.muted ? 'Unmute' : 'Mute'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              {state.muted || state.volume === 0 ? (
                <>
                  <polygon points="11,5 6,9 2,9 2,15 6,15 11,19" />
                  <line x1="18" y1="9" x2="22" y2="15" stroke="currentColor" strokeWidth="2" />
                  <line x1="22" y1="9" x2="18" y2="15" stroke="currentColor" strokeWidth="2" />
                </>
              ) : state.volume < 50 ? (
                <>
                  <polygon points="11,5 6,9 2,9 2,15 6,15 11,19" />
                  <path d="M17 8.5a4 4 0 0 1 0 7" stroke="currentColor" strokeWidth="2" fill="none" />
                </>
              ) : (
                <>
                  <polygon points="11,5 6,9 2,9 2,15 6,15 11,19" />
                  <path d="M17 6.5a7 7 0 0 1 0 11" stroke="currentColor" strokeWidth="2" fill="none" />
                  <path d="M20 4a10 10 0 0 1 0 16" stroke="currentColor" strokeWidth="2" fill="none" />
                </>
              )}
            </svg>
          </ToolButton>

          <input
            type="range"
            min={0}
            max={100}
            value={state.muted ? 0 : state.volume}
            onChange={(e) => { e.stopPropagation(); handleVolume(e) }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 52,
              height: 3,
              accentColor: BLUE,
              cursor: 'pointer',
              flexShrink: 0,
            }}
            aria-label="Volume"
          />

          <ToolButton
            onClick={(e) => { e.stopPropagation(); toggleFullscreen() }}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {fullscreen ? (
                <>
                  <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                  <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                  <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                  <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                </>
              ) : (
                <>
                  <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                  <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                  <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                  <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                </>
              )}
            </svg>
          </ToolButton>

          <span
            style={{
              color: 'rgba(255,255,255,0.5)',
              fontSize: 12,
              fontFamily: 'ui-monospace, SFMono-Regular, monospace',
              flexShrink: 0,
              whiteSpace: 'nowrap',
              letterSpacing: '0.02em',
              minWidth: 32,
              textAlign: 'right',
            }}
          >
            {formatTime(state.duration)}
          </span>
        </div>
      </div>
    </div>
  )
}
