#!/usr/bin/env python3
"""Tioga and Jefferson versions of the Broome step-by-step guides (Sarge, Dec 17; Deeds' consistency item #1).

How it works, per guide (staging/situations/broome/spec/<slug>.json -> staging/situations/<county>/spec/<slug>.json):
- Every sentence that names nothing local (statewide rules, steps, words, rights) is kept word for word.
- Every sentence that names a Broome place, town, phone or address is left out. Nothing is rewritten by guesswork.
- The Broome offices those sentences pointed to are mapped to roles (DSS, Office for the Aging, legal aid, courts...), and
  the county's own office for each role goes in a new "Your <County> County offices for this" box, straight from Frank's
  verified sheet (tools/situations/county_facts/<county>.json, "County office facts — Tioga + Jefferson — Dec 17").
  Rows Frank marked NOT FOUND / NOT CONFIRMED, or that Sally FLAGged, are not used.
- Sources are renumbered: only sources still cited are kept, plus each office's official page.
- A guide that keeps less than MIN_KEEP of its text, or loses its "Do this first", is held (queue.csv says why).
Run: python3 tools/situations/localize.py tioga jefferson"""
import json, os, re, sys, glob, csv
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'staging/situations/broome/spec')
MIN_KEEP = 0.6
HOLD = set()  # Dec 17 Dan: DV guides released; hotline numbers allowed in them
NAME = {'tioga': 'Tioga', 'jefferson': 'Jefferson'}
LOCAL = re.compile(r"Broome|Binghamton|Johnson City|Endicott|Endwell|Vestal|Whitney Point|Deposit|Windsor|Conklin|Kirkwood|Chenango|Port Dickinson|Harpursville|Lisle|Maine, NY|"
                   r"\b607[-) .]*[2-9]\d\d[-. ]\d{4}|\(607\)|\bUHS\b|Lourdes|Guthrie|SUNY Broome|Binghamton University|\bBU\b|CHOW|VINES|ACHIEVE|\bSTIC\b|Southern Tier Independence|"
                   r"Family Enrichment|Catholic Charities|Mental Health Association|\bMHAST\b|Urban League|Rural Health Network|Crime Victims Assistance Center|\bCVAC\b|"
                   r"BC Transit|Greater Binghamton|First Ward|Metro Interfaith|Fairview|NoMa|Food Bank of the Southern Tier|NYSEG|Legal Aid Society of Mid-New York|LASMNY|"
                   r"Main Street|Court Street|Reynolds Road|Hawley Street|Front Street|Exchange Street|Washington Street|Chenango Street|Robinson Street|Clinton Street|"
                   r"\bRISE\b|SOS Shelter|Addiction Center|\bACBC\b|New Horizons|Opportunities for Broome|Tioga Opportunities|Broome-Tioga|Southern Tier AIDS|\bSTAP\b|Truth Pharm|Prevention Point|"
                   r"Arnot|Spanish Speaking|Salvation Army|YWCA|YMCA|Boys and Girls Club|Rescue Mission|Volunteers of America|Children's Home|Family and Children's|Lourdes|"
                   r"Hub's listings|on the Hub|this Hub", re.I)
