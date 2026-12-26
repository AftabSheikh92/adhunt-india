// Generate the service from the same browser assets as Vercel, with a no-key fallback.
import {mkdir, readFile, writeFile, copyFile, rm} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const assets = {};
for (const [url,file,mime] of [
  ['/','index.html','text/html'],
  ['/app.js','app.js','text/javascript'],
  ['/style.css','style.css','text/css']
]) {
  let body = await read('public/' + file);
  if (/localhost|127\.0\.0\.1|api_key|SERPAPI_KEY|\/api\/connect|Connect SerpApi|Private API key/i.test(body)) {
    throw new Error('Local configuration found in ' + file);
  }
  if (url === '/') {
    if (!body.includes('data-search="live"')) throw new Error('Missing search mode in index.html');
    body = body.replace('data-search="live"', 'data-search="direct"')
      .replace('Search terms pass through our hosted AdHunt search service to SerpApi.', 'Search terms go to SerpApi.');
  }
  assets[url] = [mime, body];
}

const code = [
  'const assets=' + JSON.stringify(assets) + ';',
  await read('backend/adverts.mjs'),
  await read('backend/google.mjs'),
  await read('backend/index.js')
].join('\n');
await mkdir(new URL('dist/server/',root), {recursive:true});
await writeFile(new URL('dist/server/index.js',root),code);
const config = new URL('dist/.openai/',root);
await mkdir(new URL('drizzle/',config), {recursive:true});
await copyFile(new URL('backend/0000_search_budget.sql',root),new URL('drizzle/0000_search_budget.sql',config));

const manifest = new URL('hosting.json',config);
if (process.env.SITES_PROJECT_ID) {
  const settings = {project_id:process.env.SITES_PROJECT_ID, d1:'DB', r2:null};
  await writeFile(manifest, JSON.stringify(settings,null,2) + '\n');
} else {
  await rm(manifest, {force:true});
}
console.log('Built dist/server/index.js and the database migration.');
