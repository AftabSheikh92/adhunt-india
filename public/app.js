// A date-only field from Meta has no timestamp. Never shift it to another day.
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
export function indiaDay(when=Date.now()){
  const f=Object.fromEntries(dayFormat.formatToParts(new Date(when)).map(({type,value})=>[type,value]));
  return f.year+'-'+f.month+'-'+f.day;
}
export function productName(input){
  return input.trim().replace(/\s+/g,' ').replace(/\b(?:back[ -]?pack|bag[ -]?pack)(s?)\b/gi,'backpack$1');
}
function words(s){
  return productName(s.toLowerCase().normalize('NFKC')).match(/[\p{L}\p{M}\p{N}]+/gu)||[];
}
export function mentions(a,q){
  const terms=new Set(words([a.title,a.body].join(' ')));
  return words(q).every(word=>terms.has(word)||terms.has(word+'s')||(word.endsWith('s')&&terms.has(word.slice(0,-1))));
}
export function filtered(ads,{platform,order,todayOnly,match,q,day,unique}){
  let rows=ads.filter(a=>(!platform||a.platforms.includes(platform))&&(!todayOnly||a.started?.slice(0,10)===day)&&(!match||mentions(a,q)));
  if(order==='date')rows.sort((a,b)=>(b.started||'').localeCompare(a.started||''));
  if(order==='seller')rows.sort((a,b)=>a.seller.localeCompare(b.seller));
  const sellers=new Set(rows.map(a=>a.pageId||a.seller)).size;
  if(unique){
    const seen=new Set();
    rows=rows.filter(a=>{
      const seller=a.pageId||a.seller;
      if(seen.has(seller))return false;
      seen.add(seller);return true;
    })
  }
  return {rows,sellers};
}

export function rankGoogle(items,q){
  const terms=words(q);
  const model=terms.find(t=>/\d{4,}/.test(t))||'';
  const requestedParts=/\b(?:spares?|parts?|replacement|shell|charger|motor|gearbox|battery|tires?|tyres?)\b/i.test(q);
  const brand=terms.find(t=>/^[a-z]{2,}$/i.test(t)&&!['buy','the','best','new','car','india','price','for','want','to','in','please','search','show','me','get','looking','find','online','rc','cheap'].includes(t));
  return items.map(item=>{
    const tokens=words(item.title);
    const accessory=!requestedParts&&/\b(?:spare parts?|replacement|body shell|gearbox|shock absorbers?|drive shaft|spare tires?|spare tyres?|accessories)\b/i.test(item.title);
    const codeAt=tokens.indexOf(model);
    const matchNumber=codeAt>=0 && !(tokens[codeAt+1]==='dc' && !terms.includes('dc'));
    const exact=(!model||matchNumber)&&(!brand||tokens.includes(brand))&&!accessory;
    const retail=!!item.price && item.stock!=='out' && !accessory;
    const coverage=terms.filter(t=>tokens.includes(t)||tokens.includes(t+'s')).length/Math.max(terms.length,1);
    const strong=model?exact:coverage>=0.75&&!accessory;
    const group=strong&&retail&&item.stock==='in'?0:strong&&retail?1:strong&&item.stock!=='out'?2:item.stock==='out'?4:3;
    return {...item,group,coverage,matchLabel:accessory?'Accessory':model?(exact?'Model '+model:'Check model'):'',rankQuery:q};
  }).sort((a,b)=>a.group-b.group || (a.group===0?a.price-b.price:0) || b.coverage-a.coverage || a.position-b.position);
}

