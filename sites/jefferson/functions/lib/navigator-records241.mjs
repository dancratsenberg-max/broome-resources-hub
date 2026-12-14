// Server-only resource lookup. Never accept resource bodies from the caller.
export async function loadTrustedRecords({assets,requestUrl,ids}) {
  if(!Array.isArray(ids) || ids.length>10 || Array.from(ids).some(id=>typeof id!=='string'||!id.trim()||id.length>128)) return null;
  if(!ids.length)return [];
  if(!assets || typeof assets.fetch!=='function')return null;
  let timer;const controller=new AbortController();
  try {
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(new Error('Resource lookup timeout'));controller.abort();},4000);});
    const url=new URL('/phase20-search-index.json',requestUrl);
    const response=await Promise.race([assets.fetch(new Request(url,{method:'GET',signal:controller.signal})),deadline]);
    if(!response.ok)return null;
    const records=await Promise.race([response.json(),deadline]);
    if(!Array.isArray(records))return null;
    const wanted=new Set(ids), found=new Map(), ambiguous=new Set();
    for(const r of records){
      if(!r || !wanted.has(r.id))continue;
      if(typeof r.title!=='string' || !r.title.trim() || typeof r.shelf!=='string' || typeof r.text!=='string'){ambiguous.add(r.id);continue;}
      const safe={id:r.id,title:r.title,shelf:r.shelf,text:r.text};
      if(found.has(r.id) && JSON.stringify(found.get(r.id))!==JSON.stringify(safe))ambiguous.add(r.id);
      else found.set(r.id,safe);
    }
    return [...wanted].filter(id=>found.has(id)&&!ambiguous.has(id)).map(id=>found.get(id));
  } catch { return null; } finally { clearTimeout(timer); }
}
