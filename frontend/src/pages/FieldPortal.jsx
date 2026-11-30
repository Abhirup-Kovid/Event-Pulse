import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertOctagon, CheckCircle2, Flame, HeartPulse, MapPin, ShieldAlert, Wifi, WifiOff, Undo2 } from 'lucide-react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { formatRelativeTime } from '../lib/metrics.js';

const copy = {
  en: {
    title: 'Report an incident', description: 'Choose the type of help needed. Your zone is attached to the report.', currentZone: 'CURRENT ZONE', change: 'Change zone', verified: 'Verified by QR', manual: 'Selected manually', recent: 'Your recent reports', empty: 'Your submitted reports will appear here.', medical: 'Medical emergency', security: 'Security issue', crowd: 'Crowd concern', fire: 'Fire emergency', undo: 'Undo', sending: 'Sending in', offline: 'Offline · report will be queued', online: 'Device is online', tap: 'Tap to report', safety: 'Use SOS only for a real operational incident. Confirm the zone before submitting.', syncInfo: 'Saved reports send when the connection returns.', syncing: 'Queued reports are being sent.', retry: 'Retry sending', queuedOne: '1 report queued. Its original time is preserved.', queuedMany: '{count} reports queued. Their original times are preserved.', selectZone: 'Select your zone', done: 'Done', submittingNote: 'The alert will be sent automatically when the countdown ends.', sent: 'Alert sent to Command Center', saved: 'Alert saved to offline queue', awaiting: 'Awaiting acknowledgement', waiting: 'Waiting for connectivity',
  },
  or: {
    title: 'ଘଟଣା ରିପୋର୍ଟ କରନ୍ତୁ', description: 'ଆବଶ୍ୟକ ସହାୟତା ବାଛନ୍ତୁ। ଆପଣଙ୍କ ଜୋନ୍ ରିପୋର୍ଟ ସହିତ ଯୋଡ଼ାଯିବ।', currentZone: 'ବର୍ତ୍ତମାନର ଜୋନ୍', change: 'ବଦଳାନ୍ତୁ', verified: 'QR ଦ୍ୱାରା ଯାଞ୍ଚ', manual: 'ନିଜେ ବାଛିଛନ୍ତି', recent: 'ଆପଣଙ୍କ ରିପୋର୍ଟ', empty: 'ଆପଣଙ୍କ ରିପୋର୍ଟ ଏଠାରେ ଦେଖାଯିବ।', medical: 'ମେଡିକାଲ୍ ଜରୁରୀକାଳୀନ', security: 'ସୁରକ୍ଷା ସମସ୍ୟା', crowd: 'ଭିଡ଼ ସମସ୍ୟା', fire: 'ଅଗ୍ନି ଜରୁରୀକାଳୀନ', undo: 'ବାତିଲ୍', sending: 'ପଠାଯିବାକୁ ବାକି', offline: 'ଅଫଲାଇନ୍ · ରିପୋର୍ଟ କ୍ୟୁରେ ରହିବ', online: 'ଡିଭାଇସ୍ ଅନଲାଇନ୍ ଅଛି', tap: 'ରିପୋର୍ଟ କରିବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ', safety: 'ପ୍ରକୃତ ଘଟଣା ପାଇଁ ମାତ୍ର SOS ବ୍ୟବହାର କରନ୍ତୁ। ପଠାଇବା ପୂର୍ବରୁ ଜୋନ୍ ଯାଞ୍ଚ କରନ୍ତୁ।', syncInfo: 'ସଂଯୋଗ ଫେରିଲେ ସଂରକ୍ଷିତ ରିପୋର୍ଟ ପଠାଯିବ।', syncing: 'ଅପେକ୍ଷାରତ ରିପୋର୍ଟ ପଠାଯାଉଛି।', retry: 'ପୁଣି ପଠାନ୍ତୁ', queuedOne: '1ଟି ରିପୋର୍ଟ ଅପେକ୍ଷାରେ ଅଛି। ମୂଳ ସମୟ ସଂରକ୍ଷିତ ଅଛି।', queuedMany: '{count}ଟି ରିପୋର୍ଟ ଅପେକ୍ଷାରେ ଅଛି। ମୂଳ ସମୟ ସଂରକ୍ଷିତ ଅଛି।', selectZone: 'ଜୋନ୍ ବାଛନ୍ତୁ', done: 'ସମାପ୍ତ', submittingNote: 'ସମୟ ଶେଷ ହେଲେ ଆଲର୍ଟ ପଠାଯିବ।', sent: 'କମାଣ୍ଡ ସେଣ୍ଟରକୁ ଆଲର୍ଟ ପଠାଯାଇଛି', saved: 'ଆଲର୍ଟ ଅଫଲାଇନ୍ କ୍ୟୁରେ ସଂରକ୍ଷିତ', awaiting: 'ସ୍ୱୀକୃତି ଅପେକ୍ଷାରେ', waiting: 'ସଂଯୋଗ ଅପେକ୍ଷାରେ',
  },
};

