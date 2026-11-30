import { CheckCircle2, ChevronRight, Users, Zap } from 'lucide-react';
import { occupancyLevel, occupancyPercent, formatClock } from '../lib/metrics.js';

export default function ZoneCard({ zone, selected, onSelect, onOpenOverflow }) {
  const occupancy = occupancyPercent(zone);
  const level = occupancyLevel(zone);
  const statusLabel = level === 'critical' ? 'Critical' : level === 'watch' ? 'Watch' : 'Normal';
  const isGateTwo = /gate\s*b|gate\s*2|gate-b/i.test(`${zone.name} ${zone.id}`);
  const estimatedCount = Number(zone.estimatedCount ?? zone.currentCount ?? 0);
  const capacity = Number(zone.capacity || 0);

  return (
    <article className={`zone-card ${level} ${selected ? 'selected' : ''}`}>
      <button type="button" className="zone-card-select" onClick={onSelect} aria-pressed={selected} aria-label={`Select ${zone.name}`}>
        <div className="zone-card-top">
          <span className="zone-id">{zone.id}</span>
          <span className={`zone-status ${level}`}><i aria-hidden="true" />{statusLabel}</span>
        </div>
        <div className="zone-name">{zone.name}</div>
        <div className="zone-count-row">
          <strong>{estimatedCount.toLocaleString('en-IN')}</strong>
          <span>/ {capacity.toLocaleString('en-IN')}</span>
          <Users size={14} aria-hidden="true" />
        </div>
        <div className="occupancy-track" aria-label={`${occupancy}% capacity`}>
          <span className={`occupancy-fill ${level}`} style={{ width: `${occupancy}%` }} />
          <i className="threshold-tick tick-watch" aria-hidden="true" />
          <i className="threshold-tick tick-critical" aria-hidden="true" />
        </div>
        <div className="zone-card-bottom">
          <span>{occupancy}% capacity</span>
          <span>{zone.countIsEstimate ? 'Estimated' : 'Latest reading'}</span>
          <ChevronRight size={13} aria-hidden="true" />
        </div>
      </button>
      {isGateTwo && level === 'critical' && (
        <div className="zone-inline-action">
          {zone.overflowOpenedAt ? (
            <span className="overflow-success"><CheckCircle2 size={13} /> Diversion alert · {formatClock(zone.overflowOpenedAt)}</span>
          ) : (
            <button type="button" className="zone-relief-action" onClick={onOpenOverflow}><Zap size={13} /> Send diversion alert</button>
          )}
        </div>
      )}
      {isGateTwo && zone.overflowOpenedAt && level !== 'critical' && (
        <div className="zone-inline-action"><span className="overflow-success"><CheckCircle2 size={13} /> Diversion alert · {formatClock(zone.overflowOpenedAt)}</span></div>
      )}
    </article>
  );
}
