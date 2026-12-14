#!/usr/bin/env python3
"""make_r92.py <SQ-T1 02_files dir> <r92 packet dir>
Builds topics/safety-and-crisis-help.html for broome, tioga, jefferson on top of SQ-T1 (r71).
Inputs: tpl/sr92.css, tpl/sr92.js, tpl/strip.html, 01_config/<county>-sr92-config.json. Masters are never read or written."""
import json,os,sys
BASE,PK=sys.argv[1],sys.argv[2]
def rd(p):
    with open(p,encoding='utf-8') as f:return f.read()
CSS,JS,STRIP=rd(os.path.join(PK,'tpl/sr92.css')),rd(os.path.join(PK,'tpl/sr92.js')),rd(os.path.join(PK,'tpl/strip.html'))
def rep1(s,a,b):
    assert s.count(a)==1,(a[:60],s.count(a));return s.replace(a,b)
def build(P,cfg):
    P=rep1(P,'</head>','<style id="safety-r92">'+CSS+'</style>\n</head>')
    P=rep1(P,'<!-- /BRH SHELL TOP -->','<!-- /BRH SHELL TOP -->\n'+STRIP)
    a='<div class="sug brhg-glass" id="sug" role="listbox"></div>'
    P=rep1(P,a,'<button type="submit" class="brhg-pill brhg-pill--gold sr92-go">Search</button><a class="brhg-pill brhg-pill--gold sr92-ask" href="../ask/index.html">Ask the Hub</a>\n   '+a)
    i=P.find(a);k=P.find('</form>',i)+len('</form>')
    P=P[:k]+'\n  <p class="sr92-how">Search: type a word to find listings on this page. Ask the Hub: type your question in your own words.</p>'+P[k:]
    P=rep1(P,'<div id="shelves"></div>','<div id="shelves"></div>\n   <p class="sr92-tellrow"><a class="brhg-pill sr92-tell" href="/tools/contact.html">Tell us what’s missing</a></p>')
    c=json.dumps(cfg,ensure_ascii=False).replace('</','<\\/')
    P=rep1(P,'<script src="../assets/brh-schedule.js"></script>','<script id="safety-r92-js">window.SR92CFG='+c+';\n'+JS+'</script>\n<script src="../assets/brh-schedule.js"></script>')
    P=rep1(P,'TOOLS=C.tools||[];','TOOLS=SR92.tools(C.tools||[]);')
    P=rep1(P,'ALL=SHELVES.flatMap(s=>s.items);ALL.forEach(normSch);','SR92.prep(SHELVES);ALL=SR92.uniq(SHELVES.flatMap(s=>s.items));ALL.forEach(normSch);')
    P=rep1(P,'if(!ignoreShelf&&st.shelf&&it.sh!==st.shelf)return false;','if(!ignoreShelf&&st.shelf&&!SR92.inShelf(it,st.shelf))return false;')
    i=P.find('function shelfItems(no)');e=P.find('\n',i);seg=P[i:e];a3='.sort((a,b)=>a.n.localeCompare(b.n))}'
    assert seg.count(a3)==1
    P=P[:i]+seg.replace(a3,'.sort(SR92.rank)}')+P[e:]
    P=rep1(P,"if(st.sort==='az'||(st.sort==='rel'&&!T.length))r.sort((a,b)=>a.it.n.localeCompare(b.it.n));","if(st.sort==='az')r.sort((a,b)=>a.it.n.localeCompare(b.it.n));\n else if(st.sort==='rel'&&!T.length)r.sort((a,b)=>SR92.rank(a.it,b.it));")
    P=rep1(P,"SHELVES.filter(s=>s.items.length&&s.no!=='19.99'&&s.slug!=='unsorted').length","SR92.topicCount(SHELVES)")
    P=rep1(P,"ct==='empty'?'We don\\'t have them yet'","ct==='empty'?SR92.emptyLabel(s)")
    P=rep1(P,"'<p class=\"empty\">We don\\'t have these yet. Know one? <a href=\"/tools/contact.html\">Tell us</a>.</p>'","SR92.emptyBody(s)")
    i=P.find('function card(it)');e=P.find('\nfunction',i+5);seg=P[i:e]
    a1='<div class="sn">${hl(it.d||\'\')}</div></button><div class="det">';a2="${it.p?`<span>${esc(it.p)}</span>`:''}"
    assert seg.count(a1)==1 and seg.count(a2)==1
    seg=seg.replace(a1,'<div class="sn">${hl(it.d||\'\')}</div></button>${SR92.faceCall(it)}<div class="det">${SR92.det(it)}').replace(a2,"${it.p&&!SR92.hasCall(it)?`<span>${esc(it.p)}</span>`:''}")
    return P[:i]+seg+P[e:]
for c in ('broome','tioga','jefferson'):
    src=os.path.join(BASE,c,'topics/safety-and-crisis-help.html');P=rd(src)
    assert 'safety-r92' not in P,'already patched: '+src
    out=build(P,json.loads(rd(os.path.join(PK,'01_config',c+'-sr92-config.json'))))
    d=os.path.join(PK,'02_files',c,'topics');os.makedirs(d,exist_ok=True)
    with open(os.path.join(d,'safety-and-crisis-help.html'),'w',encoding='utf-8') as f:f.write(out)
    print(c,len(P),'->',len(out))
