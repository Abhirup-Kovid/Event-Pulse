export default function KpiCard({ label, value, suffix, detail, icon: Icon, tone = 'blue', trend }) {
  return (
    <article className="kpi-card">
      <div className={`kpi-icon ${tone}`}><Icon size={18} /></div>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}{suffix && <span>{suffix}</span>}</div>
      <div className="kpi-detail">{trend && <b className={trend.startsWith('-') ? 'trend-down' : 'trend-up'}>{trend}</b>}{detail}</div>
    </article>
  );
}