ROLES = [  # (pattern on the left-out Broome sentence, role labels in Frank's sheet, in order of preference)
 (r'HEAP|heating help|heat assistance', ['1 DSS - HEAP unit', '1 DSS - main line']),
 (r'\bSNAP\b|food stamp', ['1 DSS - SNAP', '1 DSS - main line']),
 (r'Medicaid', ['1 DSS - Medicaid', '1 DSS - main line']),
 (r'Temporary Assistance|Safety Net|cash assistance|Family Assistance', ['1 DSS - Temporary Assistance', '1 DSS - main line']),
 (r'Child Support', ['1 DSS - Child Support']),
 (r'Adult Protective', ['1 DSS - Adult Protective']),
 (r'day ?care|child care (subsid|assist)|CCAP', ['1 DSS - Day Care / child care subsidy', '1 DSS - main line']),
 (r'\bDSS\b|Social Services', ['1 DSS - main line']),
 (r'Office for (the )?Aging|NY Connects|\bOFA\b', ['2 Office for the Aging', '2 Office for the Aging / NY Connects']),
 (r'Health Department|Public Health', ['3 County Health Department']),
 (r'\bWIC\b', ['3 WIC']),
 (r'Legal Aid|LASMNY|legal help|lawyer', ['4 Civil legal aid']),
 (r'Public Defender', ['4 Public defender']),
 (r'\bSTIC\b|Independence Center|independent living', ['5 Independent living center']),
 (r'(?-i:\bRISE\b)|domestic violence|\bDV\b|abuser|safe house', ['22 Domestic violence program (office line)', '6 Crime victims / sexual assault']),
 (r'Crime Victims|CVAC|victim advoca|sexual assault', ['6 Crime victims / sexual assault']),
 (r'Mental Health (Department|Clinic|Dep)|Department of Mental Health|mental health clinic|New Horizons|Lourdes Mental', ['7 County mental health', '7 County mental health / Community Services', '7 Main outpatient mental health clinics']),
 (r'methadone|buprenorphine|Suboxone|\bMAT\b|opioid treatment', ['8 MAT start (methadone / buprenorphine)', '8 Outpatient addiction treatment']),
 (r'Addiction Center|ACBC|addiction treatment|outpatient (addiction|treatment)|substance use (treatment|clinic)|rehab', ['8 Outpatient addiction treatment']),
 (r'Family Court', ['9 Family Court']),
 (r"Surrogate", ["9 Surrogate's Court"]),
 (r'City Court|Town Court|eviction|landlord.{0,40}court|court date', ['9 Eviction court', '9 Eviction court (town / village justice courts)']),
 (r'County Clerk', ['9 County Clerk']),
 (r'\bDMV\b|Motor Vehicles', ['9 DMV']),
 (r'Veterans Service Agency|veteran service officer', ['10 Veterans Service Agency']),
 (r'VA Clinic|VA clinic|\bVA (health|medical)', ['10 Nearest VA clinic']),
 (r'Vet Center', ['10 Nearest Vet Center', '10 Vet Center']),
 (r'Workforce|Career Center|job center', ['11 Workforce / career center']),
 (r'Public Library|library', ['12 Public library (main)']),
 (r'SUNY Broome|community college', ['12 Community college']),
 (r'Real Property', ['14 Real Property Tax']),
 (r'Treasurer|tax foreclosure', ['14 Treasurer (tax foreclosure)', '14 Treasurer / tax foreclosure']),
 (r'Housing Authority|Section 8|public housing', ['15 Public housing / Section 8', '15 Public housing', '15 Section 8']),
 (r'Cooperative Extension|\bCCE\b', ['16 Cornell Cooperative Extension']),
 (r'Dog Shelter|Humane|SPCA|dog control|animal shelter', ['17 Animal shelter / dog control', '17 Animal shelter']),
 (r'Probation', ['18 Probation']),
 (r"Sheriff", ["18 Sheriff (non-emergency)"]),
 (r'urgent care|walk-in', ['19 Walk-in / urgent care']),
 (r'hospital|emergency room|\bER\b|UHS|Lourdes', ['19 Hospital']),
 (r'Food Bank', ['20 Food bank']),
 (r'2-1-1|\b211\b', ['20 2-1-1 region']),
 (r'Habitat|home repair|repair program|Urban League|rehab loan', ['21 Housing repair / rural housing groups', '21 Habitat for Humanity']),
]
PHONE = re.compile(r'(?:\+?1[\s.-]*)?\(?[2-9]\d{2}\)?[\s.-]*\d{3}[\s.-]*\d{4}|1-8\d\d-\d{3}-\d{4}|2-1-1')
def facts(c):
    v = json.load(open(os.path.join(ROOT, 'tools/situations/county_facts', c + '.json')))['values']
    out = {}
    for r in v[1:]:
        r = (r + [''] * 10)[:10]
        role, name, phone, addr, hours, after, url, date, notes, sally = [str(x).strip() for x in r]
        bad = re.match(r'(not found|not confirmed|see )', name, re.I) or re.match(r'(not found|not confirmed|see )', phone, re.I) or sally.upper().startswith('FLAG')
        if bad: out.pop(role, None) if role in out and out[role].get('weak') else None; continue
        m = PHONE.search(phone)
        if not m: continue
        label = phone[:m.start()].strip(' :;,')
        nm = re.split(r'(?<=[a-z\)])\.\s', name)[0].strip()
        if re.match(r'no |none|there is no', nm, re.I): nm = label or ''
        nm = re.sub(r'\s*\((?:[^()]*\b(?:not|run by|formerly|the county|listed|role|same office)\b[^()]*)\)', '', nm).strip()
        if not nm: continue
        # Sally Dec 17: no name cut off mid-phrase. What follows ';' or ': ' is a note shown after the name.
        parts = re.split(r';\s*|:\s+', nm, maxsplit=1); nm = parts[0].strip()
        note = parts[1].strip() if len(parts) > 1 and not re.match(r'(?i)yes\b|no\b', parts[1].strip()) else ''
        if 'eviction' in role.lower() and not note: note = 'evictions are heard in the town or village court where the home is'
        hrs = '' if re.match(r'(not found|same as)', hours, re.I) else hours.split(';')[0]
        mo = re.match(r'(?i)main office\s+(?:in\s+)?([A-Z][a-z]+)\s+(.*)', hrs)
        if mo and mo.group(1).lower() not in addr.lower(): hrs = f'{mo.group(1)} main office hours: {mo.group(2)}'  # Sally Dec 17: never pass main-office hours off as a satellite's
        ad = re.sub(r'^(county page|official|state page)[^:]*:\s*', '', addr, flags=re.I).split(';')[0].split(' (')[0].strip()
        out[role] = {'role': role, 'name': nm[:100], 'note': note[:120], 'phone': m.group(0),
                     'addr': '' if re.match(r'(not found|same as|see )', addr, re.I) else ad[:90],
                     'hours': hrs[:90],
                     'url': (url.split() or [''])[0], 'date': date}
    return out
