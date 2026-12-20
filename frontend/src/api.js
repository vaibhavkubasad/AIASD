export function formatRupees(paise) {
  if (!Number.isInteger(paise)) return '—';
  return `₹${(paise / 100).toFixed(2)} (${paise} paise)`;
}

export function genKey(prefix = 'key') {
  const rand = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}_${rand}`;
}

export function decodeJwtPayload(token) {
  try {
    const part = token.split('.')[1];
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}

export function getErrorMessage(res, fallback) {
  if (res?.data?.error?.message) return res.data.error.message;
  if (typeof res?.data?.message === 'string') return res.data.message;
  if (res?.status >= 500 && res?.data?.raw) {
    return 'Backend server is not running. Start the backend on port 3000.';
  }
  return fallback;
}

export async function apiRequest(method, path, { token, body, idempotencyKey, onLog } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = { raw: 'No JSON body' };
  }

  if (onLog) onLog({ method, path, status: res.status, data });
  return { ok: res.ok, status: res.status, data };
}
