#!/usr/bin/env python3
"""test_j2.py <packet> <dir with <county>-listings.json> - Johnny blockers 2: Ask routing, search links, pantry typo. All 3 Hubs."""
import sys, os, re, json, subprocess, difflib
P, LD = sys.argv[1:3]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
QS = ["A child told me they were abused", "my daughter's coach touched her", "I think my neighbor is neglecting their kids", "my son hits me", "my teenage son abuses me",
      "my boyfriend hits me and I'm scared", "I don't want to be alive anymore", "My child is autistic and needs support", "my child has a developmental delay",
      "My child is struggling after a move or family change", "our family is moving and my son is anxious", "I'm a caregiver and need overnight respite",
      "I take care of my mom and need a break", "food pantrie", "food pantry", "help with moving costs", "maybe a movie this weekend", "I need a place to sleep tonight",
      "necesito comida hoy para mis hijos", "My power is about to get shut off. Who can help?", "struggling to pay rent"]
json.dump(QS, open('/tmp/j2qs.json', 'w'))
def ask(c, which):
    base = os.path.join(P, '03_check', 'live-dec14', c, 'ask')
    idx = os.path.join(P, '02_files', c, 'ask', 'index.html') if which == 'new' else os.path.join(base, 'index.html')
    extra = [os.path.join(P, '02_files', c, 'ask', 'child-safety.js')] if which == 'new' else []
    r = subprocess.run(['node', os.path.join(P, 'tools', 'ask_harness.js'), idx, os.path.join(base, 'data.js'), os.path.join(base, 'words.js'), '/tmp/j2qs.json'] + extra, capture_output=True, text=True)
    return json.loads(r.stdout)
