import { NavLink, useLocation } from 'react-router-dom';
import { navigationForRole } from './navigation.js';

export default function MobileNav({ role = 'commander' }) {
  const location = useLocation();
  const items = navigationForRole(role);
  return (
    <nav className="mobile-navigation" aria-label="Mobile navigation">
      {items.map(({ to, shortLabel, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/command-center'} className={({ isActive }) => `mobile-navigation-item ${isActive || (to === '/field-portal' && location.pathname === '/sos') ? 'active' : ''}`}>
          <Icon size={18} strokeWidth={2} />
          <span>{shortLabel}</span>
        </NavLink>
      ))}
    </nav>
  );
}
