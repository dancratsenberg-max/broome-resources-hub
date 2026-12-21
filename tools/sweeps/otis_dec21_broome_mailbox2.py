"""Otis Dec 21: department mailboxes from the org's own pages (SUNY Broome, STIC). Idempotent."""
import json
P='masters/broome.json'; L=json.load(open(P)); M={r['id']:r for r in L}; n=0
FILL={'P-252':('aro@sunybroome.edu','https://sunybroome.edu/admissions/enrollment-checklist/'),
 'P-868':('counselingservices@sunybroome.edu','https://sunybroome.edu/counseling/how-to-refer-a-student/'),
 'P-16965':('stic@stic-cil.org','https://www.stic-cil.org/contactus'),'P-26067':('stic@stic-cil.org','https://www.stic-cil.org/contactus'),
 'P-25639':('CDPA@stic-cil.org','https://stic-cil.org/index.php/cdpa-forms')}
for i,(e,s) in FILL.items():
  r=M[i]
  if not r.get('pulled') and not r.get('email'): r['email']=e; r['email_source']=s; r['search_refresh']=True; n+=1
json.dump(L,open(P,'w'),ensure_ascii=False,indent=0); print('changed',n)
