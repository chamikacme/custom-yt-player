# Custom YT Player

A custom YouTube video player built entirely on the raw [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference) — zero third-party player libraries, zero SDKs, zero wrappers. Every pixel and interaction is hand-crafted.

This is not a YouTube embed with the chrome hidden. This is a full replacement: custom controls, custom gestures, custom behavior. The native player is stripped down to just the video surface. Everything else — the seek bar, the volume slider, the speed toggle, the auto-hide system, the play overlay — is built from scratch on top of React.

Dark themed, keyboard driven, and built with the mindset that a video player should feel like part of the product, not like an iframe that someone welded into a page.

## Features

- Fully custom controls — play/pause, click-to-seek, volume, playback speed, skip ±10s, fullscreen
- Auto-hiding controls bar — 2s fade on mouse inactivity while playing, instant reveal on movement
- Centered play overlay when paused — large play button with glow, fades in/out with controls
- Right-click blocked on the video surface
- Native YouTube keyboard shortcuts replaced with a clean custom binding set
- Tab-visibility pause — pauses on tab switch, resumes automatically on return (catches accidental background playback)
- Seek bar with time tooltip on hover, hover preview fill, buffered range indicator, and a glowing playhead handle
- Settings persisted to `localStorage` — volume, mute state, and playback speed survive page reloads
- Works with public, unlisted, and private YouTube videos

## Roadmap — upcoming designs

This is an evolving project. More player designs and interaction patterns are planned for release:

- **Mini player mode** — collapses the player into a draggable floating corner widget for background watching
- **Picture-in-Picture** — native PiP API integration for true OS-level floating video
- **Themes / color schemes** — multiple preset palettes beyond the default blue accent (dark, light, monochrome, neon)
- **Responsive / mobile controls** — touch-optimized layout with swipe gestures and larger hit targets
- **Playlist support** — queue management, autoplay next, shuffle, repeat
- **Stats overlay** — on-screen display of resolution, bitrate, dropped frames, and buffer health
- **Custom thumbnail** — show a poster image before the video loads
- **Drag-and-drop URL input** — paste a YouTube link to change the video without editing code

The design direction is open to discussion. If there is a layout, interaction, or aesthetic you want to see — or want to build — the project is structured for it.

## Open to changes

This project welcomes feedback, ideas, and contributions. If something feels off, if a feature is missing, if the seek bar should behave differently, or if you have a design you want to contribute — open an issue, start a discussion, or send a pull request. The goal is to make the best custom YouTube player, not the most opinionated one.

## Quick start

```bash
npm install
npm run dev
```

Open the URL shown in the terminal (default `http://localhost:5173`).

## Usage

### Setting a video ID

Edit `src/App.tsx` and pass your video ID to the `VideoPlayer` component:

```tsx
<VideoPlayer videoId="dQw4w9WgXcQ" />
```

The player accepts any YouTube video ID (public or unlisted). Private videos require the viewer to be signed in and authorized by YouTube.

### Commands

| Command | Description |
|---|---|
| `npm run dev` | Start development server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview production build locally |

### Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `←` / `→` | Skip back / forward 10s |
| `↑` / `↓` | Volume up / down (5%) |
| `F` | Toggle fullscreen |
| `M` | Toggle mute |
| `,` / `.` | Cycle playback speed |

Cycle order: 0.5× → 0.75× → 1× → 1.25× → 1.5× → 2×

## Tech stack

- [Vite](https://vitejs.dev/) — build tool (fast, modern, zero-config)
- [React](https://react.dev/) 18 — UI framework
- [TypeScript](https://www.typescriptlang.org/) — type safety
- [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference) — video playback (no wrappers, no SDKs, no abstraction layers)

## Project structure

```
src/
├── App.tsx              — Root component, mounts VideoPlayer with a video ID
├── main.tsx             — React entry point
├── index.css            — Global styles
└── components/
    └── VideoPlayer.tsx  — Main player: YT API integration, all controls, overlay, seek bar, dropdowns
```

## License

MIT
