# EventPulse Frontend ↔ Backend Integration Notes

**Contract owner:** the supplied EventPulse backend (`backend/SHARED_CONTRACT.md`).  
**Frontend rule:** adapt the React UI to the backend. Do not alter the backend to fit the UI.

## 1. Connection settings

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_SOCKET_URL=http://localhost:8000
```

The frontend sends `X-User-Role` and `X-User-Name` on every REST request, as required by the backend contract. These are demo actor headers only; they do not authenticate the requester.

## 2. Endpoint map

| Frontend operation | Backend request |
|---|---|
| Initial load | `GET /dashboard/summary`, `/incidents`, `/zones`, `/tasks`, `/vendors`, `/audit-logs` |
| Create field SOS | `POST /incidents` |
| Preview AI triage | `POST /incidents/triage` with `auto_create: false` |
| Confirm AI triage | `POST /incidents` after operator confirmation |
| Acknowledge/dispatch/resolve | `PATCH /incidents/:id/status` |
| Send zone diversion alert | `POST /zones/:id/divert` |
| Update vendor | `PATCH /vendors/:id` |
| Complete/reopen task | `PATCH /tasks/:id` |
| Audit export | `GET /audit-logs/export` |

The frontend intentionally does not invoke `POST /demo/reset` because it re-applies the backend schema and seed data.

## 3. Field and enum mapping

### Zones

Backend fields: `id`, `name`, `capacity`, `occupancy_pct`, `status`, `is_ready`, `notes`, `updated_at`.

Frontend derives `estimatedCount = round(capacity × occupancy_pct / 100)`. This is an estimate, not a measured current headcount. `GREEN`, `YELLOW`, `RED` become the UI labels Normal, Watch and Critical.

The backend seed zone IDs/names are used directly. The frontend does not replace them with older local demo IDs such as `Z-02` or names such as `Gate 2 Entry`.

### Incidents

Backend fields include `id`, `title`, `description`, `category`, `priority`, `status`, `zone_id`, `zone_name`, `assigned_unit`, `recommended_action`, `reporter_name`, `created_at`, `acknowledged_at`, `resolved_at` and `sla_target_seconds`.

| Backend | UI |
|---|---|
| `NEW` | `REPORTED` |
| `ACKNOWLEDGED` | `ACKNOWLEDGED` |
| `DISPATCHED` | `DISPATCHED` |
| `IN_PROGRESS` | `IN_PROGRESS` |
| `RESOLVED`, `CLOSED` | `RESOLVED` |

Category codes are displayed with readable labels but are sent back as the exact uppercase backend enums. `assigned_unit` is also an enum, not a responder person/vehicle name.

**Dispatch timestamp limitation:** the incidents table does not contain `dispatched_at`. The frontend derives a dispatch timestamp from the matching `INCIDENT` audit row whose action is `STATUS_DISPATCHED`. It does not fabricate a timestamp if no matching audit row exists.

**SLA:** the backend contract defines P1 = 300 seconds, P2 = 600 seconds and P3 = 1,200 seconds. It sets `acknowledged_at` at the first acknowledged/dispatch/in-progress/resolved/closed transition. Frontend response-SLA display therefore uses the backend's first-response timestamp (`acknowledged_at`) and the row's `sla_target_seconds`.

### Vendors

Backend fields: `id`, `name`, `service_type`, `expected_time`, `actual_delivery_time`, `status`, `contact`, `updated_at`.

| Backend | UI |
|---|---|
| `PENDING` | Pending |
| `DELIVERED` | Delivered |
| `DELAYED` | Delayed |

The backend does not provide a vendor zone field or a guaranteed ISO due-time field. `expected_time` is displayed as supplied; the frontend does not invent a countdown or zone assignment.

### Tasks

Backend fields: `id`, `title`, `department`, `status`, `priority`, `due_time`, `assigned_to`, `updated_at`.

The UI maps `title` to the task label and `department` to its operational grouping. Status changes use backend values `PENDING`, `IN_PROGRESS`, `COMPLETED`, `DELAYED`.

### Audit logs

Backend fields: `id`, `entity_type`, `entity_id`, `action`, `actor_role`, `actor_name`, `details`, `created_at`.

For incident rows, the UI enriches the log with the current incident's zone and priority. For zone rows, it resolves the zone name using `entity_id`. It does not claim that the client UI itself enforces append-only immutability.

The backend CSV endpoint exports incident-level data (one incident row with created/acknowledged/resolved timestamps and SLA result); it is not a raw export of all audit events.

## 4. Readiness and safety state

The backend owns the readiness calculation:

- Tasks = completed task percentage.
- Vendors = delivered vendor percentage.
- Zones = percentage marked `is_ready = true` and with a non-RED status.
- Readiness = `0.50 × Tasks + 0.25 × Vendors + 0.25 × Zones`.

The backend safety override is active when there is at least one RED zone or at least one active P1 incident. The frontend uses `has_critical_override` from `/dashboard/summary` as authoritative.

`total_estimated_crowd` is calculated by the backend from each zone's capacity and occupancy percentage. It is not the same as a verified event attendee count.

## 5. Zone diversion semantics

`POST /zones/:id/divert` returns an alert object and emits `ZONE_DIVERSION_ALERT`. It records the requested diversion in the audit log but does **not** update `occupancy_pct`. The frontend confirmation and toast therefore say that a diversion alert was sent; they do not claim that crowd density dropped or the overflow lane was physically opened.

A later `PATCH /zones/:id` can update `occupancy_pct`, `is_ready` or `notes`, but the frontend only exposes that operation if/when an appropriate verified operator workflow is specified.

## 6. AI triage semantics

The backend triage endpoint defaults to automatic incident creation. The frontend must explicitly pass:

```json
{
  "raw_text": "Gate B entrance crowded, one student fainted",
  "reporter_name": "Field Volunteer VOL-18",
  "auto_create": false
}
```

The returned suggestion is shown for operator review. Only the Confirm action calls `POST /incidents`. This preserves the human-in-the-loop requirement.

## 7. Socket.IO contract

The frontend subscribes to:

- `INCIDENT_CREATED`
- `INCIDENT_UPDATED`
- `ZONE_UPDATED`
- `ZONE_DIVERSION_ALERT`
- `TASK_UPDATED`
- `VENDOR_UPDATED`
- `DEMO_RESET`

Each message has `{ event, payload, timestamp }`. After receiving an event, the frontend re-fetches the REST snapshot rather than assuming the event payload is the complete source of truth.

## 8. Known backend limitations reflected by the frontend

- No `dispatched_at` database field; derived from incident audit events.
- No dedicated individual responder/vehicle roster; only `assigned_unit` categories.
- No vendor `zone_id` or guaranteed SLA due timestamp.
- Zone crowd count is estimated from capacity and occupancy percentage.
- Diversion endpoint is an alert, not an occupancy update.
- Role headers are demo identity only, not authentication.
- Audit inserts and record updates are implemented by the backend; the UI does not claim to make them atomic or tamper-proof.

These limitations are documented here so the frontend does not make promises that the backend cannot fulfil.
