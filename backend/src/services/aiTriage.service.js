import { GoogleGenAI } from '@google/genai';

const ALLOWED_CATEGORIES = ['MEDICAL', 'CROWD', 'SECURITY', 'INFRASTRUCTURE', 'FIRE_SAFETY', 'LOGISTICS'];
const ALLOWED_PRIORITIES = ['P1', 'P2', 'P3'];
const ALLOWED_UNITS = ['MEDICAL', 'SECURITY', 'CROWD_CONTROL', 'INFRASTRUCTURE', 'LOGISTICS'];

const SLA_BY_PRIORITY = { P1: 300, P2: 600, P3: 1200 };

const UNIT_BY_CATEGORY = {
  MEDICAL: 'MEDICAL',
  CROWD: 'CROWD_CONTROL',
  SECURITY: 'SECURITY',
  INFRASTRUCTURE: 'INFRASTRUCTURE',
  FIRE_SAFETY: 'INFRASTRUCTURE',
  LOGISTICS: 'LOGISTICS',
};

const KEYWORD_RULES = [
  {
    category: 'MEDICAL',
    priority: 'P1',
    assigned_unit: 'MEDICAL',
    keywords: ['faint', 'behosh', 'blood', 'hurt', 'injur', 'ambulance', 'heatstroke', 'unconscious', 'medical', 'doctor', 'collapse', 'vomit', 'dizzy'],
  },
  {
    category: 'FIRE_SAFETY',
    priority: 'P1',
    assigned_unit: 'INFRASTRUCTURE',
    keywords: ['fire', 'aag', 'nia', 'smoke', 'spark', 'short circuit', 'burn', 'gas leak', 'hazard'],
  },
  {
    category: 'CROWD',
    priority: 'P1',
    assigned_unit: 'CROWD_CONTROL',
    keywords: ['stampede', 'crowd', 'overcrowd', 'bhida', 'bheed', 'rush', 'barricade', 'push', 'crush', 'jam', 'queue', 'spill'],
  },
  {
    category: 'SECURITY',
    priority: 'P1',
    assigned_unit: 'SECURITY',
    keywords: ['fight', 'weapon', 'theft', 'chori', 'suspicious', 'unauthorized', 'trespass', 'police', 'violence', 'unattended bag'],
  },
  {
    category: 'INFRASTRUCTURE',
    priority: 'P2',
    assigned_unit: 'INFRASTRUCTURE',
    keywords: ['power', 'current', 'electricity', 'mic', 'audio', 'sound', 'stage', 'light', 'generator', 'ac ', 'projector', 'wifi'],
  },
  {
    category: 'LOGISTICS',
    priority: 'P3',
    assigned_unit: 'LOGISTICS',
    keywords: ['water', 'pani', 'food', 'khana', 'delivery', 'vendor', 'shortage', 'chair', 'tent', 'cleanup', 'sanitation'],
  },
];

const DEFAULT_ZONE_ID = 'zone-gate-b';

function lower(value) {
  return String(value || '').toLowerCase();
}

function defaultZoneId(zonesList) {
  const list = Array.isArray(zonesList) ? zonesList : [];
  const hasGateB = list.some((zone) => zone && zone.id === DEFAULT_ZONE_ID);
  if (hasGateB) return DEFAULT_ZONE_ID;
  return (list[0] && list[0].id) || DEFAULT_ZONE_ID;
}

function zoneKeys(zone) {
  const id = lower(zone && zone.id);
  const name = lower(zone && zone.name);
  const keys = [id, name].filter(Boolean);

  if (id.includes('gate-b') || id.includes('gate b') || name.includes('gate b')) {
    keys.push('gate b', 'gate-b');
  }
  if (id.includes('auditorium') || name.includes('auditorium')) {
    keys.push('auditorium', 'stage');
  }
  if (id.includes('food') || name.includes('food')) {
    keys.push('food', 'canteen');
  }
  if (id.includes('vip') || name.includes('vip')) {
    keys.push('vip');
  }
  if (id.includes('parking') || name.includes('parking')) {
    keys.push('parking');
  }
  if (id.includes('medical') || name.includes('medical')) {
    keys.push('medical', 'bay');
  }
  if (name.includes('bay')) {
    keys.push('bay');
  }

  return keys;
}

