#!/usr/bin/env python3
"""check_r92_rest.py <SQ-T1 02_files dir> <r92 packet dir>: removes every r92 insertion and confirms the rest of each page is byte-for-byte the SQ-T1 file."""
import re,sys,os
def rd(p):
    with open(p,encoding='utf-8') as f:return f.read()
def unbuild(P):
    P=re.sub(r'<style id="safety-r92">[\s\S]*?</style>\n','',P,count=1)
    P=re.sub(r'\n<!-- r92 Dan Dec 14 2026: crisis call strip[\s\S]*?</section>\n','',P,count=1)
    P=P.replace('<button type="submit" class="brhg-pill brhg-pill--gold sr92-go">Search</button><a class="brhg-pill brhg-pill--gold sr92-ask" href="../ask/index.html">Ask the Hub</a>\n   ','')
    P=re.sub(r'\n  <p class="sr92-how">[^<]*</p>','',P,count=1)
    P=P.replace('\n   <p class="sr92-tellrow"><a class="brhg-pill sr92-tell" href="/tools/contact.html">Tell us what’s missing</a></p>','')
    P=re.sub(r'<script id="safety-r92-js">[\s\S]*?</script>\n','',P,count=1)
    for a,b in [('TOOLS=SR92.tools(C.tools||[]);','TOOLS=C.tools||[];'),('SR92.prep(SHELVES);ALL=SR92.uniq(SHELVES.flatMap(s=>s.items));','ALL=SHELVES.flatMap(s=>s.items);'),('if(!ignoreShelf&&st.shelf&&!SR92.inShelf(it,st.shelf))return false;','if(!ignoreShelf&&st.shelf&&it.sh!==st.shelf)return false;'),('&&(!f||it.n.toLowerCase().includes(f))).sort(SR92.rank)}','&&(!f||it.n.toLowerCase().includes(f))).sort((a,b)=>a.n.localeCompare(b.n))}'),("if(st.sort==='az')r.sort((a,b)=>a.it.n.localeCompare(b.it.n));\n else if(st.sort==='rel'&&!T.length)r.sort((a,b)=>SR92.rank(a.it,b.it));","if(st.sort==='az'||(st.sort==='rel'&&!T.length))r.sort((a,b)=>a.it.n.localeCompare(b.it.n));"),("SR92.topicCount(SHELVES)","SHELVES.filter(s=>s.items.length&&s.no!=='19.99'&&s.slug!=='unsorted').length"),("ct==='empty'?SR92.emptyLabel(s)","ct==='empty'?'We don\\'t have them yet'"),("SR92.emptyBody(s)","'<p class=\"empty\">We don\\'t have these yet. Know one? <a href=\"/tools/contact.html\">Tell us</a>.</p>'"),('${SR92.faceCall(it)}',''),('${SR92.det(it)}',''),("${it.p&&!SR92.hasCall(it)?`","${it.p?`")]:
        P=P.replace(a,b)
    return P
bad=0
for c in ('broome','tioga','jefferson'):
    a=unbuild(rd(os.path.join(sys.argv[2],'02_files',c,'topics/safety-and-crisis-help.html')));b=rd(os.path.join(sys.argv[1],c,'topics/safety-and-crisis-help.html'))
    print(c,'rest of page = SQ-T1 file:',a==b);bad+=a!=b
sys.exit(1 if bad else 0)
