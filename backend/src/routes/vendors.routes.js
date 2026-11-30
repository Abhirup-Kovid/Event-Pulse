import { Router } from 'express';
import { query } from '../db.js';
import { emitEvent } from '../socket.js';

const router = Router();

const ALLOWED_VENDOR_STATUSES = ['PENDING', 'DELIVERED', 'DELAYED'];

router.get('/', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM vendors ORDER BY id ASC');
    res.json(result.rows || []);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};

    if (typeof body.name !== 'string' || body.name.trim() === '') {
      return res.status(400).json({ error: 'name is required' });
    }

    const name = body.name.trim();
    const service_type = body.service_type || 'Logistics';
    const expected_time = body.expected_time || 'TBD';
    const contact = body.contact || 'N/A';
    const status = body.status || 'PENDING';

    if (!ALLOWED_VENDOR_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of ${ALLOWED_VENDOR_STATUSES.join(', ')}` });
    }

    const id = 'VND-' + Date.now().toString().slice(-4) + Math.floor(Math.random() * 10);

    const inserted = await query(
      `INSERT INTO vendors (id, name, service_type, expected_time, actual_delivery_time, status, contact)
       VALUES ($1, $2, $3, $4, CASE WHEN $5 = 'DELIVERED' THEN NOW() ELSE NULL END, $5, $6)
       RETURNING *`,
      [id, name, service_type, expected_time, status, contact]
    );
    const newVendor = inserted.rows[0];

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['VENDOR', newVendor.id, 'VENDOR_CREATED', req.actor.role, req.actor.name, `${newVendor.name} added`]
    );

    emitEvent('VENDOR_UPDATED', newVendor);
    res.status(201).json(newVendor);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    const status = body.status;
    if (!ALLOWED_VENDOR_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of ${ALLOWED_VENDOR_STATUSES.join(', ')}` });
    }

    const existing = await query('SELECT * FROM vendors WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Vendor not found' });
    }
    const vendor = existing.rows[0];

    const updated = await query(
      `UPDATE vendors
       SET status = $1,
           actual_delivery_time = CASE
             WHEN $1 = 'DELIVERED' THEN COALESCE(actual_delivery_time, NOW())
             ELSE NULL
           END,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );
    const updatedVendor = updated.rows[0];

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['VENDOR', id, 'VENDOR_UPDATED', req.actor.role, req.actor.name, `${vendor.name} marked ${status}`]
    );

    emitEvent('VENDOR_UPDATED', updatedVendor);
    res.status(200).json(updatedVendor);
  } catch (err) {
    next(err);
  }
});

export default router;