function findZone(text, zonesList) {
  const list = Array.isArray(zonesList) ? zonesList : [];
  for (const zone of list) {
    if (!zone) continue;
    const keys = zoneKeys(zone);
    if (keys.some((key) => key && text.includes(key))) return zone;
  }
  return null;
}

function zoneNameFor(zoneId, zonesList) {
  const list = Array.isArray(zonesList) ? zonesList : [];
  const zone = list.find((item) => item && item.id === zoneId);
  return (zone && zone.name) || zoneId;
}

function sanitizeEnum(value, allowed, fallback) {
  const normalized = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return allowed.includes(normalized) ? normalized : fallback;
}

function sanitizeZoneId(value, zonesList, fallback) {
  const list = Array.isArray(zonesList) ? zonesList : [];
  const ids = list.map((zone) => zone && zone.id).filter(Boolean);
  if (typeof value === 'string') {
    if (ids.includes(value)) return value;
    const match = ids.find((id) => String(id).toLowerCase() === value.toLowerCase());
    if (match) return match;
  }
  return fallback;
}

function buildTitle(rawText, category, zoneName) {
  const cleaned = String(rawText || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '');

  if (!cleaned) {
    return `${category} incident at ${zoneName}`.slice(0, 70);
  }

  const title = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return title.length > 70 ? title.slice(0, 70).trim() : title;
}

function buildRecommendedAction(category, zoneName) {
  switch (category) {
    case 'MEDICAL':
      return `Dispatch MEDICAL unit to ${zoneName}; provide first aid, clear a path, and arrange ambulance transfer if needed.`;
    case 'CROWD':
      return `Dispatch CROWD_CONTROL to ${zoneName}; form a holding line, stop inflow, and divert overflow crowd to a safer zone.`;
    case 'SECURITY':
      return `Dispatch SECURITY to ${zoneName}; secure the area, handle persons of interest, and preserve evidence.`;
    case 'FIRE_SAFETY':
      return `Dispatch INFRASTRUCTURE safety team to ${zoneName}; cut power, evacuate the immediate area, and keep access routes clear.`;
    case 'INFRASTRUCTURE':
      return `Dispatch INFRASTRUCTURE to ${zoneName}; isolate the fault, make the area safe, and restore operation.`;
    case 'LOGISTICS':
    default:
      return `Dispatch LOGISTICS to ${zoneName}; restore supplies and flow, clear obstruction, and confirm support availability.`;
  }
}

export function fallbackTriage(rawText, zonesList = []) {
  const list = Array.isArray(zonesList) ? zonesList : [];
  const text = lower(rawText);

  let category = 'LOGISTICS';
  let priority = 'P2';
  let assigned_unit = 'LOGISTICS';

  const rule = KEYWORD_RULES.find((item) => item.keywords.some((keyword) => text.includes(keyword)));
  if (rule) {
    category = rule.category;
    priority = rule.priority;
    assigned_unit = rule.assigned_unit;
  }

  const zone = findZone(text, list);
  const zone_id = zone && zone.id ? String(zone.id) : defaultZoneId(list);
  const zoneName = zoneNameFor(zone_id, list);

  return {
    title: buildTitle(rawText, category, zoneName),
    category,
    priority,
    zone_id,
    assigned_unit,
    recommended_action: buildRecommendedAction(category, zoneName),
    sla_target_seconds: SLA_BY_PRIORITY[priority],
    ai_powered: false,
  };
}

