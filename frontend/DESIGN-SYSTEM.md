# EventPulse / SAMANVAY — Design System

## Current visual direction

**Aurora Control Room / Tactile Neo-Glass** — based on the supplied control-room monitor reference.

The application uses a daylight glass dashboard canvas with a soft blue/cyan/pink aurora mesh, frosted pale panels, a dark navy navigation frame, strong navy typography, and tactile raised controls. This is the current design source of truth. `src/reference-skin.css` is loaded last and owns these visual overrides.

## Scope

Visual layer only. Existing React routes, page hierarchy, components, interactions, data models, API adapter and Socket.IO contract remain unchanged.

The reference's physical control-room setting, hardware console, 3D venue map, CCTV gallery and communication wall are not included as new modules in this revision. They are not part of the current frontend structure or backend contract.

## Palette

| Purpose | Token / value |
|---|---|
| Canvas | `#EAF3FC` with blue/cyan and blush mesh blooms |
| Frosted surface | `rgba(255,255,255,.82)` |
| Raised surface | `rgba(246,250,255,.91)` |
| Structural line | `rgba(76,119,161,.24)` |
| Primary ink | `#10243E` |
| Secondary ink | `#344D68` |
| Navigation frame | Deep navy gradient `#102B4B` → `#173B64` |
| Information / action | Cyan-indigo `#1688D2` → `#7185E8` |
| Critical | `#D92D3A` |
| Warning | `#A96409` |
| Healthy | `#087A60` |

Signal colors are reserved for status meaning. Primary actions use blue-indigo, not red or amber.

## Typography

- Display: Barlow Condensed, 500–800.
- Interface: Space Grotesk, with Noto Sans Oriya for Odia text.
- IDs, timestamps and timers: JetBrains Mono with tabular numerals.
- Labels must remain readable over frosted surfaces; avoid low-contrast microcopy.

## Surface and interaction language

- Frosted surfaces with 2px translucent structural borders.
- Small/medium corner radii (roughly 7–12px) consistent with the supplied image.
- Soft top-left inset highlight, restrained bottom-right shadow, and no heavy glow.
- Interactive controls use raised, hover and pressed states.
- Emergency red gradients are limited to active P1 / safety states.
- Respect `prefers-reduced-motion`.

## Theme behaviour

- Ops routes use the bright Aurora glass workspace framed by a navy sidebar.
- Field Portal retains its high-contrast daylight presentation and larger touch controls.

## Implementation file order

`src/main.jsx` imports:
1. `index.css`
2. `design-tokens.css`
3. `aurora-theme.css`
4. `reference-skin.css` — final visual override layer

Make future visual refinements in `reference-skin.css` first. Avoid scattering one-off styles through React components.
