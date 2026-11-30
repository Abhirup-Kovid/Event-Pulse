import { Router } from 'express';
import { query } from '../db.js';
import { emitEvent } from '../socket.js';
import { resetAndSeedDb } from '../initDb.js';

const router = Router();

const CSV_HEADERS = [
  'Incident_ID',
  'Title',
  'Category',
  'Priority',
  'Zone',
  'Assigned_Unit',
  'Status',
  'Created_At',
  'Acknowledged_At',
  'Resolved_At',
  'SLA_Target_Sec',
  'SLA_Met',
];

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = value instanceof Date ? value.toISOString() : String(value);
  return '"' + str.replace(/"/g, '""') + '"';
}

function toCsvCell(value, isString = true) {
  if (value === null || value === undefined) return '';
  return isString ? csvEscape(value) : String(value);
}

function formatTimestamp(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function slaMet(row) {
  if (!row.acknowledged_at) return 'PENDING';
  const created = new Date(row.created_at).getTime();
  const acknowledged = new Date(row.acknowledged_at).getTime();
  if (Number.isNaN(created) || Number.isNaN(acknowledged)) return 'PENDING';
  return (acknowledged - created) <= Number(row.sla_target_seconds) * 1000 ? 'YES' : 'NO';
}

router.get('/', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200');
    res.json(result.rows || []);
  } catch (err) {
    next(err);
  }
});

router.get('/export', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT incidents.*, zones.name AS zone_name
       FROM incidents
       LEFT JOIN zones ON incidents.zone_id = zones.id
       ORDER BY incidents.created_at DESC`
    );

    const lines = [CSV_HEADERS.join(',')];

    for (const row of result.rows || []) {
      const cells = [
        toCsvCell(row.id),
        toCsvCell(row.title),
        toCsvCell(row.category),
        toCsvCell(row.priority),
        toCsvCell(row.zone_name || ''),
        toCsvCell(row.assigned_unit || ''),
        toCsvCell(row.status),
        toCsvCell(formatTimestamp(row.created_at)),
        toCsvCell(formatTimestamp(row.acknowledged_at)),
        toCsvCell(formatTimestamp(row.resolved_at)),
        toCsvCell(row.sla_target_seconds, false),
        toCsvCell(slaMet(row)),
      ];
      lines.push(cells.join(','));
    }

    const csv = lines.join('\n') + '\n';

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eventpulse_audit_report.csv"');
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});

export async function resetDemoHandler(req, res, next) {
  try {
    await resetAndSeedDb();
    emitEvent('DEMO_RESET', { triggered_by: req.actor.name });
    res.status(200).json({ ok: true, message: 'Demo reset complete' });
  } catch (err) {
    next(err);
  }
}

export default router;
