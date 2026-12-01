const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function actorHeaders() {
  let role = 'COMMANDER';
  let name = 'Ops Commander';
  try {
    role = localStorage.getItem('eventpulse-actor-role') || role;
    name = localStorage.getItem('eventpulse-actor-name') || name;
  } catch {
    // The backend's documented demo defaults remain valid when storage is unavailable.
  }
  return { 'X-User-Role': role.toUpperCase(), 'X-User-Name': name };
}

async function readError(response) {
  const text = await response.text().catch(() => 'Unknown API error');
  try {
    const parsed = JSON.parse(text);
    return parsed.error || text || response.statusText;
  } catch {
    return text || response.statusText || 'Unknown API error';
  }
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) return null;
  const { headers, body, ...requestOptions } = options;
  const response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    ...requestOptions,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...actorHeaders(),
      ...headers,
    },
  });

  if (!response.ok) throw new Error(`API ${response.status}: ${await readError(response)}`);
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return response.json();
  return response.text();
}

export async function downloadApiFile(path, fallbackFilename = 'eventpulse-export.csv') {
  if (!API_BASE_URL) return null;
  const response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    headers: actorHeaders(),
  });
  if (!response.ok) throw new Error(`API ${response.status}: ${await readError(response)}`);
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] || fallbackFilename;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export const isApiConfigured = Boolean(API_BASE_URL);
export const getApiBaseUrl = () => API_BASE_URL;

const MOCK_SITREP = {
  headline: 'Demo situation report',
  summary_text: 'Preview mode is active with sample event data. Connect the live event service for current readiness and incident details.',
  recommended_actions: [
    'Connect the live event service to refresh readiness and incident data.',
    'Review active incidents and dispatch response units as needed.',
  ],
  ai_powered: false,
  generated_at: null,
};

export async function fetchSitRep() {
  if (!API_BASE_URL) {
    return { ...MOCK_SITREP, recommended_actions: [...MOCK_SITREP.recommended_actions] };
  }
  return apiRequest('/dashboard/sitrep');
}