const exampleQuery='MJX Hyper Go 10210 RC car';
// Selected fields from the 26 December India search. This is a timestamped
// example and is never merged into live API results.
const snapshotTime=Date.parse('2026-12-26T06:00:39Z');
const exampleOffers=[
  [1,'Bharat Hobby','MJX Hyper Go 10210 1/10 Brushless RC Truck','https://www.bharathobby.com/product-page/mjx-hyper-go-10210-1-10-brushless-rc-truck-grey-80kmph-india',33400,'out','','qDLAHJ6fBvbVyD1DIkf0Bg8Tgj3aBDPYJ9GZWx_0s2Y'],
  [2,'Daddy Drones','MJX Hyper Go 10210 RC Monster Truck','https://www.daddydrones.in/mjx-hyper-go-10210-1-10-brushless-4wd-rc-monster-truck',39990,'in','Free delivery','qDLAHJ6fBvbVyD1DIkf0BnobTgvjDARVF2rqbxq_dCg'],
  [3,'Ozzy Toys','MJX Hyper Go 10210 1/10 Brushless RC Truck','https://ozzytoys.com/products/mjx-hyper-go-10210-1-10-brushless-rc-truck-80km-h-4wd-monster-india',31000,'in','Free delivery','qDLAHJ6fBvbVyD1DIkf0Bt6slcptNmL8I84_nbru49E'],
  [5,'God of Toys','MJX Hyper Go 10210DC 1:10 Brushless Monster Truck','https://godoftoys.in/shop/mjx-hyper-go-10210dc-1-10-brushless-4wd-rc-monster-truck-80-km-h.html',32900,'in','Free delivery'],
  [6,'YouCliQ','MJX Hyper Go 10210 1/10 Brushless RC Truck','https://youcliq.com/product/mjx-hyper-go-10210-1-10-brushless-rc-truck/',32990,'in','₹500 delivery']
].map(([position,seller,title,link,price,stock,delivery,file])=>({kind:'google',id:'google:'+link,position,seller,title,link,price,stock,delivery,checked:snapshotTime,host:new URL(link).hostname.replace(/^www\./,''),src:file?'https://serpapi.com/searches/6b2f58075423e1b61c3ffdf3/images/'+file+'.jpg':'',example:true}));

