"""Build data/search-brain.json per county (Dec 17, main-thread Sarge).
- sits: Frank's phrase lists (Pen Pals, Dec 17) mapped to situation guides + a plain listing query.
- vocab: every word the Hub knows (phrases, guide titles, listing titles and shelves), for typo correction.
Re-run after new Frank phrase docs land:  python3 tools/search/build_brain.py /path/frank_phrases.json"""
import json,re,sys,os,collections
SRC=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'frank_phrases_dec17.json')
MAP={ # Frank situation (prefix) -> (label, urgent, guides in order, listing query)
 "Applying for SSI":("SSI, SSDI or benefits cut or denied",True,['ssi-ssdi','benefits-cut','benefits-appeal','snap-cut'],'social security disability'),
 "Can't pay heat":("Can't pay heat or utilities, or heat is off",True,['heat','utility-shutoff','hazards'],'heating assistance'),
 "Drug or alcohol":("Drug or alcohol use (you or someone you love)",True,['alcohol','start-mat','loved-one-using','naloxone-harm-reduction','meeting-tonight'],'addiction recovery'),
 "Facing eviction":("Facing eviction or behind on rent",True,['eviction','housing','hours-cut','move-in-money'],'eviction prevention'),
 "Immigration":("Immigration or language help",False,['immigration-help','english-classes','foreign-degree'],'immigration legal'),
 "Lost ID":("Lost ID or documents",False,['lost-wallet-id','vital-records','bank-no-id'],'replace ID'),
 "Lost my job":("Lost a job or need work",False,['fired-laid-off','file-unemployment','work','work-today'],'employment'),
 "Need a doctor":("Need a doctor or clinic",False,['find-doctor','er-or-urgent-care','care-no-id','dental-emergency'],'primary care clinic'),
 "Need a place to sleep":("Need a place to sleep tonight",True,['sleeping-outside','shelter-denied','couch-surfing','sleeping-in-car','shelter-together'],'emergency shelter'),
 "Need a ride":("Need a ride (medical, work or now)",False,['medical-ride','need-a-ride-now','ride-to-work','bus','paratransit-accessible'],'transportation'),
 "Need childcare":("Need childcare",False,['childcare','prek-headstart','youth-programs'],'child care'),
 "Need food":("Need food today",True,['food','hungry-night-weekend','food-no-id','snap-help'],'food pantry'),
 "Need legal help":("Need legal help or a court date",True,['legal','going-to-court','arrested','warrant'],'legal aid'),
 "Need mental health":("Mental health help or counseling",False,['counseling','crisis','anxiety-panic','talk-to-peer'],'counseling'),
 "No health insurance":("No health insurance or need Medicaid",False,['insurance','medicaid-lost','care-no-id','insurance-after-job'],'health insurance medicaid'),
 "Pregnant or new baby":("Pregnant, or a new baby needs (formula, diapers, WIC)",True,['pregnancy','formula-today','baby-supplies','newborn-postpartum'],'WIC'),
 "Safety from an abuser":("Safety from someone hurting you",True,['order-of-protection','sexual-assault','tech-stalking','crime-victim-costs'],'domestic violence'),
 "Senior needing help":("An older adult needs help at home",False,['home-care','senior-meals','falls-alert','memory-dementia'],'senior services'),
 "Someone died":("Someone died, or funeral costs",True,['someone-died','funeral-costs','grief-support','estate-after-death'],'funeral'),
 "Veteran needing help":("A veteran needs help",False,['veterans','va-claims','veteran-housing','va-health'],'veterans services')}
