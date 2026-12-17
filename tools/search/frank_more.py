#!/usr/bin/env python3
"""Load Frank's later phrase lists (round 2 + Dec 17 singles) into tools/search/frank_more.json, the same shape as
sarge_phrases.json: {label, urgent, guides, q, ph}. Guides are chosen by Sarge from the published guide list (Frank's
GUIDE lines were blank because the guide index didn't load for him). Source text files: tools/search/frank_raw/*.txt."""
import re, json, os, glob
H = os.path.dirname(os.path.abspath(__file__))
MAP = {  # Frank heading (prefix, lowercase) -> (label, urgent, guides, listing query)
 'in recovery and need rights': ('In recovery: rights and time off at work', False, ['recovery-at-work', 'treatment-privacy'], 'addiction recovery'),
 'treatment, detox, or mat': ('Treatment, detox or medicine for addiction', False, ['start-mat', 'alcohol', 'leaving-treatment'], 'addiction treatment'),
 'sober living': ('Sober living or recovery housing', False, ['sober-living', 'recovery-homeless'], 'sober living'),
 'peer support and meetings': ('Peer support and recovery meetings', False, ['meeting-tonight', 'talk-to-peer', 'sober-fun'], 'recovery meeting'),
 'someone i love is using': ('Someone I love is drinking or using', False, ['loved-one-using'], 'family addiction support'),
 'narcan, test strips': ('Naloxone (Narcan), test strips and harm reduction', True, ['naloxone-harm-reduction'], 'naloxone'),
 'need a counselor or therapist': ('Need a counselor or therapist', False, ['counseling', 'anxiety-panic', 'talk-to-peer'], 'counseling'),
 "mental health crisis that isn't 911": ('Mental health crisis (not 911)', True, ['crisis', 'psychiatric-rights'], 'mobile crisis'),
 'psych meds ran out': ('My psych meds ran out, or I need a psychiatrist', True, ['medicine-out', 'counseling', 'medicines-manage'], 'psychiatry'),
 'treated unfairly because of recovery': ('Treated unfairly because of recovery or mental health', False, ['discrimination', 'ada-rights', 'psychiatric-rights'], 'legal aid'),
 'deaf or hard of hearing': ('Deaf or hard of hearing, interpreters', False, ['deaf', 'glasses-dentures-hearing'], 'deaf services'),
 'blind or low vision': ('Blind or low vision', False, ['vision', 'glasses-dentures-hearing'], 'low vision'),
 'wheelchair, mobility equipment': ('Wheelchair, mobility equipment, accessible rides', False, ['equipment', 'medical-ride', 'adaptive-rec'], 'medical equipment'),
 'developmental disability, opwdd': ('Developmental disability, OPWDD or autism', False, ['opwdd'], 'developmental disability'),
 'lost medicaid or renewal trouble': ('Lost Medicaid or renewal trouble', False, ['medicaid-lost', 'insurance'], 'medicaid'),
 'medicare, medicare savings program': ('Medicare, Medicare Savings Program, Part D', False, ['medicare-help', 'medicare-savings'], 'medicare'),
 'no insurance: essential plan': ('No insurance: Essential Plan or marketplace', False, ['insurance', 'insurance-after-job'], 'health insurance'),
 'gambling and other behavioral': ('Gambling and other behavioral addictions', False, ['gambling', 'counseling'], 'gambling'),
 'military family or currently serving': ('Military family or currently serving', False, ['military-family', 'military-money'], 'military family'),
 'cash assistance or safety net': ('Cash assistance, Safety Net or HEAP applications', False, ['dss-help', 'emergency-cash', 'heat'], 'cash assistance'),
 'taxes and scams': ('Taxes and scams', False, ['taxes-help', 'scammed', 'self-employed-taxes'], 'tax help'),
 'community safety': ('Community safety and neighborhood problems', False, ['neighborhood-report', 'mediation', 'crime-victim-costs', 'victim-rights'], 'community safety'),
 'domestic violence and safety planning': ('Domestic violence and safety planning', True, ['order-of-protection', 'online-safety', 'victim-rights'], 'domestic violence'),
 'plan a small community event': ('Plan a small community event', False, ['meetup-safety'], 'community event'),
}
CRISIS = re.compile(r'\b(911|988|741741)\b')
out = []
for f in sorted(glob.glob(os.path.join(H, 'frank_raw', '*.txt'))):
    t = open(f, encoding='utf-8-sig').read().replace('\\', '')
    parts = re.split(r'\n#{2,3}\s+(?:\d+\.\s*)?', '\n' + t)
    for p in parts[1:]:
        head = p.split('\n', 1)[0].strip().lower()
        key = next((k for k in MAP if head.startswith(k)), None)
        if not key: continue
        ph = []
        for m in re.finditer(r'^\s*[-*]\s+(.+?)\s*\|\s*(plain|question|description|slang|typo|spanish|misspelling|abbreviation)', p, re.M | re.I):
            s = m.group(1).strip().strip('"').lower()
            if 3 <= len(s) <= 90 and not CRISIS.search(s): ph.append(s)
        lab, urg, g, q = MAP[key]
        prev = next((x for x in out if x['label'] == lab), None)
        if prev: prev['ph'] = sorted(set(prev['ph'] + ph))
        else: out.append({'label': lab, 'urgent': urg, 'guides': g, 'q': q, 'ph': sorted(set(ph))})
json.dump(out, open(os.path.join(H, 'frank_more.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out), 'situations,', sum(len(x['ph']) for x in out), 'phrases'); [print(' ', len(x['ph']), x['label']) for x in out]
