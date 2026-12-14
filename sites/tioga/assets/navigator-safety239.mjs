export function safety(query){
 if(typeof query!=='string')return false;
 const text=query.normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ');
 return /\b(suicid\w*|kill myself|end my life|self[- ]harm|overdos\w*|cannot breathe|can't breathe|can not breathe|not breathing|choking|chest pain|immediate danger|domestic violence|abuse|911|988|want to die|crisis help|hurt myself|take my own life|unconscious|severe bleeding)\b/i.test(text);
}
