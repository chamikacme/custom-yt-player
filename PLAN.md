## Architecture summary
- Outer container (`div`) → holds YouTube IFrame Player (`controls: 0`, no native chrome) + a transparent overlay `div` positioned absolutely on top, covering the same bounds.
- Overlay: `onContextMenu` → `preventDefault()`. `onClick` → toggle play/pause via IFrame API. No pointer-events passthrough — overlay owns all mouse interaction.
- Custom controls bar below/over the video: play/pause button, scrubber (seek), time display. Driven entirely by IFrame Player API methods + a polling interval for current time.

## Phase-wise plan

**Phase 1 — Project scaffold**
- Create React app (Vite recommended over CRA).
- Single component structure: `VideoPlayer.jsx` (or `.tsx` if TS desired — confirm).
- No external player libraries; raw YouTube IFrame API only.

**Phase 2 — Load YouTube IFrame API**
- Dynamically inject `https://www.youtube.com/iframe_api` script on mount (once, guarded against double-load in dev/HMR).
- Implement the global `onYouTubeIframeAPIReady` callback contract correctly (YT API calls this once script loads).
- Store the `YT.Player` instance in a ref once created.

**Phase 3 — Instantiate the player**
- Create `YT.Player` targeting a `div` ref, with:
  - `videoId` (unlisted video's ID — passed as a prop).
  - `playerVars: { controls: 0, modestbranding: 1, rel: 0, disablekb: 1 }` (disable native controls + keyboard shortcuts, since custom controls replace both).
  - Event handlers: `onReady`, `onStateChange` (to sync custom play/pause button state with actual player state — important, since play can also be triggered by other means).

**Phase 4 — Build the overlay**
- Absolutely-positioned transparent `div`, same dimensions as iframe, `z-index` above it.
- `onContextMenu`: `preventDefault()` + `stopPropagation()`.
- `onClick`: call `player.getPlayerState()`, toggle `playVideo()`/`pauseVideo()` accordingly.
- Confirm overlay resizes correctly with iframe (responsive container, e.g. aspect-ratio box).

**Phase 5 — Custom controls**
- Play/Pause button: reflects actual state (driven by `onStateChange`, not just local click state — so external state changes, like video ending, stay in sync).
- Scrubber: 
  - `setInterval` (e.g. every 250–500ms while playing) calling `getCurrentTime()` / `getDuration()` to update a range input's value.
  - `onChange`/`onMouseUp` on the range input calls `seekTo(value, true)`.
  - Pause polling when tab is hidden (`visibilitychange`) to avoid wasted calls.
- Time display: formatted `mm:ss` for current time / duration.
- Clean up interval on unmount.

**Phase 6 — Styling**
- Minimal: video container + thin control bar (play icon, scrubber, time).
- Confirm: any specific look (dark/light, icon set, font) or keep it bare/neutral for now?

**Phase 7 — Edge cases & cleanup**
- Handle video end (`onStateChange` state `0`) — e.g. reset button to "play" icon, scrubber to 0 or stay at end.
- Handle player errors (`onError`) — e.g. invalid/private video ID — show a simple fallback message.
- Destroy player instance on component unmount (`player.destroy()`) to avoid leaks, especially relevant if this player mounts/unmounts dynamically (e.g. SPA route changes).
- Confirm autoplay requirements: browsers block unmuted autoplay; if autoplay is wanted, decide whether to start muted.

**Phase 8 — Testing**
- Test with an actual unlisted video ID end-to-end.
- Verify right-click is blocked everywhere over the video, scrubber works while playing/paused, play/pause syncs correctly with native end-of-video and buffering states.