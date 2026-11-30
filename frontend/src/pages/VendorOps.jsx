import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock3, ClipboardCheck, Info, RotateCcw } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { useApp } from '../context/AppContext.jsx';
import { getReadiness, formatDuration } from '../lib/metrics.js';

function formatPercent(value) {
  const rounded = Math.round((Number(value) || 0) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function deliveryComplete(vendor) {
  return vendor.backendStatus === 'DELIVERED' || ['Delivered', 'Verified'].includes(vendor.status);
}

function expectedTimeLabel(vendor, now) {
  if (deliveryComplete(vendor)) {
    return `Delivered${vendor.actualDeliveryTime ? ` · ${new Date(vendor.actualDeliveryTime).toLocaleString('en-IN')}` : ''}`;
  }
  if (vendor.slaDueAt) {
    const timestamp = Date.parse(vendor.slaDueAt);
    if (!Number.isNaN(timestamp)) {
      const seconds = Math.floor((timestamp - now) / 1000);
      return seconds < 0 ? `Overdue by ${formatDuration(Math.abs(seconds))}` : `Due in ${formatDuration(seconds)}`;
    }
  }
  return vendor.expectedTime && vendor.expectedTime !== 'TBD' ? `Expected ${vendor.expectedTime}` : 'Time not provided';
}

export default function VendorOps() {
  const { vendors, tasks, zones, incidents, updateVendor, toggleTask, dashboardSummary } = useApp();
  const [clockNow, setClockNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const readiness = useMemo(() => getReadiness(tasks, vendors, zones), [tasks, vendors, zones]);
  const score = dashboardSummary?.readinessIndex ?? readiness.score;
  const taskScore = dashboardSummary?.taskCompletionPct ?? readiness.taskScore;
  const vendorScore = dashboardSummary?.vendorFulfillmentPct ?? readiness.vendorScore;
  const zoneScore = dashboardSummary?.zoneReadyPct ?? readiness.zoneScore;
  const delivered = vendors.filter(deliveryComplete).length;
  const activeP1 = incidents.some((incident) => incident.severity === 'P1' && !['RESOLVED', 'CLOSED'].includes(incident.status));
  const safetyOverride = activeP1;
  const openTasks = tasks.filter((task) => !task.complete);
  const completedTasks = tasks.filter((task) => task.complete);

  return (
    <div className="page-stack vendor-page-stack">
      <PageHeader title="Vendor & Venue Readiness" description="Track deliveries, venue setup and event readiness in one place." />

      <section className={`readiness-hero panel ${safetyOverride ? 'readiness-overridden' : ''}`}>
        <div className="readiness-hero-main">
          <div className="readiness-hero-heading">
            <div className="panel-eyebrow">EVENT READINESS</div>
            <button className="info-icon-button" type="button" title="Tasks contribute 50%, verified vendor deliveries 25%, and zone readiness 25%." aria-label="How readiness is calculated"><Info size={15} /></button>
          </div>
          <div className="readiness-hero-score">{formatPercent(score)}<span>%</span></div>
          <div className="readiness-hero-caption">A weighted view of completed tasks, verified deliveries and zone readiness.</div>
          <div className={`readiness-safety-state ${safetyOverride ? 'danger' : 'safe'}`}>
            {safetyOverride ? 'Safety override active · EVENT RED' : 'No active safety override'}
          </div>
        </div>
        <div className="readiness-equation">
          <div><span>TASKS</span><strong>{formatPercent(taskScore)}%</strong><small>Weight 50% · completion</small></div>
          <div><span>VENDORS</span><strong>{formatPercent(vendorScore)}%</strong><small>Weight 25% · verified</small></div>
          <div><span>ZONES</span><strong>{formatPercent(zoneScore)}%</strong><small>Weight 25% · ready</small></div>
        </div>
      </section>

      <div className="vendor-bento-grid">
        <section className="panel vendor-panel bento-span-7">
          <div className="panel-heading"><div><div className="panel-eyebrow">DELIVERY TRACKING</div><h2>Vendor delivery tracker</h2></div><span className="verified-count"><Check size={13} /> {delivered}/{vendors.length} delivered</span></div>
          <div className="vendor-table-wrap"><table className="data-table"><thead><tr><th>VENDOR / SERVICE</th><th>EXPECTED TIME</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>
            {vendors.map((vendor) => {
              const done = deliveryComplete(vendor);
              const timeLabel = expectedTimeLabel(vendor, clockNow);
              const overdue = !done && timeLabel.startsWith('Overdue');
              return (
                <tr key={vendor.id}>
                  <td><div className="vendor-task"><span className="vendor-code" aria-hidden="true">{vendor.agency.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div><b>{vendor.agency}</b><span>{vendor.task} · {vendor.id}</span></div></div></td>
                  <td><span className={`table-time ${overdue ? 'vendor-overdue' : ''}`}><Clock3 size={13} />{timeLabel}</span></td>
                  <td><span className={`vendor-status ${done ? 'delivered' : vendor.status.toLowerCase().replaceAll(' ', '-')}`}>{done ? 'Verified' : vendor.status}</span></td>
                  <td>
                    {done
                      ? <button type="button" className="table-reset-action" onClick={() => { if (window.confirm(`Reopen ${vendor.agency} delivery status?`)) updateVendor(vendor.id, 'Pending'); }}><RotateCcw size={13} /> Reopen</button>
                      : <div className="vendor-action-group"><button type="button" className="table-action primary-action" onClick={() => updateVendor(vendor.id, 'Delivered')}><CheckCircle2 size={13} /> Mark delivered</button>{vendor.status !== 'Delayed' && <button type="button" className="table-reset-action" onClick={() => updateVendor(vendor.id, 'Delayed')}>Mark delayed</button>}</div>}
                  </td>
                </tr>
              );
            })}
          </tbody></table>{vendors.length === 0 && <div className="empty-state">No vendor services have been added yet.</div>}</div>
        </section>

        <section className="panel venue-task-panel bento-span-5">
          <div className="panel-heading"><div><div className="panel-eyebrow">VENUE SETUP</div><h2>Operational tasks</h2></div><span className="task-count"><ClipboardCheck size={14} /> {completedTasks.length}/{tasks.length} complete</span></div>
          {openTasks.length > 0 ? <div className="task-list">{openTasks.map((task) => <TaskRow key={task.id} task={task} onToggle={toggleTask} />)}</div> : <div className="all-tasks-complete"><CheckCircle2 size={17} /> All venue tasks are complete.</div>}
          {completedTasks.length > 0 && <details className="completed-tasks-details"><summary>Completed tasks <span>{completedTasks.length}</span></summary><div className="task-list">{completedTasks.map((task) => <TaskRow key={task.id} task={task} onToggle={toggleTask} />)}</div></details>}
        </section>
      </div>
    </div>
  );
}

function TaskRow({ task, onToggle }) {
  return <label className={`task-row ${task.complete ? 'complete' : ''}`}><input type="checkbox" checked={task.complete} onChange={() => onToggle(task.id)} /><span className="task-check"><Check size={13} /></span><span className="task-name">{task.label}</span><span className="task-zone">{task.department || task.zone}</span></label>;
}
