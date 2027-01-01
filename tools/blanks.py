#!/usr/bin/env python3
"""blanks.py: list every card and question with no answer that passes tools/wiki_fill_check.py after window_fill.

For each remaining blank, records the card, the question, and every page already tried in staging/read/out/
(both saved and failed attempts), then splits the blanks into one file per worker (Benny, Otis, Frank),
keeping all blanks for the same card together on one worker.

  python3 tools/blanks.py --profile resident_decision_profiles_v1.1.json --answers answers.json \\
                          --kind "food pantries" --out-dir staging/wiki/blanks

Holds and fenced lanes are imported from tools/hub_rules.py (never from the profile file).
Never commits, never pushes, never touches masters."""
import argparse
import collections
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_fill_check as F
import wiki_harvest as H
from hub_rules import HOLDS, SITE_BLOCK, CRISIS, BANNED, FENCED
from window_fill import COUNTIES, HOLD_IDS, canon, card_matches_kind, is_card_blocked, match_profile

DEFAULT_WORKERS = ('Benny', 'Otis', 'Frank')


def slugify(s):
    return re.sub(r'[^a-z0-9]+', '-', str(s or '').lower()).strip('-') or 'all'


def load_tried_index():
    """Map host -> list of (url, ok, note, when) and canon_url -> (url, ok, note, when) from staging/read/out/."""
    by_host = collections.defaultdict(dict)
    by_canon = {}
    for ip in sorted(glob.glob(os.path.join(ROOT, 'staging', 'read', 'out', '*', 'index.json'))):
        try:
            idx = json.load(open(ip, encoding='utf-8'))
        except Exception:
            continue
        for u, rec in idx.items():
            if not isinstance(rec, dict):
                continue
            cu = canon(u)
            ok = bool(rec.get('ok'))
            note = str(rec.get('note') or '')
            when = str(rec.get('when') or '')[:10]
            prev = by_canon.get(cu)
            if prev is None or (ok and not prev['ok']):
                entry = {'url': u, 'ok': ok, 'note': note, 'when': when}
                by_canon[cu] = entry
                h = H.host(u)
                if h:
                    by_host[h][cu] = entry
    return by_host, by_canon


def pages_tried_for(card, host_cards, by_host, by_canon):
    """Return sorted list of pages already tried in staging/read/out/ for this card."""
    w = str(card.get('website') or '').strip()
    if not w:
        return []
    cw = canon(w)
    h = H.host(w)
    found = {}
    if cw in by_canon:
        found[cw] = by_canon[cw]
    if h and host_cards.get(h, 0) == 1 and h in by_host:
        for cu, ent in by_host[h].items():
            found.setdefault(cu, ent)
    return sorted(found.values(), key=lambda x: (not x['ok'], x['url']))


def load_passing_answers(answers_path):
    """Run wiki_fill_check.check() on answers_path and return set of passing (card, q) and (card, question)."""
    if not answers_path or not os.path.exists(answers_path):
        return set(), set(), collections.Counter()
    raw = json.load(open(answers_path, encoding='utf-8'))
    checked = F.check(raw)
    verdicts = collections.Counter(r['verdict'] for r in checked)
    ok_by_q = set()
    ok_by_text = set()
    for r in checked:
        if r.get('verdict') != 'OK':
            continue
        blob = f"{r.get('question', '')} {r.get('answer', '')} {r.get('quote', '')}"
        if BANNED.search(blob) or CRISIS.search(blob) or HOLDS.search(blob) or SITE_BLOCK.search(blob) or FENCED.search(blob):
            verdicts['BLOCKED_BY_RULES'] += 1
            continue
        ok_by_q.add((r.get('card'), r.get('q')))
        ok_by_text.add((r.get('card'), str(r.get('question') or '').strip()))
    return ok_by_q, ok_by_text, verdicts


def split_by_worker(card_blocks, workers):
    """Balance cards across workers by blank count, keeping all blanks for one card together."""
    buckets = {w: [] for w in workers}
    loads = {w: 0 for w in workers}
    # Deterministic order: sort by county + card ID
    for blk in sorted(card_blocks, key=lambda x: (x['county'], x['card'])):
        pick = min(workers, key=lambda w: (loads[w], workers.index(w)))
        buckets[pick].append(blk)
        loads[pick] += len(blk['blanks'])
    return buckets


def format_worker_md(worker, kind, blocks):
    total_blanks = sum(len(b['blanks']) for b in blocks)
    lines = [
        f'# Blanks list — {worker} — {kind or "all"}',
        '',
        f'- **Cards:** {len(blocks)}',
        f'- **Questions still blank:** {total_blanks}',
        '- Only cards and questions with no answer passing `tools/wiki_fill_check.py` appear below.',
        '- Pages already tried in `staging/read/out/` are listed under each card so you do not re-check dead or already-read pages.',
        '',
    ]
    for b in blocks:
        lines.append(f"## {b['card']} — {b['name']} ({b['county'].title()})")
        lines.append(f"- **Website on card:** {b['website'] or '(none)'}")
        if b['pages_tried']:
            lines.append('- **Pages already tried:**')
            for p in b['pages_tried']:
                tag = 'SAVED (already checked by window_fill)' if p['ok'] else f"FAILED ({p['note'] or 'error'})"
                lines.append(f"  - [{tag}] {p['url']}" + (f" ({p['when']})" if p['when'] else ''))
        else:
            lines.append('- **Pages already tried:** none in `staging/read/out/`')
        lines.append('- **Blanks to answer:**')
        for q in b['blanks']:
            lines.append(f"  - `{q['q']}`: {q['question']}")
        lines.append('')
    return '\n'.join(lines)


