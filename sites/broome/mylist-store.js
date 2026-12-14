(()=>{'use strict';
if(window.BRHMyList)return;
const PRIMARY_KEY='brh_mylist',LEGACY_FINDER_KEY='brh_help_finder_saved_v1',MIGRATION_KEY='brh_help_finder_migrated',EVENT_NAME='brh-mylist-updated';
function extractId(entry){const raw=typeof entry==='string'||typeof entry==='number'?entry:entry&&typeof entry==='object'?(entry.id??entry.listingId??entry.slug):null;return typeof raw==='string'||(typeof raw==='number'&&Number.isFinite(raw))?String(raw).trim()||null:null;}
function parseArray(raw){if(raw===null)return [];const a=JSON.parse(raw);if(!Array.isArray(a)||a.some(item=>!extractId(item)))throw Error('Invalid saved list');return a;}
const normalize=items=>Array.from(new Set(items.map(extractId).filter(Boolean)));
const DELETED_KEY='brh_deleted_ids_v1';
function filterDeletedIds(items){
  const deleted=new Set(normalize(parseArray(localStorage.getItem(DELETED_KEY))));
  return normalize(items).filter(id=>!deleted.has(id));
}
function migrate(){const primary=localStorage.getItem(PRIMARY_KEY),legacy=localStorage.getItem(LEGACY_FINDER_KEY);const migrationMarker=localStorage.getItem(MIGRATION_KEY);if(legacy===null){if(migrationMarker==='1'&&primary===null)throw Error('Missing migrated saved list');return;}if(migrationMarker!==null&&migrationMarker!=='1')throw Error('Invalid migration marker');if(migrationMarker==='1'){if(primary===null)throw Error('Missing migrated saved list');parseArray(primary);parseArray(legacy);try{localStorage.removeItem(LEGACY_FINDER_KEY);}catch{/* Migration marker and primary are committed; retry cleanup on next read. */}return;}const ids=filterDeletedIds([...parseArray(primary),...parseArray(legacy)]);localStorage.setItem(PRIMARY_KEY,JSON.stringify(ids));try{localStorage.setItem(MIGRATION_KEY,'1');}catch(e){try{if(primary===null)localStorage.removeItem(PRIMARY_KEY);else localStorage.setItem(PRIMARY_KEY,primary);}catch{/* Keep legacy data available if rollback is blocked. */}throw e;}try{localStorage.removeItem(LEGACY_FINDER_KEY);}catch{/* Migration marker and primary are committed; retry cleanup on next read. */}}
function getSavedIds(){migrate();return filterDeletedIds(parseArray(localStorage.getItem(PRIMARY_KEY)));}
function notify(ids){window.dispatchEvent(new CustomEvent(EVENT_NAME,{detail:{ids:[...ids]}}));}
function setSavedIds(items){
  if(!Array.isArray(items)||Array.from(items).some(item=>!extractId(item)))throw Error('Invalid saved list');
  migrate();
  const before=getSavedIds(),ids=normalize(items);
  const changed=JSON.stringify(before)!==JSON.stringify(ids);
  const prior=localStorage.getItem(PRIMARY_KEY),marker=localStorage.getItem(MIGRATION_KEY);
  const priorDeleted=localStorage.getItem(DELETED_KEY);
  const deleted=new Set(normalize(parseArray(priorDeleted)));
  const nextIds=new Set(ids);
  for(const id of before)if(!nextIds.has(id))deleted.add(id);
  for(const id of ids)deleted.delete(id);
  const nextDeleted=JSON.stringify([...deleted]);
  const updateDeleted=nextDeleted!==(priorDeleted??'[]');
  if(marker!==null&&marker!=='1')throw Error('Invalid migration marker');
  const written=[];
  function write(key,value,previous){
    localStorage.setItem(key,value);
    written.push([key,value,previous]);
  }
  try{
    if(marker!=='1')write(MIGRATION_KEY,'1',marker);
    if(updateDeleted)write(DELETED_KEY,nextDeleted,priorDeleted);
    const serialized=JSON.stringify(ids);
    if(prior!==serialized)write(PRIMARY_KEY,serialized,prior);
  }catch(error){
    for(const [key,value,previous] of written.reverse()){
      try{
        if(localStorage.getItem(key)!==value)continue;
        if(previous===null)localStorage.removeItem(key);
        else localStorage.setItem(key,previous);
      }catch{/* Only roll back writes that still match this operation. */}
    }
    throw error;
  }
  if(changed){try{notify(ids);}catch{/* Storage is already committed. */}}
  return ids;
}
let timer;function feedback(message){if(typeof document==='undefined'||!document.body)return;let el=document.getElementById('brh-mylist-status');if(!el){el=document.createElement('div');el.id='brh-mylist-status';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.setAttribute('aria-atomic','true');el.style.cssText='position:fixed;bottom:1rem;left:1rem;right:1rem;margin:auto;max-width:26rem;padding:.65rem 1rem;background:#172533;color:white;border-radius:.5rem;z-index:10000;pointer-events:none;text-align:center';document.body.append(el);}el.hidden=false;el.textContent=message;clearTimeout(timer);timer=setTimeout(()=>{el.textContent='';el.hidden=true;},3500);}
function isSaved(id){const target=extractId(id);return target!==null&&getSavedIds().includes(target);}
function change(id,mode){try{const target=extractId(id);if(!target)throw Error('Invalid ID');const ids=getSavedIds(),on=ids.includes(target),add=mode==='add'||(mode==='toggle'&&!on);setSavedIds(add?[...ids,target]:ids.filter(x=>x!==target));try{feedback(add?(on?'Already in My List.':'Saved to My List.'):'Removed from My List.');}catch{/* A status rendering failure must not report a committed save as failed. */}return true;}catch{try{feedback('My List could not be updated. Existing saved data was not intentionally changed.');}catch{}return false;}}
  const NON_ADDRESS_RE = /^(address\s+not\s+published|call\s+ahead|delivery|mobile|online|virtual|confidential|n\/a|none|tbd|unknown|various)/i;
  function buildSafeDirectionsUrl(record) {
    if (!record || typeof record !== 'object') return null;
    if (typeof record.address !== 'string') return null;
    if (/[\x00-\x1f\x7f-\x9f\u00ad\u061c\u200b-\u200e\u200f\u2060\ufeff\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(record.address)) return null;
    const addr = record.address.trim();
    if (!addr || /^(?:https?:\/\/|www\.|mailto:|tel:)/i.test(addr) || /\S+@\S+\.\S+/.test(addr) || /^(?:tel:\s*)?(?:\+?1[\s.\-]*)?(?:\(\d{3}\)|\d{3})[\s.\-]*\d{3}[\s.\-]*\d{4}(?:\s*(?:ext\.?|x|#)\s*\d+)?$/i.test(addr) || /^\d+(?:[\s-]\d+)*$/.test(addr) || addr.length < 5 || NON_ADDRESS_RE.test(addr) || /\b(?:confidential|undisclosed|withheld|mailing[\s_\u2010-\u2015\u2212-]+(?:address|only)|(?:address|location)[\s_\u2010-\u2015\u2212-]+(?:not[\s_\u2010-\u2015\u2212-]+physical|for[\s_\u2010-\u2015\u2212-]+mailing[\s_\u2010-\u2015\u2212-]+only)|no[\s_\u2010-\u2015\u2212-]+(?:physical[\s_\u2010-\u2015\u2212-]+(?:address|location)|public[\s_\u2010-\u2015\u2212-]+(?:address|location))|remote[\s_\u2010-\u2015\u2212-]+(?:only|services[\s_\u2010-\u2015\u2212-]+only)|restricted[\s_\u2010-\u2015\u2212-]+(?:address|location)|(?:address|location)[\s_\u2010-\u2015\u2212-]+restricted|private[\s_\u2010-\u2015\u2212-]+(?:address|location|residence)|(?:address|location|residence)[\s_\u2010-\u2015\u2212-]+(?:is[\s_\u2010-\u2015\u2212-]+)?private|not[\s_\u2010-\u2015\u2212-]+(?:published|disclosed|available|public)|call[\s_\u2010-\u2015\u2212-]+(?:ahead|for[\s_\u2010-\u2015\u2212-]+(?:address|location))|p\.?[\s_\u2010-\u2015\u2212-]*o\.?[\s_\u2010-\u2015\u2212-]*box|post[\s_\u2010-\u2015-]+office[\s_\u2010-\u2015-]+box)\b/i.test(addr)) return null;
    if (!/\d/.test(addr) && !/\b(st|street|ave|avenue|rd|road|blvd|dr|drive|ln|lane|way|hwy|route|rt|pkwy|pl|ct)\b/i.test(addr)) {
      return null;
    }
    if (typeof record.town === 'string' && /[\x00-\x1f\x7f-\x9f\u00ad\u061c\u200b-\u200e\u200f\u2060\ufeff\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(record.town)) return null;
    const town = typeof record.town === 'string' ? record.town.trim() : '';
    if (town && (/^(?:\+?1[\s.\-]*)?(?:\(\d{3}\)|\d{3})[\s.\-]*\d{3}[\s.\-]*\d{4}(?:\s*(?:ext\.?|x|#)\s*\d+)?$/i.test(town) || /^(?:https?:\/\/|www\.|mailto:|tel:)/i.test(town) || /\S+@\S+\.\S+/.test(town) || NON_ADDRESS_RE.test(town) || /\b(?:confidential|undisclosed|withheld|mailing[\s_\u2010-\u2015\u2212-]+(?:address|only)|(?:address|location)[\s_\u2010-\u2015\u2212-]+(?:not[\s_\u2010-\u2015\u2212-]+physical|for[\s_\u2010-\u2015\u2212-]+mailing[\s_\u2010-\u2015\u2212-]+only)|no[\s_\u2010-\u2015\u2212-]+(?:physical[\s_\u2010-\u2015\u2212-]+(?:address|location)|public[\s_\u2010-\u2015\u2212-]+(?:address|location))|remote[\s_\u2010-\u2015\u2212-]+(?:only|services[\s_\u2010-\u2015\u2212-]+only)|restricted[\s_\u2010-\u2015\u2212-]+(?:address|location)|(?:address|location)[\s_\u2010-\u2015\u2212-]+restricted|private[\s_\u2010-\u2015\u2212-]+(?:address|location|residence)|(?:address|location|residence)[\s_\u2010-\u2015\u2212-]+(?:is[\s_\u2010-\u2015\u2212-]+)?private|not[\s_\u2010-\u2015\u2212-]+(?:published|disclosed|available|public)|call[\s_\u2010-\u2015\u2212-]+(?:ahead|for[\s_\u2010-\u2015\u2212-]+(?:address|location))|p\.?[\s_\u2010-\u2015\u2212-]*o\.?[\s_\u2010-\u2015\u2212-]*box|post[\s_\u2010-\u2015-]+office[\s_\u2010-\u2015-]+box)\b/i.test(town))) return null;
    const query = [addr, town, 'NY'].filter(Boolean).join(', ');
    if (/[\x00-\x1f\x7f-\x9f\u00ad\u061c\u200b-\u200e\u200f\u2060\ufeff\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(query)) return null;
    try { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query); }
    catch (error) { if (error instanceof URIError) return null; throw error; }
  }


window.BRHMyList={buildSafeDirectionsUrl,filterDeletedIds,getSavedIds,setSavedIds,isSaved,add:id=>change(id,'add'),remove:id=>change(id,'remove'),toggle:id=>change(id,'toggle'),feedback};window.saveToMyList=window.BRHMyList.add;
if(typeof window.addEventListener==='function')window.addEventListener('storage',event=>{if(event.key!==PRIMARY_KEY&&event.key!==LEGACY_FINDER_KEY&&event.key!==MIGRATION_KEY&&event.key!==DELETED_KEY&&event.key!==null)return;try{if(event.storageArea!==localStorage)return;const raw=localStorage.getItem(PRIMARY_KEY),marker=localStorage.getItem(MIGRATION_KEY),legacy=localStorage.getItem(LEGACY_FINDER_KEY);if(marker!==null&&marker!=='1'&&(legacy!==null||raw===null||event.key!==PRIMARY_KEY))return;if(raw===null&&marker==='1')return;const ids=parseArray(raw);if(legacy!==null){const legacyIds=parseArray(legacy);if(marker===null)ids.push(...legacyIds);}notify(filterDeletedIds(ids));}catch{/* Invalid or unavailable storage must not replace a valid view. */}});
})();
