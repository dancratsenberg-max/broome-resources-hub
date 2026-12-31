#!/usr/bin/env python3
"""validate_hub_json.py: the front-door check for any JSON headed to Sarge (Sarge, Dec 31 2026).

REPORT ONLY. It never writes, commits or pushes anything. Sarge and Antigravity run this same copy.

  python3 tools/validate_hub_json.py FILE.json [FILE.json ...]      exit 0 = clean, 1 = problems to fix, 2 = not JSON

What it checks, anywhere in the file (any nesting):
  1. It parses as JSON.
  2. Every address field (url, source_url, src, website, link, href) is a full https page, not a bare domain.
     "https://ny.gov" fails; "https://dos.ny.gov/know-your-rights" passes.
  3. No Dan's-hold names or domains (RISE, A New Hope Center, VACJC); CVAC stays off answers too.
     A block list inside the file itself (keys hold_ids, hold_entities_and_domains, hold_flags, crisis_tokens,
     global_hard_blocks) is read as a list, not as content, and is compared with the real holds instead.
  4. No banned crisis numbers anywhere (741741, 838255, 800-273-8255, Veterans Crisis Line, Crisis Text Line),
     and no 911/988 in answer text (only Sarge's crisis boxes carry those).
  5. Fenced lanes (DV, shelter, overdose, suicide ...) are WARNINGS: Sarge writes those by hand.
  6. Each answer, rule or block carries a date (as_of_date / date / read / date_checked) and a check flag
     (verification_status / status / marks / verdict). Anything still marked needs_*, pending, unverified,
     or listed in remaining_checks is reported as not signed off.
  7. allow_query_prefill, wherever it appears, must be false.
  8. Rule rows (with "words" + "url") need words of at least 8 words, a scope, and a source.

It does NOT prove the words are on the page. That test runs later in asked_build / qa_load against the saved
copy of the page (Read pages). This file only stops the obvious problems before they reach Sarge.
"""
import sys, json, re, pathlib
from urllib.parse import urlparse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from hub_rules import HOLDS, SITE_BLOCK, CRISIS, BANNED, FENCED

URL_KEYS = {'url', 'source_url', 'src', 'website', 'link', 'href', 'page', 'source_page'}
DATE_KEYS = {'as_of_date', 'date', 'read', 'date_checked', 'checked', 'edition'}
FLAG_KEYS = {'verification_status', 'status', 'marks', 'verdict', 'check'}
LIST_KEYS = {'hold_ids', 'hold_entities_and_domains', 'hold_flags', 'crisis_tokens', 'global_hard_blocks',
             'exclusions', 'triggers', 'remaining_checks'}
TEXT_KEYS = {'plain_text', 'words', 'answer', 'a', 'text', 'quote', 'headline', 'what', 'description', 'note'}
NOT_SIGNED = re.compile(r'needs?_|pending|unverified|not_?verified|todo|tbd', re.I)
UNIT_HINT = {'answer', 'words', 'plain_text', 'quote'}  # a dict holding one of these is one answer/rule
REAL_HOLD_NAMES = ['RISE', 'rise-ny.org', 'Tioga A New Hope Center', 'anewhopecenter.org',
                   'Victims Assistance Center of Jefferson County', 'VACJC', 'vacjc.com']


def bare_domain(u):
    try:
        p = urlparse(u.strip())
    except ValueError:
        return 'not a web address'
    if p.scheme not in ('https', 'http'): return 'not a web address'
    if not p.netloc: return 'no host'
    path = (p.path or '').strip('/')
    if not path and not p.query and not p.fragment: return 'bare domain (needs the exact page)'
    if p.scheme == 'http': return 'http, not https'
    return ''


