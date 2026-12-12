# profile.sakirashker.com

A one-screen profile page: Astro static output, plain TypeScript, no UI framework. Design and behaviour follow `../IMPLEMENTATION-GUIDE.md`.

## Commands

```fish
bun install
bun run dev       # dev server
bun run build     # astro check, then static build to dist/
bun run preview   # serve dist/
```

## Content

All copy, links, handles and the music track live in `src/data/profile.ts`.

## Images and audio

The images come from the previous site. To change one, replace the file, keeping its name, then rebuild. The hero has no photo for now; it is the orange gradient only.

| File | Used for | Suggested size |
|---|---|---|
| `src/assets/img/portrait.jpg` | Circular portrait and the share card | 600 × 600 or larger, square |
| `src/assets/img/polaroid-25.jpg` | The '25 polaroid | 480 × 500, roughly 4:5 |
| `src/assets/img/polaroid-26.jpg` | The '26 polaroid | 480 × 500, roughly 4:5 |
| `src/assets/img/cover.jpg` | Album cover in the music chip | 200 × 200 |

For in-page playback, add the track as `public/audio/i-follow-you.mp3`. Until that file exists, the play button opens the track on Spotify.

The favicon, Apple touch icon and share card (`/og.png`) are generated at build time from `src/og/render.ts`.
