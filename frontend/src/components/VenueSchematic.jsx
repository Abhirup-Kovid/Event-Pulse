import { occupancyPercent } from '../lib/metrics.js';

// Illustrative locator: the backend supplies zone records but no venue geometry.
export default function VenueSchematic({ zones, selectedZoneId, onSelect }) {
  const orderedZones = [...zones].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return (
    <section className="venue-schematic" aria-label="Illustrative venue zone locator">
      <div className="venue-schematic-heading">
        <div><b>Venue zone locator</b><span>Illustrative layout · not to scale</span></div>
        <span className="venue-schematic-legend"><i className="legend-dot safe" /> Normal <i className="legend-dot watch" /> Watch <i className="legend-dot critical" /> Critical</span>
      </div>
      <div className="venue-schematic-grid">
        {orderedZones.map((zone, index) => {
          const occupancy = occupancyPercent(zone);
          const level = zone.status === 'critical' || occupancy >= 85 ? 'critical' : zone.status === 'watch' || occupancy >= 70 ? 'watch' : 'normal';
          return (
            <button key={zone.id} type="button" onClick={() => onSelect(zone.id)} className={`venue-node ${level} ${selectedZoneId === zone.id ? 'selected' : ''}`} aria-pressed={selectedZoneId === zone.id}>
              <span>{String(index + 1).padStart(2, '0')} · {zone.id}</span><b>{zone.name}</b><strong>{occupancy}%</strong>
            </button>
          );
        })}
      </div>
    </section>
  );
}
