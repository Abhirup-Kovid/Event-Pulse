import { Router } from 'express';
import { query } from '../db.js';
import { emitEvent } from '../socket.js';
import { triageIncidentText } from '../services/aiTriage.service.js';

const router = Router();

const ALLOWED_CATEGORIES = ['MEDICAL', 'CROWD', 'SECURITY', 'INFRASTRUCTURE', 'FIRE_SAFETY', 'LOGISTICS'];
const ALLOWED_PRIORITIES = ['P1', 'P2', 'P3'];
const ALLOWED_STATUSES = ['NEW', 'ACKNOWLEDGED', 'DISPATCHED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const ALLOWED_UNITS = ['MEDICAL', 'SECURITY', 'CROWD_CONTROL', 'INFRASTRUCTURE', 'LOGISTICS'];

function slaForPriority(p) {
  if (p === 'P1') return 300;
  if (p === 'P2') return 600;
  return 1200;
}

function generateIncidentId() {
  return 'INC-' + Math.floor(100 + Math.random() * 900) + Date.now().toString().slice(-2);
}

const INCIDENT_SELECT = `
  SELECT incidents.*, COALESCE(zones.name, 'General Venue') AS zone_name
  FROM incidents
  LEFT JOIN zones ON incidents.zone_id = zones.id
`;

router.get('/', async (req, res, next) => {
  try {
    const filters = [];
    const params = [];

    const filterable = {
      status: 'incidents.status',
      priority: 'incidents.priority',
      zone_id: 'incidents.zone_id',
      assigned_unit: 'incidents.assigned_unit',
    };

    for (const [key, column] of Object.entries(filterable)) {
      if (req.query[key] !== undefined && req.query[key] !== '') {
        params.push(req.query[key]);
        filters.push(`${column} = $${params.length}`);
      }
    }

    const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const sql = `${INCIDENT_SELECT} ${where} ORDER BY incidents.created_at DESC`;

    const result = await query(sql, params);
    res.json(result.rows || []);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const result = await query(`${INCIDENT_SELECT} WHERE incidents.id = $1`, [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    res.status(200).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};

    if (typeof body.title !== 'string' || body.title.trim() === '') {
      return res.status(400).json({ error: 'title is required' });
    }

    const title = body.title.trim();
    const description = body.description || title;
    const category = body.category || 'LOGISTICS';
    const priority = body.priority || 'P2';
    const reporter_name = body.reporter_name || req.actor.name;

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `category must be one of ${ALLOWED_CATEGORIES.join(', ')}` });
    }
    if (!ALLOWED_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: `priority must be one of ${ALLOWED_PRIORITIES.join(', ')}` });
    }

    let assigned_unit = body.assigned_unit ?? null;
    if (assigned_unit === '') assigned_unit = null;
    if (assigned_unit !== null && !ALLOWED_UNITS.includes(assigned_unit)) {
      return res.status(400).json({ error: `assigned_unit must be one of ${ALLOWED_UNITS.join(', ')}` });
    }

    const zone_id = body.zone_id || null;
    if (zone_id !== null) {
      const zoneCheck = await query('SELECT id FROM zones WHERE id = $1', [zone_id]);
      if (zoneCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Invalid zone_id' });
      }
    }

    const recommended_action = body.recommended_action ?? null;
    const sla_target_seconds = slaForPriority(priority);
    const id = generateIncidentId();

    let client_created_at = null;
    if (body.client_created_at !== undefined && body.client_created_at !== null && body.client_created_at !== '') {
      const parsed = Date.parse(body.client_created_at);
      if (!Number.isNaN(parsed)) {
        client_created_at = new Date(parsed).toISOString();
      }
    }
    const offline_synced = body.offline_synced === true;

    await query(
      `INSERT INTO incidents (id, title, description, category, priority, status, zone_id, assigned_unit, recommended_action, sla_target_seconds, reporter_name, created_at)
       VALUES ($1, $2, $3, $4, $5, 'NEW', $6, $7, $8, $9, $10, COALESCE($11, NOW()))`,
      [id, title, description, category, priority, zone_id, assigned_unit, recommended_action, sla_target_seconds, reporter_name, client_created_at]
    );

    const fetched = await query(`${INCIDENT_SELECT} WHERE incidents.id = $1`, [id]);
    const createdIncident = fetched.rows[0];
    const zone_name = createdIncident ? createdIncident.zone_name : 'General Venue';

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['INCIDENT', id, 'INCIDENT_CREATED', req.actor.role, req.actor.name, `${priority} ${category} reported at ${zone_name}${offline_synced ? ' (Offline Dead-Zone Sync)' : ''}`]
    );

    emitEvent('INCIDENT_CREATED', createdIncident);
    res.status(201).json(createdIncident);
  } catch (err) {
    next(err);
  }
});

