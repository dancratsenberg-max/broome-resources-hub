#!/usr/bin/env python3
"""Apply hand-read Tally fix rows to the masters.
Line format:  n | IDs or * | op; op; ...
ops: phone= addr= name= text= add= web= hours= town= lead= addphone= rmphone= pull[=why] into=ID hide show sh+=slug sh-=substr who= apply= skip=why
"""
import json,re,sys
D='Dec 29, 2026'; IDR=r'(?:P|TI|JE)-[A-Z]*\d+[A-Z]?'
U=json.load(open('/tmp/batch6_left.json'))
CO={'P':'broome','TI':'tioga','JE':'jefferson'}
MS={c:json.load(open(f'masters/{c}.json')) for c in CO.values()}; M={c:{r['id']:r for r in MS[c]} for c in MS}
SL={c:{s for r in MS[c] for s in (r.get('shelves') or [])} for c in MS}
HOLD=re.compile(r'rise-ny|anewhopecenter|vacjc|\bRISE\b|A New Hope|Victims Assistance Center|cvac',re.I)
def rec(i): return M[CO[i.split('-')[0]]].get(i)
def setf(r,k,v):
    if r.get(k)==v: return
    if k+'_was' not in r and r.get(k) not in (None,''): r[k+'_was']=r[k]
    r[k]=v
