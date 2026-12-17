#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): 28 Jefferson County places (Watertown, Clayton, Fort Drum, Cape Vincent... contractors,
restaurants, churches, an RV park) sat in the Broome master and showed on the Broome Hub. Each has a Jefferson address
and no Broome town. Pulled from Broome; copied to the Jefferson master as JE-FROMB-<n> when Jefferson lacks the same name.
Idempotent."""
import json, re
J = r'Watertown|Carthage|Clayton|Alexandria Bay|Fort Drum|Adams|Dexter|Sackets Harbor|Cape Vincent|Chaumont|Evans Mills|Philadelphia|Theresa|Brownville|Black River|Henderson|LaFargeville|Antwerp|Redwood|Belleville|Ellisburg|Mannsville|Calcium'
B = r'Binghamton|Johnson City|Endicott|Vestal|Endwell|Conklin|Kirkwood|Windsor|Whitney Point|Deposit|Port Dickinson|Harpursville|Port Crane|Chenango Forks|Chenango Bridge|Lisle'
JA = re.compile(r'\b(' + J + r')\b,?\s*(NY|New York)'); BA = re.compile(r'\b(' + B + r')\b')
norm = lambda s: re.sub(r'\W+', ' ', (s or '').lower()).strip()
Bm = json.load(open('masters/broome.json', encoding='utf-8')); Jm = json.load(open('masters/jefferson.json', encoding='utf-8'))
jn = {norm(r['name']) for r in Jm if not r.get('pulled')}; jids = {r['id'] for r in Jm}
pulled = copied = 0
for r in Bm:
    a = r.get('address') or ''
    if r.get('pulled') or not JA.search(a) or BA.search(a): continue
    nid = 'JE-FROMB-' + re.sub(r'\D', '', r['id'])
    if norm(r['name']) not in jn and nid not in jids:
        x = {k: v for k, v in r.items()}
        x.update({'id': nid, 'county': 'Jefferson', 'moved_from_hub': f"broome {r['id']}", 'refresh_card': True,
                  'placed_by': 'Sarge Dec 16 (moved from the Broome Hub; Jefferson place)'})
        m = JA.search(a); x['town'] = m.group(1)
        Jm.append(x); jids.add(nid); jn.add(norm(r['name'])); copied += 1
    r['pulled'] = 'Jefferson County place (address in Jefferson, no Broome town); belongs on the Jefferson Hub (copied there if missing). Dec 16 Sarge.'
    pulled += 1
json.dump(Bm, open('masters/broome.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump(Jm, open('masters/jefferson.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'pulled_from_broome': pulled, 'copied_to_jefferson': copied})
