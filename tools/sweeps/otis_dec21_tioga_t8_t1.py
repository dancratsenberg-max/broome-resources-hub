"""Otis Dec 21: Tioga T-8 (program-types conversion, 382 cards) + T-1 (hours pass, 394 records),
both DAN APPROVED Dec 20. Idempotent. Writes a per-row ledger to /tmp/t8t1_ledger_rerun.csv."""
import json,re,csv,sys
sys.path.insert(0,'tools/sweeps/otis_dec21_data')
from t1_hours import H
P='masters/tioga.json'; L=json.load(open(P)); M={r['id']:r for r in L}
T8=json.load(open('tools/sweeps/otis_dec21_data/t8.json')); T1=json.load(open('tools/sweeps/otis_dec21_data/t1.json'))
TAG='Tioga T-8 program-types pass (Dec 20, Dan approved)'
HOLD={'TI-3551':'off-limits safety record','TI-S1902':'held','TI-3952':"Dan's call #20 (EPIC twins)",'TI-3820':"Dan's call #20 (EPIC twins)",
 'TI-4416':'DV referral, with Sally','TI-3919':'T-1/T-8 conflict (dead vs convertible) — desk','TI-4059':'T-3/T-8 conflict (Hear Now) — desk',
 'TI-2963':'three phone numbers in play — desk','TI-2942':'DV record; 24/7 claim unconfirmed — Sally','TI-2126':'crisis-slice two-numbers flag — Sally',
 'TI-3855':'DV hotline record — Sally','TI-3659':'sexual abuse treatment program — Sally','TI-4370':'A New Hope Center closed program — hands off, Sally'}
def held(i):
  r=M.get(i)
  if i in HOLD: return HOLD[i]
  if r and re.search(r'new hope|domestic violence|rape crisis|\bdv\b',(r.get('name','')+' '+(r.get('who') or '')),re.I): return 'A New Hope Center / DV — hands off, Sally'
  return None
led=[]; ch=0
def log(i,pk,verdict,action,note=''): led.append([i,pk,verdict,action,note])
def setf(r,k,v):
  global ch
  if (r.get(k) or '')!=v: r[k]=v; r['search_refresh']=True; ch+=1; return True
  return False
# ---- T-8 removals and duplicates
for i in T8['U']:
  r=M.get(i)
  if not r: log(i,'T-8','UNUSABLE','not in master'); continue
  h=held(i)
  if h: log(i,'T-8','UNUSABLE','HELD',h); continue
  if r.get('pulled'): log(i,'T-8','UNUSABLE','already pulled',str(r['pulled'])[:80]); continue
  r['pulled']=f'unusable — {TAG}'; r['search_refresh']=True; ch+=1; log(i,'T-8','UNUSABLE','pulled')
for a,b in T8['D']:
  r=M.get(a); tgt=M.get(b)
  if not r: log(a,'T-8','DUPLICATE','not in master',b); continue
  h=held(a) or (held(b) if tgt else None)
  if h: log(a,'T-8','DUPLICATE','HELD',h); continue
  if r.get('pulled'): log(a,'T-8','DUPLICATE','already pulled',str(r['pulled'])[:80]); continue
  if not tgt or tgt.get('pulled'): log(a,'T-8','DUPLICATE','NOT pulled — target missing or pulled',b); continue
  r['pulled']=f'duplicate of {b} ({tgt["name"][:60]}) — {TAG}'; r['search_refresh']=True; ch+=1; log(a,'T-8','DUPLICATE','pulled',f'into {b}')
