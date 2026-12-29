#!/usr/bin/env python3
# Hand pass: Annabelle JEF-SIT-B013..B016 rows, Jefferson only. Text is cleaned here; SKIP rows stay with the desk.
import json,re,html
R=json.load(open('tools/tally_hand/doors/anna.json'))
SKIP={22:'no guide',51:'no guide',55:'no guide',56:'no guide',20:'guide has no which-one section',29:'guide has no which-one section',36:'911 line, not a crisis guide',39:'guide has no which-one section',42:'guide has no which-one section',68:'guide has no which-one section; 911 line',72:'guide has no which-one section',75:'guide has no which-one section',28:'911 is the door; guide is not a crisis guide',45:'911 is the door; guide is not a crisis guide',24:'local program not confirmed',41:'same question as row 26'}
OV={
3:"Call or text 988. Call 911 if they have a plan or the means.",
5:"Rules are set town by town. Call your town highway or public works department.",
8:"Ask for a fair hearing (OTDA, 1-800-342-3334). A hearing challenges a wrong closing, cut or sanction. Legal aid can represent you (Legal Aid Society of Mid-New York, 315-955-6700). Keep every notice.",
11:"Schools must give parents timely information about illness or injury. Ask for the incident report, get medical care, and photograph the injury. NYSED Student Support Services, 518-486-6090.",
16:"A peer warm line runs at 315-788-0970, Monday to Friday 8:30 AM to 4 PM, for support when it is not a crisis. The OASAS HOPEline, 1-877-8-HOPENY (1-877-846-7369), is free and confidential 24/7.",
17:"Emergency HEAP opens January 4, 2027 for households out of fuel or under a quarter tank. Before then, DSS emergency temporary assistance can cover a fuel delivery: Jefferson DSS, 315-785-3000.",
21:"The seller must transfer security deposits to the new owner within five days (or return them) and notify tenants by certified mail.",
23:"NRCIL (315-785-8703) advocates on access. Call your village or town office to report the sidewalk.",
25:"EBT Customer Service, 1-888-328-6399 (24/7: balance, PIN, replacement card; you can freeze or unfreeze the card online). Jefferson DSS, 315-785-3000, is the door behind it.",
26:"Military OneSource, 800-342-9647 (free, confidential counseling and relationship coaching; Military and Family Life counselors on and near installations). Fort Drum Soldier and Family Readiness Center, 315-772-6556.",
27:"Under the Health Department's 2026 spousal-impoverishment notice, the spouse at home keeps the greater of $74,820 or half the couple's resources up to $162,660, plus a monthly income allowance up to $4,066.50. Legal aid is free.",
33:"There is no hospital on post. Guthrie Army Health Clinic appointment line 315-772-2778, patient advocate 315-772-4655. Humana Military (TRICARE East) 800-444-5445. The nearest ERs are Samaritan (Watertown) and Carthage Area Hospital.",
34:"There is no labor and delivery on post. Call 315-772-2778 for the referral to the Fort Drum OB Clinic. Births happen at Samaritan Medical Center, 830 Washington St, Watertown. Fort Drum New Parent Support Program, 315-772-5149.",
35:"Guthrie's medical homes (birth to 17) make the referral, 315-772-2778. The Prime Travel Benefit (844-204-9351, option 3) reimburses reasonable travel past 75 miles.",
38:"Military OneSource confidential counseling is not reported, keeps no clinical record and won't affect a career or clearance: up to 12 free sessions an issue, 800-342-9647. Fort Drum's Military and Family Life Counselors, 315-481-9698 (2nd BCT; others through ACS, 315-772-6557).",
40:"ACS confidential counseling, 315-772-6557, and Military OneSource, 800-342-9647 (free, confidential; stress and deployment strain).",
43:"A restricted report to a victim advocate or Family Advocacy Program clinician (315-772-5447) gives full services, counseling and safety planning without notifying command or military police, except in imminent danger. Off post: the state domestic violence hotline, 800-942-6906 (text 844-997-2121), and the National Domestic Violence Hotline, 800-799-7233.",
44:"Fort Drum SHARP 24/7 hotline, 315-767-6128. Restricted reporting gives medical care, advocacy, behavioral health, a forensic exam and a Special Victims' Counsel without command notification, and you can switch to unrestricted later.",
52:"If you become a New York resident you have 30 days to register. Nonresident service members and dependents can keep home-state registration. A military license is valid 60 days after entering New York.",
54:"A civilian order from a judge has the same force on a military installation. A commander's military protective order is not enforceable by civilian police or courts and doesn't bar firearms, so seek a civilian order too. You can have both. Jefferson County Family Court is the civilian door, and the Family Advocacy Program (315-772-5447) is the on-post door.",
58:"Jefferson County Dog Shelter, 315-779-5900, covers 15 towns and the city. Other towns have their own dog control officer; ask your town clerk.",
60:"Peeling paint and dust are the main source. Test children at ages 1 and 2. Jefferson County Public Health answers questions and tests.",
62:"A creditor can take up to 10% of gross or 25% of disposable earnings, whichever is less; nothing if weekly disposable pay is under $480 at the $16.00 wage. Medical-debt judgments can't be garnished and benefits are exempt. File an exemption claim or object. Legal Aid Society of Mid-New York, 315-955-6700.",
66:"Refusing a voucher, public assistance, SSI or child support is illegal, including \"no Section 8\" ads. The Attorney General investigates. Division of Human Rights, (844) 697-3471.",
67:"Notify your insurer or agent first, follow up in writing, document the loss, and do not repair before the insurer inspects. Department of Financial Services, (800) 342-3736.",
69:"WIC covers formula and healthy food for children under 5 and postpartum parents: North Country Family Health Center, 315-782-9450 (NYS WIC, 518-402-7093). For diapers, ask 211 and the food pantries.",
70:"Red Cross Watertown Office, 203 N Hamilton St, 315-782-4410; 24-hour line 1-800-733-2767. FEMA (1-800-621-3362) only when a disaster is declared for the county. Jefferson DSS, 315-785-3000, for emergency housing.",
73:"Families with children can go to DSS the same day for emergency housing: Jefferson DSS, 315-785-3000.",
}
BAN=re.compile(r'741741|838255|Veterans Crisis|vacjc|Victims Assistance|\bRISE\b|CVAC|flagged|depth|honest gap|corrected|Frank|desk|Broome|Tioga|607-',re.I)
done=[];skip=[]
for i,o in enumerate(R):
    if i in SKIP: skip.append((i,o['q'][:50],SKIP[i])); continue
    q=o['q']; t=OV.get(i)
    if t is None:
        t=re.sub(r'\s*—\s*checked.*$','',o['txt']).strip()
        t=re.sub(r"^(?:the |The )?[A-Z][^:]{0,70}?(?:own|official)[^:]{0,60}:\s*",'',t)
    t=t[0].upper()+t[1:]
    if not t.endswith(('.',')','"')): t+='.'
    slug=o['slug']; hp=f'staging/situations/jefferson/html/{slug}.html'; sp=f'staging/situations/jefferson/spec/{slug}.json'
    h=open(hp,encoding='utf-8').read()
    if BAN.search(t): skip.append((i,q[:50],'needs wording: '+BAN.search(t).group(0))); continue
    if re.search(r'\b(911|988)\b',t) and not re.search(r'\b988\b',h): skip.append((i,q[:50],'911/988 on a non-crisis guide')); continue
    if q in h or html.escape(q,quote=True) in h: skip.append((i,q[:50],'already on guide')); continue
    m=re.search(r'(<div class="which">.*?)(</div></div>)',h,re.S)
    if not m or '<li id="s' not in h: skip.append((i,q[:50],'no place on guide')); continue
    n=max(int(x) for x in re.findall(r'<li id="s(\d+)"',h))+1
    src=f"{q}: {' ; '.join(o['urls'][:3]) or 'official page'}. Checked Dec 29, 2026."
    sup=f'<sup><a href="#s{n}">{n}</a></sup>'
    a=m.end(1)+len('</div>'); h=h[:a]+f'<div><b>{html.escape(q,quote=True)}</b><p>{html.escape(t,quote=False)}{sup}</p></div>'+h[a:]
    s2=re.search(r'<li id="s%d">.*?</li>'%(n-1),h,re.S); h=h[:s2.end()]+f'<li id="s{n}">{html.escape(src,quote=False)}</li>'+h[s2.end():]
    open(hp,'w',encoding='utf-8').write(h)
    try:
        j=json.load(open(sp,encoding='utf-8')); j.setdefault('which',[]).append([q,t+sup]); j.setdefault('sources',[]).append(src); json.dump(j,open(sp,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    except FileNotFoundError: pass
    done.append((slug,q,t))
json.dump(done,open('tools/tally_hand/doors/seated2.json','w'),ensure_ascii=False,indent=0)
print(len(done),'seated'); 
for s in skip: print(' skip',s)
for d in done:
    if d[1][:12] in ('Worried abou','Your dog bit','They shut of','Your child n','I got a DUI '): print(d[2][:260])