if(typeof document!=='undefined') startSite();
function startSite(){
const $=id=>document.getElementById(id);
const liveMode=document.documentElement.dataset.search==='live';
$('liveHelp').hidden=!liveMode;
$('directHelp').hidden=liveMode;
if(liveMode)$('tagline').textContent='Compare Google listings and active Facebook and Instagram ads in India.';
const el=(tag,cls='',txt='')=>{const a=document.createElement(tag);a.className=cls;a.textContent=txt;return a};
const icon=name=>{const a=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS(a.namespaceURI,'use');a.setAttribute('class','ic');a.setAttribute('aria-hidden','true');u.setAttribute('href','#'+name);a.append(u);return a};
const button=(text,cls,fn)=>{const b=el('button',cls,text);b.onclick=fn;return b};
const ext=(url,label)=>{const a=el('a','',label);a.href=/^https?:\/\//i.test(url)?url:'#';a.target='_blank';a.rel='noopener noreferrer';return a};
const adLink=a=>'https://www.facebook.com/ads/library/?id='+encodeURIComponent(a.id);
let saved=[],viewSaved=false,direct=null,ads=[],next='',searched='',busy=false;
let day='',timed=true,todayOnly=false,stopping=false,firstCheck=0,cacheHit=false,pageCount=0,seenTokens=new Set();
const ist=when=>new Date(when).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST';
const dayChanged=()=>!!searched&&day!==indiaDay();
const plural=(n,noun)=>n+' '+noun+(n===1?'':'s');
try{saved=JSON.parse(localStorage.getItem('adhunt.saved')||'[]');if(!Array.isArray(saved))saved=[]}catch{}
const has=a=>saved.some(b=>b.id===a.id);
const pretty=d=>/^\d{4}-\d\d-\d\d/.test(d)?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
function save(a){
  saved=has(a)?saved.filter(b=>b.id!==a.id):[a,...saved];
  try{localStorage.setItem('adhunt.saved',JSON.stringify(saved))}catch{$('message').textContent='Saved for this tab only. Browser storage is full or disabled.'}
  render();
}
function art(a,detail=false){
  if(detail&&a.video){
    const v=el('video');v.src=a.video;v.poster=a.src||'';v.controls=true;v.playsInline=true;v.preload='none';return v
  }
  const p=detail?el('div','picture'):button('','picture',()=>show(a));
  if(!detail)p.setAttribute('aria-label','View ad from '+a.seller);
  if(a.sample!=null)p.classList.add('demo','d'+a.sample);
  else if(a.src){
    const img=el('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
    img.onerror=()=>{p.textContent='Preview unavailable'};img.src=a.src;p.append(img)
  }else p.textContent=a.video?'View video':'View ad details';
  return p;
}
function show(a){
  const info=$('info'),title=el('h2','',a.title);title.id='detailtitle';
  const links=el('div','actions');
  links.append(ext(adLink(a),'Open on Meta'));if(a.link)links.append(ext(a.link,'Visit seller'));
  info.replaceChildren(art(a,true),title,el('p','fine',a.seller+' · '+a.platforms.map(p=>p==='facebook'?'Facebook':'Instagram').join(' & ')),el('p','description',a.body===a.title?'':a.body),links);
  if(a.sample!=null)info.append(el('p','fine','Sample based on an earlier search. The image is illustrative.'));
  $('detail').showModal()
}
function card(a){
  const card=el('article'),visual=el('div','visual'),badges=el('div','badges');
  for(const p of a.platforms){const label=p==='facebook'?'Facebook':'Instagram',s=icon(p==='facebook'?'fb':'ig');s.classList.add(p);s.setAttribute('role','img');s.removeAttribute('aria-hidden');s.setAttribute('aria-label',label);badges.append(s)}
  const saveBtn=button('','save',()=>save(a));saveBtn.append(icon('mark'));
  saveBtn.setAttribute('aria-label',(has(a)?'Unsave ':'Save ')+a.seller);saveBtn.setAttribute('aria-pressed',has(a));
  visual.append(art(a),badges,saveBtn);
  const copy=el('div','copy'),meta=el('div','meta');meta.append(icon('shop'),a.seller);
  const actions=el('div','actions');actions.append(button('View ad','',()=>show(a)));
  actions.append(a.link?ext(a.link,a.link.includes('instagram.com/')?'Instagram':'Visit seller'):ext(adLink(a),'Open Meta'));
  copy.append(meta,button(a.title,'name',()=>show(a)),el('div','date',(a.sample!=null&&viewSaved?'Sample · ':'')+(pretty(a.started)?'Started '+pretty(a.started):'Start date unavailable')),actions);
  if(!viewSaved&&searched&&a.started?.slice(0,10)===indiaDay()){
    const label=copy.querySelector('.date');label.classList.add('new');label.textContent='Started today';
  }
  card.append(visual,copy);return card
}
let googlePage={items:exampleOffers,checked:snapshotTime,query:exampleQuery+' buy India',example:true};
let googleTerm=exampleQuery,showAll=false,showMeta=false,googleEnabled=true,sourceErrors=[];
const inr=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
function offer(row,featured=false){
  const box=el('article','offer'+(featured?' pick':''));
  const photo=el('div','thumb');photo.append(icon('shop'));
  if(row.src&&googleEnabled){
    const img=el('img');img.src=row.src;img.loading='lazy';img.alt='';img.referrerPolicy='no-referrer';
    img.onerror=()=>img.remove();photo.append(img)
  }
  const info=el('div','listing'),meta=el('div','merchant');
  meta.append(el('strong','',row.seller));
  if(featured)meta.append(el('span','best','Top match'));
  if(row.matchLabel)meta.append(el('span','variant',row.matchLabel));
  const title=ext(row.link,row.title);title.className='offerTitle';
  info.append(meta,title);
  const small=el('div','facts');
  if(row.stock)small.append(el('span',row.stock==='in'?'available':'unavailable',row.example?(row.stock==='in'?'In stock at time of search':'Sold out at time of search'):(row.stock==='in'?'In stock':'Out of stock')));
  if(row.delivery)small.append(el('span','',row.delivery));
  if(viewSaved)small.append(el('span','',pretty(indiaDay(row.checked))));
  if(!small.childNodes.length)small.append(el('span','',row.host));
  info.append(small);
  if(row.body&&!row.price)info.append(el('p','summary',row.body));
  const end=el('div','amount');
  if(row.price)end.append(el('strong','',inr(row.price)));
  end.append(ext(row.link,row.price?'View offer':'View result'));
  const bookmark=button('','save',()=>save(row));bookmark.append(icon('mark'));
  bookmark.setAttribute('aria-label',(has(row)?'Unsave ':'Save ')+row.seller+' result');
  bookmark.setAttribute('aria-pressed',has(row));
  box.append(photo,info,end,bookmark);return box;
}
function renderWeb(){
  const bookmarks=saved.filter(a=>a.kind==='google');
  $('web').hidden=viewSaved?!bookmarks.length:!googlePage;
  $('social').hidden=viewSaved?!saved.some(a=>a.kind!=='google')&&bookmarks.length>0:!showMeta;
  $('sourceErrors').textContent=viewSaved?'':sourceErrors.join(' ');
  $('direct').hidden=viewSaved||!direct;
  if(!viewSaved&&direct){
    const {q,web,social}=direct;
    $('directTitle').textContent='Search for “'+q+'”';
    $('resetExample').hidden=liveMode;
    $('openWeb').hidden=!web;
    $('openSocial').hidden=!social;
    $('openWeb').href='https://www.google.co.in/search?gl=in&hl=en&q='+encodeURIComponent([q,!/\b(buy|shop|price|order)\b/i.test(q)&&'buy',!/\bindia\b/i.test(q)&&'India'].filter(Boolean).join(' '));
    $('openSocial').href='https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=IN&media_type=all&search_type=keyword_unordered&q='+encodeURIComponent(q);
  }
  if($('web').hidden)return;
  const rows=viewSaved?bookmarks:rankGoogle(googlePage.items,googleTerm);
  const sample=!viewSaved&&googlePage.example;
  $('webtitle').textContent=viewSaved?'Saved Google results':sample?'Example comparison':'Google India';
  $('webcount').textContent=rows.length;
  $('webnote').textContent=viewSaved?'Saved prices can change. Check availability at the store.':
    (sample?'Google India · ':googlePage.cached?'Cached ':'Checked ')+pretty(indiaDay(googlePage.checked))+', '+ist(googlePage.checked)+' · '+googleTerm;
  $('googleLink').hidden=viewSaved;
  if(!viewSaved)$('googleLink').href='https://www.google.co.in/search?gl=in&hl=en&q='+encodeURIComponent(googlePage.query);
  $('expand').hidden=viewSaved||rows.length<=3;
  $('expand').textContent=showAll?'Show fewer results':'Show all '+rows.length+' Google results';
  $('webresults').replaceChildren(...(viewSaved||showAll?rows:rows.slice(0,3)).map((row,i)=>offer(row,!viewSaved&&i===0&&row.group===0)));
  if(!rows.length)$('webresults').append(el('p','empty','Google returned no web results for this query. Try fewer words or a model number.'));
  $('rankNote').hidden=viewSaved||!rows.length;
  $('rankNote').textContent=(rows[0]?.group===0?'Top match prioritises product name, model number, stock and listed INR price. ':'')+'Google prices and stock can change. Check delivery and included accessories at the store.';
  $('sampleMeta').hidden=!sample;
}
$('expand').onclick=()=>{showAll=!showAll;renderWeb()};


function render(){
  renderWeb();
  const live=showMeta&&!viewSaved&&!!searched;
  const stale=dayChanged();
  const {rows,sellers:count}=filtered(viewSaved?saved.filter(a=>a.kind!=="google"):ads,{
    platform:$('platform').value,order:$('sortmode').value,todayOnly:live&&todayOnly,day:indiaDay(),
    match:live&&$('match').checked,q:searched,unique:live&&$('unique').checked
  });
  $('liveControls').hidden=!live;
  $('started').setAttribute('aria-pressed',String(todayOnly));
  $('active').setAttribute('aria-pressed',String(!todayOnly));
  $('active').textContent=stale?'Previous results':'Running today';
  $('started').disabled=stale;
  $('refresh').hidden=!timed;
  $('pager').hidden=!live||!next||stale;
  $('coverage').replaceChildren();
  if(live){
    const status=timed?'Active at last check. ':'Active at last check. Sorted within loaded pages. ';
    const scope=stale?'The day changed in India. Search again for today. ':status+(next?'More results available. ':'No further page returned. ');
    $('coverage').append(scope,ext('https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=IN&media_type=all&search_type=keyword_unordered&q='+encodeURIComponent(searched),'Check Meta Ad Library'));
  }
  $('hero').hidden=viewSaved;
  $('saved').classList.toggle('selected',viewSaved);$('discover').classList.toggle('selected',!viewSaved);
  $('count').textContent=saved.length||'';$('total').textContent=rows.length;
  $('title').textContent=viewSaved?'Saved social ads':stale?'Previous ads':todayOnly?'Started today':'Facebook & Instagram';
  $('note').textContent=viewSaved?'Stored in this browser. Prices and availability can change.':live?
    '“'+searched+'” · '+plural(count,'advertiser')+' · '+ads.length+' ads loaded over '+plural(pageCount,'page')+' · '+(cacheHit?'Cached':'Checked')+' '+pretty(day)+', '+ist(firstCheck)
    :'';
  $('results').replaceChildren(...rows.map(card));
  if(!rows.length)$('results').append(el('p','empty',viewSaved&&!saved.length?'Use the bookmark on a Google result or social ad to save it here.':$('platform').value?'No matches on this platform. Try All platforms.':live&&todayOnly?'No ads with today’s start date in these results. Try Running today or load more pages.':live&&$('match').checked?'No text matches in the loaded ads. Try clearing the word filter.':'No matching ads on these pages. Try another keyword.'));
}
async function api(route,input={}){
  let r,data;
  try{
    r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(38000)});
    data=await r.json();
  }catch{throw Error('Check your connection and try again.')}
  if(!r.ok)throw Error(data.error||'Search unavailable. Try again later.');
  return data;
}
$('about').onclick=()=>$('settings').showModal();
$('detail').onclose=()=>{$('info').replaceChildren()};
document.querySelectorAll('dialog').forEach(d=>{d.querySelector('.close').onclick=()=>d.close();d.onclick=e=>{if(e.target===d&&e.clientX!==0){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}});
function changeTab(savedTab){viewSaved=savedTab;$('platform').value='';$('sortmode').value='date';$('message').textContent='';render()}
$('saved').onclick=()=>changeTab(true);$('discover').onclick=()=>changeTab(false);
$('match').onchange=$('unique').onchange=$('platform').onchange=$('sortmode').onchange=render;
function dateMode(started){
  todayOnly=started;render();
}
$('started').onclick=()=>dateMode(true);
$('active').onclick=()=>dateMode(false);
async function search(more=false,limit=1,refresh=false){
  if(busy)return;
  const q=more||refresh?searched:productName($('query').value);
  if(!q){$('query').focus();return}
  const mode=more||refresh?'meta':$('source').value;
  if(!liveMode){
    $('message').textContent='';sourceErrors=[];googlePage=null;showMeta=false;
    direct={q,web:mode!=='meta',social:mode!=='google'};
    render();$('direct').focus({preventScroll:true});$('direct').scrollIntoView({block:'nearest'});return;
  }
  if(more&&(!next||dayChanged())){render();return}
  if(!more&&!refresh){direct=null;googlePage=null;showMeta=false;sourceErrors=[];render()}
  busy=true;stopping=false;
  const controls=document.querySelectorAll('#searchform button,#source,#query,.quick button,#more,#refresh,nav button');
  controls.forEach(b=>b.disabled=true);
  $('stop').hidden=limit===1;
  let done=0,loaded=false;
  if(!more&&!refresh)sourceErrors=[];
  try{
    if(mode!=='meta'){
      $('message').textContent='Searching Google India for '+q+'…';
      try{
        const data=await api('google',{q});
        googlePage=data;googleTerm=q;showAll=false;showMeta=false;loaded=true;
        render();
      }catch(e){direct={q,web:true,social:false};sourceErrors.push('Google — '+e.message)}
    }
    if(mode!=='google'){
      for(let i=0;i<limit;i++){
        const append=more||i>0,token=append?next:'';
        if(append&&(!token||dayChanged()||seenTokens.has(token)))break;
        $('message').textContent=limit===1?'Checking Facebook and Instagram in India…':'Loading additional page '+(i+1)+' of '+limit+'…';
        const data=await api('search',{q,next:token,day:append?day:'',refresh});
        
        const resultDay=data.day||indiaDay(data.checked);
        if(append&&resultDay!==day)throw Error('Results belong to different days. Search again.');
        if(!append){
          firstCheck=data.checked;cacheHit=data.cached;day=resultDay;seenTokens=new Set();pageCount=0;
          if(!refresh){
            if(!loaded)googlePage=null;
            $('platform').value='';$('sortmode').value='date';todayOnly=false;$('match').checked=false;$('unique').checked=false;
          }
        }
        const byId=new Map((append?ads:[]).map(a=>[a.id,a]));
        for(const a of data.ads)byId.set(a.id,a);
        seenTokens.add(token);
        ads=[...byId.values()];next=seenTokens.has(data.next)?'':data.next;searched=q;pageCount++;done++;showMeta=true;loaded=true;
        render();
        if(stopping||!next||data.remaining===0||dayChanged())break;
      }
    }
    $('message').textContent=limit>1?plural(done,'additional page')+' loaded.':'';
  }catch(e){
    if(more||refresh){$('message').textContent=e.message+' Previous results are still visible.'}
    else{
      if(sourceErrors.length&&sourceErrors[0]==='Google — '+e.message)sourceErrors=[e.message];
      else sourceErrors.push('Facebook and Instagram — '+e.message);
      direct={q,web:!!direct?.web,social:true};$('message').textContent=''
    }
  }finally{
    if(!loaded&&!more&&!refresh)$('message').textContent='';
    controls.forEach(b=>b.disabled=false);busy=false;$('stop').hidden=true;render()
  }
}
$('searchform').onsubmit=e=>{e.preventDefault();search()};
$('more').onclick=()=>search(true);
$('refresh').onclick=()=>search(false,1,true);

$('stop').onclick=()=>{stopping=true;$('stop').hidden=true};
setInterval(()=>{if(!viewSaved&&dayChanged()&&!$('started').disabled){todayOnly=false;render()}},30000);
document.querySelectorAll('.quick button').forEach(b=>b.onclick=()=>{$('query').value=b.textContent;$('query').focus()});
render();
$('resetExample').onclick=()=>{
  direct=null;googlePage={items:exampleOffers,checked:snapshotTime,query:exampleQuery+' buy India',example:true};
  googleTerm=exampleQuery;showAll=false;$('query').value='';render();$('query').focus();
};
}
