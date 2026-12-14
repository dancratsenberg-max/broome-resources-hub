#!/usr/bin/env python3
"""make_r79.py search <county> <config> <phase20-search.js (SQ-S5)> <out> | page <ask/index.html (SQ-S4 r74)> <out> | data <county> <config> <ask/data.js (SQ-S4)> <listings.json> <out>
Maxine "The Second Visit": "I already applied for HEAP", "I missed my interview", "they asked me for one more paper" now lead to that
county's HEAP office (HEAP words) or DSS (other benefits) on Search, and to a new Ask situation built only from those listings.
It never says to apply again. Idempotent."""
import sys, json, re
STATUS = r"""(?:already (?:applied|filed|sent|turned in)|applied (?:for|to|last|a)|check(?:ing)? (?:on )?(?:my |the )?(?:\w+ )?(?:application|status|case)|status of my|missed (?:\w+ ){0,2}(?:interview|appointment)|asked (?:me )?for (?:(?:a|one|another|more|some|my) ){0,2}(?:\w+ )?(?:document|paper|proof|form|pay ?stub)s?|(?:need|have) to send (?:in )?(?:(?:a|one|more|some) ){0,2}(?:document|paper|proof)s?|haven'?t heard back|waiting (?:to hear|on my application)|recertif\w*|renew (?:my|our)|renewal)"""
PROG = r"""(?:heap|heating|snap|food stamps|medicaid|benefits?|benfits?|temporary assistance|cash assistance|wic|ssi|ssdi|application|case|interview)"""
SIT = "I already applied: check my case, a missed interview, or a paper they asked for"
kind = sys.argv[1]
if kind == 'search':
    c, cfgp, src, out = sys.argv[2:6]; k = json.load(open(cfgp))[c]; s = open(src, encoding='utf-8').read()
    if '/*r79*/' not in s:
        FN = ("/*r79*/const A79=" + json.dumps(k) + ";function brhApp79(q){const t=' '+String(q||'').toLowerCase().replace(/[\u2019']/g,\"'\")+' ';"
              "if(!/\\b" + STATUS.replace('\\', '\\\\').replace('\\\\', '\\') + "/.test(t))return null;"
              "if(/\\b(?:heap|heating assistance|heat(?:ing)? (?:help|benefit))\\b/.test(t))return {q:'heating assistance',pins:A79.heap,r:/./};"
              "if(/\\b(?:snap|food stamps|medicaid|benefits?|temporary assistance|cash assistance|application|case|interview)\\b/.test(t))return {q:'social services',pins:A79.dss,r:/./};return null}\n")
        A1 = "const d=brhDeath69(query)||brhRes73(query)||brhErr75(query);"
        assert s.count(A1) == 1, 'needs SQ-S5 file'
        s = s.replace(A1, "const d=brhDeath69(query)||brhRes73(query)||brhApp79(query)||brhErr75(query);", 1)
        A2 = "function rank(query,rows,_n69){"
        s = s.replace(A2, FN + A2, 1)
    open(out, 'w', encoding='utf-8').write(s)
elif kind == 'page':
    src, out = sys.argv[2:4]; s = open(src, encoding='utf-8').read()
    if '/*r79*/' not in s:
        A5 = "const hit=concepts(q);"
        assert s.count(A5) == 1
        s = s.replace(A5, "const hit=concepts(q);/*r79*/if(/\\b" + STATUS + "/.test(norm(q))&&/\\b" + PROG + "\\b/.test(norm(q)))hit.applied=hit.applied||['(already applied)'];", 1)
        A3 = "LABEL={"
        s = s.replace(A3, "LABEL={applied:'a case you already started',", 1)
        A4 = "MANUAL={"
        s = s.replace(A4, "MANUAL={" + json.dumps(SIT) + ":['applied','money'],", 1)
    open(out, 'w', encoding='utf-8').write(s)
else:
    c, cfgp, dsrc, lsrc, out = sys.argv[2:7]; k = json.load(open(cfgp))[c]
    js = open(dsrc, encoding='utf-8').read(); H = json.loads(re.match(r'\s*window\.HUB\s*=\s*(\{.*\})\s*;?\s*$', js, re.S).group(1))
    if not any(x['t'] == SIT for x in H['sits']):
        L = {r['id']: r for r in json.load(open(lsrc, encoding='utf-8'))}; items = []
        for i in k['heap'] + k['dss']:
            x = L[i]; it = {'n': x['name']}
            ph = (x.get('phone') or '').split(';')[0].strip()
            if ph: it['p'] = ph
            w = (x.get('website') or '').strip()
            if re.match(r'https?://\S+$', w): it['w'] = w
            d = (x.get('description') or '').strip()
            if d: it['d'] = d[:220]
            it['id'] = i; items.append(it)
        H['sits'].append({'t': SIT, 'f': 'Money, Benefits & Documents', 'items': items, 'u': '/door/101-situations.html',
                          'd': 'Use the deadline and the phone number on your notice first. If you lost the notice, call the office below and ask about your case.'})
    open(out, 'w', encoding='utf-8').write('window.HUB=' + json.dumps(H, ensure_ascii=False, separators=(',', ':')) + ';\n')
