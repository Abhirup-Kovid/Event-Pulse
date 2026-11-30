const BASE = process.env.TEST_API_URL || 'http://localhost:8000/api/v1';

const HEADERS = {
  'Content-Type': 'application/json',
  'X-User-Role': 'COMMANDER',
  'X-User-Name': 'SmokeTester',
};

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(path, options = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: { ...HEADERS, ...(options.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { res, text, json };
}

async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL ${name}: ${err && err.message ? err.message : err}`);
  }
}

let createdId = null;

await check('1. GET /health -> 200 & status ok', async () => {
  const { res, json } = await api('/health');
  assert(res.status === 200, `expected 200, got ${res.status}`);
  assert(json && json.status === 'ok', `expected status 'ok', got ${JSON.stringify(json)}`);
});

await check('2. GET /dashboard/summary -> 200 & numeric readiness_index & boolean has_critical_override', async () => {
  const { res, json } = await api('/dashboard/summary');
  assert(res.status === 200, `expected 200, got ${res.status}`);
  assert(json && typeof json.readiness_index === 'number', `readiness_index not numeric: ${JSON.stringify(json && json.readiness_index)}`);
  assert(typeof json.has_critical_override === 'boolean', `has_critical_override not boolean: ${JSON.stringify(json && json.has_critical_override)}`);
});

await check('3. GET /zones, /tasks, /vendors -> 200 & non-empty arrays', async () => {
  const zones = await api('/zones');
  assert(zones.res.status === 200 && Array.isArray(zones.json) && zones.json.length > 0, `zones failed: ${zones.res.status} ${zones.text.slice(0, 200)}`);
  const tasks = await api('/tasks');
  assert(tasks.res.status === 200 && Array.isArray(tasks.json) && tasks.json.length > 0, `tasks failed: ${tasks.res.status} ${tasks.text.slice(0, 200)}`);
  const vendors = await api('/vendors');
  assert(vendors.res.status === 200 && Array.isArray(vendors.json) && vendors.json.length > 0, `vendors failed: ${vendors.res.status} ${vendors.text.slice(0, 200)}`);
});

await check('4. POST /incidents/triage -> 201, id, P1, MEDICAL', async () => {
  const { res, json } = await api('/incidents/triage', {
    method: 'POST',
    body: JSON.stringify({
      raw_text: 'Gate B re bahut bhida, 1 student fainted near food stall',
      reporter_name: 'Volunteer Test',
      auto_create: true,
    }),
  });
  assert(res.status === 201, `expected 201, got ${res.status} ${JSON.stringify(json)}`);
  assert(json && json.id, `missing id: ${JSON.stringify(json)}`);
  assert(json.priority === 'P1', `expected priority P1, got ${json.priority}`);
  assert(json.category === 'MEDICAL', `expected category MEDICAL, got ${json.category}`);
  createdId = json.id;
});

await check('5. PATCH status DISPATCHED then RESOLVED -> acknowledged_at & resolved_at non-null', async () => {
  assert(createdId, 'no created incident id from check 4');

  const dispatched = await api(`/incidents/${createdId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'DISPATCHED', assigned_unit: 'MEDICAL' }),
  });
  assert(dispatched.res.status === 200, `DISPATCHED failed: ${dispatched.res.status} ${dispatched.text.slice(0, 200)}`);
  assert(dispatched.json && dispatched.json.status === 'DISPATCHED', `expected DISPATCHED, got ${JSON.stringify(dispatched.json && dispatched.json.status)}`);

  const resolved = await api(`/incidents/${createdId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'RESOLVED' }),
  });
  assert(resolved.res.status === 200, `RESOLVED failed: ${resolved.res.status} ${resolved.text.slice(0, 200)}`);
  assert(resolved.json && resolved.json.status === 'RESOLVED', `expected RESOLVED, got ${JSON.stringify(resolved.json && resolved.json.status)}`);
  assert(resolved.json.acknowledged_at !== null && resolved.json.acknowledged_at !== undefined, 'acknowledged_at is null');
  assert(resolved.json.resolved_at !== null && resolved.json.resolved_at !== undefined, 'resolved_at is null');
});

await check('6. PATCH /zones/zone-gate-b occupancy 60 -> GREEN, POST divert -> ok', async () => {
  const patch = await api('/zones/zone-gate-b', {
    method: 'PATCH',
    body: JSON.stringify({ occupancy_pct: 60 }),
  });
  assert(patch.res.status === 200, `zone patch failed: ${patch.res.status} ${patch.text.slice(0, 200)}`);
  assert(patch.json && patch.json.status === 'GREEN', `expected GREEN, got ${JSON.stringify(patch.json && patch.json.status)}`);

  const divert = await api('/zones/zone-gate-b/divert', { method: 'POST', body: JSON.stringify({}) });
  assert(divert.res.status === 200, `divert failed: ${divert.res.status} ${divert.text.slice(0, 200)}`);
  assert(divert.json && divert.json.ok === true, `expected ok true, got ${JSON.stringify(divert.json)}`);
});

await check('7. GET /audit-logs/export -> 200, text/csv, correct CSV header', async () => {
  const { res, text } = await api('/audit-logs/export');
  assert(res.status === 200, `expected 200, got ${res.status}`);
  const contentType = res.headers.get('content-type') || '';
  assert(contentType.includes('text/csv'), `content-type not csv: ${contentType}`);
  const expectedHeader = 'Incident_ID,Title,Category,Priority,Zone,Assigned_Unit,Status,Created_At,Acknowledged_At,Resolved_At,SLA_Target_Sec,SLA_Met';
  assert(text.startsWith(expectedHeader), `CSV does not start with expected header: ${text.slice(0, 200)}`);
});

await check('8. GET /incidents/${createdId} -> 200; POST /incidents invalid zone_id -> 400', async () => {
  assert(createdId, 'no created incident id from check 4');

  const single = await api(`/incidents/${createdId}`);
  assert(single.res.status === 200, `GET single incident failed: ${single.res.status} ${single.text.slice(0, 200)}`);
  assert(single.json && single.json.id === createdId, `expected id ${createdId}, got ${JSON.stringify(single.json && single.json.id)}`);

  const badZone = await api('/incidents', {
    method: 'POST',
    body: JSON.stringify({ title: 'Bad Zone Test', zone_id: 'zone-does-not-exist' }),
  });
  assert(badZone.res.status === 400, `expected 400 invalid zone_id, got ${badZone.res.status} ${badZone.text.slice(0, 200)}`);
});

await check('9. POST /vendors -> 201; GET /dashboard/sitrep -> 200 headline + recommended_actions', async () => {
  const created = await api('/vendors', {
    method: 'POST',
    body: JSON.stringify({ name: 'SmokeTest Vendor' }),
  });
  assert(created.res.status === 201, `POST /vendors failed: ${created.res.status} ${created.text.slice(0, 200)}`);
  assert(created.json && created.json.id, `missing vendor id: ${JSON.stringify(created.json)}`);

  const sitrep = await api('/dashboard/sitrep');
  assert(sitrep.res.status === 200, `GET /dashboard/sitrep failed: ${sitrep.res.status} ${sitrep.text.slice(0, 200)}`);
  assert(sitrep.json && typeof sitrep.json.headline === 'string' && sitrep.json.headline.length > 0, `missing headline: ${JSON.stringify(sitrep.json)}`);
  assert(Array.isArray(sitrep.json.recommended_actions), `recommended_actions not array: ${JSON.stringify(sitrep.json && sitrep.json.recommended_actions)}`);
});

await check('10. POST /demo/reset -> 200 & ok true', async () => {
  const { res, json } = await api('/demo/reset', { method: 'POST', body: JSON.stringify({}) });
  assert(res.status === 200, `expected 200, got ${res.status} ${JSON.stringify(json)}`);
  assert(json && json.ok === true, `expected ok true, got ${JSON.stringify(json)}`);
});

console.log(`\nSmoke test complete: ${passed} passed, ${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