# ---- T-8 local renames + doors
DOOR={}
for i in ['TI-3719','TI-3721','TI-3722','TI-3724','TI-3725','TI-3755','TI-3756','TI-3779']: DOOR[i]=('(607) 687-7468','RSS')
for i in ['TI-3744','TI-3745','TI-3746','TI-3747','TI-3772','TI-3773','TI-3774']: DOOR[i]=('(607) 687-2495','GHH')
for i in ['TI-3730','TI-3731','TI-3734','TI-3735','TI-3762','TI-3776']: DOOR[i]=('(607) 565-2861',None)
for i in ['TI-3538','TI-3539','TI-3559']: DOOR[i]=('(607) 770-0211',None)
for i,p in {'TI-3641':'(607) 687-4120','TI-3642':'(607) 687-4120','TI-3654':'(607) 687-4222','TI-3655':'(607) 687-0944 or 877-786-2419','TI-3656':'(607) 687-3147',
 'TI-3666':'(607) 687-0707','TI-3667':'(607) 687-0707','TI-3554':'585-657-4114 or 585-461-4263','TI-3555':'585-657-4114 or 585-461-4263','TI-3569':'(607) 277-4500','TI-3570':'(607) 277-4500',
 'TI-3651':'(607) 273-5500','TI-3652':'(607) 273-5500','TI-3723':'(607) 737-4711','TI-3781':'(607) 737-4711','TI-3542':'(607) 687-3021','TI-3649':'(607) 414-1023','TI-3650':'(607) 414-1023',
 'TI-3726':'(607) 272-5062','TI-3777':'(607) 687-8228','TI-3848':'877-454-6463','TI-3926':'(315) 457-9946','TI-3802':'(607) 753-9375','TI-3718':'(607) 689-8152','TI-3753':'(607) 689-8152'}.items(): DOOR[i]=(p,None)
for i,name in T8['R'].items():
  r=M.get(i)
  if not r: log(i,'T-8','CONVERTIBLE','not in master'); continue
  h=held(i)
  if h: log(i,'T-8','CONVERTIBLE','HELD',h); continue
  if r.get('pulled'): log(i,'T-8','CONVERTIBLE','pulled already — not renamed',str(r['pulled'])[:60]); continue
  acts=[]
  if r['name']!=name:
    r.setdefault('name_was',r['name']); r['name']=name; r['title']=name; r['search_refresh']=True; ch+=1; acts.append('renamed')
  if i in DOOR:
    p,kind=DOOR[i]
    if not (r.get('phone') or '').strip() or kind=='RSS': 
      if setf(r,'phone',p): acts.append('door phone')
    if kind=='RSS' and 'Altamont' in (r.get('address') or '')+(r.get('town') or ''):
      r['address']=''; r['town']='Owego'; ch+=1; acts.append('reseated off Altamont HQ to Owego door')
    if kind=='RSS' and re.match(r'^[a-z]+@rehab\.org$',r.get('email') or '') and r['email'] not in('info@rehab.org',):
      r['email']=''; ch+=1; acts.append('staff email removed')
    if kind=='GHH' and not (r.get('address') or '').strip():
      r['address']='150 Broad St, Suite I, Waverly, NY 14892'; r['town']='Waverly'; ch+=1; acts.append('door address')
  if i=='TI-3802' and 'Cortland' not in (r.get('address') or ''): r['address']='882 NYS Route 13, Cortland, NY 13045'; ch+=1; acts.append('door address')
  log(i,'T-8','CONVERTIBLE',', '.join(acts) or 'already seated (name/door match)')
# TI-1230 add "or" number
r=M['TI-1230']
if '687-4433' not in (r.get('phone') or ''): r['phone']=(r.get('phone') or '(607) 354-3068')+' or (607) 687-4433'; r['search_refresh']=True; ch+=1
# ---- explicit own-source phone/contact corrections (T-8 clusters + T-1 extras)
FIX={'TI-3965':{'phone':'(718) 750-8474'},'TI-3584':{'phone':'855-373-4040'},'TI-3821':{'phone':'855-681-5351 or 800-635-6156'},
 'TI-3994':{'phone':'800-664-6349 (or dial 711)'},'TI-3908':{'phone':'1-800-723-3546'},'TI-4019':{'phone':'1-855-582-6769'},'TI-4049':{'phone':'(703) 256-2084'},
 'TI-3968':{'phone':'1-866-348-6479'},'TI-3828':{'phone':'866-615-6464'},'TI-3580':{'phone':'(607) 273-3667'},'TI-4013':{'phone':'1-844-697-3505'},
 'TI-3543':{'phone':'315-464-3835'},'TI-3684':{'phone':'607-687-8600 or 607-687-8612'},'TI-3951':{'phone':''},'TI-4086':{'website':'https://aahivm.org/'},
 'TI-3640':{'address':'4733 Vestal Pkwy E, Vestal, NY 13850','town':'Vestal'},'TI-3860':{'address':'','phone':''},'TI-4064':{'address':''},
 'TI-3832':{'phone':'(888) 229-8488 or 1-866-802-3676'},'TI-4498':{'address':'500 5th Ave, Owego, NY 13827','phone':'607-687-1122'},
 'TI-1245':{'town':'Binghamton'},'TI-3632':{'town':'Johnson City'},'TI-1333':{'town':'Apalachin'}}
