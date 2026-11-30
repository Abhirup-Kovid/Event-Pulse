import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Clock3, MapPin, Send } from 'lucide-react';
import { formatDuration, incidentSlaState } from '../lib/metrics.js';

const resolvedStates = ['RESOLVED', 'CLOSED'];
const dispatchedStates = ['DISPATCHED', 'IN_PROGRESS', ...resolvedStates];

export default function IncidentCard({ incident, onAcknowledge, onDispatch, onResolve, compact = false }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (incident.acknowledgedAt || resolvedStates.includes(incident.status)) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [incident.acknowledgedAt, incident.status]);

  const sla = incidentSlaState(incident, now);
  const isResolved = resolvedStates.includes(incident.status);
  const isActiveP1 = incident.severity === 'P1' && !isResolved;
  const workflow = [
    { label: 'Acknowledge', complete: ['ACKNOWLEDGED', ...dispatchedStates].includes(incident.status), current: incident.status === 'REPORTED' },
    { label: 'Dispatch', complete: dispatchedStates.includes(incident.status), current: incident.status === 'ACKNOWLEDGED' },
    { label: 'Resolve', complete: isResolved, current: ['DISPATCHED', 'IN_PROGRESS'].includes(incident.status) },
  ];
  const responseLabel = sla.complete
    ? (sla.met ? 'First response met' : 'First response missed')
    : `Target ${formatDuration(sla.target)} · ${sla.breached ? 'breached' : 'within target'}`;

  return (
    <article className={`incident-card ${String(incident.severity || 'P3').toLowerCase()} ${isActiveP1 ? 'incident-card-priority' : ''} ${compact ? 'compact' : ''}`}>
      <div className="incident-severity-rail" aria-hidden="true" />
      <div className="incident-main">
        <div className="incident-card-heading">
          <span className={`severity-tag ${String(incident.severity || 'P3').toLowerCase()}`}>{incident.severity === 'P1' && <AlertTriangle size={11} aria-hidden="true" />}{incident.severity || 'P3'}</span>
          <span className="incident-id">{incident.id}</span>
        </div>
        <h3>{incident.title}</h3>
        <div className="incident-meta"><span><MapPin size={13} />{incident.zone}</span><span>{incident.category}</span></div>
        <div className="incident-progress" aria-label={`Incident progress: ${workflow.map((step) => `${step.label} ${step.complete ? 'complete' : step.current ? 'current' : 'pending'}`).join(', ')}`}>
          {workflow.map((step) => <span key={step.label} className={`incident-progress-node ${step.complete ? 'complete' : ''} ${step.current ? 'current' : ''}`}>
            <i aria-hidden="true">{step.complete ? <Check size={10} /> : null}</i><small>{step.label}</small>
          </span>)}
        </div>
      </div>
      <div className="incident-actions">
        <div className={`incident-timer ${sla.breached ? 'overdue' : ''}`}>
          <Clock3 size={14} /><strong>{formatDuration(sla.elapsed)}</strong>
          <span>{responseLabel}</span>
        </div>
        {incident.status === 'REPORTED' && <button type="button" className="small-action primary" onClick={() => onAcknowledge(incident.id)}>Acknowledge</button>}
        {incident.status === 'ACKNOWLEDGED' && <button type="button" className="small-action primary" onClick={() => onDispatch(incident.id)}><Send size={13} /> Dispatch unit</button>}
        {['DISPATCHED', 'IN_PROGRESS'].includes(incident.status) && <button type="button" className="small-action primary" onClick={() => { if (incident.severity === 'P1' && !window.confirm(`Resolve ${incident.id}? Confirm the response is complete.`)) return; onResolve(incident.id); }}><Check size={13} /> Resolve</button>}
        {isResolved && <span className="resolved-mark"><Check size={14} /> Resolved</span>}
      </div>
    </article>
  );
}
