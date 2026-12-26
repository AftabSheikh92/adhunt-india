import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {handle} from './lib/handler.js';
import google from './api/google.js';
import search from './api/search.js';
import status from './api/status.js';

const site = 'https://adhunt.example';
function post(path, data, origin = site, extra = {}) {
  return new Request(site + path, {
    method: 'POST',
    headers: {Origin: origin, 'Content-Type': 'application/json', Authorization: 'ignored', Cookie: 'ignored', ...extra},
    body: typeof data === 'string' ? data : JSON.stringify(data)
  });
}
test('serves the live search interface from public', () => {
  const html = readFileSync('public/index.html', 'utf8');
  assert.match(html, /data-search="live"/);
  for (const file of ['app.js', 'style.css']) {
    assert.ok(html.includes('/' + file));
    assert.ok(readFileSync('public/' + file).length > 1000);
  }
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.equal(config.outputDirectory, 'public');
  assert.deepEqual(config.regions, ['bom1']);
});
test('all three entry points require same-origin POSTs', async () => {
  for (const [name, entry] of Object.entries({google, search, status})) {
    const path = '/api/' + name;
    assert.equal((await entry.fetch(new Request(site + path))).status, 405);
    assert.equal((await entry.fetch(post(path, {}, 'https://example.org'))).status, 403);
    assert.equal((await entry.fetch(post(path + '?other=1', {}))).status, 404);
    assert.equal((await entry.fetch(post(path, {}, site, {'Content-Type':'text/plain'}))).status, 403);
  }
  assert.equal((await handle(post('/api/connect', {}), '/api/connect')).status, 404);
});
test('rejects malformed bodies, oversized data and invalid page references', async () => {
  for (const [value, code] of [['{',400],[{q:'a'.repeat(131)},400],[{q:'💡'.repeat(600)},413],[{q:'rc',next:'bad'},400]]) {
    assert.equal((await search.fetch(post('/api/search', value))).status, code);
  }
  assert.equal((await google.fetch(post('/api/google', {q:'rc',next:crypto.randomUUID(),day:'2026-12-26'}))).status,400);
});
test('Google and Meta send only permitted inputs to the fixed AdHunt backend', async () => {
  for (const path of ['/api/google','/api/search']) {
    const input = {q:'  laptop backpack ', api_key:'ignored', redirect:'https://example.org'};
    const payload = {q:'laptop backpack'};
    if (path === '/api/search') {
      input.next = payload.next = crypto.randomUUID();
      input.day = payload.day = '2026-12-26';
    }
    const data = path === '/api/search' ? {ads:[{id:'7'}]} : {items:[{title:'Backpack'}]};
    let call;
    const response = await handle(post(path, input), path, (url, options) => {
      call = {url, options};
      return Response.json(data);
    });
    assert.equal(call.url, 'https://adhunt-india.nearlabel64.chatgpt.site' + path);
    assert.deepEqual(JSON.parse(call.options.body), payload);
    assert.deepEqual(Object.keys(call.options.headers).sort(), ['Content-Type','Origin']);
    assert.equal(call.options.redirect, 'error');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await response.json(), data);
  }
});
test('status exposes readiness only', async () => {
  const path = '/api/status';
  const response = await handle(post(path, {}), path, () => Response.json({ready:true,details:'internal'}));
  assert.deepEqual(await response.json(), {ready:true});
});
test('preserves usage limits and handles upstream failures safely', async () => {
  const path = '/api/search';
  const run = fn => handle(post(path, {q:'rc car'}), path, fn);
  const quota = await run(() => Response.json({error:'Daily limit.'}, {status:429}));
  assert.equal(quota.status,429);
  assert.deepEqual(await quota.json(),{error:'Daily limit.'});
  for (const upstream of [() => new Response('internal failure'), () => Response.json({details:'internal'}), () => {throw Error('internal')}]) {
    const result = await run(upstream);
    assert.equal(result.status,503);
    assert.doesNotMatch(await result.text(),/internal/);
  }
});