function buildPrompt(rawText, zonesList) {
  const list = Array.isArray(zonesList) ? zonesList : [];
  const zonesJson = JSON.stringify(list.map((zone) => ({ id: zone && zone.id, name: zone && zone.name })));

  return [
    'You are the incident triage AI for EventPulse, a real-time Event Operations and Incident Response platform.',
    'Event context: SOA University Convocation 2026 in Odisha.',
    'Parse a messy field alert that may be written in English, Hinglish, or Odia-English.',
    '',
    `Allowed category values: ${ALLOWED_CATEGORIES.join(', ')}.`,
    `Allowed priority values: ${ALLOWED_PRIORITIES.join(', ')} (P1 = life-threatening/urgent, P2 = serious, P3 = minor).`,
    `Allowed assigned_unit values: ${ALLOWED_UNITS.join(', ')}.`,
    `Known zones (choose zone_id ONLY from these ids): ${zonesJson}.`,
    `If the zone is unclear or not found, use zone_id "${defaultZoneId(list)}".`,
    '',
    'Return ONLY a JSON object with EXACTLY these snake_case keys, no markdown, no extra text:',
    '{"title": string (concise, max 70 chars), "category": string, "priority": string, "zone_id": string, "assigned_unit": string, "recommended_action": string}',
    '',
    `Field alert: ${JSON.stringify(String(rawText || ''))}`,
  ].join('\n');
}

function extractText(response) {
  if (!response) return '';
  if (typeof response.text === 'string') return response.text;
  return '';
}

function parseJsonSafe(text) {
  let cleaned = String(text || '').trim();
  if (!cleaned) throw new Error('Empty model response');

  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) cleaned = fence[1].trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Model response was not valid JSON');
  }
}

export async function triageIncidentText(rawText, zonesList = []) {
  const list = Array.isArray(zonesList) ? zonesList : [];
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === '') {
    console.warn('[aiTriage] GEMINI_API_KEY not set; using offline fallback.');
    return fallbackTriage(rawText, list);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = buildPrompt(rawText, list);

    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Gemini request timed out after 4 seconds')), 4000);
    });

    let response;
    try {
      response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        }),
        timeout,
      ]);
    } finally {
      clearTimeout(timer);
    }

    const parsed = parseJsonSafe(extractText(response));
    const fb = fallbackTriage(rawText, list);

    const category = sanitizeEnum(parsed.category, ALLOWED_CATEGORIES, fb.category);
    const priority = sanitizeEnum(parsed.priority, ALLOWED_PRIORITIES, fb.priority);
    const assigned_unit = sanitizeEnum(parsed.assigned_unit, ALLOWED_UNITS, UNIT_BY_CATEGORY[category] || 'LOGISTICS');
    const zone_id = sanitizeZoneId(parsed.zone_id, list, fb.zone_id);
    const zoneName = zoneNameFor(zone_id, list);

    let title = typeof parsed.title === 'string' ? parsed.title.replace(/\s+/g, ' ').trim() : '';
    if (!title) title = fb.title;
    if (title.length > 70) title = title.slice(0, 70).trim();

    let recommended_action = typeof parsed.recommended_action === 'string' ? parsed.recommended_action.trim() : '';
    if (!recommended_action) recommended_action = fb.recommended_action;

    return {
      title,
      category,
      priority,
      zone_id,
      assigned_unit,
      recommended_action,
      sla_target_seconds: SLA_BY_PRIORITY[priority],
      ai_powered: true,
    };
  } catch (err) {
    const reason = err && err.message ? err.message : String(err);
    console.warn(`[aiTriage] Gemini triage failed (${reason}); using offline fallback.`);
    return fallbackTriage(rawText, list);
  }
}

function redZoneNamesOf(redZones) {
  const list = Array.isArray(redZones) ? redZones : [];
  return list
    .map((zone) => (zone && typeof zone === 'object' ? zone.name || zone.id : zone))
    .filter((name) => typeof name === 'string' && name.trim() !== '')
    .map((name) => name.trim());
}

