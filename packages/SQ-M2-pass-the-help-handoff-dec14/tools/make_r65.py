#!/usr/bin/env python3
"""make_r65.py card-tools <in> <out> | mylist <county> <in> <out> | events <in> <out>   (idempotent)"""
import sys
kind = sys.argv[1]
def rw(src, out, fn):
    s = open(src, encoding='utf-8').read()
    if '/*r65*/' not in s: s = fn(s)
    open(out, 'w', encoding='utf-8').write(s)
def card_tools(s):
    A = "function link(){const u=new URL(location.href);if(card.id)u.hash=card.id;return u.href}"
    assert s.count(A) == 1, 'link anchor'
    return s.replace(A, "function link(){/*r65: a search result card links to its own card page, not the results page*/if(!card.id){const a=card.querySelector('b a[href],h2 a[href],h3 a[href]');if(a){try{const v=new URL(a.getAttribute('href'),location.href);if(v.origin===location.origin&&v.hash)return v.href}catch(e){}}}const u=new URL(location.href);if(card.id)u.hash=card.id;return u.href}", 1)
def mylist(county):
    def f(s):
        A1 = "function realDetails(){"
        assert s.count(A1) == 1, 'realDetails anchor'
        s = s.replace(A1, "let CL65=null;/*r65*/function cardLink65(id){try{if(!CL65||!CL65.p||!CL65.i)return '';const k=CL65.i[id];if(k==null||!CL65.p[k])return '';const h=CL65.p[k];return location.origin+'/'+h+(h.indexOf('#')<0&&/^[A-Za-z]{1,3}-[0-9A-Za-z]+$/.test(String(id))?'#r-'+id:'')}catch(e){return ''}}\n" + A1, 1)
        A2 = "return Promise.all([get('/data/" + county + "/listings.json'),get('/data/events96-saved.json')]).then(([a,b])=>{"
        assert s.count(A2) == 1, 'promise anchor'
        s = s.replace(A2, "const getO65=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(()=>null);return Promise.all([get('/data/" + county + "/listings.json'),get('/data/events96-saved.json'),getO65('/data/" + county + "/card-links.json')]).then(([a,b,cl])=>{CL65=(cl&&typeof cl==='object')?cl:null;", 1)
        A3 = "const pl=(S.saved||[]).map(id=>L[id]&&L[id].n).filter(Boolean);if(pl.length)o+='\\nMy saved places\\n'+pl.map(x=>'- '+x).join('\\n')+'\\n';"
        assert s.count(A3) == 1, 'planText anchor'
        s = s.replace(A3, "const pl=(S.saved||[]).filter(id=>L[id]&&L[id].n).map(id=>{const x=L[id],u=cardLink65(id);return x.n+(x.p?', '+x.p:'')+(u?'\\n  '+u:'')});if(pl.length)o+='\\nMy saved places\\n'+pl.map(x=>'- '+x).join('\\n')+'\\n';", 1)
        return s
    return f
def events(s):
    A = "'DESCRIPTION:'+((e.desc||'')+' '+(e.url||'')).replace(/[,;\\n]/g,' '),"
    assert s.count(A) == 1, 'events anchor'
    B = "(s&&e.en?'DTEND:'+dt+'T'+e.en.replace(':','')+'00':null),'DESCRIPTION:'+((s&&!e.en?'End time not listed - check with the organizer. ':'')+(e.desc||'')+' '+(e.url||'')).replace(/[,;\\n]/g,' '),/*r65*/"
    s = s.replace(A, B, 1)
    A2 = "'END:VEVENT','END:VCALENDAR'].join('\\r\\n');"
    assert s.count(A2) == 1, 'join anchor'
    return s.replace(A2, "'END:VEVENT','END:VCALENDAR'].filter(Boolean).join('\\r\\n');", 1)
if kind == 'card-tools': rw(sys.argv[2], sys.argv[3], card_tools)
elif kind == 'mylist': rw(sys.argv[3], sys.argv[4], mylist(sys.argv[2]))
elif kind == 'events': rw(sys.argv[2], sys.argv[3], events)
