# EventPulse UI Change Log

## Design Token Brief v1 alignment

- Replaced the previous Bento/SaaS palette with the supplied Ops dark and Field light token sets.
- Adopted Barlow Condensed, IBM Plex Sans, IBM Plex Mono and Noto Sans Oriya.
- Removed the idea of a global Light/Dark/System switch: Ops routes use the dark control-room theme; Field Portal uses the outdoor light theme.
- Reserved red, amber and green for operational state; routine primary actions use neutral fills.
- Standardised occupancy thresholds at 75% (Watch) and 90% (Critical).
- Kept a single P1 indicator in the top bar plus the Command Center safety banner; removed sidebar P1 duplication.
- Standardised 232px fixed-height sidebar, 56px top bar, 1440px Ops canvas, 560px Field content width, 40px audit rows and flat 1px panel structure.
- Removed duplicate Field Portal queue notices; one status strip now handles offline and queued states.
- Maintained backend adapter contracts and did not alter or include backend implementation.


## Tactile Neo-Glass / Neo-Brutalist Aurora

- Added a CSS-only Aurora skin with near-black Ops and light Field surfaces.
- Added 2px structural borders, 4–8px geometry and tactile raised/pressed controls.
- Added coral/amber/cyan/indigo mesh blooms without changing page layout.
- Updated visual typefaces to Space Grotesk and JetBrains Mono (Odia fallback retained).
- Preserved all existing React structure, route logic, data, interactions and backend adapter.

## Reference-led visual pass

- Added `src/reference-skin.css` as the final visual layer.
- Replaced the dark obsidian Ops canvas with a bright blue/cyan/blush aurora glass workspace to match the supplied control-room monitor reference.
- Retained the existing dark navy sidebar, React page hierarchy, controls, handlers, routes and backend adapter.
- Added Barlow Condensed for display typography; retained Space Grotesk and JetBrains Mono.
- Did not add the reference image's physical control deck, 3D venue map, CCTV gallery or chat modules because this pass is visual-only.