frank=json.load(open(SRC))
W=re.compile(r"[a-z0-9]+")
for county in ['broome','tioga','jefferson']:
    root=f'sites/{county}'
    have={f[:-5] for f in os.listdir(f'{root}/situations/guide')} if os.path.isdir(f'{root}/situations/guide') else set()
    titles={}
    if have:
        h=open(f'{root}/situations/guide/index.html').read()
        for sl,t in re.findall(r'<a href="([a-z0-9-]+)\.html">([^<]+)</a>',h): titles[sl]=re.sub(r'&#x27;|&#39;',"'",t).replace('&amp;','&')
    sits=[]
    for fr in frank:
        key=next((k for k in MAP if fr['sit'].startswith(k)),None)
        if not key: continue
        lab,urg,g,q=MAP[key]
        gl=[[s,titles.get(s,'')] for s in g if s in have]
        sits.append({'k':key,'label':lab,'urgent':urg,'guides':gl,'q':q,'ph':sorted(set(fr['ph']))})
    # Dec 17: Sarge's recovery + mental health situations (tools/search/sarge_phrases.json)
    _H=os.path.dirname(os.path.abspath(__file__)); _extra={}
    for _f in ('sarge_phrases.json','frank_more.json','trigger_bank_dec10.json'):  # Dec 26: the Dec 10 trigger bank (162 needs, 2,527 phrases), Deeds ruling D-16  # Frank's later lists merge into Sarge's situations by label
        if not os.path.exists(os.path.join(_H,_f)): continue
        for x in json.load(open(os.path.join(_H,_f))):
            if x['label'] in _extra: _extra[x['label']]['ph']=sorted(set(_extra[x['label']]['ph']+x['ph'])); continue
            _extra[x['label']]=dict(x)
    for x in _extra.values():
        sits.append({'k':'sg:'+x['label'],'label':x['label'],'urgent':x['urgent'],'guides':[[g,titles.get(g,'')] for g in x['guides'] if g in have],'q':x['q'],'ph':sorted(set(x['ph']))})
    # Dec 17: everyday situations (Maxine + Annabelle): one search match per shelf, linked to its shelf page
    evp=f'{root}/data/everyday-situations.json'
    if os.path.exists(evp):
        byshelf=collections.OrderedDict()
        for eid,t,u,shelf,catn in json.load(open(evp))['items']:
            byshelf.setdefault(u,{'shelf':shelf,'cat':catn,'ph':[]})['ph'].append(t.lower().rstrip('?.!'))
        for u,v in byshelf.items():
            sits.append({'k':'ev:'+u,'label':v['shelf'],'urgent':False,'guides':[],'q':v['shelf'],'u':u,'ev':v['cat'],'ph':sorted(set(v['ph']+[v['shelf'].lower()]))})
    # Dec 31 Sarge (Tally's phone test): an emergency guide owns its phrases. 'my friend overdosed' must not tie with the general drug-and-alcohol guide.
    for _own in ('Overdose emergency',):
        _o=next((s for s in sits if s['label']==_own),None)
        if not _o: continue
        _set=set(_o['ph'])-{'naloxone','narcan','necesito narcan','need narcan'}
        for s in sits:
            if s is not _o: s['ph']=[p for p in s['ph'] if p not in _set]
    voc=collections.Counter()
    typo_words=set()
    for fr in frank:
        for p in fr.get('typo',[]): typo_words.update(W.findall(p.lower()))
    for s in sits:
        for p in s['ph']+[s['label']]: voc.update(W.findall(p.lower()))
    for t in titles.values(): voc.update(W.findall(t.lower()))
    try:
        for r in json.load(open(f'{root}/phase20-search-index.json')):
            voc.update(W.findall((r.get('title','')+' '+r.get('shelf','')).lower()))
    except Exception as e: print('index',county,e)
    clean=set()
    for s in sits:
        for p in s['ph']:
            if p not in sum([fr.get('typo',[]) for fr in frank],[]): clean.update(W.findall(p))
    # misspellings Frank listed stay matchable as phrases, but never count as "real words" for typo fixing
    vocab=sorted(w for w,c in voc.items() if len(w)>=3 and not w.isdigit() and not (w in typo_words and w not in clean and c<3))
    # Frank's listed misspellings -> the right word (closest word in the same situation's clean phrases)
    def ed(a,b):
        p=list(range(len(b)+1))
        for i in range(1,len(a)+1):
            c=[i]+[0]*len(b)
            for j in range(1,len(b)+1): c[j]=min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!=b[j-1]))
            p=c
        return p[-1]
    tmap={}
    for fr in frank:
        cw=set()
        for p in fr['ph']:
            if p not in fr.get('typo',[]): cw.update(W.findall(p))
        for p in fr.get('typo',[]):
            for w in W.findall(p):
                if w in cw or len(w)<4: continue
                best=min(cw,key=lambda x:(ed(w,x),-len(x))) if cw else None
                if best and ed(w,best)<=3 and best!=w: tmap[w]=best
    domain=sorted({w for fr in frank for p in fr['ph'] if p not in fr.get('typo',[]) for w in W.findall(p) if len(w)>=3})
    freq={w:voc[w] for w in vocab}
    # organization pages (Wiki Sarge's /org/ pages): title + "also known as" names
    orgs=[]
    import glob as _g, html as _h
    for f in sorted(_g.glob(f'{root}/org/*.html')):
        if f.endswith('index.html'): continue
        t=open(f,encoding='utf-8').read()
        m=re.search(r'<h1[^>]*>(.*?)</h1>',t,re.S); 
        if not m: continue
        title=_h.unescape(re.sub(r'<[^>]+>','',m.group(1))).strip()
        aka=re.search(r'[Aa]lso known as ([^;.)]+)',re.sub(r'<[^>]+>','',t)); aka=_h.unescape(aka.group(1)).strip() if aka else ''
        orgs.append(['/org/'+os.path.basename(f).replace('.html',''),title,aka])
        for w in re.findall(r'[a-z]+',(title+' '+aka).lower()):
            if len(w)>2 and w not in vocab: vocab.append(w); freq[w]=freq.get(w,0)+50
    out={'v':2,'orgs':orgs,'sits':sits,'vocab':vocab,'freq':[freq[w] for w in vocab],'domain':domain,'tmap':tmap,'guides':[[s,t] for s,t in sorted(titles.items())]}
    json.dump(out,open(f'{root}/data/search-brain.json','w'),ensure_ascii=False,separators=(',',':'))
    print(county,'sits',len(sits),'phrases',sum(len(s['ph']) for s in sits),'vocab',len(vocab),'guides',len(titles),'KB',os.path.getsize(f'{root}/data/search-brain.json')//1024)
