#!/usr/bin/env python3
"""Question-fill extractor (Sarge, Dec 30 2026). Tool first: for each card, pull the sentences on the provider's OWN
page that speak to each resident question, word for word. No model, no search engine, nothing invented: every answer
row is a sentence copied from text the Read pages job saved, or NOT STATED.

  python3 tools/qfill_extract.py CARDS.csv QUESTIONS.json OUT.json

CARDS.csv: category, kind, county, card, name, website.  QUESTIONS.json: families -> kinds + questions (see
staging/wiki/qfill-safety/questions.json). A question with no "find" key is left for a person to write.
What this is NOT: it does not judge yes or no. It hands the writer the provider's own words next to the question."""
import csv, json, os, re, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_fill_check as F, wiki_harvest as H

FIND = {
 '24_7': r'24\s*/\s*7|24[- ]hours?|twenty[- ]four hours|around the clock|day or night|365 days',
 'text_chat': r'\btext(ing)?\b|\bchat\b',
 'free': r'\bfree\b|no cost|no charge|free of charge|without charge',
 'confidential': r'confidential|anonymous|anonymity',
 'mobile': r'mobile crisis|come to you|comes to you|in[- ]person response|outreach team|respond(s)? in the community',
 'for_others': r'loved one|someone you know|family members?|concerned (about|for)|friend',
 'language': r'spanish|espa[nñ]ol|interpret|language line|\btty\b|\bdeaf\b|\basl\b|hard of hearing|other languages',
 'walkin_or_call': r'walk[- ]?ins?\b|no appointment|appointment (only|required|needed|necessary)|by appointment|call (first|ahead)|same[- ]day|open access|just show up',
 'hours': r'\b(mon|tues?|wed(nes)?|thur?s?|fri|sat(ur)?|sun)(day)?s?\b[^.\n]{0,60}\d|\b\d{1,2}(:\d\d)?\s*(a\.?m\.?|p\.?m\.?)\b|\bhours\b[^.\n]{0,30}\d',
 'who_serves': r'\b(men|women|families|children|youth|teens?|adolescents?|adults|seniors|veterans?|lgbtq?\+?|pregnant|ages? \d+|\d+ (and|or) (older|over|up)|under \d+)\b',
 'id_referral': r'\bID\b|identification|referrals?\b|referred|self[- ]refer',
 'pets': r'\bpets?\b|service animals?|storage|belongings',
 'meals_showers': r'\bmeals?\b|showers?|laundry|breakfast|dinner|lunch',
 'length_of_stay': r'up to \d+ (days|nights|weeks|months)|\d+[- ](day|night)s?\b|length of stay|short[- ]term|long[- ]term',
 'safe_shelter': r'safe (house|home|dwelling|shelter)|emergency shelter|\bshelter\b',
 'court_advocacy': r'\bcourt\b|orders? of protection|legal advoca|accompan|law enforcement|police',
 'insurance': r'medicaid|medicare|insurance|sliding[- ](fee|scale)|uninsured|self[- ]pay|ability to pay|regardless of',
 'medication': r'suboxone|buprenorphine|methadone|vivitrol|naltrexone|medication[- ]assisted|\bMAT\b|\bMOUD\b|prescrib|medication management|psychiatric medication',
 'level_of_care': r'\bdetox|withdrawal management|inpatient|residential|outpatient|\bIOP\b|day (program|treatment)',
 'family': r'famil(y|ies)|loved ones|significant others',
 'new_patients': r'new (patients|clients)|accepting|wait(ing)? ?list|currently (full|not accepting)|openings?\b',
 'fee': r'\$\s?\d+',
 'telehealth': r'tele[- ]?health|tele[- ]?therapy|\bvideo\b|virtual|\bonline\b|\bzoom\b|by phone|phone sessions?',
 'open_closed': r'open meeting|closed meeting|open to (anyone|all|the public|everyone)|open discussion',
 'services_repro': r'pregnancy tests?|ultrasound|prenatal|birth control|contracept|abortion|adoption|diapers|\bST[ID]s?\b|family planning',
 'medical_staff': r'\bnurses?\b|physicians?|doctors?|midwi(fe|ves)|medical (clinic|staff|providers?|professionals?)|licensed (medical|health)',
}
FIND = {k: re.compile(v, re.I) for k, v in FIND.items()}
JUNK = re.compile(r'(?i)cookie|privacy policy|all rights reserved|skip to (main )?content|subscribe|newsletter|javascript|©|^title:|^url source:|^markdown content:|^published time:')


