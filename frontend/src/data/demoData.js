const now = Date.now();
const minutesAgo = (minutes) => new Date(now - minutes * 60_000).toISOString();
const afterSeconds = (timestamp, seconds) => new Date(Date.parse(timestamp) + seconds * 1000).toISOString();

// Simulated prototype values. The six zone counts total 14,510, which is 310 below
// the event-wide attendee figure. The demo does not invent an explanation for the difference.
export const EVENT_ATTENDEES = 14820;

export const initialZones = [
  { id: 'Z-01', name: 'Main Gate', currentCount: 3120, capacity: 4200, status: 'normal', setupDone: 5, setupTotal: 5, volunteers: 16, trend: '+4%' },
  { id: 'Z-02', name: 'Gate 2 Entry', currentCount: 3760, capacity: 4000, status: 'critical', setupDone: 5, setupTotal: 5, volunteers: 18, trend: '+18%' },
  { id: 'Z-03', name: 'North Parking', currentCount: 1240, capacity: 2000, status: 'normal', setupDone: 3, setupTotal: 5, volunteers: 8, trend: '+2%' },
  { id: 'Z-04', name: 'Main Arena', currentCount: 4860, capacity: 6000, status: 'watch', setupDone: 5, setupTotal: 5, volunteers: 22, trend: '+9%' },
  { id: 'Z-05', name: 'Food Court', currentCount: 1320, capacity: 1500, status: 'watch', setupDone: 4, setupTotal: 4, volunteers: 10, trend: '+7%' },
  { id: 'Z-06', name: 'Medical Bay', currentCount: 210, capacity: 500, status: 'normal', setupDone: 4, setupTotal: 4, volunteers: 12, trend: '-1%' },
];

const incident104Reported = minutesAgo(3);
const incident103Reported = minutesAgo(8);
const incident102Reported = minutesAgo(24);

export const initialIncidents = [
  {
    id: 'INC-104', title: 'Student fainted near entry', zone: 'Gate 2 Entry', severity: 'P1', category: 'Medical', unit: 'Ambulance-1', officer: 'VOL-18',
    status: 'DISPATCHED', reportedAt: incident104Reported, acknowledgedAt: afterSeconds(incident104Reported, 31), dispatchedAt: afterSeconds(incident104Reported, 54), resolvedAt: null,
  },
  {
    id: 'INC-103', title: 'Crowd density rising at barricade', zone: 'Gate 2 Entry', severity: 'P2', category: 'Crowd', unit: 'QRT-2', officer: 'VOL-42',
    status: 'ACKNOWLEDGED', reportedAt: incident103Reported, acknowledgedAt: afterSeconds(incident103Reported, 58), dispatchedAt: null, resolvedAt: null,
  },
  {
    id: 'INC-102', title: 'Brief power fluctuation', zone: 'Main Arena', severity: 'P2', category: 'Infrastructure', unit: 'Electrical Team', officer: 'OPS-12',
    status: 'RESOLVED', reportedAt: incident102Reported, acknowledgedAt: afterSeconds(incident102Reported, 42), dispatchedAt: afterSeconds(incident102Reported, 75), resolvedAt: minutesAgo(16),
  },
];

export const initialVendors = [
  { id: 'V-01', task: 'Main Gate barricades', zone: 'Main Gate', agency: 'SafeCrowd', slaWindow: '08:30 IST', status: 'Verified' },
  { id: 'V-02', task: 'East barricades', zone: 'Gate 2 Entry', agency: 'SafeCrowd', slaWindow: '08:45 IST', status: 'En Route' },
  { id: 'V-03', task: 'Medical supply kits', zone: 'Medical Bay', agency: 'CarePoint', slaWindow: '08:15 IST', status: 'Verified' },
  { id: 'V-04', task: 'Stage AV equipment', zone: 'Main Arena', agency: 'SoundWorks', slaWindow: '08:00 IST', status: 'Verified' },
];

export const initialAuditLogs = [
  { id: 'AUD-307', incidentId: 'INC-104', officer: 'VOL-18', zone: 'Gate 2 Entry', severity: 'P1', action: 'REPORTED', responseSec: 0, slaMet: null, timestamp: incident104Reported },
  { id: 'AUD-308', incidentId: 'INC-104', officer: 'OPS-12', zone: 'Gate 2 Entry', severity: 'P1', action: 'ACKNOWLEDGED', responseSec: 31, slaMet: true, timestamp: afterSeconds(incident104Reported, 31) },
  { id: 'AUD-309', incidentId: 'INC-104', officer: 'OPS-12', zone: 'Gate 2 Entry', severity: 'P1', action: 'DISPATCHED', responseSec: 54, slaMet: true, timestamp: afterSeconds(incident104Reported, 54) },
  { id: 'AUD-305', incidentId: 'INC-103', officer: 'VOL-42', zone: 'Gate 2 Entry', severity: 'P2', action: 'REPORTED', responseSec: 0, slaMet: null, timestamp: incident103Reported },
  { id: 'AUD-306', incidentId: 'INC-103', officer: 'OPS-12', zone: 'Gate 2 Entry', severity: 'P2', action: 'ACKNOWLEDGED', responseSec: 58, slaMet: true, timestamp: afterSeconds(incident103Reported, 58) },
  { id: 'AUD-301', incidentId: 'INC-102', officer: 'OPS-12', zone: 'Main Arena', severity: 'P2', action: 'REPORTED', responseSec: 0, slaMet: null, timestamp: incident102Reported },
  { id: 'AUD-302', incidentId: 'INC-102', officer: 'OPS-12', zone: 'Main Arena', severity: 'P2', action: 'ACKNOWLEDGED', responseSec: 42, slaMet: true, timestamp: afterSeconds(incident102Reported, 42) },
  { id: 'AUD-303', incidentId: 'INC-102', officer: 'OPS-12', zone: 'Main Arena', severity: 'P2', action: 'DISPATCHED', responseSec: 75, slaMet: true, timestamp: afterSeconds(incident102Reported, 75) },
  { id: 'AUD-304', incidentId: 'INC-102', officer: 'OPS-12', zone: 'Main Arena', severity: 'P2', action: 'RESOLVED', responseSec: 480, slaMet: true, timestamp: minutesAgo(16) },
];

export const initialTasks = [
  { id: 'T-01', label: 'Venue perimeter inspection', zone: 'Main Gate', complete: true },
  { id: 'T-02', label: 'Emergency access lanes clear', zone: 'Gate 2 Entry', complete: true },
  { id: 'T-03', label: 'Public address system tested', zone: 'Main Arena', complete: true },
  { id: 'T-04', label: 'Medical stations stocked', zone: 'Medical Bay', complete: true },
  { id: 'T-05', label: 'Overflow lane signage placed', zone: 'Gate 2 Entry', complete: true },
  { id: 'T-06', label: 'Fire exits and extinguishers checked', zone: 'Food Court', complete: true },
  { id: 'T-07', label: 'Volunteer briefing completed', zone: 'North Parking', complete: true },
  { id: 'T-08', label: 'Backup power test completed', zone: 'Main Arena', complete: true },
];
