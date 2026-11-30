import { Activity, ShieldCheck } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { navigationForRole } from './navigation.js';

export default function Sidebar({ role = 'commander' }) {
  const location = useLocation();
  const visibleNavigation = navigationForRole(role);
  const identity = role === 'volunteer'
    ? { initials: 'V18', name: 'Field Volunteer', title: 'Volunteer · VOL-18' }
    : role === 'vendor'
      ? { initials: 'V02', name: 'Vendor Operator', title: 'Vendor · V-02' }
      : { initials: 'VC', name: 'Vinit Kumar', title: 'Event Commander' };

  return (
    <aside className="sidebar" aria-label="Application sidebar">
      <div className="brand-lockup">
        <div className="brand-mark"><Activity size={22} strokeWidth={2.8} /></div>
        <div><div className="brand-name">EventPulse</div><div className="brand-subtitle">SAMANVAY PLATFORM</div></div>
      </div>

      <div className="nav-section-label">WORKSPACE</div>
      <nav className="side-navigation" aria-label="Main navigation">
        {visibleNavigation.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/command-center'} className={({ isActive }) => `nav-item ${isActive || (to === '/field-portal' && location.pathname === '/sos') ? 'active' : ''}`}>
            <Icon size={18} strokeWidth={2} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-spacer" />
      {role === 'commander' && <div className="sidebar-coverage"><div className="coverage-icon"><ShieldCheck size={18} /></div><div><b>Operations coverage</b><span>6 monitored zones · response teams</span></div></div>}
      <div className="sidebar-user"><div className="sidebar-user-avatar">{identity.initials}</div><div className="sidebar-user-info"><b>{identity.name}</b><span>{identity.title}</span></div></div>
    </aside>
  );
}
