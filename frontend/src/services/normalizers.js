const CATEGORY_LABELS = {
  MEDICAL: 'Medical',
  CROWD: 'Crowd',
  SECURITY: 'Security',
  INFRASTRUCTURE: 'Infrastructure',
  FIRE_SAFETY: 'Fire safety',
  LOGISTICS: 'Logistics',
};

const UNIT_LABELS = {
  MEDICAL: 'Medical team',
  SECURITY: 'Security team',
  CROWD_CONTROL: 'Crowd control',
  INFRASTRUCTURE: 'Infrastructure team',
  LOGISTICS: 'Logistics team',
};

const STATUS_LABELS = {
  NEW: 'REPORTED',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  DISPATCHED: 'DISPATCHED',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  CLOSED: 'RESOLVED',
};

export function categoryLabel(value) {
  const key = String(value || '').toUpperCase();
  return CATEGORY_LABELS[key] || value || 'Unclassified';
}

export function unitLabel(value) {
  if (!value) return 'Pending assignment';
  const key = String(value).toUpperCase();
  return UNIT_LABELS[key] || value;
}

export function toApiCategory(value) {
  const key = String(value || '').trim().toUpperCase().replace(/[ -]+/g, '_');
  const aliases = { FIRE: 'FIRE_SAFETY', 'FIRE_SAFETY': 'FIRE_SAFETY', GENERAL: 'LOGISTICS' };
  const mapped = aliases[key] || key;
  return Object.hasOwn(CATEGORY_LABELS, mapped) ? mapped : 'LOGISTICS';
}

export function toApiUnit(value, category) {
  const key = String(value || '').trim().toUpperCase().replace(/[ -]+/g, '_');
  if (Object.hasOwn(UNIT_LABELS, key)) return key;
  const categoryUnit = {
    MEDICAL: 'MEDICAL',
    CROWD: 'CROWD_CONTROL',
    SECURITY: 'SECURITY',
    FIRE_SAFETY: 'SECURITY',
    INFRASTRUCTURE: 'INFRASTRUCTURE',
    LOGISTICS: 'LOGISTICS',
  };
  return categoryUnit[toApiCategory(category)] || null;
}

export function normalizeZone(zone) {
  const occupancyPct = Number(zone?.occupancy_pct ?? zone?.occupancyPct ?? 0);
  const capacity = Number(zone?.capacity ?? 0);
  const rawStatus = zone?.status ? String(zone.status).toUpperCase() : '';
  const normalizedStatus = rawStatus || 'GREEN';
  const clampedOccupancy = Number.isFinite(occupancyPct) ? Math.max(0, Math.min(100, occupancyPct)) : 0;
  const thresholdStatus = clampedOccupancy >= 85 ? 'critical' : clampedOccupancy >= 70 ? 'watch' : 'normal';
  // Prefer backend-provided zone status (RED -> critical, YELLOW -> watch, GREEN -> normal);
  // fall back to occupancy thresholds (critical >= 85, watch >= 70) when absent.
  const status = rawStatus === 'RED' ? 'critical'
    : rawStatus === 'YELLOW' ? 'watch'
      : rawStatus === 'GREEN' ? 'normal'
        : thresholdStatus;
  return {
    ...zone,
    id: String(zone?.id ?? ''),
    name: zone?.name || 'Unnamed zone',
    capacity,
    occupancyPct: clampedOccupancy,
    // The backend stores percentage, not live headcount. This is a derived estimate.
    currentCount: capacity > 0 ? Math.round(capacity * clampedOccupancy / 100) : 0,
    estimatedCount: capacity > 0 ? Math.round(capacity * clampedOccupancy / 100) : 0,
    countIsEstimate: true,
    status,
    backendStatus: normalizedStatus,
    isReady: Boolean(zone?.is_ready),
    notes: zone?.notes || '',
    updatedAt: zone?.updated_at || null,
    overflowOpenedAt: null,
    overflowReliefCount: 0,
    volunteers: null,
  };
}

function firstDispatchTimestamp(incidentId, auditRows) {
  const match = (auditRows || [])
    .filter((row) => row?.entity_type === 'INCIDENT' && String(row?.entity_id) === String(incidentId) && /DISPATCH/i.test(String(row?.action || '')))
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))[0];
  return match?.created_at || null;
}

export function normalizeIncident(incident, auditRows = []) {
  const backendStatus = String(incident?.status || 'NEW').toUpperCase();
  const category = String(incident?.category || 'LOGISTICS').toUpperCase();
  const priority = String(incident?.priority || 'P2').toUpperCase();
  const assignedUnit = incident?.assigned_unit || null;
  return {
    ...incident,
    id: String(incident?.id ?? ''),
    title: incident?.title || 'Untitled incident',
    description: incident?.description || '',
    zoneId: incident?.zone_id || null,
    zone: incident?.zone_name || 'General Venue',
    severity: priority,
    category: categoryLabel(category),
    categoryCode: category,
    unit: unitLabel(assignedUnit),
    assignedUnit,
    recommendedAction: incident?.recommended_action || '',
    officer: incident?.reporter_name || incident?.actor_name || '',
    reporterName: incident?.reporter_name || '',
    status: STATUS_LABELS[backendStatus] || 'REPORTED',
    backendStatus,
    reportedAt: incident?.created_at || null,
    acknowledgedAt: incident?.acknowledged_at || null,
    dispatchedAt: firstDispatchTimestamp(incident?.id, auditRows),
    resolvedAt: incident?.resolved_at || null,
    slaTargetSeconds: Number(incident?.sla_target_seconds ?? 300),
  };
}

