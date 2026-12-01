export function occupancyPercent(zone) {
  if (zone?.occupancyPct !== undefined && zone?.occupancyPct !== null && Number.isFinite(Number(zone.occupancyPct))) {
    return Math.max(0, Math.min(100, Math.round(Number(zone.occupancyPct))));
  }
  if (!zone?.capacity) return 0;
  return Math.max(0, Math.min(100, Math.round((Number(zone.currentCount || 0) / Number(zone.capacity)) * 100)));
}

// One threshold policy is shared by cards, summaries and the readiness view.
// Aligned with backend zone status: RED >= 85, YELLOW >= 70, GREEN < 70.
export function occupancyLevel(zone) {
  const value = occupancyPercent(zone);
  if (value >= 85) return 'critical';
  if (value >= 70) return 'watch';
  return 'normal';
}

export function getReadiness(tasks = [], vendors = [], zones = []) {
  const taskScore = tasks.length
    ? (tasks.filter((task) => task.status === 'COMPLETED' || task.complete).length / tasks.length) * 100
    : 0;
  const vendorScore = vendors.length
    ? (vendors.filter((vendor) => vendor.backendStatus === 'DELIVERED' || ['Delivered', 'Verified'].includes(vendor.status)).length / vendors.length) * 100
    : 0;
  const zoneScore = zones.length
    ? (zones.filter((zone) => zone.isReady && occupancyLevel(zone) !== 'critical').length / zones.length) * 100
    : 0;
  const score = Math.round(0.5 * taskScore + 0.25 * vendorScore + 0.25 * zoneScore);
  return { score, taskScore, vendorScore, zoneScore };
}

export function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(date);
}

export function formatClock(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
}

export function formatAuditTimestamp(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(date);
}

export function formatAuditDate(value) {
  if (!value) return 'Undated';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Undated';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }).format(date);
}


export function formatRelativeTime(value, now = Date.now()) {
  if (!value) return '';
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return '';
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function elapsedSeconds(value) {
  if (!value) return 0;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
}

export function durationBetween(start, end) {
  if (!start || !end) return 0;
  const elapsed = new Date(end).getTime() - new Date(start).getTime();
  return Number.isNaN(elapsed) ? 0 : Math.max(0, Math.floor(elapsed / 1000));
}

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(safe / 60).toString();
  const secs = Math.floor(safe % 60).toString().padStart(2, '0');
  return `${mins}m ${secs}s`;
}

// Matches the supplied backend SLA policy. A response is measured at acknowledgement.
export function incidentSlaTarget(incident) {
  if (Number.isFinite(Number(incident?.slaTargetSeconds)) && Number(incident.slaTargetSeconds) > 0) {
    return Number(incident.slaTargetSeconds);
  }
  return incident?.severity === 'P1' ? 300 : incident?.severity === 'P2' ? 600 : 1200;
}

export function incidentResponseSeconds(incident, now = Date.now()) {
  if (!incident?.reportedAt) return 0;
  if (incident.acknowledgedAt) return durationBetween(incident.reportedAt, incident.acknowledgedAt);
  if (incident.status === 'RESOLVED' && incident.resolvedAt) return durationBetween(incident.reportedAt, incident.resolvedAt);
  return Math.max(0, Math.floor((now - new Date(incident.reportedAt).getTime()) / 1000));
}

export function incidentSlaMet(incident, now = Date.now()) {
  if (!incident?.reportedAt) return false;
  const start = new Date(incident.reportedAt).getTime();
  const end = incident.acknowledgedAt
    ? new Date(incident.acknowledgedAt).getTime()
    : incident.status === 'RESOLVED' && incident.resolvedAt
      ? new Date(incident.resolvedAt).getTime()
      : now;
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return end - start <= incidentSlaTarget(incident) * 1000;
}

export function incidentSlaState(incident, now = Date.now()) {
  const elapsed = incidentResponseSeconds(incident, now);
  const target = incidentSlaTarget(incident);
  const complete = Boolean(incident.acknowledgedAt || incident.status === 'RESOLVED' || incident.status === 'CLOSED');
  const met = incidentSlaMet(incident, now);
  return { elapsed, target, met, breached: !met, complete };
}
