import json,re,html
def polish(t):
    t=re.sub(r' door(?=\s*(?:/|[.;)]|$))','',t)
    t=t.replace(' (Broome/Tioga/Jefferson)','')
    return t
def seat(c,slug,q,t,urls,date='Dec 29, 2026'):
    hp=f'staging/situations/{c}/html/{slug}.html'; sp=f'staging/situations/{c}/spec/{slug}.json'
    h=open(hp,encoding='utf-8').read()
    if html.escape(q,quote=True) in h or q in h: return 'question already on the guide'
    m=re.search(r'(<div class="which">.*?)(</div></div>)',h,re.S)
    ids=[int(x) for x in re.findall(r'<li id="s(\d+)"',h)]
    if not m or not ids: return 'guide layout has no place for it'
    n=max(ids)+1
    srctxt=f'{q}: {" ; ".join(urls[:3]) or "the office’s own page"}. Checked {date}.'
    sup=f'<sup><a href="#s{n}">{n}</a></sup>'
    row=f'<div><b>{html.escape(q,quote=True)}</b><p>{html.escape(t,quote=False)}{sup}</p></div>'
    a=m.end(1)+len('</div>')
    h=h[:a]+row+h[a:]
    s2=re.search(r'<li id="s%d">.*?</li>'%(n-1),h,re.S)
    if not s2: return 'source list not found'
    h=h[:s2.end()]+f'<li id="s{n}">{html.escape(srctxt,quote=False)}</li>'+h[s2.end():]
    open(hp,'w',encoding='utf-8').write(h)
    try:
        j=json.load(open(sp,encoding='utf-8')); j.setdefault('which',[]).append([q,t+sup]); j.setdefault('sources',[]).append(srctxt)
        json.dump(j,open(sp,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    except FileNotFoundError: pass
    return 'ok'
