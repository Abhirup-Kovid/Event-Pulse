import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import IncidentCard from '../components/IncidentCard.jsx';
import QuickTriage from '../components/QuickTriage.jsx';
import { useApp } from '../context/AppContext.jsx';

const priorityRank = { P1: 0, P2: 1, P3: 2 };

export default function IncidentManagement() {
  const { incidents, updateIncident } = useApp();
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('ALL');
  const active = useMemo(() => incidents
    .filter((incident) => incident.status !== 'RESOLVED')
    .filter((incident) => priority === 'ALL' || incident.severity === priority)
    .filter((incident) => `${incident.id} ${incident.title} ${incident.zone} ${incident.category}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (priorityRank[a.severity] ?? 9) - (priorityRank[b.severity] ?? 9) || new Date(b.reportedAt) - new Date(a.reportedAt)), [incidents, priority, search]);
  const resolved = incidents.filter((incident) => incident.status === 'RESOLVED');

  return (
    <div className="page-stack incident-page-stack">
      <PageHeader eyebrow="INCIDENT OPERATIONS / 02" title="Incident management" description="Review incoming reports, confirm triage and coordinate response actions." />
      <div className="incident-bento-grid">
      <section className="panel incident-management-panel bento-span-7">
        <div className="panel-heading">
          <div><div className="panel-eyebrow">ACTIVE RESPONSE</div><h2>Incident queue <span className="count-bubble">{active.length}</span></h2></div>
          <span className="dispatch-live"><span /> ACTIVE</span>
        </div>
        <div className="incident-toolbar">
          <label className="incident-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search incidents, zones or categories" /></label>
          <select value={priority} onChange={(event) => setPriority(event.target.value)} aria-label="Filter by priority">
            <option value="ALL">All priorities</option><option value="P1">P1 · Critical</option><option value="P2">P2 · Moderate</option><option value="P3">P3 · Low</option>
          </select>
        </div>
        <div className="incident-list incident-list-expanded">
          {active.map((incident) => <IncidentCard key={incident.id} incident={incident} onAcknowledge={(id) => updateIncident(id, 'ACKNOWLEDGED')} onDispatch={(id) => updateIncident(id, 'DISPATCHED')} onResolve={(id) => updateIncident(id, 'RESOLVED')} />)}
          {active.length === 0 && <div className="empty-state">No active incidents match this filter.</div>}
        </div>
        <details className="resolved-group">
          <summary><span>Resolved incidents</span><span className="count-bubble">{resolved.length}</span></summary>
          <div className="incident-list incident-list-expanded">{resolved.map((incident) => <IncidentCard key={incident.id} incident={incident} onAcknowledge={() => {}} onDispatch={() => {}} onResolve={() => {}} />)}</div>
        </details>
      </section>
      <div className="bento-span-5"><QuickTriage /></div>
      </div>
    </div>
  );
}
