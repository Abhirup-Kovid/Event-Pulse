# Frontend refinement and backend adaptation

The frontend keeps the refined EventPulse visual system: navy sidebar, orange brand accent, light workspace, semantic status colours, compact operational panels, and adaptive theme support.

The current implementation is adapted to the supplied backend contract. The backend is not modified or bundled into this frontend package.

## Key integration decisions

- API base: `http://localhost:8000/api/v1`.
- Socket.IO host: `http://localhost:8000`.
- All requests include the backend's demo actor headers.
- Backend P1/P2/P3 SLA targets: 300 / 600 / 1,200 seconds.
- First response timing uses `acknowledged_at` and `sla_target_seconds`.
- Dispatch time is derived from `STATUS_DISPATCHED` audit events because the incident row has no `dispatched_at` field.
- Zone crowd figures are labelled estimates derived from capacity and occupancy percentage.
- Vendor states use the backend enums Pending, Delivered and Delayed.
- Vendor expected time is displayed as supplied; no unsupported due-time countdown is invented.
- AI triage always requests `auto_create: false`, then requires a separate operator confirmation to create an incident.
- A zone diversion call is presented as an alert only; it does not visually claim to lower occupancy.
- The audit page uses the backend incident CSV endpoint for export and does not claim it exports the full audit-event table.
- `/demo/reset` is not called by the frontend.

## Validation

- 22 JavaScript/JSX source files parsed with zero TypeScript syntax diagnostics.
- Relative source imports were checked.
- Seven backend-contract tests pass with `npm run test:contract`.
- A full Vite production build remains to be run on a machine where the frontend dependencies install successfully.
