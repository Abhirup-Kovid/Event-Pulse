import { Fragment, useMemo, useState } from 'react';
import { Activity, Download, FileSpreadsheet, Search, ShieldCheck, Users, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { useApp } from '../context/AppContext.jsx';
import { formatAuditDate, formatAuditTimestamp, formatTime, formatDuration, incidentSlaMet } from '../lib/metrics.js';
import { downloadApiFile, isApiConfigured } from '../services/api.js';

const actionLabels = {
  REPORTED: 'Reported', STATUS_NEW: 'Reported', INCIDENT_REPORTED: 'Reported', ACKNOWLEDGED: 'Acknowledged', DISPATCHED: 'Dispatched',
  IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', INCIDENT_CREATED: 'Incident created',
  STATUS_ACKNOWLEDGED: 'Acknowledged', STATUS_DISPATCHED: 'Dispatched', STATUS_IN_PROGRESS: 'In progress', STATUS_RESOLVED: 'Resolved', STATUS_CLOSED: 'Closed',
  INCIDENT_DISPATCHED: 'Dispatched', INCIDENT_RESOLVED: 'Resolved',
  TASK_CREATED: 'Task created', TASK_UPDATED: 'Task updated',
  VENDOR_CREATED: 'Vendor created', VENDOR_UPDATED: 'Vendor updated',
  ZONE_UPDATED: 'Zone updated', DIVERSION_ALERT: 'Diversion alert',
};

function labelForAction(action) {
  return actionLabels[action] || String(action || 'Activity').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function groupAuditRows(rows) {
  const groups = new Map();
  rows.forEach((log) => {
    const key = `${log.entityType || 'ACTIVITY'}:${log.entityId || log.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(log);
  });
  return [...groups.entries()]
    .map(([key, items]) => ({
      key,
      items: items.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)),
      latest: Math.max(...items.map((item) => new Date(item.timestamp || 0).getTime())),
      entityId: items[0]?.entityId || items[0]?.id,
      entityType: items[0]?.entityType || 'ACTIVITY',
      zone: items.find((item) => item.zone)?.zone || '',
      severity: items.find((item) => item.severity)?.severity || '',
    }))
    .sort((a, b) => b.latest - a.latest);
}

export default function AuditLog() {
  const { auditLogs, incidents, notify } = useApp();
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('ALL');
  const [action, setAction] = useState('ALL');
  const [zone, setZone] = useState('ALL');
  const [dateRange, setDateRange] = useState('ALL');
  const [selectedEntity, setSelectedEntity] = useState(null);
  const orderedLogs = useMemo(() => [...auditLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)), [auditLogs]);
  const zones = useMemo(() => [...new Set(auditLogs.map((log) => log.zone).filter(Boolean))].sort(), [auditLogs]);
  const actions = useMemo(() => [...new Set(auditLogs.map((log) => log.actionCode || log.action).filter(Boolean))].sort(), [auditLogs]);
  const trackedUnits = new Set(incidents.map((incident) => incident.assignedUnit || incident.unit).filter((unit) => unit && unit !== 'Pending assignment')).size;
  const slaEvaluated = incidents.map((incident) => incident.acknowledgedAt && incident.reportedAt ? incidentSlaMet(incident) : null).filter((value) => value !== null);
  const slaMet = slaEvaluated.filter(Boolean).length;
  const filteredLogs = useMemo(() => orderedLogs.filter((log) => {
    const queryMatch = `${log.id} ${log.incidentId} ${log.entityId} ${log.officer} ${log.zone} ${log.action} ${log.details}`.toLowerCase().includes(search.toLowerCase());
    const priorityMatch = priority === 'ALL' || log.severity === priority;
    const actionMatch = action === 'ALL' || (log.actionCode || log.action) === action;
    const zoneMatch = zone === 'ALL' || log.zone === zone;
    const dateMatch = dateRange === 'ALL' || (dateRange === 'TODAY' && new Date(log.timestamp).toDateString() === new Date().toDateString());
    return queryMatch && priorityMatch && actionMatch && zoneMatch && dateMatch;
  }), [orderedLogs, search, priority, action, zone, dateRange]);
  const groupedLogs = useMemo(() => groupAuditRows(filteredLogs), [filteredLogs]);
  const showZoneColumn = filteredLogs.some((log) => Boolean(log.zone));
  const showPriorityColumn = filteredLogs.some((log) => Boolean(log.severity));
  const showElapsedColumn = filteredLogs.some((log) => log.entityType === 'INCIDENT' && log.responseSec != null && Number.isFinite(Number(log.responseSec)));
  const showSlaColumn = filteredLogs.some((log) => log.slaMet === false);
  const auditColumnCount = 4 + Number(showZoneColumn) + Number(showPriorityColumn) + Number(showElapsedColumn) + Number(showSlaColumn);

  const selectedLogs = selectedEntity
    ? [...auditLogs].filter((log) => log.entityType === selectedEntity.type && log.entityId === selectedEntity.id).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    : [];
  const selectedIncident = selectedEntity?.type === 'INCIDENT' ? incidents.find((incident) => incident.id === selectedEntity.id) : null;

  const exportCsv = async () => {
    if (isApiConfigured) {
      try {
        await downloadApiFile('/audit-logs/export', 'eventpulse_audit_report.csv');
      } catch {
        notify('The audit export could not be prepared. Please try again.', { duration: 5500 });
      }
      return;
    }
    const header = ['audit_id', 'entity_type', 'entity_id', 'actor', 'actor_role', 'action', 'details', 'timestamp'];
    const rows = filteredLogs.map((log) => [log.id, log.entityType, log.entityId, log.officer, log.actorRole, log.actionCode || log.action, log.details, log.timestamp]);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `eventpulse-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const openLog = (log) => {
    if (!log.entityId) return;
    setSelectedEntity({ type: log.entityType, id: log.entityId });
  };

  return (
    <div className="page-stack audit-page-stack">
      <PageHeader title="Audit & Incident Reports" description="Review incident actions, the people responsible and the time each step occurred." actions={<button className="secondary-button export-button" onClick={exportCsv}><Download size={15} /> Export audit CSV</button>} />

      <div className="audit-stats-grid">
        <div className="audit-stat panel"><div className="audit-stat-icon"><FileSpreadsheet size={18} /></div><span>Recent audit events</span><b>{auditLogs.length}</b><small>Most recent activity available for this event</small></div>
        <div className="audit-stat panel"><div className="audit-stat-icon green"><ShieldCheck size={18} /></div><span>First-response SLA</span><b>{slaEvaluated.length ? Math.round((slaMet / slaEvaluated.length) * 100) : 0}%</b><small>{slaMet} of {slaEvaluated.length} acknowledged incidents met target</small></div>
        <div className="audit-stat panel"><div className="audit-stat-icon blue"><Users size={18} /></div><span>Assigned unit categories</span><b>{trackedUnits}</b><small>Distinct response categories assigned</small></div>
      </div>

      <section className="panel audit-table-panel">
        <div className="panel-heading"><div><div className="panel-eyebrow">EVENT HISTORY · NEWEST FIRST</div><h2>Operational audit trail</h2></div></div>
        <div className="audit-toolbar">
          <label className="audit-search"><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search incident, actor or zone" /></label>
          <select value={priority} onChange={(event) => setPriority(event.target.value)} aria-label="Filter by priority"><option value="ALL">All priorities</option><option value="P1">P1 · Critical</option><option value="P2">P2 · Moderate</option><option value="P3">P3 · Low</option></select>
          <select value={action} onChange={(event) => setAction(event.target.value)} aria-label="Filter by action"><option value="ALL">All actions</option>{actions.map((item) => <option key={item} value={item}>{labelForAction(item)}</option>)}</select>
          <select value={zone} onChange={(event) => setZone(event.target.value)} aria-label="Filter by zone"><option value="ALL">All zones</option>{zones.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          <select value={dateRange} onChange={(event) => setDateRange(event.target.value)} aria-label="Filter by date"><option value="ALL">All dates</option><option value="TODAY">Today</option></select>
        </div>
        <div className="vendor-table-wrap"><table className="data-table audit-table"><thead><tr><th>TIME</th><th>INCIDENT / ACTOR</th>{showZoneColumn && <th>ZONE</th>}{showPriorityColumn && <th>PRIORITY</th>}<th>ACTION</th>{showElapsedColumn && <th>ELAPSED</th>}{showSlaColumn && <th>SLA</th>}<th></th></tr></thead><tbody>
          {groupedLogs.map((group) => <Fragment key={group.key}>
            <tr className="audit-group-row" key={`${group.key}-heading`}>
              <td colSpan={auditColumnCount}><b>{group.entityId}</b><span>{group.zone || group.entityType} {group.severity ? `· ${group.severity}` : ''}</span><time>{formatAuditDate(group.latest)}</time></td>
            </tr>
            {group.items.map((log) => (
              <tr key={log.id} tabIndex={log.entityId ? 0 : -1} onClick={() => openLog(log)} onKeyDown={(event) => { if (log.entityId && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openLog(log); } }} className={log.entityId ? 'audit-clickable-row' : ''}>
                <td><span className="audit-time">{formatTime(log.timestamp)}</span><small>{log.id}</small></td>
                <td><b>{log.entityId || ''}</b><small>{log.officer || 'System'}{log.actorRole ? ` · ${log.actorRole}` : ''}</small></td>
                {showZoneColumn && <td>{log.zone || ''}</td>}
                {showPriorityColumn && <td>{log.severity ? <span className={`severity-tag ${log.severity.toLowerCase()}`}>{log.severity}</span> : ''}</td>}
                <td><span className={`audit-action ${String(log.action).toLowerCase()}`}>{labelForAction(log.actionCode || log.action)}</span></td>
                {showElapsedColumn && <td>{log.entityType === 'INCIDENT' && log.responseSec != null && Number.isFinite(Number(log.responseSec)) ? formatDuration(log.responseSec) : ''}</td>}
                {showSlaColumn && <td>{log.slaMet === false ? <span className="sla-result missed">BREACHED</span> : ''}</td>}
                <td>{log.entityId && <button type="button" className="audit-row-view" onClick={(event) => { event.stopPropagation(); openLog(log); }}>View</button>}</td>
              </tr>
            ))}
          </Fragment>)}
        </tbody></table>{filteredLogs.length === 0 && <div className="empty-state">No audit entries match these filters.</div>}</div>
        <div className="audit-table-footer"><span>Showing {filteredLogs.length} of {auditLogs.length} events</span><span><ShieldCheck size={14} /> Select an incident to inspect its timeline</span></div>
      </section>

      {selectedEntity && <div className="audit-drawer-backdrop" onClick={() => setSelectedEntity(null)}>
        <aside className="audit-drawer" role="dialog" aria-modal="true" aria-label={`Timeline for ${selectedEntity.id}`} onClick={(event) => event.stopPropagation()}>
          <div className="audit-drawer-header"><div><div className="panel-eyebrow">INCIDENT TIMELINE</div><h2>{selectedEntity.id}</h2><p>{selectedIncident?.title || 'Recorded operational activity'}</p></div><button className="icon-button" onClick={() => setSelectedEntity(null)} aria-label="Close incident timeline"><X size={19}/></button></div>
          <div className="audit-drawer-meta"><span>{selectedIncident?.zone || selectedLogs[0]?.zone || selectedEntity.type}</span>{selectedIncident?.severity && <span className={`severity-tag ${selectedIncident.severity.toLowerCase()}`}>{selectedIncident.severity}</span>}</div>
          <div className="audit-timeline">
            {selectedLogs.map((log) => <div className="audit-timeline-row" key={log.id}><span className={`audit-timeline-marker ${String(log.action).toLowerCase()}`} /><div><b>{labelForAction(log.actionCode || log.action)}</b><span>{log.officer || 'System'} · {formatAuditTimestamp(log.timestamp)}</span><small>{log.details || `${log.actorRole || 'Actor'} · ${log.id}`}</small></div></div>)}
            {selectedLogs.length === 0 && <div className="empty-state">No detailed timeline is available.</div>}
          </div>
          <div className="audit-drawer-footer"><Activity size={15}/> Timeline entries are shown in recorded order.</div>
        </aside>
      </div>}
    </div>
  );
}
