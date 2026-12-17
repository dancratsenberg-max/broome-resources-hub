#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): a Broome import batch (P-19940..P-20310) brought in Tioga County community places
(Candor, Owego, Apalachin, Nichols, Newark Valley, Waverly, Spencer, Tioga Center churches, clubs, banks, cemeteries...),
which showed on the Broome Hub. Those whose name or address puts them in Tioga (and no Broome town in the address) are pulled
from Broome. If the Tioga Hub doesn't already have the same name, the record is copied there (id TI-FROMB-<n>,
moved_from the Broome id) so nothing is lost. Records outside that batch are left alone; many of those serve Broome too.
Idempotent."""
import json, re
TT = re.compile(r'\b(Candor|Owego|Waverly|Spencer|Nichols|Apalachin|Newark Valley|Tioga Center|Berkshire|Richford|Willseyville|Lockwood|Tioga)\b')
BT = re.compile(r'\b(Binghamton|Johnson City|Endicott|Vestal|Endwell|Conklin|Kirkwood|Windsor|Whitney Point|Deposit|Port Dickinson|Chenango|Maine|Union|Fenton|Lisle|Harpursville|Sanford|Colesville|Barker|Nanticoke|Triangle|Castle Creek|Glen Aubrey|Killawog|Port Crane|Corbettsville|Nineveh)\b')
norm = lambda s: re.sub(r'\W+', ' ', (s or '').lower()).strip()
B = json.load(open('masters/broome.json', encoding='utf-8')); T = json.load(open('masters/tioga.json', encoding='utf-8'))
tn = {norm(r['name']) for r in T if not r.get('pulled')}; tids = {r['id'] for r in T}
pulled = copied = 0
for r in B:
    n = int(re.sub(r'\D', '', r['id']) or 0)
    if r.get('pulled') or not (19940 <= n <= 20310): continue
    if not TT.search(f"{r.get('name','')} | {r.get('address') or ''}") or BT.search(r.get('address') or ''): continue
    nid = f'TI-FROMB-{n}'
    if norm(r['name']) not in tn and nid not in tids:
        x = {k: v for k, v in r.items() if k not in ('refresh_card',)}
        x.update({'id': nid, 'county': 'Tioga', 'moved_from_hub': f"broome {r['id']}", 'refresh_card': True,
                  'placed_by': 'Sarge Dec 16 (moved from the Broome Hub; Tioga place)'})
        if x.get('town') and BT.search(str(x['town'])): x['town'] = None  # wrong Broome town on a Tioga place
        T.append(x); tids.add(nid); tn.add(norm(r['name'])); copied += 1
    r['pulled'] = 'Tioga County place from a Broome import batch; it belongs on the Tioga Hub (copied there if it was missing). Dec 16 Sarge.'
    pulled += 1
json.dump(B, open('masters/broome.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump(T, open('masters/tioga.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'pulled_from_broome': pulled, 'copied_to_tioga': copied})
