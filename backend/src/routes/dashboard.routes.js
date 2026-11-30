import { Router } from 'express';
import { query } from '../db.js';
import { generateSitRep } from '../services/aiTriage.service.js';

const router = Router();

function round1(value) {
  return Math.round(value * 10) / 10;
}

function percentage(part, total) {
  return total > 0 ? round1((part / total) * 100) : 0;
}

async function computeSummary() {
  const [tasksResult, vendorsResult, zonesResult, incidentsResult] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed FROM tasks`),
    query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'DELIVERED')::int AS delivered FROM vendors`),
    query(`SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE is_ready = TRUE AND status <> 'RED')::int AS ready,
                  COUNT(*) FILTER (WHERE status = 'RED')::int AS red,
                  COALESCE(SUM(ROUND(capacity * occupancy_pct / 100.0)), 0)::int AS estimated_crowd
           FROM zones`),
    query(`SELECT COUNT(*) FILTER (WHERE status NOT IN ('RESOLVED', 'CLOSED'))::int AS active,
                  COUNT(*) FILTER (WHERE status NOT IN ('RESOLVED', 'CLOSED') AND priority = 'P1')::int AS p1_active,
                  COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (acknowledged_at - created_at))) FILTER (WHERE acknowledged_at IS NOT NULL))::int, 0) AS avg_response_seconds
           FROM incidents`),
  ]);

  const tasks = tasksResult.rows[0] || { total: 0, completed: 0 };
  const vendors = vendorsResult.rows[0] || { total: 0, delivered: 0 };
  const zones = zonesResult.rows[0] || { total: 0, ready: 0, red: 0, estimated_crowd: 0 };
  const incidents = incidentsResult.rows[0] || { active: 0, p1_active: 0, avg_response_seconds: 0 };

  const task_completion_pct = percentage(tasks.completed, tasks.total);
  const vendor_fulfillment_pct = percentage(vendors.delivered, vendors.total);
  const zone_ready_pct = percentage(zones.ready, zones.total);

  const readiness_index = Number(
    (0.5 * task_completion_pct + 0.25 * vendor_fulfillment_pct + 0.25 * zone_ready_pct).toFixed(1)
  );

  const has_critical_override = zones.red > 0 || incidents.p1_active > 0;

  return {
    event_name: 'SOA University Convocation 2026',
    task_completion_pct,
    vendor_fulfillment_pct,
    zone_ready_pct,
    readiness_index,
    has_critical_override,
    active_incidents_count: incidents.active,
    p1_incidents_count: incidents.p1_active,
    avg_response_seconds: incidents.avg_response_seconds,
    total_estimated_crowd: zones.estimated_crowd,
  };
}

router.get('/summary', async (req, res, next) => {
  try {
    res.status(200).json(await computeSummary());
  } catch (err) {
    next(err);
  }
});

router.get('/sitrep', async (req, res, next) => {
  try {
    const summary = await computeSummary();

    const [activeResult, redResult] = await Promise.all([
      query(`SELECT * FROM incidents WHERE status NOT IN ('RESOLVED', 'CLOSED') ORDER BY created_at DESC`),
      query(`SELECT * FROM zones WHERE status = 'RED' ORDER BY id ASC`),
    ]);

    const sitrep = await generateSitRep({
      summary,
      activeIncidents: activeResult.rows || [],
      redZones: redResult.rows || [],
    });

    res.status(200).json(sitrep);
  } catch (err) {
    next(err);
  }
});

export default router;
