#!/usr/bin/env python3
"""read_jobs.py: build Crawl4AI read lists for one shelf or category from the county masters.

Pulls each eligible card's website from masters/{county}.json, skips pulled cards, holds and
fenced lanes (imported from tools/hub_rules.py), social/directory links, and any URL already saved
in staging/read/out/. Writes staging/read/<job>.txt files with `# engine: crawl4ai` on line 1 and
at most 150 addresses per file. Pushing those files starts the Read pages workflow.

  python3 tools/read_jobs.py --kind "food pantries"
  python3 tools/read_jobs.py --kind "food pantries" --county broome --out-dir staging/read

Never commits, never pushes, never fetches anything."""
import argparse
import collections
import glob
import json
import os
import re
import sys
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from hub_rules import HOLDS, SITE_BLOCK, FENCED
import wiki_harvest as H

HOLD_IDS = {'TI-1162', 'P-1481'}
COUNTIES = ('broome', 'tioga', 'jefferson')
MAX_PER_FILE = 150


def norm_kind(s):
    return re.sub(r'[^a-z0-9]+', ' ', str(s or '').lower()).strip()


def slugify(s):
    return re.sub(r'[^a-z0-9]+', '-', str(s or '').lower()).strip('-') or 'job'


def canon_url(u):
    u = re.sub(r'[?#].*$', '', (u or '').strip().lower())
    u = re.sub(r'^https?://(www\.)?', '', u)
    return u.rstrip('/')


def clean_url(u):
    u = (u or '').strip()
    if not u or ' ' in u:
        return ''
    if not re.match(r'^https?://', u, re.I):
        if re.match(r'^[a-z0-9.-]+\.[a-z]{2,}(/.*)?$', u, re.I):
            u = 'https://' + u
        else:
            return ''
    try:
        p = urlparse(u)
    except ValueError:
        return ''
    if p.scheme not in ('http', 'https') or not p.netloc or '.' not in p.netloc:
        return ''
    return u


def card_matches_kind(card, kind):
    needle = norm_kind(kind)
    if not needle:
        return True
    parts = [card.get('category'), card.get('sub'), card.get('lane')]
    for sh in (card.get('shelves') or []):
        parts.append(sh)
        if '--' in str(sh):
            parts.append(str(sh).split('--', 1)[1])
    for part in parts:
        np = norm_kind(part)
        if np and (needle == np or needle in np):
            return True
    return False


def is_held(card):
    if card.get('id') in HOLD_IDS:
        return True
    blob = json.dumps(card, ensure_ascii=False)
    return bool(HOLDS.search(blob) or SITE_BLOCK.search(blob))


def is_fenced(card):
    meta = ' '.join(str(card.get(k) or '') for k in ('name', 'lane', 'sub', 'shelves', 'category'))
    return bool(FENCED.search(meta))


def load_tried_urls(retry_failed=False):
    """Return canonicalized set of URLs already saved (or tried) in staging/read/out/*/index.json."""
    seen = set()
    for ip in glob.glob(os.path.join(ROOT, 'staging', 'read', 'out', '*', 'index.json')):
        try:
            idx = json.load(open(ip, encoding='utf-8'))
        except Exception:
            continue
        for u, rec in idx.items():
            if not isinstance(rec, dict):
                continue
            if rec.get('ok') or not retry_failed:
                seen.add(canon_url(u))
    return seen