SENT = re.compile(r'(?<=[.!?])((?:</b>|</i>|</strong>|</em>|<sup>.*?</sup>)*)\s+(?=[A-Z<"“(])')  # Dec 17: also split after a closing bold
def split(html):
    parts = SENT.split(html); out = []; i = 0
    while i < len(parts):
        s = parts[i] + (parts[i + 1] if i + 1 < len(parts) else ''); out.append(s.strip()); i += 2
    return [s for s in out if s]
def plain(s): return re.sub(r'<[^>]+>', ' ', s)
def digits(x): d = re.sub(r'\D', '', x); return d[-10:] if len(d) >= 10 else ''
def phones_of(c):
    out = set()
    for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'))):
        for m in PHONE.finditer(str(r.get('phone') or '')): out.add(digits(m.group(0)))
    return out
BROOME_PH = None; COUNTY_PH = {}
# Toll-free lines of regional groups that don't serve that county (Dec 17): Legal Aid of Mid-NY isn't Tioga's (LawNY is);
# 2-1-1 Susquehanna River Region isn't Jefferson's (211 CNY is); NYSEG isn't Jefferson's main utility.
NOT_HERE = {'tioga': {'8777776152'}, 'jefferson': {'8009012180', '8005721111', '8005721131', '8005721121', '8883151755'}}
NOT_HERE_WORDS = {'jefferson': re.compile(r'NYSEG|Susquehanna River Region'), 'tioga': re.compile(r'Legal Aid Society of Mid-New York|LASMNY')}
def local_phone(c, txt):
    """A phone number that only Broome's listings carry (not this county's) points to a Broome-only service."""
    global BROOME_PH
    if BROOME_PH is None: BROOME_PH = phones_of('broome')
    if c not in COUNTY_PH: COUNTY_PH[c] = phones_of(c)
    for m in PHONE.finditer(txt):
        d = digits(m.group(0))
        if d in NOT_HERE.get(c, ()): return True
        if d[:3] in ('800', '833', '844', '855', '866', '877', '888'): continue  # toll-free lines are mostly statewide/national
        if d and d in BROOME_PH and d not in COUNTY_PH[c]: return True
    return False