def build_blanks(profile_path, answers_path, kind='', counties=COUNTIES, out_dir='', workers=DEFAULT_WORKERS, fmt='md'):
    pdata = json.load(open(profile_path, encoding='utf-8'))
    profiles = pdata.get('profiles') or []
    ok_by_q, ok_by_text, verdicts = load_passing_answers(answers_path)
    by_host, by_canon = load_tried_index()

    allc = [r for c in COUNTIES for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8'))
            if not r.get('pulled') and r.get('website')]
    host_cards = collections.Counter(canon(r['website']).split('/')[0] for r in allc)

    card_blocks = []
    total_cards = 0
    total_slots = 0
    answered_slots = 0
    skipped = collections.Counter()

    for c in counties:
        for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')):
            if not card_matches_kind(r, kind):
                continue
            if r.get('pulled'):
                skipped['pulled'] += 1
                continue
            blk = is_card_blocked(r)
            if blk:
                skipped[blk] += 1
                continue
            prof = match_profile(r, profiles, kind)
            if not prof:
                skipped['no_profile'] += 1
                continue
            total_cards += 1
            pid = prof.get('profile_id', '')
            missing = []
            for sl in (prof.get('slots') or []):
                total_slots += 1
                qkey = f"{pid}:{sl.get('question_key') or ('slot' + str(sl.get('slot', '')))}"
                qtext = str(sl.get('question') or '').strip()
                if (r['id'], qkey) in ok_by_q or (r['id'], qtext) in ok_by_text:
                    answered_slots += 1
                else:
                    missing.append({'q': qkey, 'question': qtext})
            if missing:
                tried = pages_tried_for(r, host_cards, by_host, by_canon)
                card_blocks.append({
                    'card': r['id'],
                    'county': c,
                    'name': r.get('name', ''),
                    'website': r.get('website', ''),
                    'profile': pid,
                    'pages_tried': tried,
                    'blanks': missing,
                })

    buckets = split_by_worker(card_blocks, list(workers))
    written = {}
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
        kslug = slugify(kind) if kind else 'all'
        for w, blks in buckets.items():
            ext = 'json' if fmt == 'json' else 'md'
            fp = os.path.join(out_dir, f'blanks-{kslug}-{w.lower()}.{ext}')
            if fmt == 'json':
                json.dump({'worker': w, 'kind': kind, 'cards': blks}, open(fp, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
            else:
                open(fp, 'w', encoding='utf-8', newline='\n').write(format_worker_md(w, kind, blks))
            written[w] = fp

    return {
        'total_cards': total_cards,
        'cards_with_blanks': len(card_blocks),
        'total_slots': total_slots,
        'answered_slots': answered_slots,
        'blanks_remaining': total_slots - answered_slots,
        'answer_verdicts': dict(verdicts),
        'skipped': dict(skipped),
        'workers': {w: {'cards': len(blks), 'blanks': sum(len(b['blanks']) for b in blks), 'file': written.get(w, '')}
                    for w, blks in buckets.items()},
    }


def main():
    ap = argparse.ArgumentParser(description='List unanswered card+question blanks after window_fill and split per worker.')
    ap.add_argument('--profile', required=True, help='Path to resident_decision_profiles JSON')
    ap.add_argument('--answers', required=True, help='Path to answers JSON from tools/window_fill.py')
    ap.add_argument('--kind', default='', help='Shelf or category filter (e.g. "food pantries")')
    ap.add_argument('--county', choices=COUNTIES, help='Limit to one county')
    ap.add_argument('--out-dir', default=os.path.join(ROOT, 'staging', 'wiki', 'blanks'), help='Output directory')
    ap.add_argument('--workers', default=','.join(DEFAULT_WORKERS), help='Comma-separated worker names (default: Benny,Otis,Frank)')
    ap.add_argument('--format', choices=('md', 'json'), default='md', help='Output file format (default: md)')
    args = ap.parse_args()

    workers = [w.strip() for w in args.workers.split(',') if w.strip()]
    counties = (args.county,) if args.county else COUNTIES
    res = build_blanks(
        profile_path=args.profile,
        answers_path=args.answers,
        kind=args.kind,
        counties=counties,
        out_dir=args.out_dir,
        workers=workers,
        fmt=args.format,
    )
    print(f"blanks --kind \"{args.kind}\" ({', '.join(counties)}):")
    print(f"  eligible cards: {res['total_cards']} | total card×question slots: {res['total_slots']}")
    print(f"  answered & passing wiki_fill_check: {res['answered_slots']} | blanks left: {res['blanks_remaining']} (across {res['cards_with_blanks']} cards)")
    print(f"  answers check verdicts: {res['answer_verdicts']}")
    if res['skipped']:
        print(f"  skipped: {res['skipped']}")
    for w, info in res['workers'].items():
        rel = os.path.relpath(info['file'], ROOT) if info['file'] and os.path.abspath(info['file']).startswith(os.path.abspath(ROOT)) else info['file']
        print(f"  {w:6s}: {info['cards']:3d} cards, {info['blanks']:4d} blanks -> {rel}")


if __name__ == '__main__':
    main()
