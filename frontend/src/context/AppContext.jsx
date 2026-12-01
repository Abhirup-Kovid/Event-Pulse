import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  initialAuditLogs,
  initialIncidents,
  initialTasks,
  initialVendors,
  initialZones,
} from '../data/demoData.js';
import { createEventSocket, BACKEND_EVENTS } from '../services/socket.js';
import { apiRequest, fetchSitRep, isApiConfigured } from '../services/api.js';
import {
  normalizeAuditLog,
  normalizeDashboardSummary,
  normalizeIncidents,
  normalizeTask,
  normalizeVendor,
  normalizeZone,
  toApiCategory,
  toApiUnit,
} from '../services/normalizers.js';
import { formatClock } from '../lib/metrics.js';

const AppContext = createContext(null);

function actorForPath(pathname) {
  if (pathname === '/field-portal' || pathname === '/sos') {
    return { role: 'FIELD_VOLUNTEER', name: 'Field Volunteer VOL-18', displayRole: 'volunteer' };
  }
  if (pathname === '/vendor-ops') {
    return { role: 'VENDOR', name: 'Vendor Operator', displayRole: 'vendor' };
  }
  return { role: 'COMMANDER', name: 'Vinit Kumar', displayRole: 'commander' };
}

function mapUiStatusToApi(status) {
  if (status === 'REPORTED') return 'NEW';
  if (status === 'CLOSED') return 'CLOSED';
  return status;
}

function makeDemoIncidentId() {
  return `INC-${Math.floor(100 + Math.random() * 900)}`;
}

function getUnitForCategory(category) {
  return toApiUnit(null, category);
}