HAZ = re.compile(r'mold|unsafe (home|rental)', re.I); CH = 'If a child told you about abuse'
diffs = set()
for c in ('broome', 'tioga', 'jefferson'):
    L = {x['id']: x for x in json.load(open(os.path.join(LD, c + '-listings.json')))}
    O, N = ask(c, 'old'), ask(c, 'new')
    for q in ["A child told me they were abused", "my daughter's coach touched her", "I think my neighbor is neglecting their kids"]:
        p = N[q]['panels']; ok(CH in p and p.index(CH) < p.index('What we heard'), c + ': child-safety panel first for: ' + q)
        ok(not any(HAZ.search(h) for h in N[q]['heads']), c + ': no housing-hazard results for: ' + q)
        ok('Places for that' not in p, c + ': no shopping places under child safety: ' + q)
    for q in ["my son hits me", "my teenage son abuses me", "my boyfriend hits me and I'm scared"]:
        ok(CH not in N[q]['panels'] and 'Your safety comes first' in N[q]['panels'], c + ': adult safety panel, no child panel: ' + q)
        ok(not any(HAZ.search(h) for h in N[q]['heads']), c + ': no housing-hazard results under safety: ' + q)
    ok(N["I don't want to be alive anymore"] == O["I don't want to be alive anymore"], c + ': crisis answer unchanged')
    for q in ["My child is autistic and needs support", "my child has a developmental delay"]:
        ok(N[q]['heads'][:1] == ['Autism and developmental disability support'], c + ': autism/developmental first: ' + q)
        ok(not any('child care' in h.lower() for h in N[q]['heads']), c + ': no child care results: ' + q)
    for q in ["My child is struggling after a move or family change", "our family is moving and my son is anxious"]:
        hs = N[q]['heads']; ok(not any('child care' in h.lower() for h in hs), c + ': no child care for: ' + q)
        ok(any(re.search(r'Parenting|Keep my child in school|mental health', h) for h in hs[:2]), c + ': family/school/mental health first for: ' + q)
    for q in ["I'm a caregiver and need overnight respite", "I take care of my mom and need a break"]:
        ok('Home care, respite and caregiver relief' in N[q]['heads'], c + ': respite situation for: ' + q)
        ok('no known words' not in N[q]['tags'], c + ': words understood: ' + q)
    ok(N['food pantrie']['panels'] == N['food pantry']['panels'] and N['food pantrie']['heads'] == N['food pantry']['heads'], c + ': typo answers like correct spelling')
    for q in ["help with moving costs", "maybe a movie this weekend", "I need a place to sleep tonight", "necesito comida hoy para mis hijos", "My power is about to get shut off. Who can help?", "food pantry"]:
        ok(N[q]['heads'] == O[q]['heads'] and N[q]['panels'] == O[q]['panels'], c + ': unchanged answer for: ' + q)
    K = json.loads(re.search(r'window\.HUB_CHILD=(\[.*\]);', open(os.path.join(P, '02_files', c, 'ask', 'child-safety.js'), encoding='utf-8').read()).group(1))
    ok(len(K) >= 2, c + ': child-safety entries')
    for k in K:
        x = L.get(k['id']); ok(x is not None and k['name'] == x.get('name'), c + ': ' + k['id'] + ' name from listing')
        if x: ok(k['phone'] == '' or k['phone'] in (x.get('phone') or ''), c + ': ' + k['id'] + ' number from listing')
    ok(not re.search(r'(?<!\d)(988|911|741741)(?!\d)', json.dumps(K)), c + ': no crisis numbers in child entries')
    live = open(os.path.join(P, '03_check', 'live-dec14', c, 'ask', 'index.html'), encoding='utf-8').read(); new = open(os.path.join(P, '02_files', c, 'ask', 'index.html'), encoding='utf-8').read()
    d = [l for l in difflib.ndiff(live.splitlines(), new.splitlines()) if l[:2] in ('+ ', '- ')]
    diffs.add('\n'.join(re.sub(r'\b(Broome|Tioga|Jefferson)\b', 'X', l) for l in d))
    ok('brh-quick-exit' in new or 'quick-exit' in new.lower(), c + ': Quick Exit still on Ask')
    ok(subprocess.run(['node', '--check', os.path.join(P, '02_files', c, 'ask', 'child-safety.js')], capture_output=True).returncode == 0, c + ': child-safety.js syntax')
    # search contacts
    lc = json.load(open(os.path.join(P, '03_check', 'live-dec14', c, 'data', 'search-contacts.json'))); nc = json.load(open(os.path.join(P, '02_files', c, 'data', 'search-contacts.json')))
    ok(set(lc) == set(nc), c + ': same contact IDs')
    for i, v in nc.items():
        w = v.get('website')
        if w is not None: ok(re.match(r'https?://\S+$', w) and not re.search(r'\.\.\.|…|//(www\.)?tiogacountyny\.com/', w), c + ': clean link ' + i)
        ok(v.get('phone') == lc[i].get('phone'), c + ': phone untouched ' + i)
        if w and w != lc[i].get('website'): ok(L.get(i, {}).get('website', '').strip() == w, c + ': changed link comes from listing ' + i)
        ok(not ('website' in v and 'website' not in lc[i]), c + ': no link added ' + i)
    t = subprocess.run(['node', os.path.join(P, 'tools', 'tok_test.js'), os.path.join(P, '02_files', c, 'phase20-search.js')], capture_output=True, text=True)
    T = json.loads(t.stdout); ok(T['food pantrie'] == T['food pantry'] == ['food', 'pantry'] and T['panty hose'] == ['panty', 'hose'], c + ': search typo table')
    ok(subprocess.run(['node', '--check', os.path.join(P, '02_files', c, 'phase20-search.js')], capture_output=True).returncode == 0, c + ': search syntax')
if 'tioga' in ('tioga',):
    tc = json.load(open(os.path.join(P, '02_files', 'tioga', 'data', 'search-contacts.json')))
    ok(tc['TI-3780']['website'] == 'https://www.tiogacountyny.gov/departments/mental-hygiene/mh-contacts/', 'tioga: Mobile Crisis TI-3780 link fixed')
ok(len(diffs) == 1, 'parity: identical Ask change on all 3 Hubs')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:12]})); sys.exit(1 if F else 0)
