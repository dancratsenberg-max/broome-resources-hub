"""Benny, Dec 23 2026. Dan's go 10:55 PM ET (Deeds' note filed 10:53 PM): one page per subject. Merge, redirect, take down 10 live doubles."""
import json,os,re,shutil,glob
D=[('broome','quit-smoking-help','nys-quitline'),('broome','medical-alert-buttons','medical-alert-buttons-broome'),('broome','champions-before-after-school','champions-before-and-after-school-care'),('broome','car-seat-checks-and-free-car-seats','car-seats-broome'),('broome','lead-testing-and-lead-safe-homes','lead-paint-help-broome'),('broome','fair-hearings-and-benefit-appeals','nys-fair-hearings'),('broome','dial-211','two-one-one-susquehanna-river-region'),('broome','county-boards-of-elections','broome-county-board-of-elections'),('broome','utility-shutoff-hotline-new-york','utility-shutoff-protections-and-complaints'),('jefferson','fort-drum-family-support','fort-drum-army-community-service')]
CK="Dec 23, 2026"
def S(t,u,k): return dict(t=t,url=u,kind=k,checked=CK)
def spec(c,s): return f'staging/orgs/{c}/spec/{s}.json'
def load(c,s): return json.load(open(spec(c,s),encoding='utf-8'))
def save(c,s,d): open(spec(c,s),'w',encoding='utf-8').write(json.dumps(d,ensure_ascii=False,indent=1))
def sec(d,i): return next(x for x in d['sections'] if x['id']==i)
def before(d,x):
    k=next(n for n,q in enumerate(d['sections']) if q['id']=='situations'); d['sections'].insert(k,x)
MORE={'nys-quitline':'Quitting help','medical-alert-buttons-broome':'More alert button companies','car-seats-broome':'More car seat listings','lead-paint-help-broome':'More lead help','nys-fair-hearings':'Free legal help and appeals','two-one-one-susquehanna-river-region':'More 211 listings','broome-county-board-of-elections':'More voting listings'}
def merge():
    M={c:{r['id']:r for r in json.load(open(f'masters/{c}.json',encoding='utf-8'))} for c in('broome','jefferson')}
    for c,old,new in D:
        o,d=load(c,old),load(c,new)
        have=set(d['listing_ids'])|{i for q in d.get('programs',[]) for i in (q.get('ids') or [])}
        ids=[i for i in dict.fromkeys(o['listing_ids']+[x for q in o.get('programs',[]) for x in (q.get('ids') or [])]) if i in M[c] and not M[c][i].get('pulled') and i not in have]
        if c=='jefferson': ids=[i for i in ids if i.startswith('JE-')]
        n=len(d['sources'])
        if new=='nys-quitline':
            d['sources'].append(S('NYS Quitline: programs in Broome','https://www.nysmokefree.com/local-program/broome/','public'))
            sec(d,'get')['items']+=['You can chat online with a coach, too, at nysmokefree.com.']
            before(d,dict(id='near',h='Want to talk to somebody near you?',items=[f'**Cornerstone Family Healthcare,** 35 Felters Rd, Binghamton, 607-201-1200. One-on-one help to quit.[s{n+1}]','**A veteran?** Ask your VA doctor. The Binghamton VA Clinic is 607-772-9100.']))
        if new=='medical-alert-buttons-broome':
            sec(d,'ask')['items'][2:2]=['Does it work away from home? Some have GPS.']
            sec(d,'start')['items']+=["**Have a Medicare Advantage plan?** Call the number on your card and ask if it pays for one."]
        if new=='car-seats-broome':
            d['sources'].append(S('Broome County: Child passenger safety','https://gobroomecounty.com/node/1458','public'))
            it=sec(d,'where')['items']; it[0]=it[0].rstrip()+f' Or Binghamton Police, 607-772-7095.[s{n+1}]'
            k=next(i for i,x in enumerate(d['sections']) if x['id']=='where')
            d['sections'].insert(k,dict(id='free',h='How to get a free one',items=[f'**1.** Call 607-778-2807. Have proof you get WIC, Medicaid or other help.',f'**2.** Watch their video online and answer 10 questions.[s{n+1}]',f'**3.** Go to a hands-on visit. They show you how to put it in.[s{n+1}] Visits are at the Health Department, the Union Volunteer squad in Endwell, or the Endicott or Johnson City fire station.[s{n+1}]']))
        if new=='lead-paint-help-broome':
            d['sources']+=[S('Broome County: Lead inspections','https://broomecountyny.gov/eh/hhsvc_lead_inspections','public'),S('Pipe Dream: Lead rental registry','https://www.bupipedream.com/?p=173040','news')]
            sec(d,'free')['items']+=[f'**A lead check of your home.** Renters and owners can both ask.[s{n+1}]',f'**Primer, brushes, cleaning supplies and safety gear,** if your home qualifies.[s{n+1}]']
            before(d,dict(id='rent',h='If you rent in 13901 or 13905',items=[f'Your landlord has to sign up with the county, and the place gets checked for lead every 3 years.[s{n+2}] The check is free. The landlord pays for repairs.[s{n+2}]','Not sure it was done? Call 607-778-2847.']))
        if new=='nys-fair-hearings':
            d['sources'].append(S('NYS OTDA: Ways to ask','https://otda.ny.gov/hearings/request/default.asp','public'))
            before(d,dict(id='ways',h="Can't call?",items=[f'**Fax** the form to 518-473-6735.[s{n+1}]',f"**Mail** it to NYS OTDA, Office of Administrative Hearings, P.O. Box 1930, Albany, NY 12201-1930.[s{n+1}] Keep a copy.","**Can't leave home?** Say so when you ask."]))
            before(d,dict(id='ssi',h='Did Social Security turn you down?',items=["That's a different appeal. Legal Aid helps with those free. Call **607-231-5900**."]))
        if new=='two-one-one-susquehanna-river-region':
            sec(d,'does')['items']+=['**Need care at home for an older or disabled person?** NY Connects knows that best. Call 607-778-2278.']
        if new=='broome-county-board-of-elections':
            d['sources'].append(S("Tioga County: The state's accessible ballot",'https://tiogacountyny.gov/how-do-i/elections-voting/accessible-ballot/','public'))
            sec(d,'ballot')['items']+=[f"**Questions about the accessible ballot?** Call the state at 518-207-4050.[s{n+1}]"]
        if new=='utility-shutoff-protections-and-complaints':
            d['sources'].append(S('NYS Department of Public Service: Complaints','https://dps.ny.gov/file-complaint','gov'))
            d['help'][0:0]=[f"**In Broome, call NYSEG first,** 800-572-1111. Say, \"I can't pay this. I want a payment plan.\"[s{n+1}]",f"**They won't help, or it's within 72 hours?** Call the state's shutoff hotline, 800-342-3355.[s{n+1}] Tell them the day you talked to the company, who you talked to and what they said.","**Say it first** if anybody at home uses oxygen or a medical machine, or is very old, blind, disabled or a baby.",f"**Keep paying the part you agree you owe.** Don't like the answer? Ask for a hearing within 15 days.[s{n+1}]"]
        if new=='fort-drum-army-community-service':
            d['sources'].append(S('Military OneSource: Fort Drum legal help','https://installations.militaryonesource.mil/military-installation/fort-drum/legal/legal-assistance','public'))
            q=next(x for x in d['programs'] if x['name']=='Legal help'); q['text']+=f" It's in Clark Hall, room A2-68. Bring your military ID.[s{n+1}]"
        if ids:
            if new in MORE: d['programs'].append(dict(name=MORE[new],text='Other listings we have for this. Call first.',ids=ids))
            d['listing_ids']+=ids
        d['checked']=CK; save(c,new,d); print(c,new,'+ids',len(ids))
