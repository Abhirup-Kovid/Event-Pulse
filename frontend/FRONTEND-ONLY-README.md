# EventPulse — Frontend-only package

This package contains the React + Vite frontend only. It does not contain the backend source or a PostgreSQL database.

## Setup

```powershell
npm install
npm test
npm run build
npm run dev
```

## Themes

- `/command-center`, `/incidents`, `/vendor-ops`, `/audit-log`: Ops dark control-room theme.
- `/field-portal` and `/sos`: Field light, touch-first theme.

## Notes

- The backend adapter is preserved for integration when the backend becomes available.
- No backend routes, schema, seed data or server code are modified by this package.
- `DESIGN-SYSTEM.md` contains the current authoritative design tokens and component rules.