export function normalizeIncidents(rows, auditRows = []) {
  return (rows || []).map((row) => normalizeIncident(row, auditRows));
}

export function normalizeVendor(vendor) {
  const status = String(vendor?.status || 'PENDING').toUpperCase();
  const statusLabel = status === 'DELIVERED' ? 'Delivered' : status === 'DELAYED' ? 'Delayed' : 'Pending';
  return {
    ...vendor,
    id: String(vendor?.id ?? ''),
    agency: vendor?.name || 'Unnamed vendor',
    task: vendor?.service_type || 'General service',
    serviceType: vendor?.service_type || 'General service',
    expectedTime: vendor?.expected_time || 'TBD',
    slaWindow: vendor?.expected_time || 'TBD',
    actualDeliveryTime: vendor?.actual_delivery_time || null,
    contact: vendor?.contact || '',
    status: statusLabel,
    backendStatus: status,
    zone: null,
    slaDueAt: null,
  };
}

export function normalizeTask(task) {
  const status = String(task?.status || 'PENDING').toUpperCase();
  return {
    ...task,
    id: String(task?.id ?? ''),
    label: task?.title || 'Untitled task',
    complete: status === 'COMPLETED',
    status,
    zone: task?.department || 'Operations',
    department: task?.department || 'Operations',
    priority: String(task?.priority || 'P2').toUpperCase(),
    dueTime: task?.due_time || 'TBD',
    assignedTo: task?.assigned_to || 'Unassigned',
  };
}

const ACTION_MAP = {
  INCIDENT_CREATED: 'REPORTED',
  INCIDENT_REPORTED: 'REPORTED',
  STATUS_NEW: 'REPORTED',
  STATUS_ACKNOWLEDGED: 'ACKNOWLEDGED',
  INCIDENT_ACKNOWLEDGED: 'ACKNOWLEDGED',
  STATUS_DISPATCHED: 'DISPATCHED',
  INCIDENT_DISPATCHED: 'DISPATCHED',
  STATUS_IN_PROGRESS: 'IN_PROGRESS',
  STATUS_RESOLVED: 'RESOLVED',
  INCIDENT_RESOLVED: 'RESOLVED',
  STATUS_CLOSED: 'RESOLVED',
};

export function normalizeAuditLog(log, incidentById = {}, zoneById = {}) {
  const entityId = String(log?.entity_id ?? log?.incident_id ?? '');
  const entityType = String(log?.entity_type || 'INCIDENT').toUpperCase();
  const incident = entityType === 'INCIDENT' ? incidentById[entityId] : null;
  const zone = entityType === 'ZONE' ? zoneById[entityId] : null;
  const actionCode = String(log?.action || 'ACTIVITY').toUpperCase();
  return {
    ...log,
    id: String(log?.id ?? `${entityId}-${log?.created_at || Math.random()}`),
    entityType,
    entityId,
    incidentId: entityType === 'INCIDENT' ? entityId : '',
    officer: log?.actor_name || log?.officer || 'System',
    actorRole: log?.actor_role || '',
    details: log?.details || '',
    actionCode,
    action: ACTION_MAP[actionCode] || actionCode,
    timestamp: log?.created_at || log?.timestamp || null,
    zone: incident?.zone || zone?.name || '',
    severity: incident?.severity || '',
    responseSec: incident?.reportedAt && log?.created_at
      ? Math.max(0, Math.floor((new Date(log.created_at).getTime() - new Date(incident.reportedAt).getTime()) / 1000))
      : null,
    // SLA compliance is assessed once, at first acknowledgement—not repeated on every later audit row.
    slaMet: ACTION_MAP[actionCode] === 'ACKNOWLEDGED' && incident?.acknowledgedAt && incident?.slaTargetSeconds
      ? (new Date(incident.acknowledgedAt).getTime() - new Date(incident.reportedAt).getTime()) / 1000 <= incident.slaTargetSeconds
      : null,
  };
}

export function normalizeDashboardSummary(summary) {
  if (!summary) return null;
  return {
    ...summary,
    eventName: summary.event_name,
    taskCompletionPct: Number(summary.task_completion_pct || 0),
    vendorFulfillmentPct: Number(summary.vendor_fulfillment_pct || 0),
    zoneReadyPct: Number(summary.zone_ready_pct || 0),
    readinessIndex: Number(summary.readiness_index || 0),
    hasCriticalOverride: Boolean(summary.has_critical_override),
    activeIncidentsCount: Number(summary.active_incidents_count || 0),
    p1IncidentsCount: Number(summary.p1_incidents_count || 0),
    avgResponseSeconds: Number(summary.avg_response_seconds || 0),
    totalEstimatedCrowd: Number(summary.total_estimated_crowd || 0),
  };
}
