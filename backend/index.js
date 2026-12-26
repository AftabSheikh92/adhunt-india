// The build embeds three same-origin assets and the two provider adapters.
// Only fixed search parameters leave this worker. Visitors have no key-management routes.
const DAY_LIMIT=6,MONTH_LIMIT=180,CACHE_MS=30*60000;
const config={'Content-Security-Policy':"default-src 'self'; connect-src 'self'; img-src 'self' https://serpapi.com https://*.gstatic.com https://*.fbcdn.net https://*.cdninstagram.com; media-src https://*.fbcdn.net https://*.cdninstagram.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
function respond(content,status=200,mime='application/json'){
  return new Response(content,{status,headers:{...config,'Cache-Control':'no-store','Content-Type':mime+'; charset=utf-8'}});
}
const json=(object,status=200)=>respond(JSON.stringify(object),status);
const fail=(message,status)=>json({error:message},status);
const shortPause='Live search is busy. Please try again shortly.';
const fallback='Live search is unavailable. Use the direct search links below.';
async function digest(input) {
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function bodyJson(req){
 if(Number(req.headers.get('content-length'))>2048||!req.body)return null;
 const reader=req.body.getReader();let count=0;const decoder=new TextDecoder();let str='';
 while(true){
   const {done,value}=await reader.read();if(done)break;
   count+=value.byteLength;if(count>2048){await reader.cancel();return null}
   str+=decoder.decode(value,{stream:true});
 }
 try{return JSON.parse(str+decoder.decode())}catch{return null}
}
async function runSearch(req,env,google){
 const input=await bodyJson(req);
 if(!input||typeof input.q!=='string'||(input.next!=null && typeof input.next!=='string'))return fail('Enter a product or model.',400);
 const q=productName(input.q.normalize('NFKC')),cursor=input.next||'',day=indiaDay(),now=Date.now();
 if(!q||q.length>130||/[\u0000-\u001f\u007f]/u.test(q)||!/[\p{L}\p{N}]/u.test(q))return fail('Enter a product or model up to 130 characters.',400);
 if(cursor&&(google||input.day!==day||!/^[a-f0-9-]{36}$/.test(cursor)))return fail('Start a new search for today.',400);
 const db=env.DB,key=env.SERPAPI_KEY;
 if(!db||!key)return fail(fallback,503);
 const fingerprint=await digest(JSON.stringify([day,google,q.toLowerCase(),cursor]));
 const row=await db.prepare('SELECT response FROM search_runs WHERE fingerprint=? AND requested>? AND response IS NOT NULL ORDER BY requested DESC LIMIT 1').bind(fingerprint,now-CACHE_MS).first();
 if(row){const cached=JSON.parse(row.response);delete cached.termHash;return json({...cached,...(google?{query:googleParams(q).q}:{}),cached:true})}
 let nextToken='';
 if(cursor){
   const prior=await db.prepare('SELECT next_token,response FROM search_runs WHERE local_day=? AND cursor_id=? AND requested>?').bind(day,cursor,now-3600000).first();
   if(!prior?.next_token||!prior.response||JSON.parse(prior.response).termHash!==await digest(q.toLowerCase()))return fail('This page expired. Please search again.',409);
   nextToken=prior.next_token;
 }
 const ip=req.headers.get('cf-connecting-ip');
 const visitor=ip?await digest(day+' '+ip):null;
 const month=day.slice(0,7)+'-01',run=crypto.randomUUID();
 // Atomic admission keeps concurrent workers inside the same budget.
 const allowed=await db.prepare(`INSERT INTO search_runs(run_id,fingerprint,local_day,requested,visitor)
 SELECT ?,?,?,?,?
 WHERE (SELECT COUNT(*) FROM search_runs WHERE local_day=?) < ?
 AND (SELECT COUNT(*) FROM search_runs WHERE local_day>=?) < ?
 AND (SELECT COUNT(*) FROM search_runs WHERE visitor=? AND requested>?) < 4
 AND NOT EXISTS (SELECT 1 FROM search_runs WHERE fingerprint=? AND requested>?)
 RETURNING run_id`).bind(run,fingerprint,day,now,visitor,day,DAY_LIMIT,month,MONTH_LIMIT,visitor,now-600000,fingerprint,now-40000).first();
 if(!allowed){
  const cap=await db.prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN local_day=? THEN 1 ELSE 0 END) AS today FROM search_runs WHERE local_day>=?').bind(day,month).first();
  if(cap.n>=MONTH_LIMIT)return fail('Monthly live search limit reached. Try again next month.',429);
  if(cap.today>=DAY_LIMIT)return fail('Daily live search limit reached. New searches resume at midnight IST.',429);
  return fail('Please wait a few minutes before searching again.',429);
 }
 const params=google?googleParams(q):{engine:'meta_ad_library',country:'IN',ad_type:'all',active_status:'active',publisher_platforms:'facebook,instagram',sort_by:'most_recent',q,...(nextToken?{next_page_token:nextToken}:{})};
 const endpoint=new URL('https://serpapi.com/search.json');
 params.no_cache='true';
 endpoint.search=new URLSearchParams({...params,api_key:key});
 let result,provider;
 try{
  provider=await fetch(endpoint,{redirect:'error',signal:AbortSignal.timeout(30000)});
  result=await provider.json();
 }catch{return fail(shortPause,502)}
 const empty=/(?:hasn.t returned any results|no (?:ads|results) found)/i.test(result?.error||'')&&!result?.ads?.length&&!result?.organic_results?.length;
 if(!provider.ok||result?.search_metadata?.status!=='Success'||(result.error&&!empty))return fail(fallback,502);
 const data=google?googleResults(result,q):normalize(result);
 const token=data.next&&data.next!==nextToken?data.next:null;
 const pageId=token?crypto.randomUUID():null;
 if(!google)data.next=pageId||'';
 data.day=day;
 const cached={...data};delete cached.query;
 if(pageId)cached.termHash=await digest(q.toLowerCase());
 const serialized=JSON.stringify(cached);
 if(serialized.includes(key)||JSON.stringify(data).includes(key))return fail(fallback,502);
 if(serialized.length>450000)return fail('This response was too large. Try a narrower product name.',502);
 await db.batch([
  db.prepare('UPDATE search_runs SET response=?,cursor_id=?,next_token=? WHERE run_id=?').bind(serialized,pageId,token,run),
  db.prepare('UPDATE search_runs SET response=NULL,cursor_id=NULL,next_token=NULL,visitor=NULL WHERE requested<? AND (response IS NOT NULL OR visitor IS NOT NULL)').bind(now-3600000),
  db.prepare('DELETE FROM search_runs WHERE local_day<?').bind(month)
 ]);
 return json({...data,cached:false});
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  if(req.method==='GET'||req.method==='HEAD'){
   const asset=Object.hasOwn(assets,url.pathname)?assets[url.pathname]:null;
   if(!asset)return fail('Not found',404);
   const body=url.pathname==='/'&&env.SERPAPI_KEY&&env.DB?asset[1].replace('data-search="direct"','data-search="live"'):asset[1];
   return respond(req.method==='HEAD'?null:body,200,asset[0]);
  }
  if(req.method!=='POST'||!['/api/search','/api/google','/api/status'].includes(url.pathname))return fail('Not found',404);
  if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json')return fail('Invalid request.',403);
  if(url.pathname==='/api/status')return json({ready:!!(env.SERPAPI_KEY&&env.DB)});
  try{return await runSearch(req,env,url.pathname==='/api/google')}catch{return fail(fallback,503)}
 }
};
