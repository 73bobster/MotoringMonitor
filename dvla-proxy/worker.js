// MotoringMonitor DVLA proxy — Cloudflare Worker.
// Keeps the DVLA VES API key server-side. The browser sends the registration
// plus the user's Neon Auth token; this Worker verifies the token, then calls
// DVLA and returns the JSON. The key is a Worker secret (DVLA_API_KEY).
import { createRemoteJWKSet, jwtVerify } from 'jose';

const VES_URL = 'https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry/v1/vehicles';

function cors(env, origin) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed[0] || 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...headers } });

let jwks;
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const h = cors(env, origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, h);
    if (!(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(origin))
      return json({ error: 'origin_not_allowed' }, 403, h);

    // Only signed-in MotoringMonitor users may spend DVLA quota.
    try {
      const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      if (!token) throw new Error('no token');
      jwks = jwks || createRemoteJWKSet(new URL(env.JWKS_URL));
      await jwtVerify(token, jwks);
    } catch (e) {
      return json({ error: 'unauthorised' }, 401, h);
    }

    let reg = '';
    try { reg = String((await request.json()).registrationNumber || ''); } catch (e) {}
    reg = reg.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (reg.length < 2 || reg.length > 8) return json({ error: 'invalid_registration' }, 400, h);

    let r;
    try {
      r = await fetch(VES_URL, {
        method: 'POST',
        headers: { 'x-api-key': env.DVLA_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrationNumber: reg }),
      });
    } catch (e) {
      return json({ error: 'dvla_unreachable' }, 502, h);
    }
    // Pass DVLA's status through, but never its raw error text or headers.
    if (r.status === 200) return json(await r.json(), 200, h);
    const map = { 400: 'invalid_registration', 404: 'not_found', 429: 'rate_limited' };
    return json({ error: map[r.status] || 'dvla_unavailable' }, r.status >= 500 ? 503 : r.status, h);
  },
};
