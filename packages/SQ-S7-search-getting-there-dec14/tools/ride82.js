const R82=__PINS__;
function brhRide82(q){const t=' '+String(q||'').toLowerCase().replace(/[’']/g,"'")+' ';
if(!/\b(?:(?:a )?(?:ride|rides|lift|bus|buses|transportation|shuttle)\s+(?:from|to|into|over to|out to|back to|home)\b|how (?:do|can|could|would) (?:i|we) get (?:to|from|over to|back to|home)\b|(?:without|no|don't have|dont have|do not have|lost my)\s+(?:a\s+)?(?:car|ride)\b|need (?:a\s+)?(?:ride|lift)\b(?!\s*(?:chair|recliner|kit))|get (?:a\s+)?ride\b|is there (?:a|any) bus(?:es)?\b|bus(?:es)? (?:tonight|tomorrow|today|on (?:sundays?|saturdays?|weekends?|holidays?))\b)/.test(t))return null;
if(/\b(?:bike|bicycle|horse|horseback|hay|sleigh|pony|boat|kill|suicid\w*|die|hurt|scared|scaring|abus\w*)\b/.test(t))return null;
if(/\b(?:wheelchair|walker|scooter|paratransit|disabilit\w*|handicap\w*)\b/.test(t))return null;
return {q:'bus',pins:R82,
 r:/\b(?:transit|bus|buses|citibus|c-?tran|paratransit|transportation|shuttle|getthere|mini-bus|volunteer drivers?|public buses)\b/i,
 x:/\b(?:racing|county fair|small business|trucking|freight|school|garage|charter|associations?|union|engineers?|donation|motor pool|federal|shipping|bus sales|dealers?|auto repair|snowmobile|horseback|boat|helmet|car wash|limousine|party bus|medical rides|medicaid|oncology|cancer|va healthcare|rides to va care|airport)\b/i}}