function sitRepFallback({ summary = {}, activeIncidents = [], redZones = [] }) {
  const readiness_index = Number(summary.readiness_index ?? 0) || 0;
  const active_incidents_count = Number(
    summary.active_incidents_count ?? (Array.isArray(activeIncidents) ? activeIncidents.length : 0)
  ) || 0;
  const p1_incidents_count = Number(
    summary.p1_incidents_count ??
      (Array.isArray(activeIncidents) ? activeIncidents.filter((i) => i && i.priority === 'P1').length : 0)
  ) || 0;
  const redZoneNames = redZoneNamesOf(redZones);

  let headline;
  if (p1_incidents_count > 0) {
    headline = `${p1_incidents_count} P1 incident(s) active - command attention required`;
  } else if (active_incidents_count > 0) {
    headline = `${active_incidents_count} active incident(s) under management`;
  } else {
    headline = 'No active incidents - operations stable';
  }

  let summary_text = `Readiness index ${readiness_index}. ${active_incidents_count} active incident(s), ${p1_incidents_count} P1.`;
  summary_text += redZoneNames.length > 0 ? ` RED zones: ${redZoneNames.join(', ')}.` : ' No RED zones.';

  const recommended_actions = [];
  if (p1_incidents_count > 0) {
    recommended_actions.push('Dispatch available units to highest-priority P1 incidents immediately.');
  }
  if (redZoneNames.length > 0) {
    recommended_actions.push(`Open secondary lanes and divert crowd at ${redZoneNames[0]}.`);
  }
  if (active_incidents_count > 0) {
    recommended_actions.push('Re-brief responders and monitor SLA clocks on active incidents.');
  }
  if (recommended_actions.length === 0) {
    recommended_actions.push('Maintain current posture and continue routine monitoring.');
    recommended_actions.push('Verify zone readiness and vendor SLA status.');
  } else if (recommended_actions.length === 1) {
    recommended_actions.push('Maintain situational awareness and confirm responder dispatch.');
  }

  return {
    headline,
    summary_text,
    recommended_actions: recommended_actions.slice(0, 3),
    ai_powered: false,
    generated_at: new Date().toISOString(),
  };
}

function buildSitRepPrompt({ summary, activeIncidents, redZones }) {
  const redZoneNames = redZoneNamesOf(redZones);
  return [
    'You are the situation-report AI for EventPulse, a real-time Event Operations and Incident Response command platform.',
    'Event context: SOA University Convocation 2026 in Odisha.',
    'Write a crisp commander briefing.',
    '',
    `Current summary metrics: ${JSON.stringify(summary || {})}.`,
    `Active incidents (status not RESOLVED/CLOSED): ${JSON.stringify(Array.isArray(activeIncidents) ? activeIncidents : [])}.`,
    `RED zones: ${JSON.stringify(redZoneNames)}.`,
    '',
    'Return ONLY a JSON object with EXACTLY these snake_case keys, no markdown, no extra text:',
    '{"headline": string, "summary_text": string, "recommended_actions": string[] (2-3 concrete actions)}',
  ].join('\n');
}

export async function generateSitRep({ summary = {}, activeIncidents = [], redZones = [] } = {}) {
  const safeSummary = summary && typeof summary === 'object' ? summary : {};
  const safeIncidents = Array.isArray(activeIncidents) ? activeIncidents : [];
  const safeRedZones = Array.isArray(redZones) ? redZones : [];
  const ctx = { summary: safeSummary, activeIncidents: safeIncidents, redZones: safeRedZones };

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === '') {
    console.warn('[aiTriage] GEMINI_API_KEY not set; using offline sitrep fallback.');
    return sitRepFallback(ctx);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = buildSitRepPrompt(ctx);

    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Gemini request timed out after 4 seconds')), 4000);
    });

    let response;
    try {
      response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        }),
        timeout,
      ]);
    } finally {
      clearTimeout(timer);
    }

    const parsed = parseJsonSafe(extractText(response));
    const fb = sitRepFallback(ctx);

    let headline = typeof parsed.headline === 'string' ? parsed.headline.trim() : '';
    if (!headline) headline = fb.headline;

    let summary_text = typeof parsed.summary_text === 'string' ? parsed.summary_text.trim() : '';
    if (!summary_text) summary_text = fb.summary_text;

    let recommended_actions = Array.isArray(parsed.recommended_actions)
      ? parsed.recommended_actions.filter((a) => typeof a === 'string' && a.trim() !== '').map((a) => a.trim())
      : [];
    if (recommended_actions.length === 0) recommended_actions = fb.recommended_actions;

    return {
      headline,
      summary_text,
      recommended_actions,
      ai_powered: true,
      generated_at: new Date().toISOString(),
    };
  } catch (err) {
    const reason = err && err.message ? err.message : String(err);
    console.warn(`[aiTriage] SitRep generation failed (${reason}); using offline fallback.`);
    return sitRepFallback(ctx);
  }
}