router.post('/triage', async (req, res, next) => {
  try {
    const body = req.body || {};
    const raw_text = body.raw_text;

    if (typeof raw_text !== 'string' || raw_text.trim() === '') {
      return res.status(400).json({ error: 'raw_text is required' });
    }

    const auto_create = body.auto_create === undefined ? true : body.auto_create;

    const zonesResult = await query('SELECT id, name FROM zones ORDER BY id ASC');
    const zones = zonesResult.rows || [];

    const parsed = await triageIncidentText(raw_text, zones);

    const zoneMatch = zones.find((zone) => zone.id === parsed.zone_id);
    const zone_name = (zoneMatch && zoneMatch.name) || 'General Venue';

    if (auto_create === false) {
      return res.status(200).json({ ...parsed, zone_name });
    }

    const id = generateIncidentId();
    const reporter_name = body.reporter_name || req.actor.name;
    const sla_target_seconds = parsed.sla_target_seconds ?? slaForPriority(parsed.priority);

    await query(
      `INSERT INTO incidents (id, title, description, category, priority, status, zone_id, assigned_unit, recommended_action, sla_target_seconds, reporter_name)
       VALUES ($1, $2, $3, $4, $5, 'NEW', $6, $7, $8, $9, $10)`,
      [id, parsed.title, raw_text, parsed.category, parsed.priority, parsed.zone_id, parsed.assigned_unit, parsed.recommended_action, sla_target_seconds, reporter_name]
    );

    const fetched = await query(`${INCIDENT_SELECT} WHERE incidents.id = $1`, [id]);
    const createdIncident = { ...fetched.rows[0], ai_powered: parsed.ai_powered };

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['INCIDENT', id, 'AI_TRIAGE_CREATED', req.actor.role, req.actor.name, `AI (${parsed.ai_powered ? 'Gemini' : 'Fallback'}) classified as ${parsed.priority} ${parsed.category}`]
    );

    emitEvent('INCIDENT_CREATED', createdIncident);
    res.status(201).json(createdIncident);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body || {};
    const status = body.status;

    if (!status) {
      return res.status(400).json({ error: 'status is required' });
    }
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of ${ALLOWED_STATUSES.join(', ')}` });
    }

    const existing = await query('SELECT * FROM incidents WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    const incident = existing.rows[0];

    let assigned_unit = body.assigned_unit !== undefined ? body.assigned_unit : incident.assigned_unit;
    if (assigned_unit === '') assigned_unit = null;
    if (assigned_unit !== null && !ALLOWED_UNITS.includes(assigned_unit)) {
      return res.status(400).json({ error: `assigned_unit must be one of ${ALLOWED_UNITS.join(', ')}` });
    }

    await query(
      `UPDATE incidents
       SET status = $1,
           assigned_unit = $2,
           acknowledged_at = CASE
             WHEN $1 IN ('ACKNOWLEDGED', 'DISPATCHED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED') THEN COALESCE(acknowledged_at, NOW())
             ELSE acknowledged_at
           END,
           resolved_at = CASE
             WHEN $1 IN ('RESOLVED', 'CLOSED') THEN COALESCE(resolved_at, NOW())
             ELSE resolved_at
           END
       WHERE id = $3`,
      [status, assigned_unit, id]
    );

    const fetched = await query(`${INCIDENT_SELECT} WHERE incidents.id = $1`, [id]);
    const updatedIncident = fetched.rows[0];

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['INCIDENT', id, 'STATUS_' + status, req.actor.role, req.actor.name, body.note || `Status changed to ${status}`]
    );

    emitEvent('INCIDENT_UPDATED', updatedIncident);
    res.status(200).json(updatedIncident);
  } catch (err) {
    next(err);
  }
});

export default router;
