# EventPulse — Visual Reference Implementation

## What this revision changes

This revision translates the supplied control-room monitor image into the existing React application's visual layer. It does not restructure the application or add new operational capabilities.

### Visual treatment
- Pale blue/cyan/pink aurora mesh across the Ops workspace.
- Frosted white and pale-blue glass surfaces with visible structural borders.
- Navy typography and dark navy navigation frame.
- Soft inset highlights and ambient tactile shadows.
- Cyan-to-indigo primary actions; red, amber and green remain reserved for operational status.
- Barlow Condensed for display headings and numerals, Space Grotesk for interface text, and JetBrains Mono for IDs/timers.
- The Field Portal remains light and high-contrast.

## What stays unchanged
- React routes and page hierarchy.
- Sidebar, topbar and page content structure.
- Command Center, Incidents, Field Portal, Vendor & Readiness, and Audit pages.
- Existing interaction handlers, data state, API adapter and Socket.IO contract.
- Existing backend compatibility tests.

## Deliberate scope boundary

The supplied reference is a rendered photograph of a physical control-room display. The web application can reproduce the visual treatment of the dashboard screen, but not the surrounding room, monitor hardware, physical control deck or reflective environment through a stylesheet. The reference also depicts 3D floor-plan, CCTV and communication modules that are not part of the current frontend contract; they have not been invented or added in this visual-only revision.

## Implementation

`src/reference-skin.css` is imported after the existing theme stylesheets. It overrides appearance tokens and component surfaces while leaving JSX and application behaviour untouched. To revise this direction, edit the reference skin rather than adding more scattered component-level overrides.