def digits(s): return re.sub(r'\D','',s)[-10:]
def parts(p): return [q.strip() for q in re.split(r'\s+or\s+|\s*[;/]\s*',p or '') if q.strip()]
log=[]; skipped=[]
for line in open(sys.argv[1],encoding='utf-8'):
    line=line.rstrip('\n')
    if not line.strip() or line.startswith('//'): continue
    n,ids,ops=[x.strip() for x in line.split('|',2)]; n=int(n); u=U[n]; src=u[4]; wrong=u[2]
    idl=re.findall(IDR,u[1]) if ids=='*' else re.findall(IDR,ids)
    rs=[rec(i) for i in idl if rec(i)]
    miss=[i for i in idl if not rec(i)]
    if miss: log.append(f'#{n} missing {miss}')
    if any(HOLD.search(json.dumps(r,ensure_ascii=False)) for r in rs): skipped.append((n,'HELD')); continue
    for op in [o.strip() for o in re.split(r';\s*(?=(?:(?:phone|addr|name|text|add|web|hours|town|lead|addphone|rmphone|pull|into|hide|show|who|apply|skip|move|sub|cut|email|noext|pre)\b|sh\+=|sh-=))',ops) if o.strip()]:
        k,_,v=op.partition('='); k=k.strip(); v=v.strip()
        if k=='skip': skipped.append((n,v)); continue
        for r in rs:
            if r.get('pulled') and k not in ('pull','into'): continue
            c=CO[r['id'].split('-')[0]]
            if k=='phone': setf(r,'phone',v)
            elif k=='addr': setf(r,'address',v); r.pop('hide_street',None) if v else None
            elif k=='name': setf(r,'name',v)
            elif k=='web': setf(r,'website',v)
            elif k=='hours': setf(r,'hours',v)
            elif k=='town': setf(r,'town',v)
            elif k=='who': setf(r,'who',v)
            elif k=='apply': setf(r,'apply',v)
            elif k=='text':
                for f in ('description','what'):
                    if r.get(f) or f=='description': setf(r,f,v)
                if r.get('overview'): setf(r,'overview',v)
            elif k=='add':
                for f in ('description','what'):
                    t=(r.get(f) or '').strip()
                    if (t or f=='description') and v not in t: setf(r,f,(t+' '+v).strip())
            elif k=='lead': setf(r,'phone',' or '.join([v]+[q for q in parts(r.get('phone')) if digits(q)!=digits(v)]))
            elif k=='addphone':
                if digits(v) not in digits(''.join(parts(r.get('phone')))) and all(digits(q)!=digits(v) for q in parts(r.get('phone'))): setf(r,'phone',' or '.join(parts(r.get('phone'))+[v]))
            elif k=='rmphone': setf(r,'phone',' or '.join(q for q in parts(r.get('phone')) if digits(q)!=digits(v)))
            elif k=='hide': r['hide_street']=True
            elif k=='show': r.pop('hide_street',None)
            elif k=='pull': r['pulled']=True; r['pull_reason']=f'{(v or wrong)[:300]} Source: {src[:140]} ({D}, Sarge; Tally fixes)'
            elif k=='into':
                b=rec(v)
                if r is b or not b or b.get('pulled'):
                    if not b or b.get('pulled'): log.append(f'#{n} into target bad {v}')
                    continue
                for f in ('phone','website','hours','email','address'):
                    if not (b.get(f) or '').strip() and (r.get(f) or '').strip(): b[f]=r[f]
                sh=[s for s in (r.get('shelves') or []) if s not in (b.get('shelves') or [])]
                if sh: b.setdefault('shelves_was',list(b.get('shelves') or [])); b['shelves']=list(b.get('shelves') or [])+sh
                b['refresh_card']=True; b['search_refresh']=True
                r['pulled']=True; r['merged_into']=v; r['pull_reason']=f'{wrong[:300]} Source: {src[:140]} ({D}, Sarge; Tally fixes)'
            elif k=='sh+':
                if v not in SL[c]: log.append(f'#{n} NEW shelf {v} ({c})')
                if v not in (r.get('shelves') or []): r.setdefault('shelves_was',list(r.get('shelves') or [])); r['shelves']=list(r.get('shelves') or [])+[v]
            elif k=='sh-':
                keep=[s for s in (r.get('shelves') or []) if v not in s]
                if len(keep)!=len(r.get('shelves') or []): r.setdefault('shelves_was',list(r.get('shelves') or [])); r['shelves']=keep
                else: log.append(f'#{n} sh- no match {v} on {r["id"]} {r.get("shelves")}')
            elif k=='email': setf(r,'email',v)
            elif k=='noext': setf(r,'phone',re.sub(r'\s*(?:,|;)?\s*(?:ext\.?|x|extension)\s*\d+','',r.get('phone') or '',flags=re.I).strip())
            elif k=='pre':
                for f in ('description','what'):
                    t=(r.get(f) or '').strip()
                    if (t or f=='description') and v not in t: setf(r,f,(v+' '+t).strip())
            elif k=='sub':
                a,_,b=v.partition('=>'); hit=False
                for f in ('name','description','what','overview','hours','address','who','apply','phone','services','schedule'):
                    if isinstance(r.get(f),str) and a in r[f]: setf(r,f,re.sub(r'\s{2,}',' ',r[f].replace(a,b)).strip()); hit=True
                if not hit: log.append(f'#{n} sub no match on {r["id"]}: {a[:40]}')
            elif k=='cut':
                hit=False
                for f in ('description','what','overview','hours','who','apply'):
                    if isinstance(r.get(f),str) and re.search(v,r[f]):
                        setf(r,f,re.sub(r'\s{2,}',' ',re.sub(r'[^.!?]*(?:'+v+r')[^.!?]*[.!?]?',' ',r[f])).strip()); hit=True
                if not hit: log.append(f'#{n} cut no match on {r["id"]}: {v[:40]}')
            elif k=='move':
                tc=v; pre={'broome':'P','tioga':'TI','jefferson':'JE'}[tc]
                dup=next((x for x in MS[tc] if not x.get('pulled') and (x.get('name') or '').strip().lower()==(r.get('name') or '').strip().lower()),None)
                if not dup:
                    nid=f"{pre}-M{sum(1 for x in MS[tc] if re.match(pre+r'-M\d',x['id']))+1:04d}"
                    import copy; nr=copy.deepcopy(r); nr['id']=nid; nr['moved_from']=r['id']; nr['refresh_card']=True; nr['search_refresh']=True; nr['date_checked']='2026-12-29'
                    for kk in ('pulled','pull_reason','merged_into'): nr.pop(kk,None)
                    MS[tc].append(nr); M[tc][nid]=nr; log.append(f'#{n} moved {r["id"]} -> {nid}')
                else: log.append(f'#{n} {r["id"]} already in {tc} as {dup["id"]}')
                r['pulled']=True; r['pull_reason']=f'Belongs to {tc.title()} County, moved there. {wrong[:200]} ({D}, Sarge; Tally fixes)'
            else: log.append(f'#{n} unknown op {k}')
            if not r.get('pulled'):
                r['refresh_card']=True; r['search_refresh']=True; r['date_checked']='2026-12-29'
                nt=f'{D}: corrected from {src[:140]}'
                if nt not in (r.get('fix_note') or ''): r['fix_note']=((r.get('fix_note')+' ') if r.get('fix_note') else '')+nt
for c in MS: json.dump(MS[c],open(f'masters/{c}.json','w'),indent=1,ensure_ascii=False)
print('\n'.join(log)); print('skipped',skipped)
