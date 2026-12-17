#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Broome Government & Public Services shelves. Idempotent.
- Infrastructure permit rows that aren't places to go: 'NYSDOT BIN 1008099', 'BROOME COUNTY BRIDGE BIN ...',
  '... MS4 STORM SEWERS', 'ALL STREAMS IN ...', 'PIN 950097 ...', 'PROPOSED GRADE IMPROVEMENT' -> pulled.
- Government offices, fire and police departments that belong to another county (Chenango, Tioga, Jefferson,
  Delaware towns; 'Wilson County') -> pulled from Broome; the neighbors' own Hubs or 211 cover them."""
import json, re
INFRA = re.compile(r'^(NYSDOT BIN|BIN \d|PIN \d|ALL STREAMS|PROPOSED )|BRIDGE BIN|\bMS4\b|STORM SEWERS|GRADE IMPROVEMENT|\bOVERPASS\b', re.I)
OTHER = re.compile(r'\b(Afton|Bainbridge|Greene|Oxford|Norwich|Sherburne|Coventry|Smithville|Chenango County|'
                   r'Owego|Apalachin|Candor|Waverly|Spencer|Newark Valley|Nichols|Tioga County|'
                   r'Watertown|Adams Center|Brownville|Alexandria|Clayton|Carthage|Fort Drum|Thousand Is|Rutland|Jefferson County|'
                   r'Sidney|Walton|Delhi|Delaware County|Wilson County)\b', re.I)
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); n = {'infra': 0, 'other_county': 0}
for r in M:
    if r.get('pulled') or not any(s.startswith('government-and-public-services--') for s in r.get('shelves') or []): continue
    if INFRA.search(r['name']): r['pulled'] = 'Infrastructure permit row (bridge, storm sewer, stream), not a place for residents. Dec 17 Sarge.'; n['infra'] += 1; continue
    where = ' '.join([r['name'], r.get('town') or '', r.get('address') or ''])
    if OTHER.search(where) and not re.search(r'Broome|Binghamton|Endicott|Johnson City|Vestal|Union|Chenango Bridge|Chenango Forks|Chenango Valley|Port Dickinson|Whitney Point|Windsor|Conklin|Kirkwood|Maine|Deposit|Harpursville|Colesville|Lisle|Triangle|Barker|Nanticoke|Dickinson|Fenton|Sanford', (r.get('town') or '') + ' ' + r['name'], re.I):
        r['pulled'] = 'Office or department of another county, not Broome. Dec 17 Sarge.'; n['other_county'] += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)

# Undo any earlier pull of a Broome-named office (e.g. 'VESTAL FIRE DEPARTMENT' whose town field said Owego).
BRO = re.compile(r'Broome|Binghamton|Endicott|Johnson City|Vestal|Endwell|Kirkwood|Conklin|Windsor|Whitney Point|Port Dickinson|Chenango Bridge|Deposit|Harpursville', re.I)
M = json.load(open(p, encoding='utf-8')); u = 0
for r in M:
    if r.get('pulled') == 'Office or department of another county, not Broome. Dec 17 Sarge.' and BRO.search(r['name']): del r['pulled']; u += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'restored': u})
