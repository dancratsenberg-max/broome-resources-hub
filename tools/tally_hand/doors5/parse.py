#!/usr/bin/env python3
import json,re,glob,os
rows=[]
URL=re.compile(r'https?://\S+')
def cut(door):
    urls=[u.rstrip('.,;)*') for u in URL.findall(door)]
    d=URL.sub('',door).replace('**','')
    d=re.sub(r'\s*Sources?:.*$','',d); d=re.sub(r'\s+—\s*$','',d.strip()); d=re.sub(r'\s*[,—]\s*$','',d.strip())
    d=re.sub(r'\s+—\s+',', ',d)
    return re.sub(r'\s{2,}',' ',d).strip(' ;,.'),' '.join(urls)
for f in sorted(glob.glob('tools/tally_hand/doors5/*.md')):
    t=open(f,encoding='utf-8').read().replace('\\','')
    head=t.split('\n')[0]
    hc='broome' if 'Broome' in head else 'tioga' if 'Tioga' in head else 'jefferson' if 'Jefferson' in head else '?'
    if 'wiki pages' in head:
        for blk in re.split(r'\n## ',t)[1:]:
            rid=blk.split(' ')[0]
            g=lambda k: (re.search(r'\n%s\. [^:]+:\s*(.*)'%k,blk) or [None,''])[1].strip()
            door,u1=cut(g(4)); fb,u2=cut(g(10))
            fb=re.sub(r'\s*\([^)]*flagged[^)]*\)','',fb)
            rows.append(dict(file=os.path.basename(f),cty=g(2).lower(),id=rid,ref=g(3),q=g(1),door=door+'; '+fb,tail=u1+' '+u2,grade=blk.strip().split('\n')[-1]))
    else:
        for ln in t.split('\n'):
            m=re.match(r'- ([A-Z]+-\d+)\s+\[[^\]]*\]\s*(.*?)\s*\|\s*guide:\s*(.*?)\s*\|\s*(.*)$',ln.strip())
            if not m: continue
            rid,q,ref,rest=m.groups()
            k=re.search(r'(?:FIX|fix):\s*(.*)',rest); body=k.group(1) if k else rest
            body=re.split(r'\s*Wrong:|\s*\|\s*source:|\s*\|\s*own/official|\s*\|\s*checked',body)[0]
            door,u=cut(body)
            u+=' '+' '.join(URL.findall(rest))
            rows.append(dict(file=os.path.basename(f),cty=hc,id=rid,ref=ref,q=q,door=door,tail=u))
json.dump(rows,open('tools/tally_hand/doors5/rows.json','w'),ensure_ascii=False,indent=0)
print(len(rows))
for r in rows[:3]+rows[-9:]: print(r['id'],r['cty'],'|',r['q'][:40],'|',r['door'][:150],'|',r['tail'][:60])