# Dec 17 Sally round 2: steps and first lines that lost their only phone or their whole body when Broome places were taken out.
# Numbers: OVS 1-800-247-8035 (ovs.ny.gov, Runt Dec 17); state hotline 1-800-942-6906 / text 844-997-2121 (opdv.ny.gov);
# love is respect 1-866-331-9474 / LOVEIS to 22522 (Sally checked vs the Broome card); NAED 866-662-1235 M-F 9-7 ET (Broome source 3).
EXTRA_STEPS = {
 'abuser': [('Heal and rebuild', 'The New York State Office of Victim Services can help pay some costs caused by the abuse, like counseling and medical bills. '
            'You can apply on your own or with a victim advocate: call 1-800-247-8035 or go to <a href="https://ovs.ny.gov/node/2561">ovs.ny.gov</a>. '
            'Your county\'s domestic violence and crime victim programs offer free counseling. They are listed under "Your county offices for this" below.')],
}
FIRST_OVERRIDE = {
 'teen-dating': '<b>Reach out to love is respect:</b> call 1-866-331-9474 or text LOVEIS to 22522, or chat at <a href="https://www.loveisrespect.org">loveisrespect.org</a>. '
                'It\'s free and confidential, and it\'s for teens, friends and parents too.<sup><a href="#s1">1</a></sup>',
 'eating-disorder': '<b>Call the National Alliance for Eating Disorders helpline at 866-662-1235</b> (Monday to Friday, 9 AM to 7 PM Eastern). '
                    'Licensed therapists answer and can help you find treatment.<sup><a href="#s3">3</a></sup>',
 'sexual-assault': '<b>If you\'re hurt or in danger now, use the Get help now button.</b> Otherwise, you can call the New York State Domestic and Sexual Violence Hotline at '
                   '1-800-942-6906 (text 844-997-2121). It\'s free, confidential and open 24/7 (<a href="https://opdv.ny.gov/">opdv.ny.gov</a>). '
                   'You can get a forensic exam at any hospital emergency department at no cost.<sup><a href="#s1">1</a></sup>',
}
DANGLE = re.compile(r'^(?:It|Its|It\'s|They|Their|Them|This (?:program|group|office|center|agency|service)|The (?:program|group|office|center|agency|service|line|shelter)|He|She)\b')
class G:
    def __init__(s, c=''): s.c = c; s.kept = s.total = 0; s.roles = []; s.cites = set()
    def text(s, html):
        """Keep the sentences that name nothing local; collect the roles of the ones left out."""
        if not html: return html
        keep = []; dropped_prev = False
        for sent in split(html):
            s.total += len(plain(sent))
            # Dec 17 Sally P1: a sentence that only points back at a dropped one ("It offers...") goes with it
            if dropped_prev and DANGLE.match(plain(sent).strip()):
                continue
            dropped_prev = False
            if LOCAL.search(plain(sent)) or local_phone(s.c, plain(sent)) or (s.c in NOT_HERE_WORDS and NOT_HERE_WORDS[s.c].search(plain(sent))):
                dropped_prev = True
                for rx, roles in ROLES:
                    if re.search(rx, plain(sent), re.I) and roles not in s.roles: s.roles.append(roles); break
                continue
            s.kept += len(plain(sent)); keep.append(sent)
            s.cites.update(int(x) for x in re.findall(r'href="#s(\d+)"', sent))
        out = ' '.join(keep)
        for t in ('b', 'i', 'strong', 'em'):  # a cut inside bold text must not leave a tag open or a stray close
            out = re.sub(rf'^((?:(?!<{t}>).)*?)</{t}>', r'\1', out, count=1) if out.find(f'</{t}>') != -1 and (out.find(f'<{t}>') == -1 or out.find(f'</{t}>') < out.find(f'<{t}>')) else out
            out += f'</{t}>' * max(0, out.count(f'<{t}>') - out.count(f'</{t}>'))
        return out
