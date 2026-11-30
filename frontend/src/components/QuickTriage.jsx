import { Bot, ClipboardPaste, Send, Sparkles, PencilLine, X, LoaderCircle, Plus } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { categoryLabel, unitLabel } from '../services/normalizers.js';

const examples = [
  'Gate B entrance crowded, one student fainted',
  'Smoke reported near Main Auditorium',
  'Security concern near VIP Lounge',
];

const zoneAliases = [
  ['gate b', 'Gate B Entrance'], ['gate 2', 'Gate B Entrance'], ['main gate', 'Main Gate'],
  ['parking', 'South Parking'], ['auditorium', 'Main Auditorium'], ['food court', 'North Food Court'],
  ['medical bay', 'Central Medical Bay'], ['vip', 'VIP Lounge'],
];

function classifyDemoMessage(message, zones) {
  const text = message.toLowerCase();
  const alias = zoneAliases.find(([needle]) => text.includes(needle));
  const zone = alias ? zones.find((item) => item.name.toLowerCase() === alias[1].toLowerCase()) : null;
  let category = 'LOGISTICS';
  if (/faint|unconscious|injur|ambulance|medical|bleed|collapse/.test(text)) category = 'MEDICAL';
  else if (/crowd|rush|queue|stampede|overcrowd/.test(text)) category = 'CROWD';
  else if (/fire|smoke|burn/.test(text)) category = 'FIRE_SAFETY';
  else if (/fight|security|threat|suspicious/.test(text)) category = 'SECURITY';
  else if (/power|electric|light|generator/.test(text)) category = 'INFRASTRUCTURE';
  const severity = /unconscious|faint|fire|stampede|crush|severe|bleed/.test(text) ? 'P1' : /crowd|rush|injur|security|power|fight/.test(text) ? 'P2' : 'P3';
  const unit = ({ MEDICAL: 'MEDICAL', CROWD: 'CROWD_CONTROL', FIRE_SAFETY: 'SECURITY', SECURITY: 'SECURITY', INFRASTRUCTURE: 'INFRASTRUCTURE', LOGISTICS: 'LOGISTICS' })[category];
  return {
    title: message.trim().slice(0, 70),
    severity,
    category,
    zone: zone?.name || 'General Venue',
    zoneId: zone?.id || null,
    unit,
    assignedUnit: unit,
    recommendedAction: 'Review the report and assign an appropriate response unit.',
    aiPowered: false,
  };
}

export default function QuickTriage() {
  const [message, setMessage] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { reportIncident, triageIncident, zones, isBackendMode, notify, actor } = useApp();

  const runTriage = async () => {
    if (!message.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const parsed = isBackendMode ? await triageIncident(message.trim()) : classifyDemoMessage(message, zones);
      setResult(parsed);
    } catch (err) {
      setError('The message could not be analysed. Please review it and try again.');
    } finally {
      setLoading(false);
    }
  };

  const createIncident = async () => {
    if (!result || loading) return;
    setLoading(true);
    setError('');
    try {
      await reportIncident({
        title: result.title || message.trim().slice(0, 70),
        description: message.trim(),
        zone: result.zone,
        zoneId: result.zoneId,
        severity: result.severity,
        category: result.category,
        assignedUnit: result.assignedUnit || result.unit,
        recommendedAction: result.recommendedAction,
        reporterName: actor.name,
        officer: actor.name,
      });
      setResult(null);
      setMessage('');
      notify('Triage confirmed and incident created.');
    } catch (err) {
      setError('The incident could not be created. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel triage-panel">
      <div className="panel-heading">
        <div><div className="panel-eyebrow"><Sparkles size={13} /> HUMAN-IN-THE-LOOP TRIAGE</div><h2>WhatsApp message review</h2></div>
      </div>
      <p className="panel-description">Paste a field update. Review the suggested incident details before creating a ticket.</p>
      <div className="triage-examples" aria-label="Example messages">
        <span>Try an example</span>
        {examples.map((example) => <button type="button" key={example} onClick={() => { setMessage(example); setResult(null); setError(''); }}><Plus size={12} />{example}</button>)}
      </div>
      <div className="triage-input-wrap">
        <ClipboardPaste size={17} />
        <textarea value={message} onChange={(event) => { setMessage(event.target.value); setResult(null); setError(''); }} rows={2} placeholder="e.g. Gate B crowded, one student fainted..." />
        <button className="triage-submit" onClick={runTriage} aria-label="Analyse message" disabled={!message.trim() || loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <Send size={16} />}</button>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {result ? (
        <div className="triage-result">
          <div className="triage-result-title"><Bot size={16} /> SUGGESTED CLASSIFICATION <span>Operator confirmation required</span></div>
          <div className="triage-result-grid">
            <div><small>Severity</small><span className={`severity-tag ${String(result.severity).toLowerCase()}`}>{result.severity}</span></div>
            <div><small>Category</small><b>{categoryLabel(result.category)}</b></div>
            <div><small>Zone</small><b>{result.zone}</b></div>
            <div><small>Suggested unit</small><b>{unitLabel(result.assignedUnit || result.unit)}</b></div>
          </div>
          {result.recommendedAction && <p className="panel-description">Suggested action: {result.recommendedAction}</p>}
          <div className="triage-result-actions">
            <button className="text-button" onClick={() => setResult(null)}><PencilLine size={13} /> Edit message</button>
            <button className="text-button" onClick={() => setResult(null)}><X size={13} /> Discard</button>
            <button className="primary-button compact" onClick={createIncident} disabled={loading}>{loading ? 'Creating…' : 'Confirm & create incident'} <Send size={13} /></button>
          </div>
        </div>
      ) : (
        <div className="triage-hint"><Bot size={15} /> {isBackendMode ? 'Suggested classification from the event service. A commander must confirm before dispatch.' : 'Preview classification for demonstration. A commander must confirm before dispatch.'}</div>
      )}
    </section>
  );
}
