import { Router } from 'express';
import { query } from '../db.js';
import { emitEvent } from '../socket.js';

const router = Router();

const ALLOWED_TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELAYED'];
const ALLOWED_PRIORITIES = ['P1', 'P2', 'P3'];

router.get('/', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM tasks ORDER BY priority ASC, id ASC');
    res.json(result.rows || []);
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
    const department = body.department || 'Operations';
    const priority = body.priority || 'P2';
    const due_time = body.due_time || 'TBD';
    const assigned_to = body.assigned_to || 'Unassigned';
    const status = 'PENDING';

    if (!ALLOWED_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: `priority must be one of ${ALLOWED_PRIORITIES.join(', ')}` });
    }

    const id = 'TSK-' + Date.now().toString().slice(-4) + Math.floor(Math.random() * 10);

    const inserted = await query(
      `INSERT INTO tasks (id, title, department, status, priority, due_time, assigned_to)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [id, title, department, status, priority, due_time, assigned_to]
    );
    const newTask = inserted.rows[0];

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['TASK', newTask.id, 'TASK_CREATED', req.actor.role, req.actor.name, `Created task "${title}" in ${department}.`]
    );

    emitEvent('TASK_UPDATED', newTask);
    res.status(201).json(newTask);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    const existing = await query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (body.status !== undefined && !ALLOWED_TASK_STATUSES.includes(body.status)) {
      return res.status(400).json({ error: `status must be one of ${ALLOWED_TASK_STATUSES.join(', ')}` });
    }
    if (body.priority !== undefined && !ALLOWED_PRIORITIES.includes(body.priority)) {
      return res.status(400).json({ error: `priority must be one of ${ALLOWED_PRIORITIES.join(', ')}` });
    }

    const updatable = ['status', 'assigned_to', 'priority', 'title', 'due_time'];
    const sets = [];
    const params = [];

    for (const field of updatable) {
      if (body[field] !== undefined) {
        params.push(body[field]);
        sets.push(`${field} = $${params.length}`);
      }
    }

    params.push(id);
    const idParam = `$${params.length}`;
    const setClause = [...sets, 'updated_at = NOW()'].join(', ');

    const updated = await query(
      `UPDATE tasks SET ${setClause} WHERE id = ${idParam} RETURNING *`,
      params
    );
    const updatedTask = updated.rows[0];

    await query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, actor_role, actor_name, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ['TASK', id, 'TASK_UPDATED', req.actor.role, req.actor.name, `status=${updatedTask.status}`]
    );

    emitEvent('TASK_UPDATED', updatedTask);
    res.status(200).json(updatedTask);
  } catch (err) {
    next(err);
  }
});

export default router;
