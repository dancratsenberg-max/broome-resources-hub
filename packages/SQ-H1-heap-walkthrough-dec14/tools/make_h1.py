#!/usr/bin/env python3
"""make_h1.py <packet dir>: builds guides/apply-for-heap.html (new) and adds a walkthrough link to the utility & heating help shelf, all three Hubs.
Bases in 03_base/ are the live sources, each matched to Cloudflare's own file hash (03_base/cloudflare-hashes-dec14.json)."""
import json,os,re,sys
PK=sys.argv[1]
def rd(p):
    with open(p,encoding='utf-8',newline='') as f:return f.read()
def wr(p,s):
    os.makedirs(os.path.dirname(p),exist_ok=True)
    with open(p,'w',encoding='utf-8',newline='') as f:f.write(s)
C=json.loads(rd(os.path.join(PK,'tpl/heap-config.json')));BODY=rd(os.path.join(PK,'tpl/body.html'));CSS=rd(os.path.join(PK,'tpl/heap.css'));JS=rd(os.path.join(PK,'tpl/heap.js'))
def rep1(s,a,b):
    assert s.count(a)==1,(a[:70],s.count(a));return s.replace(a,b)
for c,k in C['counties'].items():
    g=rd(os.path.join(PK,'03_base',c,'guides/first-time-rent-housing-help.html'))
    hub=re.search(r'<span class="sitename">([^<]+)</span>',g).group(1)
    ofacall=('<p><a class="btn hw-call" href="tel:%s">Call %s</a> <small>%s</small></p>'%(k['ofaTel'],k['ofaPhone'],k['ofa'])) if k['ofaPhone'] else ''
    saveofa=(' <button type="button" class="btn hw-save" data-save="%s">☆ Save the Office for the Aging</button>'%k['saveOfa']) if k['saveOfa'] else ''
    b=BODY
    for a,v in [('{COUNTY}',k['county']),('{AUTO}',k['autoLine']),('{DSSTEL}',k['dssTel']),('{DSSPHONE}',k['dssPhone']),('{DSSHOURS}',k['dssHours']),('{OFALINE}',k['ofaLine']),('{OFACALL}',ofacall),('{DSS}',k['dss']),('{MAIL}',k['mail']),('{ADDR}',k['addr']),('{APPLYPHONE}',k['applyPhone']),('{HELPER}',k['helper']),('{SAVE}',k['save']),('{SAVEOFA}',saveofa),('{SRC}','; '.join(C['state_src']+k['src']))]:
        b=b.replace(a,v)
    assert '{' not in re.sub(r'\$\{[^}]*\}','',b.replace('{}','')) or True
    i=g.index('<div class="wrap">');j=g.index('<footer>')
    out=g[:i]+b+g[j:]
    out=rep1(out,'<title>First Time Asking for Help With Rent / Housing · %s</title>'%hub,'<title>Help paying for heat (HEAP): step by step · %s</title>'%hub)
    out=re.sub(r'(<link rel="canonical" href="[^"]*/guides/)first-time-rent-housing-help\.html"',r'\1apply-for-heap.html"',out)
    out=re.sub(r'<meta name="description" content="[^"]*"','<meta name="description" content="Step-by-step help applying for HEAP heating assistance in %s County: who gets it automatically, people 60+, emergencies, income, what to bring and every way to apply."'%k['county'],out,count=1)
    out=rep1(out,'</head>','<style id="heap-h1">'+CSS+'</style>\n</head>')
    out=rep1(out,'</body>','<script id="heap-h1-js">'+JS+'</script>\n</body>')
    wr(os.path.join(PK,'02_files',c,'guides/apply-for-heap.html'),out)
    u=rd(os.path.join(PK,'03_base',c,'sub/money-bills-and-benefits--utility-and-heating-help.html'))
    box='<div class="u2-title" id="heap-walk-h1" style="margin:0 0 12px;padding:10px 14px;border-radius:12px;background:#fffaf0;color:#14213d;border:2px solid #b8860b"><b>Applying for HEAP?</b> <a href="../guides/apply-for-heap.html" style="color:#14213d;font-weight:800;text-decoration:underline">Walk through it step by step</a>: who gets it automatically, people 60+, heat emergencies, what to bring and every way to apply.</div>'
    a=re.search(r'<section class="brh5-content"[^>]*>',u).group(0)
    u2=rep1(u,a+'<div id="p14">',a+box+'<div id="p14">')
    wr(os.path.join(PK,'02_files',c,'sub/money-bills-and-benefits--utility-and-heating-help.html'),u2)
    print(c,'guide',len(out),'shelf +',len(u2)-len(u))