def walk(node, path, out, ctx):
    if isinstance(node, dict):
        if any(k in node for k in UNIT_HINT):
            check_unit(node, path, out, ctx)
        for k, v in node.items():
            kp = f'{path}.{k}' if path else k
            if k in LIST_KEYS:
                if k in ('hold_ids', 'hold_entities_and_domains'): ctx['file_holds'].extend(v if isinstance(v, list) else [v])
                if k == 'global_hard_blocks' and isinstance(v, dict):
                    for kk in ('hold_ids', 'hold_entities_and_domains'):
                        ctx['file_holds'].extend(v.get(kk) or [])
                if k == 'remaining_checks' and v:
                    out['notsigned'].append(f'{kp}: {len(v)} check(s) still open: ' + '; '.join(map(str, v))[:300])
                continue
            if k == 'allow_query_prefill' and v is not False:
                out['errors'].append(f'{kp}: allow_query_prefill must be false (found {v!r})')
            if k in URL_KEYS and isinstance(v, str) and v.strip():
                why = bare_domain(v)
                if why: out['errors'].append(f'{kp}: {why}: {v}')
            walk(v, kp, out, ctx)
    elif isinstance(node, list):
        for i, v in enumerate(node): walk(v, f'{path}[{i}]', out, ctx)
    elif isinstance(node, str):
        last = path.rsplit('.', 1)[-1].split('[')[0]
        if BANNED.search(node): out['errors'].append(f'{path}: banned crisis number or name: {BANNED.search(node).group(0)}')
        if SITE_BLOCK.search(node): out['errors'].append(f'{path}: hold or blocked org named: {SITE_BLOCK.search(node).group(0)}')
        if last in TEXT_KEYS:
            m = CRISIS.search(node)
            if m: out['errors'].append(f'{path}: {m.group(0)} in answer text (crisis numbers go only in Sarge\'s crisis boxes)')
            f = FENCED.search(node)
            if f: out['warnings'].append(f'{path}: fenced lane ({f.group(0)}): Sarge writes this by hand')


def check_unit(d, path, out, ctx):
    ctx['units'] += 1
    keys = set(d)
    prov = d.get('provenance') if isinstance(d.get('provenance'), dict) else {}
    allk = keys | set(prov)
    if not (allk & DATE_KEYS) and not ctx['top_date']:
        out['errors'].append(f'{path or "(top)"}: no date (as_of_date / date / read / date_checked)')
    flags = [str(x) for x in ([d.get(k) for k in FLAG_KEYS] + [prov.get(k) for k in FLAG_KEYS]) if x]
    if not flags and not ctx['top_flag']:
        out['errors'].append(f'{path or "(top)"}: no check flag (verification_status / status / marks / verdict)')
    for f in flags:
        if NOT_SIGNED.search(f): out['notsigned'].append(f'{path or "(top)"}: {f}')
    has_url = any(isinstance(d.get(k), str) and d.get(k) for k in URL_KEYS) or any(isinstance(prov.get(k), str) and prov.get(k) for k in URL_KEYS)
    if not has_url: out['errors'].append(f'{path or "(top)"}: no source address')
    if 'words' in d:  # rule row
        if len(str(d['words']).split()) < 8: out['errors'].append(f'{path}: rule words too short to be an official sentence')
        for k in ('scope', 'source'):
            if not d.get(k): out['errors'].append(f'{path}: rule has no {k}')


def check_file(fp):
    out = {'errors': [], 'warnings': [], 'notsigned': []}
    try:
        data = json.loads(pathlib.Path(fp).read_text(encoding='utf-8'))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as e:
        print(f'\n== {fp}\n  NOT JSON: {e}')
        return 2
    top = data if isinstance(data, dict) else {}
    ctx = {'units': 0, 'file_holds': [],
           'top_date': bool(set(top) & DATE_KEYS), 'top_flag': bool(set(top) & FLAG_KEYS)}
    if top.get('status') and NOT_SIGNED.search(str(top['status'])):
        out['notsigned'].append(f'(top) status: {top["status"]}')
    walk(data, '', out, ctx)
    if ctx['file_holds']:
        listed = [str(x) for x in ctx['file_holds']]
        extra = [x for x in listed if not HOLDS.search(x)]
        missing = [n for n in REAL_HOLD_NAMES if not any(n.lower() == x.lower() for x in listed)]
        if extra: out['warnings'].append('hold list in this file names things that are NOT Dan\'s holds (Deeds, Dec 31): ' + ', '.join(extra))
        if missing: out['warnings'].append('hold list in this file is missing: ' + ', '.join(missing))
    print(f'\n== {fp}  ({ctx["units"]} answers/rules checked)')
    for label, key in (('PROBLEM', 'errors'), ('NOT SIGNED OFF', 'notsigned'), ('warning', 'warnings')):
        for line in dict.fromkeys(out[key]): print(f'  {label}: {line}')
    clean = not out['errors'] and not out['notsigned']
    print('  CLEAN: ready for Sarge' if clean else f'  -> {len(out["errors"])} problem(s), {len(out["notsigned"])} not signed off. Fix and run again.')
    return 0 if clean else 1


def main():
    files = [a for a in sys.argv[1:] if not a.startswith('-')]
    if not files:
        print(__doc__)
        return 2
    return max(check_file(f) for f in files)


if __name__ == '__main__':
    sys.exit(main())
