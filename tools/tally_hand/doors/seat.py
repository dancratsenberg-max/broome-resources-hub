#!/usr/bin/env python3
import json,re,html,sys
K=json.load(open('tools/tally_hand/doors/keep.json')); DROP={27,31,32}
ANNA=('JEF-SIT-B013','JEF-SIT-B014','JEF-SIT-B015','JEF-SIT-B016')
done=[];skip=[]
for i,o in enumerate(K):
    if i in DROP: skip.append((i,'wrong door for the question')); continue
    c,slug,q,t=o['c'],o['slug'],o['q'],o['txt']
    if o['f'] not in ANNA and o['f']!='JEF-SIT-B017':
        t=re.split(r'\s+—\s+',t)[0]; t=re.sub(r'\s*(Each county|The county)[^.]*\.$','',t).strip()
    if not t.endswith(('.',')')): t+='.'
    t=t[0].upper()+t[1:]
    hp=f'staging/situations/{c}/html/{slug}.html'; sp=f'staging/situations/{c}/spec/{slug}.json'
    h=open(hp,encoding='utf-8').read()
    if html.escape(q,quote=True).replace('&#x27;','&#x27;') in h or q in h: skip.append((i,'question already on the guide')); continue
    m=re.search(r'(<div class="which">.*?)(</div></div>)',h,re.S)
    s=re.search(r'(<li id="s(\d+)">(?:(?!</ol>).)*</li>)(</ol>\s*<section class="review")',h,re.S) or re.search(r'(<li id="s(\d+)">(?:(?!</ol>).)*</li>)(</ol>)(?!.*<li id="s\d+")',h,re.S)
    if not m or not s: skip.append((i,'guide layout has no place for it')); continue
    n=max(int(x) for x in re.findall(r'<li id="s(\d+)"',h))+1
    urls=' ; '.join(o['urls'][:3]) or 'the office’s own page'
    srctxt=f'{q}: {urls}. Checked Dec 29, 2026.'
    sup=f'<sup><a href="#s{n}">{n}</a></sup>'
    row=f'<div><b>{html.escape(q,quote=True)}</b><p>{html.escape(t,quote=False)}{sup}</p></div>'
    h=h[:m.end(1)]+'</div>'+row[:-6]+h[m.end(1):] if False else h
    a=m.end(1)+len('</div>')   # after last inner </div>
    h=h[:a]+row+h[a:]
    s2=re.search(r'<li id="s%d">.*?</li>'%(n-1),h,re.S)
    h=h[:s2.end()]+f'<li id="s{n}">{html.escape(srctxt,quote=False)}</li>'+h[s2.end():]
    open(hp,'w',encoding='utf-8').write(h)
    try:
        j=json.load(open(sp,encoding='utf-8')); j.setdefault('which',[]).append([q,t+sup]); j.setdefault('sources',[]).append(srctxt)
        json.dump(j,open(sp,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    except FileNotFoundError: pass
    done.append((c,slug,q))
print(len(done),'seated;',len(skip),'skipped',skip)
json.dump(done,open('tools/tally_hand/doors/seated.json','w'),ensure_ascii=False,indent=0)