def localize(c, slug, F):
    p = json.load(open(os.path.join(SRC, slug + '.json'))); g = G(c); N = NAME[c]
    q = dict(p)
    q['sub'] = re.sub(r'Broome(?: and Tioga)? (?:County|counties)', f'{N} County', p['sub'])
    if LOCAL.search(re.sub(r'Broome-Tioga', '', q['sub'])): q['sub'] = f'{N} County, New York' + (' · ' + q['sub'].split(' · ', 1)[1] if ' · ' in q['sub'] and not LOCAL.search(q['sub'].split(' · ', 1)[1]) else '')
    q['box'] = [[a, g.text(b)] for a, b in p['box']]; q['box'] = [x for x in q['box'] if x[1].strip() and not LOCAL.search(x[0]) and not local_phone(c, plain(x[1])) and not (c in NOT_HERE_WORDS and NOT_HERE_WORDS[c].search(x[0] + ' ' + plain(x[1])))]
    q['lead'] = [x for x in (g.text(t) for t in p['lead']) if x]
    q['first'] = g.text(p['first'])
    q['which'] = [[a, g.text(b)] for a, b in p.get('which') or []]; q['which'] = [x for x in q['which'] if x[1] and not LOCAL.search(x[0])]
    q['steps'] = [[a, g.text(b)] for a, b in p['steps']]
    q['extra'] = []
    for e in p.get('extra') or []:
        h = re.sub(r'<li>(.*?)</li>', lambda m: (lambda t: f'<li>{t}</li>' if t else '')(g.text(m.group(1))), e['html'], flags=re.S)
        h = re.sub(r'<p>(.*?)</p>', lambda m: (lambda t: f'<p>{t}</p>' if t else '')(g.text(m.group(1))), h, flags=re.S)
        if re.sub(r'<[^>]+>|\s', '', h): q['extra'].append(dict(e, html=h))
    q['words'] = [[a, g.text(b)] for a, b in p.get('words') or []]; q['words'] = [x for x in q['words'] if x[1] and not LOCAL.search(x[0])]
    q['qualify'] = [x for x in (g.text(t) for t in p['qualify']) if x]
    q['bring'] = [x for x in (g.text(t) for t in p['bring']) if x]
    # offices for this guide, in the order the Broome text needed them
    offices = []
    for roles in g.roles:
        f = next((F[r] for r in roles if r in F), None)
        if f and f not in offices: offices.append(f)
    # steps that lost their whole body point to the offices box
    first_office = offices[0]['name'] if offices else ''
    _old_heads = [h for h, _ in q['steps']]
    q['steps'] = [x for x in q['steps'] if x[1] and not LOCAL.search(x[0])]  # a step whose whole body was local goes; the offices box covers it
    for h, body in EXTRA_STEPS.get(slug, []):  # Dec 17 Sally P2: steps whose Broome body was all local, rebuilt from statewide sources
        if h not in [x[0] for x in q['steps']] and h in _old_heads: q['steps'].append([h, body]); g.cites.update(int(x) for x in re.findall(r'href="#s(\d+)"', body))
    if slug == 'abuser':  # Dec 17 Dan: DV guides lead with the hotline. The state line is statewide; source 3 in the Broome guide (OPDV).
        q['first'] = ('<b>If you\'re in danger right now, go to the Safety page.</b> If you can talk safely, call the New York State Domestic and Sexual Violence Hotline at 1-800-942-6906 '
                      '(text 844-997-2121). It\'s free, confidential and open 24/7.<sup><a href="#s3">3</a></sup>')
        g.cites.add(3)
        if not any(h.startswith('Find a safe place') for h, _ in q['steps']):
            i = next((k for k, (h, _) in enumerate(p['steps']) if h.startswith('Find a safe place')), 1)
            q['steps'].insert(min(i, len(q['steps'])), ['Find a safe place to stay', 'Call the state hotline at 1-800-942-6906. It can connect you with the nearest domestic violence program and a safe place to stay. Shelter locations are kept confidential.<sup><a href="#s3">3</a></sup>'])
    # Dec 17 Sally: menu lines point at step numbers; renumber them to the steps that are left, or send them to the offices list
    newpos = {i + 1: next((k + 1 for k, (h, _) in enumerate(q['steps']) if h == oh), None) for i, oh in enumerate(_old_heads)}
    def _repoint(t):
        def one(m):
            n = newpos.get(int(m.group(1)))
            return f'See step {n}.' if n else f'See "Your {N} County offices for this" below.'
        return re.sub(r'See step (\d+)\.', one, t)
    q['which'] = [[a, re.sub(r'<sup>.*?</sup>', '', _repoint(b))] for a, b in q['which']]
    if slug in FIRST_OVERRIDE: q['first'] = FIRST_OVERRIDE[slug]; g.cites.update(int(x) for x in re.findall(r'href="#s(\d+)"', q['first']))
    if not q['first'] and first_office: q['first'] = f'<b>Start with {first_office}.</b> Phone, address and hours are in "Your {N} County offices for this" below.'
    # sources: keep the ones still cited, then add each office's page; renumber
    old = p['sources']; keep = sorted(x for x in g.cites if 1 <= x <= len(old) and not LOCAL.search(old[x - 1]))
    new = [old[k - 1] for k in keep]; renum = {k: i + 1 for i, k in enumerate(keep)}
    for f in offices:
        new.append(f"{f['name']}: official page {f['url']}. Read {f['date'] or 'Dec 17, 2026'} (Frank; county office facts sheet)."); f['src'] = len(new)
    def fix(s):
        if not isinstance(s, str): return s
        s = s.replace('https://broome.resourcehubs.org/', f'https://{c}.resourcehubs.org/')
        s = re.sub(r'<sup><a href="#s(\d+)">\d+</a></sup>', lambda m: f'<sup><a href="#s{renum[int(m.group(1))]}">{renum[int(m.group(1))]}</a></sup>' if int(m.group(1)) in renum else '', s)
        return s
    def walk(x):
        if isinstance(x, str): return fix(x)
        if isinstance(x, list): return [walk(y) for y in x]
        if isinstance(x, dict): return {k: (walk(v) if k != 'sources' else v) for k, v in x.items()}
        return x
    q = walk(q); q['sources'] = new
    if offices:
        rows = ''.join(f"<li><b>{f['name']}</b>" + (f" ({f['note']})" if f.get('note') else '') + f": {f['phone']}" + (f", {f['addr']}" if f['addr'] else '') + (f". {f['hours']}" if f['hours'] else '') + f"<sup><a href=\"#s{f['src']}\">{f['src']}</a></sup></li>" for f in offices)
        q['extra'] = [{'id': 'offices', 'h': f'Your {N} County offices for this', 'html': f'<p>Call first: hours and who qualifies can change.</p><ul>{rows}</ul>'}] + q['extra']
        q['box'] = q['box'] + [[offices[0]['name'], offices[0]['phone'] + f'<sup><a href="#s{offices[0]["src"]}">{offices[0]["src"]}</a></sup>']]
    q['where'] = []
    q['related'] = p['related']
    q['county'] = c
    share = g.kept / g.total if g.total else 0
    why = '' if share >= (0.5 if slug == 'abuser' else MIN_KEEP) and q['first'] and q['steps'] and q['lead'] else f'kept {share:.0%} of the text' + ('' if q['first'] else '; lost "Do this first"') + ('' if q['lead'] else '; lost the summary')
    return q, share, why, [f['role'] for f in offices]