for i,kv in FIX.items():
  r=M.get(i)
  if not r: log(i,'fix','correction','not in master'); continue
  h=held(i)
  if h: log(i,'fix','correction','HELD',h); continue
  if r.get('pulled'): log(i,'fix','correction','pulled — skipped'); continue
  done=[k for k,v in kv.items() if setf(r,k,v)]
  log(i,'fix','correction',('set '+','.join(done)) if done else 'already seated')
for i in ('TI-3423','TI-3424'):
  r=M[i]
  if not (r.get('phone') or '').strip(): setf(r,'phone','833-791-2748'); log(i,'T-1','contact','phone added')
  else: log(i,'T-1','contact','already has phone',r['phone'])
r=M.get('TI-K058')
if r and '778-2885' not in (r.get('phone') or ''):
  setf(r,'phone',((r.get('phone')+' or ') if (r.get('phone') or '').strip() else '')+'607-778-2885'); log('TI-K058','T-1','contact','phone added')
r=M['TI-4090']
if '612-329-4039' in (r.get('phone') or ''): setf(r,'phone',re.sub(r'\s*(or|;|,)?\s*\(?612\)?[- ]?329-4039','',r['phone']).strip(' ;,')); log('TI-4090','fix','correction','dropped bogus MN number')
# ---- T-1 hours
H['TI-3683']='Walk-in Mon–Fri 9 AM–4 PM'
TOI_HRS='Mon–Fri 8:30 AM–4:30 PM'
for x in T1+[{'id':'TI-3683','v':'FOUND','rest':''}]:
  i=x['id']; r=M.get(i)
  if not r: log(i,'T-1',x['v'],'not in master'); continue
  h=held(i)
  if h: log(i,'T-1',x['v'],'HELD',h); continue
  if r.get('pulled'): log(i,'T-1',x['v'],'pulled (T-8 or earlier) — no hours set'); continue
  cur=(r.get('hours') or '').strip()
  if x['v']=='FOUND':
    if i in H:
      if cur and cur!=H[i]: log(i,'T-1','FOUND','already has hours — kept',cur[:60])
      elif setf(r,'hours',H[i]): r['hours_source']='own source per T-1 (Dec 20)'; log(i,'T-1','FOUND','hours set')
      else: log(i,'T-1','FOUND','already seated')
    else: log(i,'T-1','FOUND','not applied — duplicate/caveat/needs desk',x.get('rest','')[:90])
  elif x['v']=='NOT PUBLISHED':
    txt=TOI_HRS if ('sheldon guile' in (r.get('address') or '').lower() and 'tioga opportunities' in (r.get('name','')+(r.get('who') or '')).lower()) else 'Hours not published — call ahead'
    if cur: log(i,'T-1','NOT PUBLISHED','already has hours — kept',cur[:60])
    elif setf(r,'hours',txt): log(i,'T-1','NOT PUBLISHED','set: '+txt)
  else:
    log(i,'T-1',x['v'],'no hours field change (by design / mis-seated — recorded)')
json.dump(L,open(P,'w'),ensure_ascii=False,indent=0)
with open('/tmp/t8t1_ledger_rerun.csv','w',newline='') as f: csv.writer(f).writerows([['id','packet','verdict','action','note']]+led)
print('changes',ch,'ledger rows',len(led))
