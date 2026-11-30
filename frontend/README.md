# EventPulse (SAMANVAY) — Frontend

React + Vite frontend for the EventPulse event operations prototype.

## Design direction

- Ops workspaces: dark control-room theme.
- Field Portal: high-contrast light, touch-first theme.
- Swiss-style structure: flat surfaces, precise 1px rules, concise labels and condensed data numerals.
- Signal colours are reserved for operational status; routine actions use neutral action colours.

See `DESIGN-SYSTEM.md` for the full token and interaction specification.

## Run locally

```powershell
npm install
npm run dev
```

## Run checks

```powershell
npm test
npm run build
```

`npm test` runs the frontend/backend contract tests and UI design-system regression tests.

## Backend integration

This archive contains only the frontend. The backend adapter and integration notes are retained, but the backend source, database, routes and server behaviour are not included or changed. Configure `VITE_API_BASE_URL` in `.env` when the backend is ready.

## Visual theme

The current UI uses the **Tactile Neo-Glass / Neo-Brutalist Aurora** visual system. The theme is a CSS-only layer; route structure, page sections, React component hierarchy, behavior and backend integration remain unchanged. See `DESIGN-SYSTEM.md` and `TACTILE-NEO-GLASS-AURORA.md` for the tokens and scope.

## Visual reference update

The latest appearance layer is `src/reference-skin.css`. It adapts the UI to the supplied bright Aurora / frosted-glass control-room reference while preserving all existing React routes, page structure, handlers, and backend adapter. See `VISUAL-REFERENCE-IMPLEMENTATION.md` for the exact scope boundary.
