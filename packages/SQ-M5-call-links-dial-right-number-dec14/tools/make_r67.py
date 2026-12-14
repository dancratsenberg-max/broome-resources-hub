#!/usr/bin/env python3
"""make_r67.py topic|asset <in> <out> — call links dial only the first real phone number in a listing's phone text.
"607-771-8888 opt3; CPEP 607-762-2302" used to dial 60777188883; now dials +16077718888 and still shows the full text (opt3, CPEP).
Same change on all 3 Hubs. Idempotent."""
import sys
kind, src, out = sys.argv[1:4]
s = open(src, encoding='utf-8').read()
TELFN = r"""(s)=>{const m=String(s||'').match(/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/);if(m)return '+1'+m[1]+m[2]+m[3];const d=String(s||'').replace(/\D/g,'');return /^[2-9]11$/.test(d)?d:''}"""
if 'r67' not in s:
    if kind == 'topic':
        SEG = "${it.p?`<p><b>Call:</b> <a href=\"tel:${esc(it.p.split(/[;,]/)[0].replace(/[^\\d+]/g,''))}\">${esc(it.p)}</a></p>`:''}"
        assert s.count(SEG) == 1, 'topic call segment'
        NEW = "${/*r67*/it.p?((t)=>t?`<p><b>Call:</b> <a href=\"tel:${esc(t)}\">${esc(it.p)}</a></p>`:`<p><b>Call:</b> ${esc(it.p)}</p>`)((" + TELFN + ")(it.p)):''}"
        s = s.replace(SEG, NEW, 1)
    else:
        n = 0
        for old, new in (("esc(String(p).replace(/[^\\d+]/g,''))", "esc(brhTel67(p))"), ("esc(o.p.replace(/[^\\d+]/g,''))", "esc(brhTel67(o.p))")):
            n += s.count(old); s = s.replace(old, new)
        assert n == 1, 'asset tel expression count %d' % n
        s = "/*r67*/var brhTel67=" + TELFN + ";\n" + s
open(out, 'w', encoding='utf-8').write(s)
