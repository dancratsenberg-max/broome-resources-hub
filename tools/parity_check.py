"""Lists shared org pages (spec county = all three) that are missing from a county's live site. Warn only."""
import json,os,sys
C=['broome','tioga','jefferson']
live={c:{f[:-5] for f in os.listdir(f'sites/{c}/org')} for c in C}
gap=[]
for c in C:
    for f in os.listdir(f'staging/orgs/{c}/spec'):
        try: d=json.load(open(f'staging/orgs/{c}/spec/{f}'))
        except Exception: continue
        if all(k in str(d.get('county','')) for k in ['Broome','Tioga','Jefferson']):
            for o in C:
                if f[:-5] not in live[o]: gap.append((f[:-5],o))
gap=sorted(set(gap))
print(f'parity: {len(gap)} shared pages missing a county')
for s,o in gap: print(' ',o,s)
