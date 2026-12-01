import { CheckCircle2, ChevronRight, Users, Zap } from 'lucide-react';
import { occupancyLevel, occupancyPercent, formatClock } from '../lib/metrics.js';

export default function ZoneCard({ zone, selected, onSelect, onOpenOverflow, isCommander = false, onAdjustOccupancy }) {
  const occupancy = occupancyPercent(zone);
  const level = occupancyLevel(zone);
  const statusLabel = level === 'critical' ? 'Critical' : level === 'watch' ? 'Watch' : 'Normal';
  const isGateTwo = /gate\s*b|gate\s*2|gate-b/i.test(`${zone.name} ${zone.id}`);
  const estimatedCount = Number(zone.estimatedCount ?? zone.currentCount ?? 0);
  const capacity = Number(zone.capacity || 0);
  const showDiversion = isGateTwo && (level === 'critical' || zone.overflowOpenedAt);
  const canAdjust = isCommander && typeof onAdjustOccupancy === 'function';

  const handleSelectKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect();
    }
  };

  return (
    <article className={`zone-card ${level} ${selected ? 'selected' : ''}`}>
      <div className="zone-card-select" role="button" tabIndex={0} onClick={onSelect} onKeyDown={handleSelectKeyDown} aria-pressed={selected} aria-label={`Select ${zone.name}`}>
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

        {canAdjust && (
          <div className={`zone-occupancy-controls ${showDiversion ? 'has-diversion' : ''}`} onClick={(event) => event.stopPropagation()}>
            <span className="occupancy-controls-label">Occupancy</span>
            <div className="occupancy-steps">
              <button
                type="button"
                className="occupancy-step"
                aria-label={`Decrease occupancy 10 percent in ${zone.name}`}
                disabled={occupancy <= 0}
                onClick={(event) => { event.stopPropagation(); onAdjustOccupancy(Math.max(0, occupancy - 10)); }}
              >-10%</button>
              <button
                type="button"
                className="occupancy-step"
                aria-label={`Increase occupancy 10 percent in ${zone.name}`}
                disabled={occupancy >= 100}
                onClick={(event) => { event.stopPropagation(); onAdjustOccupancy(Math.min(100, occupancy + 10)); }}
              >+10%</button>
            </div>
          </div>
        )}

        {isGateTwo && level === 'critical' && (
          <div className="zone-inline-action">
            {zone.overflowOpenedAt ? (
              <span className="overflow-success"><CheckCircle2 size={13} /> Diversion alert · {formatClock(zone.overflowOpenedAt)}</span>
            ) : (
              <button type="button" className="zone-relief-action" onClick={(event) => { event.stopPropagation(); onOpenOverflow(); }}><Zap size={13} /> Send diversion alert</button>
            )}
          </div>
        )}
        {isGateTwo && zone.overflowOpenedAt && level !== 'critical' && (
          <div className="zone-inline-action"><span className="overflow-success"><CheckCircle2 size={13} /> Diversion alert · {formatClock(zone.overflowOpenedAt)}</span></div>
        )}
      </div>
    </article>
  );
}