const sosTypes = [
  { key: 'medical', icon: HeartPulse, severity: 'P1', category: 'MEDICAL', assignedUnit: 'MEDICAL', className: 'medical' },
  { key: 'security', icon: ShieldAlert, severity: 'P1', category: 'SECURITY', assignedUnit: 'SECURITY', className: 'security' },
  { key: 'crowd', icon: AlertOctagon, severity: 'P2', category: 'CROWD', assignedUnit: 'CROWD_CONTROL', className: 'crowd' },
  { key: 'fire', icon: Flame, severity: 'P1', category: 'FIRE_SAFETY', assignedUnit: 'SECURITY', className: 'fire' },
];

function normalizeZoneQuery(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function FieldPortal() {
  const [searchParams] = useSearchParams();
  const { zones, incidents, reportIncident, notify, actor, isBackendMode, connectionStatus } = useApp();
  const { language, setLanguage } = useOutletContext();
  const zoneFromQr = searchParams.get('zone');
  const normalizedQrZone = normalizeZoneQuery(zoneFromQr);
  const matchedZone = useMemo(() => {
    if (!normalizedQrZone) return null;
    const exact = zones.find((zone) => normalizeZoneQuery(zone.id) === normalizedQrZone || normalizeZoneQuery(zone.name) === normalizedQrZone);
    if (exact) return exact;
    if (['gate-2', 'gate-b'].includes(normalizedQrZone)) {
      return zones.find((zone) => /gate\s*(2|b)/i.test(zone.name) || /gate-(2|b)/i.test(zone.id))
        || zones.find((zone) => /gate/i.test(zone.name))
        || null;
    }
    return null;
  }, [zones, normalizedQrZone]);
  const [zoneId, setZoneId] = useState('');
  const [isQrVerified, setIsQrVerified] = useState(Boolean(matchedZone));
  const [isChangingZone, setIsChangingZone] = useState(false);
  const [sentId, setSentId] = useState('');
  const [pendingSOS, setPendingSOS] = useState(null);
  const [countdown, setCountdown] = useState(5);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [queuedAlerts, setQueuedAlerts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('eventpulse-offline-sos') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const syncingRef = useRef(false);
  const lastSyncAttemptRef = useRef('');
  const [retrySyncToken, setRetrySyncToken] = useState(0);
  const t = copy[language];
  const currentZone = zones.find((zone) => zone.id === zoneId) || matchedZone || zones[0];
  const myReports = useMemo(() => incidents
    .filter((incident) => incident.reporterName === actor.name || incident.officer === actor.name || incident.officer === 'VOL-18')
    .slice(0, 5), [incidents, actor.name]);

  useEffect(() => {
    const zoneStillExists = zones.some((zone) => zone.id === zoneId);
    if (matchedZone && (!zoneStillExists || !zoneId)) {
      setZoneId(matchedZone.id);
      setIsQrVerified(true);
    } else if (!zoneStillExists && zones[0]) {
      setZoneId(zones[0].id);
      setIsQrVerified(false);
    }
  }, [zoneId, matchedZone, zones]);

  useEffect(() => {
    const goOnline = () => { setIsOnline(true); setRetrySyncToken((value) => value + 1); };
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => { window.removeEventListener('online', goOnline); window.removeEventListener('offline', goOffline); };
  }, []);

  useEffect(() => {
    try { localStorage.setItem('eventpulse-offline-sos', JSON.stringify(queuedAlerts)); }
    catch { /* Queue remains in memory if storage is unavailable. */ }
  }, [queuedAlerts]);

  useEffect(() => {
    if (!isOnline || queuedAlerts.length === 0 || syncingRef.current) return undefined;
    const queueKey = queuedAlerts.map((alert) => alert.localId).join('|');
    const attemptKey = `${isOnline}:${connectionStatus}:${queueKey}:${retrySyncToken}`;
    if (lastSyncAttemptRef.current === attemptKey) return undefined;
    lastSyncAttemptRef.current = attemptKey;
    let cancelled = false;
    syncingRef.current = true;
    (async () => {
      const remaining = [];
      for (const alert of queuedAlerts) {
        try {
          await reportIncident({ ...alert, offlineSynced: true });
          if (!cancelled) notify(`Queued report synced · ${alert.localId || 'SOS'}`);
        } catch {
          remaining.push(alert);
        }
      }
      if (!cancelled) setQueuedAlerts((current) => current.filter((alert) => remaining.some((item) => item.localId === alert.localId)));
      syncingRef.current = false;
    })();
    return () => { cancelled = true; syncingRef.current = false; };
  }, [isOnline, connectionStatus, queuedAlerts, reportIncident, notify, retrySyncToken]);

  const queueSOS = useCallback((payload) => {
    const localId = `QUEUE-${Date.now()}`;
    setQueuedAlerts((current) => [...current, { ...payload, localId }]);
    setSentId(localId);
    notify('SOS saved. It will send when the event service is reachable.');
  }, [notify]);

  const finalizeSOS = useCallback(async (pending) => {
    if (!pending) return;
    if (!navigator.onLine) {
      queueSOS(pending.payload);
      return;
    }
    try {
      const incident = await reportIncident(pending.payload);
      setSentId(incident.id);
    } catch (error) {
      queueSOS(pending.payload);
      notify('The event service is unavailable. Your SOS is queued for sending.', { duration: 6000 });
    }
  }, [queueSOS, reportIncident, notify]);

  useEffect(() => {
    if (!pendingSOS) return undefined;
    let remaining = 5;
    setCountdown(remaining);
    const timer = window.setInterval(() => {
      remaining -= 1;
      setCountdown(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        void finalizeSOS(pendingSOS);
        setPendingSOS(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pendingSOS, finalizeSOS]);

  const requestSOS = (type) => {
    if (pendingSOS || !currentZone) return;
    setSentId('');
    setPendingSOS({
      type,
      payload: {
        title: `${type.category.replaceAll('_', ' ')} emergency reported by field volunteer`,
        description: `${type.category.replaceAll('_', ' ')} SOS submitted from the field portal.`,
        zone: currentZone.name,
        zoneId: currentZone.id,
        severity: type.severity,
        category: type.category,
        assignedUnit: type.assignedUnit,
        officer: actor.name,
        reporterName: actor.name,
        reportedAt: new Date().toISOString(),
      },
    });
  };

  const cancelSOS = () => {
    setPendingSOS(null);
    setCountdown(5);
    notify('SOS cancelled before submission.');
  };

  return (
    <div className="page-stack field-page" lang={language === 'or' ? 'or' : 'en'}>
      <div className="field-page-heading">
        <div><h1>{t.title}</h1><p>{t.description}</p></div>
      </div>

      {(!isOnline || queuedAlerts.length > 0) && <div className={`field-connection-strip ${isOnline ? 'online' : 'offline'}`} role="status" aria-live="polite">
        {isOnline ? <Wifi size={17} /> : <WifiOff size={17} />}
        <div>
          <b>{isOnline ? t.syncing : t.offline}</b>
          <span>{queuedAlerts.length
            ? (queuedAlerts.length === 1 ? t.queuedOne : t.queuedMany.replace('{count}', String(queuedAlerts.length)))
            : t.syncInfo}</span>
        </div>
        {isOnline && <button type="button" className="text-button" onClick={() => setRetrySyncToken((value) => value + 1)}>{t.retry}</button>}
        <span className="connection-state-text">{isOnline ? 'SYNCING' : 'OFFLINE'}</span>
      </div>}

      <section className="panel field-sos-panel field-sos-main">
        <div className="field-panel-heading">
          <div><div className="panel-eyebrow">{t.currentZone}</div><h2><MapPin size={18} /> {currentZone?.name || 'Loading zones…'}</h2><span className={`zone-verification ${isQrVerified ? 'verified' : ''}`}><CheckCircle2 size={12} /> {isQrVerified ? t.verified : t.manual}</span></div>
          <div className="field-zone-change">
            {!isChangingZone ? <button className="text-button" onClick={() => setIsChangingZone(true)} disabled={!zones.length}>{t.change}</button> : <>
              <select id="field-zone" value={zoneId} onChange={(event) => { setZoneId(event.target.value); setIsQrVerified(false); }} aria-label={t.selectZone}>{zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}</select>
              <button className="text-button" onClick={() => setIsChangingZone(false)}>{t.done}</button>
            </>}
          </div>
        </div>
        <div className="sos-grid">
          {sosTypes.map((type) => {
            const Icon = type.icon;
            return <button type="button" className={`sos-button ${type.className}`} key={type.key} onClick={() => requestSOS(type)} disabled={Boolean(pendingSOS) || !currentZone}>
              <span className="sos-icon"><Icon size={27} /></span>
              <b>{t[type.key]}</b>
              <span>{t.tap}</span>
            </button>;
          })}
        </div>
        {pendingSOS && <div className="sos-pending-panel" role="alert">
          <div><b>{pendingSOS.type.category.replaceAll('_', ' ')} SOS · {t.sending} {countdown}s</b><span>{pendingSOS.payload.zone} · {pendingSOS.type.severity}. {t.submittingNote}</span></div>
          <button className="undo-sos-button" onClick={cancelSOS}><Undo2 size={14} /> {t.undo}</button>
        </div>}
        {sentId && <div className="sos-confirmation"><CheckCircle2 size={18} /><div><b>{sentId.startsWith('QUEUE-') ? t.saved : t.sent}</b><span>{sentId} · {currentZone?.name || 'Selected zone'} · {sentId.startsWith('QUEUE-') ? t.waiting : t.awaiting}</span></div><button onClick={() => setSentId('')} aria-label="Dismiss confirmation">×</button></div>}
        <div className="field-safety-note">{t.safety}</div>
      </section>

      <section className="panel recent-reports-panel">
        <div className="panel-heading"><div><div className="panel-eyebrow">FIELD ACTIVITY</div><h2>{t.recent}</h2></div><span className="count-bubble">{myReports.length}</span></div>
        {myReports.length ? <div className="field-report-list">{myReports.map((incident) => <div className="field-report-row" key={incident.id}><span className={`severity-tag ${incident.severity.toLowerCase()}`}>{incident.severity}</span><div><b>{incident.category} · {incident.zone}</b><span>{incident.id} · {incident.title}</span></div><span className={`incident-status ${incident.status.toLowerCase()}`}>{incident.status.replaceAll('_', ' ')}</span><time>{formatRelativeTime(incident.reportedAt)}</time></div>)}</div> : <div className="empty-state">{t.empty}</div>}
      </section>
    </div>
  );
}
