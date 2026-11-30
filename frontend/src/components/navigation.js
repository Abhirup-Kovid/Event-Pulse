import { FileClock, LayoutDashboard, RadioTower, Siren, ClipboardCheck } from 'lucide-react';

// Demo roles change the operator perspective, not the visibility of the app shell.
// Keep enough navigation visible on every workspace so users never feel trapped.
export const navigation = [
  { to: '/command-center', label: 'Command Center', shortLabel: 'Overview', icon: LayoutDashboard, roles: ['commander'] },
  { to: '/incidents', label: 'Incidents', shortLabel: 'Incidents', icon: Siren, roles: ['commander'] },
  { to: '/field-portal', label: 'Field Portal', shortLabel: 'Field', icon: RadioTower, roles: ['volunteer'] },
  { to: '/vendor-ops', label: 'Vendor & Readiness', shortLabel: 'Operations', icon: ClipboardCheck, roles: ['commander', 'vendor'] },
  { to: '/audit-log', label: 'Audit & Reports', shortLabel: 'Reports', icon: FileClock, roles: ['commander'] },
];

export function navigationForRole(role = 'commander') {
  return navigation.filter((item) => item.roles.includes(role));
}
