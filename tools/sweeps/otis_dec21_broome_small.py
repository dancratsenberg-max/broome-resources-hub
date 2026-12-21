"""Otis Dec 21: small Broome fills. Idempotent."""
import json
P='masters/broome.json'; L=json.load(open(P)); M={r['id']:r for r in L}; n=0
r=M['P-28789']
if r.get('email')!='vitalstats@cityofbinghamton.gov':
  r['email']='vitalstats@cityofbinghamton.gov'; r['email_source']='same department mailbox as P-2459 (City of Binghamton Vital Statistics)'; r['search_refresh']=True; n+=1
json.dump(L,open(P,'w'),ensure_ascii=False,indent=0); print('changed',n)
