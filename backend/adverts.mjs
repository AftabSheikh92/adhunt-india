// A date-only field from Meta has no timestamp. Never shift it to another day.
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
export function indiaDay(when=Date.now()){
  const f=Object.fromEntries(dayFormat.formatToParts(new Date(when)).map(({type,value})=>[type,value]));
  return f.year+'-'+f.month+'-'+f.day;
}
export function productName(input){
  return input.trim().replace(/\s+/g,' ').replace(/\b(?:back[ -]?pack|bag[ -]?pack)(s?)\b/gi,'backpack$1');
}
const text = s => typeof s==='string' ? s.slice(0,5000).trim() : '';
function link(s) {
  try {
    const u = new URL(s);
    if (['https:','http:'].includes(u.protocol) && !u.username && !u.password) return u.href;
  } catch {}
  return '';
}
const media = src => {
  const url = link(src);
  return url && /^https:\/\/[^/]+\.(fbcdn\.net|cdninstagram\.com)\//i.test(url) ? url : '';
};
export function normalize(data){
  const ads=new Map();
  for(const a of data.ads||[]){
    const id=String(a.ad_archive_id);
    const platforms=['facebook','instagram'].filter(p=>a.publisher_platforms?.includes(p));
    if(!platforms.length || a.is_active!==true || !/^\d+$/.test(id) || ads.has(id)) continue;
    const c=a.cards?.[0]||{}, v=a.videos?.[0]||{}, i=a.images?.[0]||{};
    const src=[i.original_image,i.resized_image,v.video_preview_image,c.original_image,c.resized_image,c.video_preview_image].map(media).find(Boolean)||'';
    const video=[v.video_hd,v.video_sd,c.video_hd,c.video_sd].map(media).find(Boolean)||'';
    const clean = s=>text(s).replace(/\{\{[^}]*\}\}/g,'').trim();
    const seller=text(a.page_name)||'Advertiser';
    ads.set(id,{id,platforms,seller,pageId:String(a.page_id||seller),started:text(a.start_date),src,video,
      title:clean(a.title)||clean(c.title)||clean(a.body).split('\n')[0].slice(0,105)||seller,
      body:clean(a.body)||clean(c.body),link:link(a.link)||link(c.link)});
  }
  return {ads:[...ads.values()],next:text(data.serpapi_pagination?.next_page_token),checked:Date.now()};
}
