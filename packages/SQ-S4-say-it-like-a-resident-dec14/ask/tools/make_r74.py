#!/usr/bin/env python3
"""make_r74.py page <ask/index.html (SQ-A2)> <out> | data <county> <ask/data.js> <listings.json> <ids comma list> <out>
Ask: (1) "someone at home is scaring me" and similar plain safety sentences now open the safety panel (was: zero matches);
(2) "my benfits got cut off" (typos ok) finds a new situation built ONLY from that county's own listings: the county DSS and
benefits-appeal / legal-aid help. Idempotent."""
import sys, json, re
kind = sys.argv[1]
SIT = "My benefits were cut off, reduced or denied"
if kind == 'page':
    src, out = sys.argv[2], sys.argv[3]; s = open(src, encoding='utf-8').read()
    if '/*r74*/' not in s:
        A1 = "const SAFETY=["
        assert s.count(A1) == 1, 'safety anchor'
        s = s.replace(A1, "const SAFETY=[/*r74*/new RegExp('scar(ing|es|ed) me'),new RegExp('(someone|somebody|he|she|they|my (partner|husband|wife|boyfriend|girlfriend|ex|dad|mom|father|mother|brother|sister|roommate)) (hurts|hurt|threatens|threatened|is hurting|is threatening) me'),new RegExp('threaten\\\\w* (me|to (hurt|kill) me)'),new RegExp(\"(not|don'?t feel|do not feel) safe (at|in my) home\"),new RegExp('asust'),new RegExp('me (amenaza|lastima)'),new RegExp('tengo miedo'),", 1)
        A2 = " money:['money',"
        assert s.count(A2) == 1, 'money anchor'
        s = s.replace(A2, " benefitcut:['benfits','benifits','benefts','benefits cut','benefits got cut','benefits were cut','benefits stopped','benefits denied','benefits ended','benefits reduced','lost my benefits','cut my benefits','case closed','closed my case','fair hearing','sanction','snap cut','snap stopped','lost my snap','food stamps cut','medicaid cut','medicaid stopped','medicaid denied','lost my medicaid','me cortaron','beneficios'],/*r74*/\n" + A2, 1)
        A5 = "const hit=concepts(q);"
        assert s.count(A5) == 1, 'hit anchor'
        s = s.replace(A5, "const hit=concepts(q);/*r74*/if(/(snap|food stamps|medicaid|ssi|ssdi|benefits?|benfits?|benifits?|cash assistance|temporary assistance|public assistance|wic)\\b.*\\b(cut|stopped|denied|ended|closed|reduced|terminated|sanction\\w*|taken away)/.test(norm(q)))hit.benefitcut=hit.benefitcut||['(benefits cut)'];", 1)
        A3 = "LABEL={"
        assert s.count(A3) == 1, 'label anchor'
        s = s.replace(A3, "LABEL={benefitcut:'benefits that were cut off',", 1)
        A4 = "MANUAL={"
        assert s.count(A4) == 1, 'manual anchor'
        s = s.replace(A4, "MANUAL={" + json.dumps(SIT) + ":['benefitcut','money'],", 1)
    open(out, 'w', encoding='utf-8').write(s)
else:
    county, dsrc, lsrc, ids, out = sys.argv[2:7]
    js = open(dsrc, encoding='utf-8').read()
    H = json.loads(re.match(r'\s*window\.HUB\s*=\s*(\{.*\})\s*;?\s*$', js, re.S).group(1))
    if not any(x['t'] == SIT for x in H['sits']):
        L = {r['id']: r for r in json.load(open(lsrc, encoding='utf-8'))}
        items = []
        for i in ids.split(','):
            x = L[i]; it = {'n': x['name']}
            ph = (x.get('phone') or '').split(';')[0].strip()
            if ph: it['p'] = ph
            w = (x.get('website') or '').strip()
            if re.match(r'https?://\S+$', w): it['w'] = w
            d = (x.get('description') or '').strip()
            if d: it['d'] = d[:220]
            it['id'] = i; items.append(it)
        H['sits'].append({'t': SIT, 'f': 'Money, Benefits & Documents', 'items': items, 'u': '/door/101-situations.html',
                          'd': 'Call the county first and ask why, and by what date you can ask for a fair hearing. Legal help is free if you qualify.'})
    open(out, 'w', encoding='utf-8').write('window.HUB=' + json.dumps(H, ensure_ascii=False, separators=(',', ':')) + ';\n')