def build_jobs(kind, counties=COUNTIES, out_dir=None, job_prefix='', max_per_file=MAX_PER_FILE, dry_run=False, retry_failed=False):
    out_dir = out_dir or os.path.join(ROOT, 'staging', 'read')
    tried = load_tried_urls(retry_failed=retry_failed)
    stats = collections.Counter()
    urls = []
    seen_canon = set()

    for county in counties:
        path = os.path.join(ROOT, 'masters', county + '.json')
        cards = json.load(open(path, encoding='utf-8'))
        for r in cards:
            if not card_matches_kind(r, kind):
                continue
            stats['matched_cards'] += 1
            if r.get('pulled'):
                stats['skipped_pulled'] += 1
                continue
            if is_held(r):
                stats['skipped_hold'] += 1
                continue
            if is_fenced(r):
                stats['skipped_fenced'] += 1
                continue
            u = clean_url(r.get('website'))
            if not u:
                stats['skipped_no_website'] += 1
                continue
            if H.NOT_OWN.search(u) or 'resourcehubs.org' in H.host(u):
                stats['skipped_not_own'] += 1
                continue
            if re.search(r'\.(pdf|docx?|xlsx?|zip|jpe?g|png|gif|mp4)(\?|$)', u, re.I):
                stats['skipped_binary_or_pdf'] += 1
                continue
            cu = canon_url(u)
            if cu in tried:
                stats['skipped_already_in_read_out'] += 1
                continue
            if cu in seen_canon:
                stats['skipped_duplicate_url'] += 1
                continue
            seen_canon.add(cu)
            urls.append(u)

    prefix = job_prefix or (
        f"read-{'-'.join(counties)}-{slugify(kind)}" if len(counties) == 1 else f"read-{slugify(kind)}"
    )
    chunks = [urls[i:i + max_per_file] for i in range(0, len(urls), max_per_file)] if urls else []
    written = []
    if not dry_run and chunks:
        os.makedirs(out_dir, exist_ok=True)
        for i, chunk in enumerate(chunks, 1):
            fname = f"{prefix}.txt" if len(chunks) == 1 else f"{prefix}-{i}.txt"
            fpath = os.path.join(out_dir, fname)
            header = [
                '# engine: crawl4ai',
                f'# read_jobs.py --kind "{kind}" --county {",".join(counties)} ({len(chunk)} urls, file {i}/{len(chunks)})',
            ]
            with open(fpath, 'w', encoding='utf-8', newline='\n') as f:
                f.write('\n'.join(header + chunk) + '\n')
            written.append(fpath)

    return {'stats': dict(stats), 'urls': urls, 'chunks': len(chunks), 'files': written}


def main():
    ap = argparse.ArgumentParser(description='Generate Crawl4AI staging/read/<job>.txt lists for a shelf or category.')
    ap.add_argument('--kind', required=True, help='Shelf, category, or sub name (e.g. "food pantries" or "food-pantries")')
    ap.add_argument('--county', choices=COUNTIES, help='Limit to one county (default: all three)')
    ap.add_argument('--out-dir', default=os.path.join(ROOT, 'staging', 'read'), help='Output directory (default: staging/read)')
    ap.add_argument('--job', default='', help='Optional filename prefix (default: read-<kind>)')
    ap.add_argument('--max-per-file', type=int, default=MAX_PER_FILE, help='Max URLs per file (default: 150)')
    ap.add_argument('--retry-failed', action='store_true', help='Include URLs that previously failed in staging/read/out/')
    ap.add_argument('--dry-run', action='store_true', help='Report counts without writing files')
    args = ap.parse_args()

    counties = (args.county,) if args.county else COUNTIES
    res = build_jobs(
        kind=args.kind,
        counties=counties,
        out_dir=args.out_dir,
        job_prefix=args.job,
        max_per_file=max(1, min(args.max_per_file, MAX_PER_FILE)),
        dry_run=args.dry_run,
        retry_failed=args.retry_failed,
    )
    st = res['stats']
    print(f"read_jobs --kind \"{args.kind}\" ({', '.join(counties)}):")
    print(f"  matched cards: {st.get('matched_cards', 0)}")
    for k in ('skipped_pulled', 'skipped_hold', 'skipped_fenced', 'skipped_no_website',
              'skipped_not_own', 'skipped_binary_or_pdf', 'skipped_already_in_read_out', 'skipped_duplicate_url'):
        if st.get(k):
            print(f"  {k}: {st[k]}")
    print(f"  queued unique URLs: {len(res['urls'])} across {res['chunks']} file(s)")
    for fp in res['files']:
        rel = os.path.relpath(fp, ROOT) if os.path.abspath(fp).startswith(os.path.abspath(ROOT)) else fp
        print(f"  wrote: {rel}")


if __name__ == '__main__':
    main()
