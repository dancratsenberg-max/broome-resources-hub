#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Broome 'Hospitals' shelf cleanup (98 cards: individual doctors, Adirondack/Glens Falls
programs, billing firms, a convenience store, duplicates). Idempotent.
- Individual practitioners (MD/DO/NP/PA names) move to Surgeons & specialists / Primary care, not 'Hospitals'.
- Out-of-area programs (Glens Falls, Lake Luzerne, Ticonderoga, Wilmington, Tupper Lake, Syracuse) pulled.
- Clear duplicates pulled; non-hospital businesses moved to their own shelves."""
import json, re
B = json.load(open('masters/broome.json', encoding='utf-8'))
OUT = re.compile(r'Glens Falls|Lake Luzerne|Ticonderog|Wilmington, NY|Tupper Lake|Syracuse, NY', re.I)
PRACT = re.compile(r'(,\s*(MD|DO|NP|PA|PA-C)\b|\bMD$|\bMD\b,|, ?FACS|^Dr\. )', re.I)
MOVE = {'P-1727': ['pets-and-animals--emergency-vets'], 'P-1726': ['pets-and-animals--emergency-vets'],
        'P-11433': ['groceries-and-food-stores--convenience-stores'],
        'P-13509': ['professional-and-business-services--accountants'], 'P-9869': ['professional-and-business-services--accountants'],
        'P-12717': ['wholesale-distribution-and-logistics--wholesale-supplies']}
PULL = {'P-22196': 'Duplicate of P-382 Guthrie Lourdes Hospital (same address).', 'P-18206': 'Duplicate of P-17093 UHS Binghamton General (same address).'}
SURG = re.compile(r'surg|plastic|anesthes', re.I)
n = {'moved': 0, 'pulled': 0, 'practitioners': 0}
for r in B:
    if r.get('pulled') or 'healthcare--hospitals' not in (r.get('shelves') or []): continue
    i, nm = r['id'], r.get('name', '')
    if i in PULL: r['pulled'] = PULL[i] + ' Dec 17 Sarge.'; n['pulled'] += 1; continue
    if OUT.search(r.get('address') or ''): r['pulled'] = 'Out-of-area program (not in or near Broome County). Dec 17 Sarge.'; n['pulled'] += 1; continue
    new = MOVE.get(i)
    if not new and (PRACT.search(nm) or re.search(r'practitioner|hospitalist|physician assistant|nurse practitioner|pathologist', r.get('description') or '', re.I)) and not re.search(r'hospital|center|clinic', nm, re.I):
        new = ['healthcare--surgeons-and-anesthesia'] if SURG.search((r.get('description') or '') + nm) else ['healthcare--primary-care']; n['practitioners'] += 1
    if new:
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = new; r['refresh_card'] = True; n['moved'] += 1
json.dump(B, open('masters/broome.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)
