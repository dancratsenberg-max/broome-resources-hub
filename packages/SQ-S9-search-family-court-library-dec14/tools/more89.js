const M89=__CFG__;
function brhMore89(q){const t=' '+String(q||'').toLowerCase().replace(/[’']/g,"'")+' ';
if(/\b(?:kill|suicid\w*|die|hurt|hits?|hitting|scared|scaring|abus\w*|overdos\w*|not breathing)\b/.test(t))return null;
if(/\b(?:drink\w*|alcohol\w*|drunk|using drugs|on drugs|addict\w*|using again|relaps\w*)\b/.test(t)&&/\b(?:family|husband|wife|partner|boyfriend|girlfriend|spouse|son|daughter|mom|mother|dad|father|brother|sister|loved one|someone at home|someone i love|kids?|child|parents?|grandson|granddaughter)\b/.test(t)&&!/\bdrinking water\b/.test(t))
  return {q:M89.famq||'alcohol',pins:[],r:/\b(?:al-anon|alateen|nar-anon|family groups?|families anonymous|alcohol\w*|substance|addiction|recovery)\b/i,x:/\b(?:exceptional family member|camp lejeune|champva|semper fi|liquor|wine|winery|brewery|brewing|distill\w*|bar & grill|tavern|pub)\b/i};
if(/\b(?:court (?:letter|date|papers?|notice|summons|hearing|case|appearance)|summons|(?:traffic|speeding|parking) ticket|got a ticket|ticket in the mail|pay (?:a|my|the) fine|got a fine|small claims|appear in court|going to court|have court|letter from (?:the )?court)\b/.test(t))
  return {q:'court',pins:M89.court,r:/\b(?:courts?|court forms|court help|justice court|town justice|legal aid|law library)\b/i,x:/\b(?:housing|apts|trailer|antiques|subway|burger|pizza|restaurant|deli|diner|grill|caf[eé]|upper court|court st|court street|motor court|mobile home|basket ?ball|food court|apartments?|affordable housing|clothing|convenience|reporting service|mall|marina|boat|tennis|pickleball|court appointed special|casa|drug treatment court|treatment court|dui evaluations)\b/i};
if(/\blibrary cards?\b/.test(t))
  return {q:'library',pins:M89.lib||[],rt:/\blibrar(?:y|ies)\b/i,x:/\b(?:technology classes|tech help|bring-your-own|device|law library|supreme court|school library|high school|university|college|seed library|tool library|little free library|museum|pantry|caf[eé]|quiet cup)\b/i};
if(/\b(?:bc junction|transfer station|bus station|bus terminal|greyhound)\b/.test(t))return brhRide82('bus to there');
return null}