def sentences(text):
    t = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    t = re.sub(r'!\[[^\]]*\]\([^)]*\)', ' ', t)
    t = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', t)
    out, seen = [], set()
    for line in t.split('\n'):
        line = re.sub(r'^[#>*\-\s|]+', '', line).replace('**', ' ').replace('__', ' ').strip()
        if not line or JUNK.search(line): continue
        for s in re.split(r'(?<=[.!?])\s+(?=[A-Z0-9"“])', line):
            s = s.strip()
            if 18 <= len(s) <= 320 and len(s.split()) >= 4 and s.lower() not in seen:
                seen.add(s.lower()); out.append(s)
    return out


def family_of(card, fams):
    kind, cat, name = card['kind'].lower(), card['category'].lower().replace('-', ' '), card['name'].lower()
    for fam, d in fams.items():
        if any(k.lower() == kind for k in d['kinds']): return fam
    blob = f'{cat} {kind} {name}'
    for fam, rx in (('shelter', r'shelter|warming|code blue'), ('abuse-victim', r'victim|domestic|sexual assault|abuse|traffick'),
                    ('crisis-line', r'crisis|hotline|warmline|suicid'), ('addiction', r'addiction|recovery|substance|detox|harm reduction|naloxone'),
                    ('pregnancy', r'pregnan|reproductive|prenatal'), ('meetings', r'support groups?|meetings|\baa\b|\bna\b|al-anon|grief'),
                    ('mental-health', r'mental health|counsel|psychiatr|therap')):
        if re.search(rx, blob): return fam
    return None


def run(cards_csv, q_json, out_json):
    fams = json.load(open(q_json, encoding='utf-8'))['families']
    rows, stat = [], collections.Counter()
    for card in csv.DictReader(open(cards_csv, encoding='utf-8')):
        fam = family_of(card, fams)
        if not fam: stat['no question family for this kind']; stat['cards with no family'] += 1; continue
        u = card['website']
        if not u or H.NOT_OWN.search(u): stat['cards with no own site'] += 1; continue
        t = F.page_text(u)
        if t is None: stat['cards whose page is not read yet (or blocked)'] += 1; continue
        if len(re.sub(r'\s+', ' ', t)) < 300: stat['cards whose page came back near-empty'] += 1; continue
        S = sentences(t); stat['cards read'] += 1
        for i, q in enumerate(fams[fam]['questions'], 1):
            base = {'card': card['card'], 'county': card['county'], 'family': fam, 'q': f'{fam}:Q{i}', 'question': q['q'], 'marks': q['marks'], 'url': u}
            if 'RULE' in q['marks'] and 'find' not in q: rows.append(dict(base, answer='RULE', quote='')); stat['RULE'] += 1; continue
            if 'find' not in q: rows.append(dict(base, answer='WRITE BY HAND', quote='')); stat['left for a person'] += 1; continue
            hits = [s for s in S if FIND[q['find']].search(s)]
            hits.sort(key=lambda s: (len(FIND[q['find']].findall(s)) * -1, len(s)))
            if not hits: rows.append(dict(base, answer='NOT STATED', quote='')); stat['NOT STATED'] += 1; continue
            for s in hits[:2]:
                rows.append(dict(base, answer='The page says: ' + s, quote=s)); stat['sentences found'] += 1
            stat['questions with the provider\'s own words'] += 1
    json.dump(rows, open(out_json, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    return stat


if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    for k, v in run(*sys.argv[1:]).most_common(): print(f'{v:6} {k}')
