// No credentials are needed here. The existing AdHunt service manages the shared quota.
const backend = 'https://adhunt-india.nearlabel64.chatgpt.site';
const routes = new Set(['/api/google', '/api/search', '/api/status']);
const maxBytes = 2048;

function json(status, value) {
  return Response.json(value, {status, headers: {'Cache-Control': 'no-store'}});
}
const error = (status, message) => json(status, {error: message});
const unavailable = () => error(503, 'Search temporarily unavailable. Try the direct links below.');

async function readInput(request) {
  if (Number(request.headers.get('content-length')) > maxBytes) throw new RangeError();
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new RangeError();
    }
    text += decoder.decode(value, {stream: true});
  }
  return JSON.parse(text + decoder.decode());
}

export async function handle(request, path, call = fetch) {
  const url = new URL(request.url);
  if (!routes.has(path) || url.pathname !== path || url.search) return error(404, 'Not found.');
  if (request.method !== 'POST') return error(405, 'Use POST.');
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (request.headers.get('origin') !== url.origin || type !== 'application/json') {
    return error(403, 'Invalid request.');
  }

  let input;
  try {
    input = await readInput(request);
  } catch (err) {
    return err instanceof RangeError ? error(413, 'Request too large.') : error(400, 'Invalid JSON.');
  }

  const payload = {};
  if (path !== '/api/status') {
    if (typeof input?.q !== 'string' || !input.q.trim() || input.q.length > 130) {
      return error(400, 'Enter a product or model up to 130 characters.');
    }
    payload.q = input.q.trim();
    if (input.next) {
      if (path !== '/api/search' || typeof input.next !== 'string' ||
          !/^[a-f0-9-]{36}$/.test(input.next) || typeof input.day !== 'string' ||
          !/^\d{4}-\d\d-\d\d$/.test(input.day)) return error(400, 'Please start a new search.');
      payload.next = input.next;
      payload.day = input.day;
    }
  }

  try {
    // Never forward credentials, cookies, query parameters or arbitrary headers.
    const upstream = await call(backend + path, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: backend},
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(34750)
    });
    if (!upstream.headers.get('content-type')?.includes('application/json')) return unavailable();
    const result = await upstream.json();
    if (!upstream.ok) {
      if ([400, 409, 429].includes(upstream.status) && typeof result?.error === 'string') {
        return error(upstream.status, result.error.slice(0, 180));
      }
      return unavailable();
    }
    if (path === '/api/status') return json(200, {ready: result?.ready === true});
    if (!Array.isArray(path === '/api/search' ? result?.ads : result?.items)) return unavailable();
    return json(200, result);
  } catch {
    return unavailable();
  }
}
