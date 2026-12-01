import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, Users, Gauge, Siren, Info } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import ZoneCard from '../components/ZoneCard.jsx';
import IncidentCard from '../components/IncidentCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import { formatDuration, formatTime, getReadiness, occupancyLevel, occupancyPercent } from '../lib/metrics.js';
import { EVENT_ATTENDEES } from '../data/demoData.js';

const priorityRank = { P1: 0, P2: 1, P3: 2 };
const closedStates = ['RESOLVED', 'CLOSED'];

export default function CommandCenter() {
  const {
    zones, incidents, vendors, tasks, updateIncident, openOverflowLane, updateZoneOccupancy,
    lastUpdatedAt, dashboardSummary, dataLoading, dataError, actor,
    sitrep, sitrepLoading, refreshSitrep,
  } = useApp();
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [clockNow, setClockNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selectedZoneId && zones.length) setSelectedZoneId(zones[0].id);
  }, [zones, selectedZoneId]);

  useEffect(() => {
    refreshSitrep();
  }, [refreshSitrep]);

  const readiness = useMemo(() => getReadiness(tasks, vendors, zones), [tasks, vendors, zones]);
  const activeIncidents = useMemo(() => incidents
    .filter((incident) => !closedStates.includes(incident.status))
    .sort((a, b) => (priorityRank[a.severity] ?? 9) - (priorityRank[b.severity] ?? 9) || new Date(b.reportedAt) - new Date(a.reportedAt)), [incidents]);
  const resolvedIncidents = incidents.filter((incident) => closedStates.includes(incident.status));
  const activeP1Incidents = activeIncidents.filter((incident) => incident.severity === 'P1');
  const hasCriticalZone = zones.some((zone) => occupancyLevel(zone) === 'critical');
  const hasCriticalOverride = dashboardSummary?.hasCriticalOverride === true || dashboardSummary?.has_critical_override === true;
  const safetyOverride = activeP1Incidents.length > 0 || hasCriticalOverride;
  const eventState = safetyOverride ? 'RED' : hasCriticalZone ? 'AMBER' : 'GREEN';
  const criticalZones = zones.filter((zone) => occupancyLevel(zone) === 'critical').length;
  const zoneEstimateTotal = zones.reduce((sum, zone) => sum + Number(zone.estimatedCount ?? zone.currentCount ?? 0), 0);
  const estimatedCrowd = dashboardSummary?.totalEstimatedCrowd ?? EVENT_ATTENDEES;
  const currentReadiness = dashboardSummary?.readinessIndex ?? readiness.score;
  const updatedAtMs = new Date(lastUpdatedAt).getTime();
  const updatedSeconds = Number.isFinite(updatedAtMs) ? Math.max(0, Math.floor((clockNow - updatedAtMs) / 1000)) : 0;
  const updatedLabel = updatedSeconds < 5 ? 'just now' : `${formatDuration(updatedSeconds)} ago`;

  const exportSnapshot = () => {
    const rows = [['zone_id', 'zone', 'estimated_crowd', 'capacity', 'occupancy_percent', 'status'], ...zones.map((zone) => [zone.id, zone.name, zone.estimatedCount ?? zone.currentCount, zone.capacity, occupancyPercent(zone), occupancyLevel(zone)])];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'eventpulse-zone-snapshot.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const isCommander = actor?.displayRole === 'commander';

  const confirmOverflow = async (zoneId) => {
    const zone = zones.find((item) => item.id === zoneId);
    if (!zone) return;
    const message = `Send a diversion alert for ${zone.name}? This records the action. Occupancy changes only after a new zone reading.`;
    if (window.confirm(message)) {
      try { await openOverflowLane(zoneId); }
      catch { window.alert('The diversion alert could not be sent. Check the connection and try again.'); }
    }
  };

  return (
    <div className="page-stack command-center-page">
      <PageHeader
        title="Command Center"
        description="A live view of incident response, crowd conditions and event readiness."
        actions={<><span className="updated-at"><span className="live-indicator" /> Updated {updatedLabel}</span><button className="secondary-button export-button" onClick={exportSnapshot}><Download size={15} /> Export zone snapshot</button></>}
      />

      {dataError && <div className="form-error" role="alert">Live event information is temporarily unavailable. The latest available view is being shown.</div>}
      {dataLoading && <div className="panel-description" role="status">Loading event information…</div>}

      <div className={`event-alert-strip ${safetyOverride ? 'safety-active' : 'safety-clear'}`} role={safetyOverride ? 'alert' : 'status'}>
        <div className="event-alert-icon"><AlertTriangle size={17} /></div>
        <div className="event-alert-copy">
          <b>{safetyOverride ? 'Safety override active' : hasCriticalZone ? 'Critical crowding requires attention' : 'Operations within thresholds'}</b>
          <span>{safetyOverride
            ? `${activeP1Incidents.length} active P1 incident${activeP1Incidents.length === 1 ? '' : 's'} keep the event RED until resolved. Readiness ${currentReadiness}% remains informational.`
            : hasCriticalZone
              ? `${criticalZones} zone${criticalZones === 1 ? '' : 's'} are at 90% capacity or above. Review the highlighted occupancy rows.`
              : 'No active P1 incident or critical zone. Continue routine monitoring.'}</span>
        </div>
        <span className={`event-state ${eventState.toLowerCase()}`}>EVENT {eventState}</span>
      </div>

      <section className="command-metrics-grid" aria-label="Event metrics">
        <article className="metric-tile metric-tile-feature">
          <span className="metric-kicker">EVENT READINESS</span>
          <strong>{currentReadiness}<small>%</small></strong>
          <span className="metric-footnote"><Gauge size={13} /> Weighted operational score</span>
        </article>
        <article className="metric-tile metric-tile-incident">
          <span className="metric-kicker">ACTIVE INCIDENTS</span>
          <strong>{activeIncidents.length}</strong>
          <span className="metric-footnote"><Siren size={13} /> Open response queue</span>
        </article>
        <article className="metric-tile metric-tile-support">
          <span className="metric-kicker">EVENT ATTENDEES</span>
          <strong>{Number(estimatedCrowd).toLocaleString('en-IN')}</strong>
          <span className="metric-footnote"><Users size={13} /> {zoneEstimateTotal.toLocaleString('en-IN')} estimated across monitored zones</span>
          {Math.abs(Number(estimatedCrowd) - zoneEstimateTotal) > 0 && <span className="metric-data-note">Difference: {Math.abs(Number(estimatedCrowd) - zoneEstimateTotal).toLocaleString('en-IN')} · zones may not cover the full event</span>}
        </article>
      </section>

      <section className="panel sitrep-panel" aria-label="AI Situation Report">
        <div className="panel-heading">
          <div><div className="panel-eyebrow">AI AUTO-SITREP</div><h2>Situation Report</h2></div>
          <div className="panel-heading-right">
            <span className={`sitrep-badge ${sitrep?.ai_powered ? 'ai-powered' : 'offline-fallback'}`}>{sitrep?.ai_powered ? 'AI Powered' : 'Offline Fallback'}</span>
            <button type="button" className="secondary-button compact" onClick={() => refreshSitrep()} disabled={sitrepLoading}>{sitrepLoading ? 'Refreshing…' : 'Refresh SitRep'}</button>
          </div>
        </div>
        <p className="sitrep-headline"><b>{sitrep?.headline || 'Situation report unavailable.'}</b></p>
        <p className="panel-description sitrep-summary">{sitrep?.summary_text || (sitrepLoading ? 'Generating situation report…' : 'No situation report available.')}</p>
        {Array.isArray(sitrep?.recommended_actions) && sitrep.recommended_actions.length > 0 && (
          <ul className="sitrep-actions">
            {sitrep.recommended_actions.map((action, index) => <li key={index}>{action}</li>)}
          </ul>
        )}
      </section>

      <div className="command-bento-grid">
        <section className="panel dispatch-panel command-dispatch-panel bento-span-7">
          <div className="panel-heading">
            <div><div className="panel-eyebrow">PRIORITY RESPONSE</div><h2>Incident queue <span className="count-bubble">{activeIncidents.length}</span></h2></div>
            <span className="dispatch-live"><span /> ACTIVE</span>
          </div>
          <div className="dispatch-summary">
            <span><i className="summary-dot p1" /> P1 <b>{activeP1Incidents.length}</b></span>
            <span><i className="summary-dot p2" /> P2 <b>{activeIncidents.filter((incident) => incident.severity === 'P2').length}</b></span>
            <span><i className="summary-dot p3" /> P3 <b>{activeIncidents.filter((incident) => incident.severity === 'P3').length}</b></span>
          </div>
          <div className="incident-list">
            {activeIncidents.map((incident) => <IncidentCard key={incident.id} incident={incident} onAcknowledge={(id) => updateIncident(id, 'ACKNOWLEDGED')} onDispatch={(id) => updateIncident(id, 'DISPATCHED')} onResolve={(id) => updateIncident(id, 'RESOLVED')} />)}
            {activeIncidents.length === 0 && <div className="empty-state">No active incidents. New reports will appear here.</div>}
          </div>
          {resolvedIncidents.length > 0 && <details className="resolved-group">
            <summary><span>Resolved incidents</span><span className="count-bubble">{resolvedIncidents.length}</span></summary>
            <div className="incident-list">{resolvedIncidents.map((incident) => <IncidentCard key={incident.id} incident={incident} onAcknowledge={() => {}} onDispatch={() => {}} onResolve={() => {}} compact />)}</div>
          </details>}
        </section>

        <section className="panel zones-panel command-zones-panel bento-span-5">
          <div className="panel-heading">
            <div><div className="panel-eyebrow">VENUE OPERATIONS</div><h2>Zone occupancy</h2><p className="panel-description">Select a zone to inspect its current reading.</p></div>
            <div className="panel-heading-right"><span className="critical-zone-count">{criticalZones} critical {criticalZones === 1 ? 'zone' : 'zones'}</span></div>
          </div>
          <div className="occupancy-threshold-legend"><span><i className="legend-dot safe" /> Normal &lt;75%</span><span><i className="legend-dot watch" /> Watch 75–89%</span><span><i className="legend-dot critical" /> Critical ≥90%</span></div>
          <div className="zone-grid">
            {zones.map((zone) => <ZoneCard key={zone.id} zone={zone} selected={selectedZoneId === zone.id} onSelect={() => setSelectedZoneId(zone.id)} onOpenOverflow={() => confirmOverflow(zone.id)} isCommander={isCommander} onAdjustOccupancy={(nextPct) => updateZoneOccupancy(zone.id, nextPct)} />)}
          </div>
          <div className="zone-footnote"><span>One occupancy view · thresholds applied consistently</span><span>Updated {formatTime(lastUpdatedAt)}</span></div>
        </section>
      </div>
    </div>
  );
}
