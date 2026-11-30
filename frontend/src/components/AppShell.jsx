import { Bell, ChevronDown, CircleHelp, RefreshCw, Wifi, WifiOff, X, AlertTriangle } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import MobileNav from './MobileNav.jsx';
import { useApp } from '../context/AppContext.jsx';

const isActiveIncident = (incident) => !['RESOLVED', 'CLOSED'].includes(incident.status);

export default function AppShell() {
  const {
    toast, incidents, connectionStatus, dashboardSummary, dataError,
    dataLoading, refreshBackendData, isBackendMode, notify,
  } = useApp();
  const [helpOpen, setHelpOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [fieldLanguage, setFieldLanguage] = useState('en');
  const navigate = useNavigate();
  const location = useLocation();
  const isFieldRoute = location.pathname === '/field-portal' || location.pathname === '/sos';
  const role = isFieldRoute ? 'volunteer' : location.pathname === '/vendor-ops' ? 'vendor' : 'commander';
  const rolePath = role === 'volunteer' ? '/field-portal' : role === 'vendor' ? '/vendor-ops' : '/command-center';
  const activeIncidents = useMemo(() => incidents
    .filter(isActiveIncident)
    .sort((a, b) => (a.severity === 'P1' ? -1 : b.severity === 'P1' ? 1 : 0) || new Date(b.reportedAt) - new Date(a.reportedAt)), [incidents]);
  const activeP1 = activeIncidents.filter((incident) => incident.severity === 'P1').length;
  const notificationCount = activeIncidents.filter((incident) => incident.severity === 'P1' || incident.status === 'REPORTED').length;
  const connectionLabel = connectionStatus === 'demo' ? 'DEMO'
    : connectionStatus === 'connecting' ? 'CONNECTING'
      : connectionStatus === 'connected' ? 'LIVE'
        : 'OFFLINE';

  // Operations stays dark; the Field Portal switches to its high-contrast outdoor theme.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = isFieldRoute ? 'field' : 'ops';
  }, [isFieldRoute]);

  useEffect(() => {
    setHelpOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!helpOpen && !notificationsOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setHelpOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen, notificationsOpen]);

  const handleRefresh = async () => {
    if (!isBackendMode) {
      notify('Preview data is active. Live refresh will be available when the event service is connected.');
      return;
    }
    await refreshBackendData();
  };

  const openIncidentQueue = () => {
    setNotificationsOpen(false);
    navigate('/incidents');
  };

  return (
    <div className={`app-shell ${isFieldRoute ? 'field-shell' : ''}`}>
      <Sidebar role={role} />
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-event" aria-label="Current event">
            <span className="event-avatar">SOA</span>
            <div>
              <div className="topbar-kicker">CURRENT EVENT</div>
              <div className="topbar-title">{dashboardSummary?.eventName || 'SOA University Convocation 2026'}</div>
            </div>
          </div>
          <div className="topbar-actions">
            <span className={`connection-pill ${connectionStatus === 'connected' ? 'connected' : connectionStatus === 'demo' ? 'demo' : 'disconnected'}`} title={connectionStatus === 'connected' ? 'Connected to live event updates' : connectionStatus === 'demo' ? 'Preview event data' : connectionStatus === 'connecting' ? 'Connecting to event updates' : 'Event updates unavailable'}>
              {connectionStatus === 'connected' ? <Wifi size={13} /> : <WifiOff size={13} />} {connectionLabel}
            </span>
            {role === 'commander' && activeP1 > 0 && <button className="topbar-p1-indicator active" onClick={() => navigate('/incidents')} title="Open active P1 incidents">{activeP1} P1</button>}

            <button className="icon-button refresh-toggle" onClick={handleRefresh} disabled={dataLoading} aria-label="Refresh data" title={isBackendMode ? 'Refresh live data' : 'Refresh demo status'}>
              <RefreshCw size={16} className={dataLoading ? 'spin' : ''} />
            </button>
            <div className="topbar-popover-anchor">
              <button className={`icon-button help-toggle ${helpOpen ? 'pressed' : ''}`} onClick={() => { setHelpOpen((open) => !open); setNotificationsOpen(false); }} aria-label="Open help" aria-expanded={helpOpen} title="Help and shortcuts">
                <CircleHelp size={18} />
              </button>
              {helpOpen && <section className="topbar-popover help-popover" role="dialog" aria-label="EventPulse help">
                <div className="popover-heading"><div><b>Quick guide</b><span>How to use EventPulse</span></div><button className="popover-close" onClick={() => setHelpOpen(false)} aria-label="Close help"><X size={15} /></button></div>
                <div className="help-step"><span>01</span><div><b>Review incidents</b><p>Start with P1 alerts, then acknowledge and assign a response unit.</p></div></div>
                <div className="help-step"><span>02</span><div><b>Monitor operations</b><p>Check zone occupancy, vendor delivery and readiness tasks.</p></div></div>
                <div className="help-step"><span>03</span><div><b>Close the loop</b><p>Resolve incidents only after response completion. The audit page records the timeline.</p></div></div>
                <button className="popover-primary" onClick={() => { setHelpOpen(false); navigate('/incidents'); }}>Open incident workspace <ChevronDown size={14} className="rotate-left" /></button>
              </section>}
            </div>

            <div className="topbar-popover-anchor">
              <button className={`icon-button notification-button ${notificationsOpen ? 'pressed' : ''}`} onClick={() => { setNotificationsOpen((open) => !open); setHelpOpen(false); }} aria-label={`Notifications, ${notificationCount} requiring attention`} aria-expanded={notificationsOpen} title="Notifications">
                <Bell size={18} />{notificationCount > 0 && <span className="notification-dot" />}
              </button>
              {notificationsOpen && <section className="topbar-popover notifications-popover" role="dialog" aria-label="Active notifications">
                <div className="popover-heading"><div><b>Active alerts</b><span>{activeIncidents.length} open incident{activeIncidents.length === 1 ? '' : 's'}</span></div><button className="popover-close" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={15} /></button></div>
                {dataError && <div className="notification-warning"><WifiOff size={14} /> Live service unavailable · showing last available information</div>}
                {activeIncidents.length ? <div className="notification-list">{activeIncidents.slice(0, 5).map((incident) => <button className="notification-item" key={incident.id} onClick={openIncidentQueue}>
                  <span className={`notification-severity ${incident.severity.toLowerCase()}`}><AlertTriangle size={14} /></span>
                  <span className="notification-copy"><b>{incident.id} · {incident.title}</b><small>{incident.zone} · {incident.status.replaceAll('_', ' ')}</small></span>
                  <span className="notification-priority">{incident.severity}</span>
                </button>)}</div> : <div className="notification-empty"><span className="notification-empty-icon"><Bell size={18} /></span><b>You're all caught up</b><span>No active incidents need attention.</span></div>}
                <button className="popover-primary" onClick={openIncidentQueue}>View incident queue <ChevronDown size={14} className="rotate-left" /></button>
              </section>}
            </div>

            {role === 'volunteer' && <div className="language-toggle topbar-language-toggle" role="group" aria-label="Select language"><button type="button" className={fieldLanguage === 'en' ? 'active' : ''} onClick={() => setFieldLanguage('en')} aria-pressed={fieldLanguage === 'en'}>EN</button><span aria-hidden="true" /><button type="button" className={fieldLanguage === 'or' ? 'active' : ''} onClick={() => setFieldLanguage('or')} aria-pressed={fieldLanguage === 'or'}>ଓଡ଼ିଆ</button></div>}
            <div className="profile-chip"><span className="profile-avatar">{role === 'volunteer' ? 'FV' : role === 'vendor' ? 'VO' : 'VC'}</span><select className="role-switcher" value={rolePath} aria-label="Switch demo role" onChange={(event) => navigate(event.target.value)}><option value="/command-center">Commander</option><option value="/field-portal">Volunteer</option><option value="/vendor-ops">Vendor</option></select><ChevronDown size={13} /></div>
          </div>
        </header>
        <main className={`page-content ${isFieldRoute ? 'field-page-content' : ''}`}><Outlet context={{ language: fieldLanguage, setLanguage: setFieldLanguage }} /></main>
        {!isFieldRoute && <footer className="app-footer"><span>EVENTPULSE <b>·</b> SAMANVAY</span><span>SOATechExpress TX-MGT-02</span></footer>}
      </div>
      <MobileNav role={role} />
      {toast && <div className={`toast-message ${/\bP1\b/i.test(toast) ? 'p1-toast' : ''}`} role="status">{toast}</div>}
    </div>
  );
}
