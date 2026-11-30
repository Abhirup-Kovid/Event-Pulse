import { Router } from 'express';
import { query } from '../db.js';
import { emitEvent } from '../socket.js';

const router = Router();

function statusForOccupancy(pct) {
  if (pct >= 85) return 'RED';
  if (pct >= 70) return 'YELLOW';
  return 'GREEN';
}

router.get('/', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM zones ORDER BY id ASC');
    res.json(result.rows || []);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    const existing = await query('SELECT * FROM zones WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Zone not found' });
    }
    const zone = existing.rows[0];

    let occupancy_pct = zone.occupancy_pct;
    let status = zone.status;

    if (body.occupancy_pct !== undefined) {
      const parsed = Number(body.occupancy_pct);
      if (Number.isNaN(parsed)) {
        return res.status(400).json({ error: 'occupancy_pct must be a number between 0 and 100' });
      }
      occupancy_pct = Math.min(100, Math.max(0, Math.round(parsed)));
      status = statusForOccupancy(occupancy_pct);
    }

    const is_ready = body.is_ready !== undefined ? Boolean(body.is_ready) : zone.is_ready;
    const notes = body.notes !== undefined ? body.notes : zone.notes;

    const updated = await query(
      `UPDATE zones
       SET occupancy_pct = $1, status = $2, is_ready = $3, notes = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [occupancy_pct, status, is_ready, notes, id]
    );
    const updatedZone = updated.rows[0];

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['ZONE', id, 'ZONE_UPDATED', req.actor.role, req.actor.name, `Occupancy set to ${occupancy_pct}% (${status})`]
    );

    emitEvent('ZONE_UPDATED', updatedZone);
    res.status(200).json(updatedZone);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/divert', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    const existing = await query('SELECT * FROM zones WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Zone not found' });
    }
    const zone = existing.rows[0];

    const target_zone_id = body.target_zone_id || null;
    const message = body.message || `Diverting overflow crowd from ${zone.name}`;

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['ZONE', id, 'DIVERSION_ALERT', req.actor.role, req.actor.name, message]
    );

    const alert = {
      source_zone_id: id,
      source_zone_name: zone.name,
      target_zone_id,
      message,
      triggered_by: req.actor.name,
      timestamp: new Date().toISOString(),
    };

    emitEvent('ZONE_DIVERSION_ALERT', alert);
    res.status(200).json({ ok: true, alert });
  } catch (err) {
    next(err);
  }
});

export default router;
