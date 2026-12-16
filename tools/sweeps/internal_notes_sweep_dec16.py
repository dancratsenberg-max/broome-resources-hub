#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge, idea C-8): crew working notes had leaked into the public text of listings
("the desk pulled", "this pass", "worker lead", "BOUNCED on a live send", "(see JE-4411)", "No master record").
This moves only those sentences out of the public fields into a private `internal_note` field (kept in
the master, never published: the builder leaves it out of listings.json, place pages and cards).
Changed records get refresh_card so the builder redraws their shelf cards from the cleaned text.
Idempotent. Usage: python3 tools/sweeps/internal_notes_sweep_dec16.py [broome tioga jefferson] [--dry]"""
import json, re, sys

FIELDS = ['what', 'description', 'who', 'apply', 'cost', 'hours', 'overview']
# strong markers: these words only appear in crew notes, never in a provider's own wording
STRONG = re.compile(r"\b(the desk|desk[- ]built|this pass|that pass|worker lead|worker run|subagent|sub-agent|bounced on a live send|live send|"
                    r"master record|batch \d+|lane [A-H]\b|per (?:Deeds|Runt|Sarge|Maxine|Johnny|Vinny|Otis|Annabelle|Sally|Frank)|"
                    r"(?:Deeds|Runt|Sarge|Maxine|Johnny|Vinny|Otis|Annabelle|Sally|Frank)(?:'s| has| found| checked| flagged| pulled)\b|"
                    r"held as unverified|placement validated|v1 placement|substantiated from published sources|source note:|not yet verified|re-?verify|hunted and not published|cross-?match|duplicate cross-match)", re.I)
# soft: a crew phrase inside a sentence that is otherwise useful to the public (cut the phrase, keep the sentence)
SOFT = re.compile(r"\s*\b(?:from the provider )?in this pass\b|\s*\bthis pass\b", re.I)
SEE_ID = re.compile(r"\s*\((?:see|same as|duplicate of|cf\.?)\s+(?:P|TI|JE)-\d+[A-Z]?\)", re.I)
BARE_SEE = re.compile(r"\s*(?:see|same as)\s+(?:P|TI|JE)-\d+[A-Z]?\b[.;]?", re.I)
SENT = re.compile(r'(?<=[.!?])\s+(?=[A-Z(*"“])')

def clean(text):
    if not isinstance(text, str) or not text.strip(): return text, []
    t = SEE_ID.sub('', text); moved = []
    if t != text: moved.append('[id ref removed]')
    keep = []
    for s in SENT.split(t):
        s2 = SOFT.sub('', s)
        if s2 != s and not STRONG.search(s2): keep.append(s2); continue
        if STRONG.search(s): moved.append(s.strip())
        else: keep.append(s)
    out = ' '.join(keep).strip()
    out = BARE_SEE.sub('', out).replace('**', '').strip()
    out = re.sub(r'\s{2,}', ' ', out)
    return out, [m for m in moved if m != '[id ref removed]'] + (['[id ref removed]'] if '[id ref removed]' in moved else [])

def main(c, dry):
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8'))
    changed = 0; samples = []
    for r in M:
        if r.get('pulled'): continue
        notes = []
        for f in FIELDS:
            v = r.get(f)
            new, moved = clean(v)
            if isinstance(v, str) and new != v:
                if len(samples) < 5: samples.append((r['id'], f, v[:160], '=>', (new or '')[:160]))
                r[f] = new
                notes += [f'{f}: {m}' for m in moved if m != '[id ref removed]']
        if notes or any(clean(r.get(f))[0] != r.get(f) for f in FIELDS):
            old = r.get('internal_note') or ''
            add = ' | '.join(n for n in notes if n not in old)
            if add: r['internal_note'] = (old + ' | ' if old else '') + add
            r['refresh_card'] = True
            changed += 1
    if not dry: json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(json.dumps({'county': c, 'records_cleaned': changed}))
    for s in samples: print('  ', s)

if __name__ == '__main__':
    dry = '--dry' in sys.argv
    for c in [a for a in sys.argv[1:] if not a.startswith('--')] or ['broome', 'tioga', 'jefferson']: main(c, dry)
