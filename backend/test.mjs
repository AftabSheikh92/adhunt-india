import test from 'node:test';
import assert from 'node:assert/strict';
import {newDB} from './local-db.mjs';
import worker from '../dist/server/index.js';
import {rankGoogle,filtered} from '../public/app.js';
const base='https://adhunt.example';
const env=()=>({DB:newDB(),SERPAPI_KEY:'test-'+crypto.randomUUID()});
const submit=(e,route,params,origin=base,ip='192.0.2.5')=>worker.fetch(new Request(base+'/api/'+route,{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':ip},body:JSON.stringify(params)}),e);
const good=(value={})=>Response.json({search_metadata:{status:'Success'},...value});
test('public assets have no local key UI or admin route and status is minimal',async()=>{
 const e=env();
 for(const url of ['/','/app.js','/style.css']){
  const res=await worker.fetch(new Request(base+url),e);
  assert.equal(res.status,200);assert.doesNotMatch(await res.text(),/SERPAPI_KEY|127\.0\.0\.1|\/api\/connect|Connect SerpApi/);
 }
 assert.deepEqual(await (await submit(e,'status',{})).json(),{ready:true});
 for(const name of ['connect','disconnect','account','local','debug'])assert.equal((await submit(e,name,{})).status,404);
 assert.equal((await submit(e,'google',{q:'bags'},'https://example.org')).status,403);
 assert.equal((await submit(e,'google',{q:'x'.repeat(5000)})).status,400);
 assert.equal((await submit(e,'search',{q:'x',next:'any'})).status,400);
 assert.equal((await submit({},'search',{q:'bag'})).status,503);
});
test('Google India results are filtered and cache hits are free',async t=>{
 const e=env();
 let calls=0; t.mock.method(globalThis,'fetch',async url=>{
  calls++;
  const p=url.searchParams;
  assert.equal(p.get('engine'),'google'); assert.equal(p.get('gl'),'in');assert.equal(p.get('q'),'Laptop backpack buy India');assert.equal(p.get('api_key'),e.SERPAPI_KEY);
  return good({organic_results:[{title:'Laptop backpack',link:'https://example.in/item?utm_source=test',rich_snippet:{top:{extensions:['₹1,200','In stock']}}},{title:'No',link:'javascript:void(0)'}]});
 });
 const a=await (await submit(e,'google',{q:'Laptop bag pack'})).json();
 assert.equal(a.items.length,1);assert.equal(a.items[0].price,1200);assert.equal(a.items[0].link,'https://example.in/item'); assert.equal(rankGoogle(a.items,'laptop backpack')[0].group,0);
 assert.equal((await (await submit(e,'google',{q:'laptop backpack',refresh:true})).json()).cached,true);
 assert.equal(calls,1);
});
test('Meta India limits active ads, opaque pagination and search term',async t=>{
 const e=env();
 t.mock.method(globalThis,'fetch',async url=>{
  const p=url.searchParams;
  assert.equal(p.get('country'),'IN');assert.equal(p.get('publisher_platforms'),'facebook,instagram');assert.equal(p.get('active_status'),'active');
  if(p.has('next_page_token')){assert.equal(p.get('next_page_token'),'private-token');return good({ads:[]})}
  return good({ads:[{ad_archive_id:'42',publisher_platforms:['facebook','instagram'],is_active:true,body:'Buy a backpack'},{ad_archive_id:'45',publisher_platforms:['facebook'],is_active:false}],serpapi_pagination:{next_page_token:'private-token'}});
 });
 const a=await (await submit(e,'search',{q:'backpack'})).json();
 assert.equal(a.ads.length,1);assert.equal(filtered(a.ads,{platform:'instagram'}).rows.length,1);
 assert.ok(a.next);assert.equal(JSON.stringify(a).includes('private-token'),false);
 assert.equal((await submit(e,'search',{q:'other',next:a.next,day:a.day})).status,409);
 assert.deepEqual((await (await submit(e,'search',{q:'backpack',next:a.next,day:a.day})).json()).ads,[]);
});
test('concurrent requests respect site and network limits, including failed requests',async t=>{
 const e=env();let count=0;t.mock.method(globalThis,'fetch',async()=>{count++;return good()});
 const tryTerm=(n,ip)=>submit(e,'google',{q:'shoes '+n},base,ip);
 const a=await Promise.all(Array.from({length:8},(_,i)=>tryTerm(i)));
 assert.equal(a.filter(r=>r.status===200).length,4);
 const b=await Promise.all(Array.from({length:8},(_,i)=>tryTerm(i+8,'192.0.2.'+(i+11))));
 assert.equal(b.filter(r=>r.status===200).length,2);assert.equal(count,6);
 assert.equal((await tryTerm(19,'192.0.2.88')).status,429);
});
test('provider errors and echoed keys never reach visitors',async t=>{
 const e=env();
 t.mock.method(globalThis,'fetch',async url=>url.searchParams.get('q')==='error'?Response.json({error:e.SERPAPI_KEY},{status:400}):good({ads:[{ad_archive_id:'22',is_active:true,publisher_platforms:['facebook'],body:e.SERPAPI_KEY}]}));
 for(const q of ['error','echo']){const r=await submit(e,'search',{q});assert.equal(r.status,502);assert.ok(!(await r.text()).includes(e.SERPAPI_KEY))}
});
test('anonymous visitors see the intentional direct-search launch without an API key',async()=>{
 const res=await worker.fetch(new Request(base+'/'),{DB:newDB()});
 const html=await res.text();
 assert.match(html,/data-search="direct"/);
 assert.match(html,/Facebook &amp; Instagram/);
 assert.match(html,/Search Google/);
 assert.doesNotMatch(html,/type="password"/);
 assert.match(await (await worker.fetch(new Request(base+'/'),env())).text(),/data-search="live"/);
});
