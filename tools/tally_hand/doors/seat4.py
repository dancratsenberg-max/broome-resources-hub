#!/usr/bin/env python3
import json,re,html
O={o['sid']:o for o in json.load(open('tools/tally_hand/doors/prep.json')) if o['c']=='jefferson' and o['sid']}
A=json.load(open('tools/tally_hand/doors/anna.json'))
ROWS=[ # (sid or anna index, slug, text)
(A[20]['sid'],'security-deposit',"The landlord owes you an itemized statement and the balance within 14 days after move-out, or loses any right to keep the deposit. The Attorney General offers mediation; small claims court is next."),
(A[29]['sid'],'computer-skills',"Call the court clerk now and ask to appear by telephone. Appearances run on Teams (a phone or tablet works) or by phone. NY-VCAP help desk, 1-877-742-2135."),
(A[39]['sid'],'alcohol',"Soldiers can self-refer to the Army Substance Abuse Program; the help is confidential and aimed at returning people to duty. OASAS HOPEline, 1-877-8-HOPENY (1-877-846-7369). Military OneSource, 800-342-9647."),
(A[42]['sid'],'talk-to-peer',"Thrive Wellness and Recovery, 611 W Main St, Watertown, 315-788-1530 (confidential hotline 877-534-6036), serves Jefferson and Lewis counties and has peer services. The OASAS HOPEline, 1-877-8-HOPENY, is confidential, and the state directory shows which programs offer telehealth, which can keep care away from your town."),
(A[72]['sid'],'donate-food',"Food Bank of Central New York takes partner-agency applications for Jefferson County pantries."),
(A[75]['sid'],'childcare',"There is help for families who work, look for work or attend school, with income under 85% of the state median. Jefferson County day care unit, 315-785-3324."),
('S0019','find-apartment',"NYS Housing Search, 877-652-4167, housingsearchny.org, is the state's own affordable-rental search. Jefferson DSS, 315-785-3000, is the door for emergency housing."),
('S5466','taxes-help',"Under the Military Spouses Residency Relief Act, a spouse who is here only to be with a servicemember on orders, when both were domiciled in another state before, is a New York nonresident, and their wages are not New York source income. Keep proof of domicile (home-state license, voter registration, tax returns)."),
('S5473','vital-records',"Canada recommends a valid U.S. passport. Without one, bring documents that together show name, date of birth and citizenship (a birth or citizenship certificate with photo ID, or a New York enhanced driver's license). Returning to the U.S. by land takes a passport, passport card, enhanced license, Trusted Traveler card or military ID on official orders. A REAL ID license alone is not enough."),
('S5474','tickets-fines',"Canada may admit a person with a DUI who is deemed rehabilitated, approved for rehabilitation, or holds a record suspension or a temporary resident permit. Rehabilitation can be sought five years after the sentence is completed; deemed rehabilitation comes at ten years for some offences."),
('S5475','military-family',"A U.S. passport is the recommended document (an enhanced license or passport card also work by land). A DUI or other record can make you inadmissible, so ask Fort Drum Legal Assistance, 315-772-5261. Check your unit's leave and travel rules before you go."),
('S5476','vital-records',"A parent travelling alone with a minor should carry the child's passport, a copy of the birth certificate, and a signed letter of authorization from the other parent (with their address, phone and a copy of their passport or ID). If you share custody, bring copies of the custody papers."),
('S5483','work',"Fort Drum Employment Readiness Program, 315-772-1090, serves spouses, retirees, DoD civilians and others: federal resume help, weekly job banks and listings. Fort Drum MWR posts openings working with soldiers and families, and USAJOBS carries federal postings."),
('S5497','military-family',"Authorized commissary patrons are active duty, Guard and Reserve members, retirees, Medal of Honor recipients, 100% disabled veterans and their authorized family members. Check with your installation ID card office."),
('S5506','military-family',"Fort Drum Survivor Outreach Services, Clark Hall B1-43, 315-772-6357. Eligible family members can remain in base quarters for up to 365 days after the service member's death (or get a housing allowance if living off post). A coordinator helps with benefits, grief counseling and relocation."),
('S5507','military-family',"Fort Drum Retirement Services Office, Clark Hall Room A1-3, 10720 Mt. Belvedere Blvd, 315-772-6339 or 315-772-6434 (toll-free 800-556-9790), weekdays 7:30 to 4. Military retirees with a retiree ID card enter through the gate. Guthrie Army Health Clinic pharmacy, 315-772-7698, fills prescriptions for retirees and family members. TRICARE Prime enrollment, 1-800-444-5445."),
]
G=json.load(open('sites/jefferson/data/situation-guides-jefferson.json')); OV=json.load(open('staging/situations/jefferson/guide_overrides.json'))
done=[]
for sid,slug,t in ROWS:
    o=O[sid]; q=o['q']; hp=f'staging/situations/jefferson/html/{slug}.html'; sp=f'staging/situations/jefferson/spec/{slug}.json'
    h=open(hp,encoding='utf-8').read()
    if q in h or html.escape(q,quote=True) in h: print('dup',sid); continue
    src=f"{q}: {' ; '.join(o['urls'][:3]) or 'official page'}. Checked Dec 29, 2026."
    ids=[int(x) for x in re.findall(r'<li id="s(\d+)"',h)]
    m=re.search(r'(<div class="which">.*?)(</div></div>)',h,re.S)
    if m and ids:
        n=max(ids)+1; s2=re.search(r'<li id="s%d".*?</li>'%(n-1),h,re.S); pos=s2.end()
    else:
        k=h.find('</ol>',h.find('<ol class="src">'))
        if k<0: print('no src list',slug); continue
        n=len(re.findall(r'<li',h[h.find('<ol class="src">'):k]))+1; pos=k
    sup=f'<sup><a href="#s{n}">{n}</a></sup>'
    h=h[:pos]+f'<li id="s{n}">{html.escape(src,quote=False)}</li>'+h[pos:]
    row=f'<div><b>{html.escape(q,quote=True)}</b><p>{html.escape(t,quote=False)}{sup}</p></div>'
    m=re.search(r'(<div class="which">.*?)(</div></div>)',h,re.S)
    if m: a=m.end(1)+6; h=h[:a]+row+h[a:]
    else:
        k=h.find('<h2 id="do-this-first">'); k=k if k>=0 else h.find('<h2 id="who-it-helps">')
        if k<0: print('no anchor',slug); continue
        h=h[:k]+'<h2 id="which">Which one sounds like you?</h2><div class="which">'+row+'</div> '+h[k:]
    open(hp,'w',encoding='utf-8').write(h)
    try:
        j=json.load(open(sp,encoding='utf-8')); j.setdefault('which',[]).append([q,t+sup]); j.setdefault('sources',[]).append(src); json.dump(j,open(sp,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    except FileNotFoundError: pass
    G[sid]=OV[sid]=f'situations/guide/{slug}.html'; done.append((sid,slug))
json.dump(G,open('sites/jefferson/data/situation-guides-jefferson.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(OV,open('staging/situations/jefferson/guide_overrides.json','w'),ensure_ascii=False,indent=0)
print(len(done),done)
