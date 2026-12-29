#!/usr/bin/env python3
import json,re
MAP='''A car dealer near the base|12|military-money
A military spouse and the long winter|12|military-family
A payday lender near the base|12|payday-loan
A tree fell on my house or car|14|home-repair-owner
Afraid mental health help will hurt my career|12|counseling
Does moving to New York for the Army|12|taxes-help
Drinking too much on weekends off post|4|alcohol
Exposed to cold in training|12|va-claims
Fort Drum sends me off post for care|12|va-health
I got a DUI off post|6|tickets-fines
I got a civilian ticket or charge in Watertown|6|tickets-fines
I need to apply for benefits and the Watertown office is far|5|dss-help
I owe a store for electronics or furniture on credit|5|debt-collector
I want a protective order against a soldier|2|order-of-protection
I was assaulted by someone in my unit|2|victim-rights
I went out on the ice|20|outdoor-weather-injuries
In recovery in a small town|4|talk-to-peer
My child needs a pediatric specialist|3|medical-ride
New to the North Country, never driven|13|emergency-prep
Pregnant near Fort Drum|8|pregnancy
Someone used my name to open accounts|5|scammed
Someone's dog keeps coming into my yard|19|pet-basics
Stranded on a back road in a whiteout|13|emergency-prep
There's black mold in my apartment|14|repairs-landlord
There's lead paint or dust in my home|14|home-hazards
There's no heat and the landlord won't fix it|14|heat
They garnished my wages|5|debt-collector
They offered me a loan with huge fees|5|payday-loan
They shut off my power in winter|14|utility-shutoff
They won't let me break my lease early|1|break-lease
They won't take my housing voucher|1|section-8
Trying to stop drinking or using and afraid of withdrawal|4|start-mat
Utility assistance ran out|14|utility-shutoff
We just had a baby and can't afford diapers|8|baby-supplies
We lost our home in a fire or flood|1|emergency-prep
We were scammed out of our rent money|1|scammed
We're a military family and our landlord|12|repairs-landlord
We're running a food pantry|0|donate-food
We're sleeping in our car with kids|1|sleeping-in-car
Work cut my hours and I need health coverage|3|insurance-after-job
Working and still can't afford childcare|7|childcare
Worried a child is being hurt|2|child-abuse-report
Worried about a friend who drinks too much|4|loved-one-using
Worried about a relative overseas|20|someone-missing
Worried my child is being bullied|7|school-problems
Worried my partner will hurt themselves|4|crisis
Worried my teen is vaping|7|quit-smoking
Worried the food I got is making people sick|0|hazards
Yard waste and brush pickup|20|e-waste-hazardous
You got a letter saying you owe taxes|5|taxes-help
Your SNAP benefits got cut or stopped|0|snap-cut
Your benefits got cut because of something|5|benefits-cut
Your caseworker isn't returning your calls|5|dss-help
Your cell phone got shut off|16|free-phone
Your child got hurt at school|7|school-problems
Your child is being bullied at school|7|school-problems
Your child needs a work permit|9|teen-job
Your child was taken into foster care|6|cps
Your doctor says you need surgery|3|medical-bill
Your dog bit someone|19|pet-basics
Your employer isn't paying you|9|unpaid-wages
Your family doesn't want you to get help|4|counseling
Your heating oil ran out in winter|14|heat
Your home was broken into|2|crime-victim-costs
Your identity was stolen|5|scammed
Your kid is always hungry at school|0|food
Your landlord is keeping your deposit|1|security-deposit
Your landlord is selling the building|1|eviction'''
rules=[l.split('|') for l in MAP.split('\n')]
def norm(s): return re.sub(r'[^a-z0-9]+',' ',s.lower().replace('’',"'")).strip()
B=json.load(open('tools/tally_hand/doors/back.json'))
qs=sorted({o['q'] for o in B if 'NOQ' in o['fl'] and o['c']=='jefferson'})
p='sites/jefferson/data/situations-all.json'; L=json.load(open(p)); have={norm(x[1]) for x in L['items']}
n=max(int(x[0][1:]) for x in L['items']); G=json.load(open('sites/jefferson/data/situation-guides-jefferson.json'))
op='staging/situations/jefferson/guide_overrides.json'; OV=json.load(open(op))
import os; added=[];un=[]
for q in qs:
    if norm(q) in have: continue
    r=next((r for r in rules if norm(q).startswith(norm(r[0]))),None)
    if not r or not os.path.exists(f'staging/situations/jefferson/html/{r[2]}.html'): un.append(q); continue
    n+=1; sid=f'S{n}'; L['items'].append([sid,q,int(r[1]),[],[]]); L['folders'][int(r[1])]['count']+=1
    G[sid]=OV[sid]=f'situations/guide/{r[2]}.html'; added.append((sid,r[2]))
json.dump(L,open(p,'w'),ensure_ascii=False,separators=(',',':')); json.dump(G,open('sites/jefferson/data/situation-guides-jefferson.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(OV,open(op,'w'),ensure_ascii=False,indent=0)
print(len(added),'added; unmatched:',un)