if __name__ == '__main__' and not (len(sys.argv) > 1 and sys.argv[1] == 'render'):
    for c in sys.argv[1:] or ['tioga', 'jefferson']:
        F = facts(c); d = os.path.join(ROOT, 'staging/situations', c, 'spec'); os.makedirs(d, exist_ok=True)
        rows = []; ok = held = 0
        for f in sorted(glob.glob(os.path.join(SRC, '*.json'))):
            slug = os.path.basename(f)[:-5]
            if slug in HOLD: rows.append([slug, 'HOLD', 'Dan: DV hotline pending', '']); continue
            q, share, why, roles = localize(c, slug, F)
            json.dump(q, open(os.path.join(d, slug + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            rows.append([slug, 'HOLD' if why else 'READY', why or f'kept {share:.0%}', '; '.join(roles)]); held += bool(why); ok += not why
        with open(os.path.join(ROOT, 'staging/situations', c, 'queue.csv'), 'w', newline='') as fh:
            w = csv.writer(fh); w.writerow(['slug', 'status', 'why', 'county offices used']); w.writerows(rows)
        print(c, 'facts', len(F), '| ready', ok, '| held', held + len(HOLD))

def render(c):
    """Staged HTML (draft banner + crew review box, both stripped at publish) for every READY guide."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('gen', os.path.join(ROOT, 'staging/situations/tools/gen.py'))
    src = open(os.path.join(ROOT, 'staging/situations/tools/gen.py')).read().replace("open('/home/claude/pages/sit/_head.tpl')", "open(os.path.join(os.path.dirname(__file__), '_head.tpl'))").replace('import json,sys,html', 'import json,sys,html,os')
    mod = type(sys)('gen'); mod.__file__ = os.path.join(ROOT, 'staging/situations/tools/gen.py'); exec(compile(src, 'gen.py', 'exec'), mod.__dict__)
    N = NAME[c]; ready = {r['slug'] for r in csv.DictReader(open(os.path.join(ROOT, 'staging/situations', c, 'queue.csv'))) if r['status'] == 'READY'}
    d = os.path.join(ROOT, 'staging/situations', c, 'html'); os.makedirs(d, exist_ok=True)
    for slug in sorted(ready):
        q = json.load(open(os.path.join(ROOT, 'staging/situations', c, 'spec', slug + '.json')))
        q['related'] = [[t, h] for t, h in q['related'] if h.replace('.html', '') in ready]
        q.setdefault('review', ['', '', '', '', ''])
        q['review'] = [f'{N} version made from the Broome guide by tools/situations/localize.py: local sentences left out, offices from Frank\'s sheet.', 'n/a', 'n/a', 'n/a', 'Sally spot-check before release.']
        h = mod.build(q)
        h = h.replace('Broome Resources Hub', f'{N} Resources Hub').replace('— Broome draft', f'— {N} draft')
        h = re.sub(r'<h2 id="where">Where to go</h2><p>These are Broome County listings on the Hub\. Tap one for hours, address and directions\.</p>', '', h)
        h = h.replace('<a href="#where">Where to go</a>', '')
        open(os.path.join(d, slug + '.html'), 'w', encoding='utf-8').write(h)
    print(c, 'staged html', len(ready))
if __name__ == '__main__' and len(sys.argv) > 1 and sys.argv[1] == 'render':
    for c in sys.argv[2:] or ['tioga', 'jefferson']: render(c)
