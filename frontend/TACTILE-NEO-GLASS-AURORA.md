> **Superseded visual variant:** This earlier dark/obsidian Aurora direction is retained as historical design exploration. The current appearance is the bright frosted-glass control-room reference described in `DESIGN-SYSTEM.md` and implemented by `src/reference-skin.css`.

# EventPulse — Tactile Neo-Glass / Neo-Brutalist Aurora

This visual treatment is a CSS-only layer over the existing React frontend. It intentionally preserves the current routes, component hierarchy, page sections, controls, state, API adapter, Socket.IO wiring and data model.

## Visual intent

- **Neo-Brutalist structure:** 2px structural borders, 4–8px radii, modular bento surfaces and clear separation.
- **Aurora canvas:** dark Ops surfaces on `#0D1017` with muted indigo/violet, coral and cyan blooms; light Field surfaces on `#F4F6F9` with soft rose and sky-blue blooms.
- **Tactile controls:** raised highlights, soft outer shadows and pressed inset states on existing buttons, inputs and selectors.
- **Typography:** Space Grotesk for UI/display; JetBrains Mono for IDs, timers and telemetry; Noto Sans Oriya for Odia.
- **Signal semantics:** crimson for P1/critical, amber for warnings, emerald for healthy states, cyan for information. Brand/action accents use cyan-indigo, not emergency colors.

## Theme mapping

- `data-theme="ops"`: dark Night / Control Room visual tokens.
- `data-theme="field"`: light Daylight / outdoor Field Portal tokens.

The existing route-driven theme selection remains unchanged.

## Files changed

- `src/aurora-theme.css` — new visual override layer.
- `src/main.jsx` — imports the visual layer after the existing stylesheets.
- `src/index.css` — updates the Google Fonts request to Space Grotesk and JetBrains Mono while retaining Noto Sans Oriya.

No JSX components, routes, API services, backend contracts, interaction handlers, page structure or data were changed.