def swap():
    for c in('tioga','jefferson'):
        p=spec(c,'quit-smoking-help'); t=open(p,encoding='utf-8').read()
        t2=t.replace('text (716) 926-4422, or chat at nysmokefree.com.[s1]','text QUITNOW to 333888,[s2] or chat at nysmokefree.com.[s1]').replace('"(716) 926-4422"','"QUITNOW to 333888"').replace('(716) 926-4422','QUITNOW to 333888'); json.loads(t2); assert '926-4422' not in t2 and t2!=t; open(p,'w',encoding='utf-8').write(t2)
    for c,old,new in D:
        for f in glob.glob(f'staging/orgs/{c}/spec/*.json'):
            if f.endswith(f'/{old}.json'): continue
            t=open(f,encoding='utf-8').read(); t2=t.replace(f'"{old}"',f'"{new}"').replace(f'/org/{old}',f'/org/{new}').replace(f'({old}.html',f'({new}.html')
            if t2!=t: json.loads(t2); open(f,'w',encoding='utf-8').write(t2); print(' relinked',f)
        shutil.move(spec(c,old),f'staging/orgs/{c}/retired/{old}.json')
        for b in(f'staging/orgs/{c}/html',f'sites/{c}/org'):
            if os.path.exists(f'{b}/{old}.html'): os.remove(f'{b}/{old}.html')
        for f in glob.glob(f'sites/{c}/**/*.html',recursive=True)+glob.glob(f'staging/orgs/{c}/html/*.html'):
            t=open(f,encoding='utf-8').read()
            if old not in t: continue
            t2=re.sub(rf'(href="(?:[^"]*/)?){old}((?:\.html)?["#])',rf'\g<1>{new}\2',t)
            if t2!=t: open(f,'w',encoding='utf-8').write(t2)
        p=f'sites/{c}/data/org-pages-{c}.json'; mp=json.load(open(p)); mp={i:(f'org/{new}.html' if u==f'org/{old}.html' else u) for i,u in mp.items()}; json.dump(mp,open(p,'w'),indent=0)
        p=f'sites/{c}/_redirects'; t=open(p,encoding='utf-8').read(); add=f'/org/{old} /org/{new} 301\n/org/{old}.html /org/{new} 301\n'
        if add not in t: open(p,'w',encoding='utf-8').write(add+t)
if __name__=='__main__': merge(); swap()
