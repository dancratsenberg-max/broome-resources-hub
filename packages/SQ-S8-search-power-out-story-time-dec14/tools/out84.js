const O84=__CFG__;
function brhOut84(q){const t=' '+String(q||'').toLowerCase().replace(/[’']/g,"'")+' ';
if(/\b(?:kill|suicid\w*|die|hurt|scared|scaring|abus\w*)\b/.test(t))return null;
if(/\b(?:power|electric\w*|lights?)\s+(?:is |are |has been |have been |went |been |keeps going |going )?(?:out|off|down)\b|\b(?:power|electric\w*)\s+outages?\b|\boutages?\b|\bno (?:power|electricity|electric|lights)\b|\b(?:power|electric) lines? (?:are |is )?down\b|\bdown(?:ed)? (?:power )?lines?\b|\bblackout\b/.test(t)&&!/\b(?:shut ?off|cut ?off|disconnect\w*|bill|pay)\b/.test(t)){
  const life=/\b(?:oxygen|concentrator|ventilator|cpap|bipap|life support|medical equipment|medical device|dialysis|nebulizer|power wheelchair|wheelchair|insulin|fridge for (?:my )?medicine)\b/.test(t);
  const pins=life?O84.life.concat(O84.out.filter(function(x){return O84.life.indexOf(x)<0})):O84.out;
  return {q:'power outage',pins:pins,rt:/\b(?:nyseg|national grid|niagara mohawk|electric\s*(?:&|and)\s*gas|outage|emergency (?:services|management)|office of emergency|ready (?:broome|tioga|jefferson)|warming|red cross|2-?1-?1)\b/i,x:/\b(?:power sports|power equipment|power washing|fitness|mma|professional services|ems education|campus|personal emergency)\b/i}}
if(/\b(?:story ?times?|story ?hours?|toddler time|baby time|lapsit|read(?:ing)? to (?:my )?(?:kids?|toddler|baby))\b/.test(t))
  return {q:'library',pins:O84.story,rt:/\b(?:librar(?:y|ies)|story ?times?|storytime)\b/i,x:/\b(?:pantry|pantries|blessing box|quiet cup|caf[eé]|technology classes|tech help|law library|school library|high school|university|college|seed library|tool library)\b/i};
return null}
