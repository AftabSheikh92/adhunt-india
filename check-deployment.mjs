import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

if (!process.argv[2]) throw new Error('Pass the public https:// address as the first argument.');
const url = new URL(process.argv[2]);
assert.equal(url.protocol, 'https:');
const {origin} = url;
const post = (path, data, from = origin) => fetch(origin + path, {
  method: 'POST', headers: {'Content-Type':'application/json',Origin:from},
  body:JSON.stringify(data), signal:AbortSignal.timeout(40000), redirect:'error'
});
for (const [path,file] of [['/','index.html'],['/app.js','app.js'],['/style.css','style.css']]) {
  const response = await fetch(origin + path, {redirect:'error'});
  assert.equal(response.status,200,path);
  assert.match(response.headers.get('content-security-policy') || '', /object-src 'none'/);
  assert.equal(response.headers.get('x-robots-tag'),'noindex');
  assert.ok(Buffer.from(await response.arrayBuffer()).equals(readFileSync(new URL('public/' + file,import.meta.url))), file);
  console.log('OK', path);
}
for (const path of ['/package.json','/lib/handler.js','/test.mjs','/vercel.json']) {
  const res = await fetch(origin + path);
  assert.equal(res.status,404,path);
}
console.log('OK private files unavailable');
for (const path of ['/api/search','/api/google']) {
  assert.equal((await post(path, {})).status,400,path);
  assert.equal((await post(path, {}, 'https://example.org')).status,403,path);
}
console.log('OK both search routes enforce input and origin checks');
const ready = await post('/api/status', {});
assert.equal(ready.status,200);
assert.deepEqual(await ready.json(), {ready:true});
console.log('OK backend ready');
