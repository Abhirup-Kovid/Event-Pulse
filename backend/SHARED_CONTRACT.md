# EventPulse (TX-MGT-02) — Shared API & Realtime Contract

Frontend (Vinit & Amrita) + AI/ML (Prasiddh) reference. **Base URL:** `http://localhost:8000/api/v1`
Socket.IO realtime shares the same host: `ws://localhost:8000`.

## Conventions
- All JSON keys are strict `snake_case`.
- All status / category / priority / unit enums are exact `UPPERCASE`.
- No JWT / login. Send demo role headers on every request:
  - `X-User-Role` (default `COMMANDER`; uppercased server-side)
  - `X-User-Name` (default `Ops Commander`)
- CORS allows browser preflight carrying `X-User-Role` / `X-User-Name`.
- Errors: `{ "error": string }` with proper HTTP status (`400`/`404`/`500`); unknown route -> `404 { "error": "Route not found" }`.

## Allowed enums
- `incidents.category`: `MEDICAL` | `CROWD` | `SECURITY` | `INFRASTRUCTURE` | `FIRE_SAFETY` | `LOGISTICS`
- `incidents.priority`: `P1` | `P2` | `P3`
- `incidents.status`: `NEW` | `ACKNOWLEDGED` | `DISPATCHED` | `IN_PROGRESS` | `RESOLVED` | `CLOSED`
- `incidents.assigned_unit`: `MEDICAL` | `SECURITY` | `CROWD_CONTROL` | `INFRASTRUCTURE` | `LOGISTICS` | `null`
- `zones.status`: `GREEN` | `YELLOW` | `RED`
- `tasks.status`: `PENDING` | `IN_PROGRESS` | `COMPLETED` | `DELAYED`
- `tasks.priority`: `P1` | `P2` | `P3`
- `vendors.status`: `PENDING` | `DELIVERED` | `DELAYED`
- `sla_target_seconds`: `P1`=300, `P2`=600, `P3`=1200
- Incident payloads include `zone_name` (fallback `'General Venue'`).

## REST endpoints

### Health
- `GET /health` -> `{ status: 'ok', service: 'eventpulse-backend', timestamp }`

### Dashboard
- `GET /dashboard/summary` -> `{ event_name, task_completion_pct, vendor_fulfillment_pct, zone_ready_pct, readiness_index, has_critical_override, active_incidents_count, p1_incidents_count, avg_response_seconds, total_estimated_crowd }`
- `GET /dashboard/sitrep` -> `{ headline, summary_text, recommended_actions: string[], ai_powered, generated_at }` (Gemini `gemini-2.5-flash`, 4s timeout, deterministic offline fallback)

### Incidents
- `GET /incidents` -> array. Optional filters: `status`, `priority`, `zone_id`, `assigned_unit`. Ordered `created_at DESC`. Adds `zone_name`.
- `POST /incidents` body `{ title*, description, category, priority, zone_id, assigned_unit, recommended_action, reporter_name, client_created_at?, offline_synced? }` -> `201` incident.
  - `zone_id` (if provided) must exist -> `400 { error: "Invalid zone_id" }`.
  - `client_created_at`: valid ISO date -> stored as `created_at`, else server `NOW()`.
  - `offline_synced: true` -> appends ` (Offline Dead-Zone Sync)` to audit detail.
  - Defaults: `description=title`, `category=LOGISTICS`, `priority=P2`, `status=NEW`, `reporter_name=<actor>`, `sla_target_seconds`, `zone_id=null`.
- `POST /incidents/triage` body `{ raw_text*, reporter_name?, auto_create=true }` -> AI triage. `auto_create=false` -> `200 { title, category, priority, zone_id, assigned_unit, recommended_action, sla_target_seconds, ai_powered, zone_name }`; else `201` created incident (`+ai_powered`).
- `GET /incidents/:id` -> single incident + `zone_name`; `404 { error: "Incident not found" }`.
- `PATCH /incidents/:id/status` body `{ status*, assigned_unit?, note? }` -> `200` incident. `status` required/validated. `assigned_unit` preserved if omitted. `acknowledged_at` set on `ACKNOWLEDGED/DISPATCHED/IN_PROGRESS/RESOLVED/CLOSED`; `resolved_at` set on `RESOLVED/CLOSED` (`COALESCE(..., NOW())`). Audit `STATUS_<STATUS>`.

### Zones
- `GET /zones` -> array ordered `id ASC`.
- `PATCH /zones/:id` body `{ occupancy_pct?, is_ready?, notes? }` -> `200` zone. `occupancy_pct` 0–100 (clamped, `400` if NaN); `status` auto: `RED>=85`, `YELLOW>=70`, `GREEN<70`. `updated_at=NOW()`.
- `POST /zones/:id/divert` body `{ target_zone_id?, message? }` -> `200 { ok: true, alert }`. `message` default `Diverting overflow crowd from <zone.name>`. `alert = { source_zone_id, source_zone_name, target_zone_id, message, triggered_by, timestamp }`.

### Tasks
- `GET /tasks` -> array ordered `priority ASC, id ASC`.
- `POST /tasks` body `{ title*, department?, priority?, due_time?, assigned_to? }` -> `201`. Defaults `Operations`/`P2`/`TBD`/`Unassigned`/`PENDING`. `id="TSK-"+Date.now().slice(-4)+rand(0-9)`.
- `PATCH /tasks/:id` body `{ status?, assigned_to?, priority?, title?, due_time? }` -> `200`. `status` `PENDING|IN_PROGRESS|COMPLETED|DELAYED`; `priority` `P1|P2|P3`. `updated_at=NOW()`.

### Vendors
- `GET /vendors` -> array ordered `id ASC`.
- `POST /vendors` body `{ name*, service_type?, expected_time?, contact?, status? }` -> `201`. Defaults `Logistics`/`TBD`/`N/A`/`PENDING`. `status` `PENDING|DELIVERED|DELAYED`. `actual_delivery_time=NOW()` if `DELIVERED`. `id="VND-"+Date.now().slice(-4)+rand(0-9)`.
- `PATCH /vendors/:id` body `{ status* }` -> `200`. `DELIVERED` -> `COALESCE(actual_delivery_time,NOW())`; `PENDING/DELAYED` -> `actual_delivery_time=NULL`. `updated_at=NOW()`.

### Audit logs
- `GET /audit-logs` -> array ordered `created_at DESC LIMIT 200`. `{ id, entity_type, entity_id, action, actor_role, actor_name, details, created_at }`.
- `GET /audit-logs/export` -> CSV `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="eventpulse_audit_report.csv"`. Header `Incident_ID,Title,Category,Priority,Zone,Assigned_Unit,Status,Created_At,Acknowledged_At,Resolved_At,SLA_Target_Sec,SLA_Met`. `SLA_Met` `YES`/`NO`/`PENDING`.
- `POST /demo/reset` -> re-applies `schema.sql` + `seed.sql`, `{ ok: true, message: "Demo reset complete" }`.

## Socket.IO realtime
Server emits on `io.emit(event, msg)` **and** `io.emit('event_update', msg)`. Message shape:
`{ event: string, payload: object, timestamp: ISO-8601 }`.

Events: `INCIDENT_CREATED`, `INCIDENT_UPDATED`, `ZONE_UPDATED`, `ZONE_DIVERSION_ALERT`, `TASK_UPDATED`, `VENDOR_UPDATED`, `DEMO_RESET`, plus catch-all `event_update`.
