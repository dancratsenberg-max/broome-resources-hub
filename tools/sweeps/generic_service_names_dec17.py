#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Disability (then Seniors, Mental health, Healthcare, Employment, Rehab, Navigators, Legal) folders had cards named only for a service type, with no organization:
'Advocacy' (seven of them: Washington DC, Charleston SC, Oneonta...), 'Community Habilitation', 'IRA (1-8 Beds)',
'Support Broker', 'Fiscal Intermediary'. Idempotent.
- Address far from the county (ZIP outside the local ranges) -> pulled (national/out-of-area program with no name).
- Another listing at the same street address -> renamed '<Service> — <that organization>'.
- Otherwise local but unnamed -> renamed '<Service> at <street address>'. Old name kept in name_was."""
import json, re, collections
GENERIC = re.compile(r'^(advocacy|community habilitation|ira(-c)? \(1-8 beds\)|support broker|fiscal intermediary|individual directed goods and services|'
                     r'community transition services|other fss|residential services|day habilitation( site based| without walls)?|article 16 clinic services|'
                     r'behavior management|family support services|respite|service coordination|care management|supported employment|'
                     r'prevocational services|self-direction|family care|employment services|information and referral|information & assistance)$', re.I)
LOCAL = {'broome': r'^(13[7-9]|138)', 'tioga': r'^(13[7-8]|148)', 'jefferson': r'^136'}
def akey(a):
    a = (a or '').lower().replace('.', ' ')
    m = re.match(r'\s*(\d+)[-\d]*\s+(?:(?:north|south|east|west|n|s|e|w)\s+)?([a-z]+)', a)
    return (m.group(1), m.group(2)) if m else None
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); idx = collections.defaultdict(list)
    for r in M:
        if not r.get('pulled') and not GENERIC.match((r.get('name') or '').strip()):
            k = akey(r.get('address'))
            if k: idx[k].append(r)
    n = {'pulled': 0, 'renamed': 0}
    for r in M:
        nm = (r.get('name') or '').strip()
        if r.get('pulled') or not GENERIC.match(nm): continue
        if not any(s.startswith(('disability-and-accessibility--','seniors--','mental-health--','healthcare--','employment-and-careers--','rehabilitation-and-daily-care--','peer-advocates-care-managers-and-navigators--','legal-help-and-rights--')) for s in r.get('shelves') or []): continue
        zs = re.findall(r'\b(\d{5})(?:-\d{4})?\b', r.get('address') or '')
        if zs and not re.match(LOCAL[c], zs[-1]):
            r['pulled'] = f'Service row with no organization name, address outside the county (ZIP {zs[-1]}). Dec 17 Sarge.'; n['pulled'] += 1; continue
        host = (idx.get(akey(r.get('address'))) or [None])[0]
        street = (r.get('address') or '').split(',')[0].strip()
        if host: new = f"{nm} — {host['name'].split(' — ')[0][:60]}"
        elif street: new = f"{nm} at {street}"
        else: continue
        r['name_was'] = nm; r['name'] = new; r['refresh_card'] = True; n['renamed'] += 1
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out[c] = n
print(out)
