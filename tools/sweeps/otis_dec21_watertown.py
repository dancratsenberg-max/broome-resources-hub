"""Otis Dec 21: City of Watertown department mailboxes (from the city's own 2026 Welcome packet and department pages)
+ remove named-staff emails from public listings. Idempotent."""
import json
P='masters/jefferson.json'; L=json.load(open(P)); M={r['id']:r for r in L}
SRC={'parks':'https://www.watertown-ny.gov/parksandrecFAQ','dpw':'https://www.watertown-ny.gov/refuserecycling',
 'bus':'https://www.watertown-ny.gov/CitiBusFAQs','code':'https://www.watertown-ny.gov/media/CityManager/Welcome%20to%20the%20City%20Packet/2026%20Welcome%20to%20the%20City%20of%20Watertown%20Packet.pdf',
 'clerk':'https://www.watertown-ny.gov/media/CityManager/Welcome%20to%20the%20City%20Packet/2026%20Welcome%20to%20the%20City%20of%20Watertown%20Packet.pdf'}
FILL={'JE-2099':('parksrec@watertown-ny.gov','parks'),'JE-10883':('parksrec@watertown-ny.gov','parks'),'JE-10906':('parksrec@watertown-ny.gov','parks'),
 'JE-10902':('parksrec@watertown-ny.gov','parks'),'JE-10751':('parksrec@watertown-ny.gov','parks'),
 'JE-2744':('publicworks@watertown-ny.gov','dpw'),'JE-9348':('publicworks@watertown-ny.gov','dpw'),
 'JE-2771':('citibus@watertown-ny.gov','bus'),'JE-9682':('citibus@watertown-ny.gov','bus'),
 'JE-9347':('codeenforcement@watertown-ny.gov','code'),'JE-2878':('citymanagersoffice@watertown-ny.gov','code'),
 'JE-0751':('citymanagersoffice@watertown-ny.gov','code'),'JE-7319':('cityclerk@watertown-ny.gov','clerk')}
STAFF={'JE-1756'}   # named staff address, no department box shown for the plant
n=0
for i,(e,s) in FILL.items():
  r=M.get(i)
  if r and r.get('email')!=e: r['email']=e; r['email_source']=SRC[s]; r['search_refresh']=True; n+=1
for i in STAFF:
  r=M[i]
  if r.get('email'): r['email']=''; r['search_refresh']=True; n+=1
r=M['JE-9682']
if r.get('phone')!='(315) 755-7272': r['phone']='(315) 755-7272'; r['search_refresh']=True; n+=1
json.dump(L,open(P,'w'),ensure_ascii=False,indent=0); print('changed',n)
