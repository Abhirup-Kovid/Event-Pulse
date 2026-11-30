import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeZone,
  normalizeIncidents,
  normalizeVendor,
  normalizeTask,
  normalizeAuditLog,
  normalizeDashboardSummary,
  toApiCategory,
  toApiUnit,
} from '../src/services/normalizers.js';
import {
  incidentResponseSeconds,
  incidentSlaState,
  incidentSlaMet,
  incidentSlaTarget,
  getReadiness,
  occupancyPercent,
} from '../src/lib/metrics.js';

const incidentRows = [
  {
    id: 'INC-101', title: 'Crowd buildup', category: 'CROWD', priority: 'P1', status: 'NEW',
    zone_id: 'zone-gate-b', zone_name: 'Gate B Entrance', assigned_unit: 'CROWD_CONTROL',
    created_at: '2026-12-01T10:00:00.000Z', acknowledged_at: null, resolved_at: null,
    sla_target_seconds: 300,
  },
  {
    id: 'INC-102', title: 'Vendor delay', category: 'LOGISTICS', priority: 'P2', status: 'DISPATCHED',
    zone_id: 'zone-food-court', zone_name: 'North Food Court', assigned_unit: 'LOGISTICS',
    created_at: '2026-12-01T10:01:00.000Z', acknowledged_at: '2026-12-01T10:01:54.000Z', resolved_at: null,
    sla_target_seconds: 600,
  },
];

const auditRows = [
  { id: 1, entity_type: 'INCIDENT', entity_id: 'INC-102', action: 'STATUS_DISPATCHED', actor_name: 'Commander', created_at: '2026-12-01T10:01:54.000Z' },
  { id: 2, entity_type: 'INCIDENT', entity_id: 'INC-102', action: 'INCIDENT_CREATED', actor_name: 'Volunteer', created_at: '2026-12-01T10:01:00.000Z' },
  { id: 3, entity_type: 'ZONE', entity_id: 'zone-gate-b', action: 'DIVERSION_ALERT', actor_name: 'Commander', created_at: '2026-12-01T10:02:00.000Z' },
];

test('normalizes backend zone percentage and estimated count without inventing a live headcount', () => {
  const zone = normalizeZone({
    id: 'zone-gate-b', name: 'Gate B Entrance', capacity: 4000,
    occupancy_pct: 94, status: 'RED', is_ready: true,
  });
  assert.equal(zone.status, 'critical');
  assert.equal(zone.occupancyPct, 94);
  assert.equal(zone.estimatedCount, 3760);
  assert.equal(zone.countIsEstimate, true);
  assert.equal(occupancyPercent(zone), 94);
});

test('normalizes backend incident enums and derives dispatch time from audit records', () => {
  const incidents = normalizeIncidents(incidentRows, auditRows);
  assert.equal(incidents[0].status, 'REPORTED');
  assert.equal(incidents[0].slaTargetSeconds, 300);
  assert.equal(incidents[1].status, 'DISPATCHED');
  assert.equal(incidents[1].dispatchedAt, '2026-12-01T10:01:54.000Z');
  assert.equal(incidents[1].assignedUnit, 'LOGISTICS');
});

test('uses backend response SLAs: P1 300s, P2 600s, P3 1200s', () => {
  assert.equal(incidentSlaTarget({ severity: 'P1', slaTargetSeconds: 300 }), 300);
  assert.equal(incidentSlaTarget({ severity: 'P2', slaTargetSeconds: 600 }), 600);
  assert.equal(incidentSlaTarget({ severity: 'P3', slaTargetSeconds: 1200 }), 1200);
  const dispatched = normalizeIncidents([incidentRows[1]], auditRows)[0];
  assert.equal(incidentResponseSeconds(dispatched), 54);
  assert.equal(incidentSlaState(dispatched).met, true);
  assert.equal(incidentSlaMet({ reportedAt: '2026-12-01T10:00:00.000Z', acknowledgedAt: '2026-12-01T10:05:00.800Z', severity: 'P1', slaTargetSeconds: 300 }), false);
});

test('maps vendor and task enum states to the UI model', () => {
  const vendor = normalizeVendor({ id: 'VND-1', name: 'SafeCrowd', service_type: 'Barricades', expected_time: '08:45 IST', status: 'DELIVERED' });
  assert.equal(vendor.agency, 'SafeCrowd');
  assert.equal(vendor.task, 'Barricades');
  assert.equal(vendor.status, 'Delivered');
  assert.equal(vendor.zone, null);
  assert.equal(vendor.slaDueAt, null);

  const task = normalizeTask({ id: 'TSK-1', title: 'Check exits', department: 'Safety', status: 'COMPLETED', priority: 'P1' });
  assert.equal(task.label, 'Check exits');
  assert.equal(task.complete, true);
});

test('normalizes dashboard summary and zone audit entities using backend ids', () => {
  const summary = normalizeDashboardSummary({
    event_name: 'SOA University Convocation 2026', readiness_index: 50.8,
    has_critical_override: true, active_incidents_count: 2, total_estimated_crowd: 9740,
  });
  assert.equal(summary.eventName, 'SOA University Convocation 2026');
  assert.equal(summary.hasCriticalOverride, true);
  assert.equal(summary.totalEstimatedCrowd, 9740);

  const zone = normalizeZone({ id: 'zone-gate-b', name: 'Gate B Entrance', capacity: 4000, occupancy_pct: 94, status: 'RED', is_ready: false });
  const zoneAudit = normalizeAuditLog(auditRows[2], {}, { 'zone-gate-b': zone });
  assert.equal(zoneAudit.entityType, 'ZONE');
  assert.equal(zoneAudit.zone, 'Gate B Entrance');
  assert.equal(zoneAudit.incidentId, '');
});

test('converts UI category and unit values into enums accepted by the backend', () => {
  assert.equal(toApiCategory('Fire safety'), 'FIRE_SAFETY');
  assert.equal(toApiCategory('Medical'), 'MEDICAL');
  assert.equal(toApiUnit('Crowd Control', 'CROWD'), 'CROWD_CONTROL');
  assert.equal(toApiUnit(null, 'FIRE_SAFETY'), 'SECURITY');
});

test('readiness calculation follows backend 50/25/25 weighting', () => {
  const readiness = getReadiness(
    [{ status: 'COMPLETED' }, { status: 'PENDING' }],
    [{ backendStatus: 'DELIVERED' }],
    [{ isReady: true, status: 'normal' }, { isReady: false, status: 'critical' }],
  );
  assert.equal(readiness.score, 63);
  assert.equal(readiness.taskScore, 50);
  assert.equal(readiness.vendorScore, 100);
  assert.equal(readiness.zoneScore, 50);
});
