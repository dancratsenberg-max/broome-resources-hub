#!/usr/bin/env python3
import json,re,glob,os
rows=[]
for f in sorted(glob.glob('tools/tally_hand/doors2/*.md')):
    t=open(f,encoding='utf-8').read().replace('\\','')
    head=t.split('\n')[0]
    hl=head.lower()
    kind='third' if 'third pass' in hl else 'held' if 'held-door' in hl else 'second'
    cty='broome' if re.search(r'broome|BRM|ASP',head) else 'tioga' if re.search(r'tioga|TIO',head,re.I) else 'jefferson' if re.search(r'jefferson|JEF',head,re.I) else '?'
    for ln in t.split('\n')[1:]:
        ln=ln.strip()
        if not ln.startswith('- '): continue
        m=re.match(r'- ([A-Z]+-\d+)\s+(.*)$',ln)
        if not m: rows.append(dict(file=os.path.basename(f),raw=ln,bad=1)); continue
        rid,rest=m.groups()
        br=re.search(r'\[(.*?)\]',rest)
        ref=br.group(1) if br else ''
        if kind=='third':
            label=rest[:br.start()].strip() if br else ''
            b=re.search(r'\*\*(.*?)\*\*',rest); door=b.group(1) if b else ''
            tail=rest[b.end():] if b else ''
            q=label
        else:
            after=rest[br.end():].strip() if br else rest
            after=re.sub(r'^—\s*','',after)
            parts=re.split(r'\s+—\s+',after)
            q=parts[0].strip(); body=' — '.join(parts[1:])
            sm=re.split(r'\s*Sources?:\s*',body,maxsplit=1)
            door=sm[0].strip(); tail=sm[1] if len(sm)>1 else ''
        rows.append(dict(file=os.path.basename(f)[3:40],kind=kind,cty=cty,id=rid,ref=ref,q=q,door=door,tail=tail))
json.dump(rows,open('tools/tally_hand/doors2/rows.json','w'),ensure_ascii=False,indent=0)
import collections
print(len(rows),collections.Counter((r.get('kind'),r.get('cty')) for r in rows),sum(1 for r in rows if r.get('bad')))