export function AppProvider({ children }) {
  const location = useLocation();
  const actor = useMemo(() => actorForPath(location.pathname), [location.pathname]);

  const [zones, setZones] = useState(() => isApiConfigured ? [] : initialZones);
  const [incidents, setIncidents] = useState(() => isApiConfigured ? [] : initialIncidents);
  const [vendors, setVendors] = useState(() => isApiConfigured ? [] : initialVendors);
  const [auditLogs, setAuditLogs] = useState(() => isApiConfigured ? [] : initialAuditLogs);
  const [tasks, setTasks] = useState(() => isApiConfigured ? [] : initialTasks);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [sitrep, setSitrep] = useState(null);
  const [sitrepLoading, setSitrepLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(isApiConfigured);
  const [dataError, setDataError] = useState('');
  const [toast, setToast] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(() => new Date().toISOString());
  const [connectionStatus, setConnectionStatus] = useState(isApiConfigured ? 'connecting' : 'demo');
  const channelRef = useRef(null);
  const toastTimerRef = useRef(null);
  const socketRefreshTimerRef = useRef(null);

  const notify = useCallback((message, options = {}) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), options.duration || 3200);
  }, []);

  const markUpdated = useCallback((timestamp = new Date().toISOString()) => {
    setLastUpdatedAt(timestamp);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('eventpulse-actor-role', actor.role);
      localStorage.setItem('eventpulse-actor-name', actor.name);
    } catch {
      // API calls use the backend's documented demo defaults if storage is blocked.
    }
  }, [actor]);

  const refreshBackendData = useCallback(async ({ quiet = false } = {}) => {
    if (!isApiConfigured) return false;
    if (!quiet) setDataLoading(true);
    try {
      const [summaryRaw, incidentRows, zoneRows, taskRows, vendorRows, auditRows] = await Promise.all([
        apiRequest('/dashboard/summary'),
        apiRequest('/incidents'),
        apiRequest('/zones'),
        apiRequest('/tasks'),
        apiRequest('/vendors'),
        apiRequest('/audit-logs'),
      ]);

      const nextIncidents = normalizeIncidents(incidentRows, auditRows);
      const nextZones = (zoneRows || []).map(normalizeZone);
      const incidentById = Object.fromEntries(nextIncidents.map((incident) => [incident.id, incident]));
      const zoneById = Object.fromEntries(nextZones.map((zone) => [zone.id, zone]));
      const nextAuditLogs = (auditRows || []).map((log) => normalizeAuditLog(log, incidentById, zoneById));

      setDashboardSummary(normalizeDashboardSummary(summaryRaw));
      setIncidents(nextIncidents);
      setZones(nextZones);
      setTasks((taskRows || []).map(normalizeTask));
      setVendors((vendorRows || []).map(normalizeVendor));
      setAuditLogs(nextAuditLogs);
      setDataError('');
      setLastUpdatedAt(new Date().toISOString());
      setDataLoading(false);

      return true;
    } catch (error) {
      setDataError('Event information is temporarily unavailable.');
      setDataLoading(false);
      setConnectionStatus('disconnected');
      if (!quiet) notify('Live event information could not be refreshed. Please retry.', { duration: 6000 });
      return false;
    }
  }, [notify]);

  useEffect(() => {
    if (!isApiConfigured) return undefined;
    refreshBackendData();
    return undefined;
  }, [actor.role, actor.name, refreshBackendData]);

  const refreshSitrep = useCallback(async () => {
    setSitrepLoading(true);
    try {
      const data = await fetchSitRep();
      setSitrep(data);
      return data;
    } catch (error) {
      notify('Situation report could not be refreshed.', { duration: 5000 });
      return null;
    } finally {
      setSitrepLoading(false);
    }
  }, [notify]);

  const addAudit = useCallback((entry) => {
    setAuditLogs((current) => [entry, ...current.filter((item) => item.id !== entry.id)]);
    channelRef.current?.postMessage({ type: 'audit:add', entry });
  }, []);

  const reportIncident = useCallback(async (payload) => {
    const reportedAt = payload.reportedAt || new Date().toISOString();
    if (isApiConfigured) {
      const category = toApiCategory(payload.category);
      const assignedUnit = payload.assignedUnit || payload.unit
        ? toApiUnit(payload.assignedUnit || payload.unit, category)
        : getUnitForCategory(category);
      const body = {
        title: payload.title,
        description: payload.description || payload.title,
        category,
        priority: String(payload.severity || 'P2').toUpperCase(),
        zone_id: payload.zoneId || null,
        assigned_unit: assignedUnit,
        recommended_action: payload.recommendedAction || null,
        reporter_name: payload.reporterName || payload.officer || actor.name,
        client_created_at: reportedAt,
        offline_synced: Boolean(payload.offlineSynced),
      };
      const created = await apiRequest('/incidents', { method: 'POST', body });
      await refreshBackendData({ quiet: true });
      notify(`${created.priority} incident submitted · ${created.id}`, { duration: 4500 });
      return created;
    }

    const incident = {
      id: makeDemoIncidentId(),
      title: payload.title,
      zone: payload.zone,
      zoneId: payload.zoneId || null,
      severity: payload.severity || 'P2',
      category: payload.category || 'Logistics',
      unit: payload.unit || 'Pending assignment',
      officer: payload.officer || actor.name,
      reporterName: payload.reporterName || payload.officer || actor.name,
      status: 'REPORTED',
      reportedAt,
      acknowledgedAt: null,
      dispatchedAt: null,
      resolvedAt: null,
      slaTargetSeconds: payload.severity === 'P1' ? 300 : payload.severity === 'P2' ? 600 : 1200,
    };
    setIncidents((current) => [incident, ...current]);
    channelRef.current?.postMessage({ type: 'incident:add', incident });
    addAudit({
      id: `AUD-${Date.now()}`,
      incidentId: incident.id,
      entityType: 'INCIDENT',
      officer: incident.officer,
      zone: incident.zone,
      severity: incident.severity,
      action: 'REPORTED',
      responseSec: 0,
      slaMet: null,
      timestamp: reportedAt,
    });
    markUpdated();
    notify(`${incident.severity} incident received: ${incident.id}`, { duration: 4500 });
    return incident;
  }, [actor.name, addAudit, markUpdated, notify, refreshBackendData]);

  const updateZoneOccupancy = useCallback(async (zoneId, nextPct) => {
    const numeric = Number(nextPct);
    const clamped = Math.max(0, Math.min(100, Math.round(Number.isFinite(numeric) ? numeric : 0)));
    if (isApiConfigured) {
      try {
        const updated = await apiRequest(`/zones/${encodeURIComponent(zoneId)}`, { method: 'PATCH', body: { occupancy_pct: clamped } });
        await refreshBackendData({ quiet: true });
        return updated;
      } catch (error) {
        notify('Could not update zone occupancy. Please retry.', { duration: 5500 });
        return null;
      }
    }
    const derived = clamped >= 85 ? 'critical' : clamped >= 70 ? 'watch' : 'normal';
    setZones((current) => current.map((zone) => {
      if (zone.id !== zoneId) return zone;
      const capacity = Number(zone.capacity || 0);
      const count = capacity > 0 ? Math.round(capacity * clamped / 100) : zone.currentCount;
      return { ...zone, occupancyPct: clamped, occupancy_pct: clamped, currentCount: count, estimatedCount: count, status: derived };
    }));
    markUpdated();
    return null;
  }, [markUpdated, notify, refreshBackendData]);

  const updateIncident = useCallback(async (incidentId, status) => {
    const currentIncident = incidents.find((incident) => incident.id === incidentId);
    if (!currentIncident) return null;
    const timestamp = new Date().toISOString();

    if (isApiConfigured) {
      const apiStatus = mapUiStatusToApi(status);
      const body = { status: apiStatus };
      if (apiStatus === 'DISPATCHED') {
        body.assigned_unit = currentIncident.assignedUnit || getUnitForCategory(currentIncident.categoryCode || currentIncident.category);
      }
      try {
        const updated = await apiRequest(`/incidents/${encodeURIComponent(incidentId)}/status`, { method: 'PATCH', body });
        await refreshBackendData({ quiet: true });
        notify(`${incidentId} ${apiStatus.toLowerCase().replaceAll('_', ' ')}`);
        return updated;
      } catch (error) {
        notify(`Could not update ${incidentId}. Please retry.`, { duration: 5500 });
        return null;
      }
    }

    const changedIncident = {
      ...currentIncident,
      status,
      acknowledgedAt: status === 'ACKNOWLEDGED' ? (currentIncident.acknowledgedAt || timestamp) : currentIncident.acknowledgedAt,
      dispatchedAt: status === 'DISPATCHED' ? (currentIncident.dispatchedAt || timestamp) : currentIncident.dispatchedAt,
      resolvedAt: status === 'RESOLVED' ? timestamp : currentIncident.resolvedAt,
    };
    if (status === 'DISPATCHED' && !changedIncident.acknowledgedAt) changedIncident.acknowledgedAt = timestamp;
    setIncidents((current) => current.map((incident) => incident.id === incidentId ? changedIncident : incident));
    channelRef.current?.postMessage({ type: 'incident:update', incident: changedIncident });
    addAudit({
      id: `AUD-${Date.now()}`,
      incidentId,
      entityType: 'INCIDENT',
      officer: actor.name,
      zone: changedIncident.zone,
      severity: changedIncident.severity,
      action: status,
      responseSec: Math.max(0, Math.floor((new Date(timestamp) - new Date(changedIncident.reportedAt)) / 1000)),
      slaMet: changedIncident.acknowledgedAt
        ? (new Date(changedIncident.acknowledgedAt) - new Date(changedIncident.reportedAt)) / 1000 <= (changedIncident.slaTargetSeconds || 300)
        : null,
      timestamp,
    });
    markUpdated(timestamp);
    notify(`${incidentId} ${status.toLowerCase()}`);
    return changedIncident;
  }, [incidents, actor.name, addAudit, markUpdated, notify, refreshBackendData]);

  const resetDemo = useCallback(async () => {
    if (typeof window !== 'undefined' && !window.confirm('Reset the demo to its initial seeded state? Current incidents, zones, tasks, vendors and audit logs will be cleared.')) {
      return false;
    }
    if (isApiConfigured) {
      try {
        await apiRequest('/demo/reset', { method: 'POST', body: {} });
        await refreshBackendData({ quiet: true });
        await refreshSitrep();
        notify('Demo reset complete.');
        return true;
      } catch (error) {
        notify('Demo reset could not be completed. Please retry.', { duration: 5500 });
        return false;
      }
    }
    setZones(initialZones);
    setIncidents(initialIncidents);
    setVendors(initialVendors);
    setAuditLogs(initialAuditLogs);
    setTasks(initialTasks);
    setDashboardSummary(null);
    await refreshSitrep();
    markUpdated();
    notify('Demo reset complete.');
    return true;
  }, [markUpdated, notify, refreshBackendData, refreshSitrep]);

  const openOverflowLane = useCallback(async (zoneId, targetZoneId = null) => {
    const currentZone = zones.find((zone) => zone.id === zoneId);
    if (!currentZone) return null;
    if (isApiConfigured) {
      try {
        const result = await apiRequest(`/zones/${encodeURIComponent(zoneId)}/divert`, {
          method: 'POST',
          body: { target_zone_id: targetZoneId, message: `Send overflow diversion alert from ${currentZone.name}` },
        });
        await refreshBackendData({ quiet: true });
        markUpdated(result?.alert?.timestamp || new Date().toISOString());
        notify(`Diversion alert sent · ${currentZone.name}. Occupancy remains unchanged until updated by an operator.`);
        return result;
      } catch (error) {
        notify('The diversion alert could not be sent. Please retry.', { duration: 5500 });
        return null;
      }
    }

    const timestamp = new Date().toISOString();
    const updatedZone = {
      ...currentZone,
      currentCount: Math.round(currentZone.capacity * 0.76),
      overflowReliefCount: (currentZone.overflowReliefCount || 0) + Math.max(0, currentZone.currentCount - Math.round(currentZone.capacity * 0.76)),
      status: 'normal',
      trend: 'Relief action applied',
      overflowOpenedAt: timestamp,
    };
    setZones((current) => current.map((zone) => zone.id === zoneId ? updatedZone : zone));
    channelRef.current?.postMessage({ type: 'zone:update', zone: updatedZone });
    markUpdated(timestamp);
    notify(`Overflow lane opened · ${formatClock(timestamp)}`);
    return updatedZone;
  }, [zones, markUpdated, notify, refreshBackendData]);

  const updateVendor = useCallback(async (vendorId, status) => {
    const currentVendor = vendors.find((vendor) => vendor.id === vendorId);
    if (!currentVendor) return null;
    if (isApiConfigured) {
      const statusMap = { Pending: 'PENDING', Delivered: 'DELIVERED', Delayed: 'DELAYED', Verified: 'DELIVERED', 'En Route': 'PENDING' };
      try {
        const updated = await apiRequest(`/vendors/${encodeURIComponent(vendorId)}`, {
          method: 'PATCH', body: { status: statusMap[status] || String(status).toUpperCase() },
        });
        await refreshBackendData({ quiet: true });
        notify(`${currentVendor.agency} · ${status.toLowerCase()}`);
        return updated;
      } catch (error) {
        notify('Vendor status could not be updated. Please retry.', { duration: 5500 });
        return null;
      }
    }
    const updatedVendor = { ...currentVendor, status, updatedAt: new Date().toISOString() };
    setVendors((current) => current.map((vendor) => vendor.id === vendorId ? updatedVendor : vendor));
    channelRef.current?.postMessage({ type: 'vendor:update', vendor: updatedVendor });
    markUpdated(updatedVendor.updatedAt);
    notify(`${updatedVendor.agency} · ${status.toLowerCase()}`);
    return updatedVendor;
  }, [vendors, markUpdated, notify, refreshBackendData]);

  const toggleTask = useCallback(async (taskId) => {
    const currentTask = tasks.find((task) => task.id === taskId);
    if (!currentTask) return null;
    if (isApiConfigured) {
      const status = currentTask.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
      try {
        const updated = await apiRequest(`/tasks/${encodeURIComponent(taskId)}`, { method: 'PATCH', body: { status } });
        await refreshBackendData({ quiet: true });
        notify(`Task ${status.toLowerCase()}`);
        return updated;
      } catch (error) {
        notify('Task status could not be updated. Please retry.', { duration: 5500 });
        return null;
      }
    }
    const updatedTask = { ...currentTask, complete: !currentTask.complete, status: currentTask.complete ? 'PENDING' : 'COMPLETED' };
    setTasks((current) => current.map((task) => task.id === taskId ? updatedTask : task));
    channelRef.current?.postMessage({ type: 'task:update', task: updatedTask });
    markUpdated();
    return updatedTask;
  }, [tasks, markUpdated, notify, refreshBackendData]);

  const triageIncident = useCallback(async (rawText) => {
    if (!isApiConfigured) return null;
    const result = await apiRequest('/incidents/triage', {
      method: 'POST',
      body: { raw_text: rawText, reporter_name: actor.name, auto_create: false },
    });
    return {
      ...result,
      title: result.title,
      severity: result.priority,
      category: result.category,
      zone: result.zone_name || 'General Venue',
      zoneId: result.zone_id || null,
      unit: result.assigned_unit,
      assignedUnit: result.assigned_unit,
      recommendedAction: result.recommended_action || '',
      slaTargetSeconds: Number(result.sla_target_seconds || 300),
      aiPowered: Boolean(result.ai_powered),
    };
  }, [actor.name]);

  useEffect(() => {
    if (isApiConfigured) return undefined;
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('eventpulse-demo');
      channelRef.current = channel;
      channel.onmessage = ({ data }) => {
        if (!data?.type) return;
        if (data.type === 'incident:add') {
          setIncidents((current) => [data.incident, ...current.filter((item) => item.id !== data.incident.id)]);
          if (data.incident.severity === 'P1') notify(`New P1 incident · ${data.incident.id}`, { duration: 4500 });
        }
        if (data.type === 'incident:update') setIncidents((current) => current.map((item) => item.id === data.incident.id ? data.incident : item));
        if (data.type === 'zone:update') setZones((current) => current.map((item) => item.id === data.zone.id ? data.zone : item));
        if (data.type === 'vendor:update') setVendors((current) => current.map((item) => item.id === data.vendor.id ? data.vendor : item));
        if (data.type === 'task:update') setTasks((current) => current.map((item) => item.id === data.task.id ? data.task : item));
        if (data.type === 'audit:add') setAuditLogs((current) => [data.entry, ...current.filter((item) => item.id !== data.entry.id)]);
        markUpdated();
      };
      return () => {
        channel.close();
        channelRef.current = null;
      };
    }
    return undefined;
  }, [markUpdated, notify]);

  useEffect(() => {
    if (!isApiConfigured) {
      setConnectionStatus('demo');
      return undefined;
    }
    const socket = createEventSocket();
    if (!socket) {
      setConnectionStatus('disconnected');
      return undefined;
    }
    setConnectionStatus(socket.connected ? 'connected' : 'connecting');
    socket.on('connect', () => {
      setConnectionStatus('connected');
      refreshBackendData({ quiet: true });
    });
    socket.on('disconnect', () => setConnectionStatus('disconnected'));
    socket.on('connect_error', () => setConnectionStatus('disconnected'));

    const refreshOnEvent = (message) => {
      const payload = message?.payload || message;
      if (message?.event === 'INCIDENT_CREATED' && (payload?.priority === 'P1' || payload?.severity === 'P1')) {
        notify(`New P1 incident · ${payload.id || 'Incoming report'}`, { duration: 4500 });
      }
      if (socketRefreshTimerRef.current) window.clearTimeout(socketRefreshTimerRef.current);
      socketRefreshTimerRef.current = window.setTimeout(() => refreshBackendData({ quiet: true }), 120);
    };
    BACKEND_EVENTS.forEach((eventName) => socket.on(eventName, refreshOnEvent));

    return () => {
      if (socketRefreshTimerRef.current) window.clearTimeout(socketRefreshTimerRef.current);
      BACKEND_EVENTS.forEach((eventName) => socket.off(eventName, refreshOnEvent));
      socket.disconnect();
    };
  }, [notify, refreshBackendData]);

  const value = useMemo(() => ({
    zones,
    incidents,
    vendors,
    auditLogs,
    tasks,
    dashboardSummary,
    dataLoading,
    dataError,
    isBackendMode: isApiConfigured,
    actor,
    toast,
    lastUpdatedAt,
    connectionStatus,
    reportIncident,
    updateIncident,
    openOverflowLane,
    updateVendor,
    updateZoneOccupancy,
    toggleTask,
    triageIncident,
    resetDemo,
    refreshBackendData,
    sitrep,
    sitrepLoading,
    refreshSitrep,
    notify,
  }), [
    zones, incidents, vendors, auditLogs, tasks, dashboardSummary,
    dataLoading, dataError, actor, toast, lastUpdatedAt, connectionStatus,
    reportIncident, updateIncident, openOverflowLane, updateVendor, updateZoneOccupancy, toggleTask,
    triageIncident, resetDemo, refreshBackendData, sitrep, sitrepLoading, refreshSitrep, notify,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
