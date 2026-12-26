// Use the India-localized organic results, not paid placement or unsourced prices.
const string = value=>typeof value==='string'?value.trim().slice(0,1500):'';
function pageUrl(value) {
  try {
    const url=new URL(value);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return '';
    for(const key of [...url.searchParams.keys()]){
      if(/^(utm_|srsltid$|gclid$|fbclid$)/i.test(key))url.searchParams.delete(key);
      if(/^(api_key|access_token|auth_token)$/i.test(key))return '';
    }
    url.hash='';
    return url.href;
  }catch{return ''}
}
function thumb(value){
  const url=pageUrl(value);
  return /^https:\/\/(?:serpapi\.com\/(?:searches\/[^/]+\/images|images)\/|[a-z0-9.-]+\.gstatic\.com\/)/i.test(url)?url:'';
}
export function googleParams(q){
  const extra=[!(/\b(buy|shop|price|order)\b/i.test(q))&&'buy',!/\bindia\b/i.test(q)&&'India'].filter(Boolean);
  return {engine:'google',google_domain:'google.co.in',location:'India',gl:'in',hl:'en',no_cache:'true',q:[q,...extra].join(' ')};
}

function pricing(row){
  const sections=[row.rich_snippet?.top,row.rich_snippet?.bottom,row].filter(Boolean);
  let price=null,stock='',delivery='';
  for(const section of sections){
    const d=section.detected_extensions||{};
    const ext=(Array.isArray(section.extensions)?section.extensions:[]).map(string);
    if(price===null&&/^(?:₹|INR|Rs\.?)$/i.test(d.currency)&&Number.isFinite(d.price)&&d.price>0)price=d.price;
    if(price===null){
      const amounts=ext.filter(x=>/^(?:₹|INR|Rs\.?)\s*[\d,]+(?:\.\d+)?$/i.test(x));
      if(amounts.length===1)price=Number(amounts[0].replace(/[^\d.]/g,''))||null;
    }
    if(ext.some(x=>/^(out of stock|sold out|unavailable)$/i.test(x)))stock='out';
    if(!stock&&ext.some(x=>/^in stock$/i.test(x)))stock='in';
    delivery ||= ext.find(x=>/^(?:free|₹[0-9,.]+) (?:delivery|shipping)$/i.test(x))||'';
  }
  return {price,stock,delivery};
}

export function googleResults(data,q){
  const seen=new Set(),items=[];
  for(const row of data.organic_results||[]){
    const url=pageUrl(row.link),title=string(row.title);
    if(!url||!title||seen.has(url))continue;
    const host=new URL(url).hostname.replace(/^www\./,'');
    if(/(^|\.)(google\.(co\.in|com)|serpapi\.com)$/i.test(host))continue;
    seen.add(url);
    items.push({id:'google:'+url,kind:'google',title,link:url,seller:string(row.source)||host,host,
      body:string(row.snippet),src:thumb(row.thumbnail),position:Number(row.position)||items.length+1,
      ...pricing(row),checked:Date.now()});
  }
  return {items,checked:Date.now(),query:googleParams(q).q};
}
