"""Dec 17 Sarge: Tioga listings with no town (shown as 'Statewide / other') whose name names a Tioga town get that town.
'Owego 13827' -> 'Owego'. TI-2965 (an address used as the name) is the Arc at 56 Broadway, already listed as TI-1125 / TI-3400: pulled."""
import json,re
P='masters/tioga.json'; d=json.load(open(P))
TOWNS=['Newark Valley','Tioga Center','Halsey Valley','Willseyville','Owego','Waverly','Spencer','Candor','Apalachin','Nichols','Barton','Berkshire','Richford','Lockwood']
n=z=0
for r in d:
    if r.get('status')=='pulled': continue
    t=(r.get('town') or '').strip()
    if re.fullmatch(r'Owego\s+13827',t): r['town']='Owego'; z+=1; continue
    if t: continue
    if r.get('id')=='TI-2965':
        r['status']='pulled'; r['pulled_reason']='Address used as the name; the Arc at 56 Broadway, Owego is listed as TI-1125 and TI-3400.'; continue
    if re.search(r'online|zoom|virtual',(r.get('address') or '')+(r.get('name') or ''),re.I): continue
    for x in TOWNS:
        if re.search(r'\b'+x+r'\b', r.get('name') or ''):
            r['town']=x; r.setdefault('internal_note',''); r['internal_note']=(r['internal_note']+' Town filled from name (Dec 17 Sarge).').strip(); n+=1; break
json.dump(d,open(P,'w'),indent=0,ensure_ascii=False)
print('town filled',n,'zip-town fixed',z)
