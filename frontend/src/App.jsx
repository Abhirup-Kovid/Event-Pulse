import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell.jsx';
import CommandCenter from './pages/CommandCenter.jsx';
import IncidentManagement from './pages/IncidentManagement.jsx';
import FieldPortal from './pages/FieldPortal.jsx';
import VendorOps from './pages/VendorOps.jsx';
import AuditLog from './pages/AuditLog.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/command-center" replace />} />
        <Route path="/command-center" element={<CommandCenter />} />
        <Route path="/incidents" element={<IncidentManagement />} />
        <Route path="/field-portal" element={<FieldPortal />} />
        <Route path="/sos" element={<FieldPortal />} />
        <Route path="/vendor-ops" element={<VendorOps />} />
        <Route path="/audit-log" element={<AuditLog />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
