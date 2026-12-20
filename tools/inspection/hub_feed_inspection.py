"""Read-only Resource Hubs feed inspection; report-only, never merges.

Run with --self-test for dependency-free fixture checks. The full inspection
uses installed RapidFuzz and Pandera. Inputs are snapshots of public feeds,
not the authoritative masters. Output goes to a NEW directory only.
"""
import argparse
import csv
import hashlib
import itertools
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

FIELDS = ('id', 'name', 'address', 'town', 'phone', 'website')
ALIASES = {'id': ('id', 'record_id', 'recordid', 'listing_id'),
           'name': ('name', 'title', 'listing_name', 'organization'),
           'address': ('address', 'street_address', 'street'),
           'town': ('town', 'city', 'municipality'),
           'phone': ('phone', 'telephone', 'phone_number'),
           'website': ('website', 'url', 'web', 'website_url')}
REPORT_FIELDS = ('county', 'kind', 'severity', 'row', 'record_id', 'name',
                 'other_row', 'other_id', 'other_name', 'score', 'reason')


def norm(value):
    return re.sub(r'[^\w]+', ' ', unicodedata.normalize('NFKC', value).casefold()).strip()


def scalar(value):
    if value is None:
        return ''
    if isinstance(value, (str, int, float)) and not isinstance(value, bool):
        return str(value).strip()
    raise ValueError('non-scalar field')


def load(path, records_key):
    raw = path.read_bytes()
    text = raw.decode('utf-8-sig')
    if path.suffix.lower() == '.csv':
        rows = list(csv.DictReader(text.splitlines(keepends=True)))
    else:
        rows = json.loads(text)
        if isinstance(rows, dict):
            if not records_key or records_key not in rows:
                raise ValueError('JSON wrapper: provide --records-key; available: ' + ', '.join(rows))
            rows = rows[records_key]
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise ValueError('expected JSON array of objects or CSV')
    if not rows:
        raise ValueError('empty input; cannot distinguish empty feed from failed extraction')
    if any(None in row for row in rows):
        raise ValueError('CSV row has extra columns')
    return rows, hashlib.sha256(raw).hexdigest()


def mapping(rows, overrides):
    keys = set().union(*(row.keys() for row in rows))
    result = {}
    for field in FIELDS:
        if field in overrides:
            col = overrides[field]
            if col not in keys:
                raise ValueError(f'configured column absent: {field}={col}')
            result[field] = col
            continue
        matches = sorted(k for k in keys if k.casefold() in ALIASES[field])
        if len(matches) > 1:
            raise ValueError(f'ambiguous columns for {field}: {matches}; use --column {field}=...')
        result[field] = matches[0] if matches else None
    if not result['id'] or not result['name']:
        raise ValueError('id and name are required; inspect schema and set --column explicitly')
    return result


def inspect(county, rows, columns, similarity, min_score=90, max_block=100):
    issues, records = [], []
    groups_id, groups_name, groups_address = defaultdict(list), defaultdict(list), defaultdict(list)
    missing = Counter()
    seen = set()

    def add(kind, severity, i, j=None, score='', reason=''):
        a = records[i]
        b = records[j] if j is not None else {}
        issues.append(dict(zip(REPORT_FIELDS, (county, kind, severity, i + 1,
                          a['id'], a['name'], j + 1 if j is not None else '',
                          b.get('id', ''), b.get('name', ''), score, reason))))

    for i, row in enumerate(rows):
        rec, bad = {}, []
        for f, c in columns.items():
            try:
                rec[f] = scalar(row.get(c)) if c else ''
            except ValueError:
                rec[f] = ''
                bad.append(f)
            if c and not rec[f]:
                missing[f] += 1
        records.append(rec)
        for f in bad:
            add('NON_SCALAR', 'review', i, reason=f)
        for f in ('id', 'name'):
            if not rec[f]:
                add('MISSING_REQUIRED', 'high', i, reason=f)
        if rec['id']:
            groups_id[rec['id']].append(i)
        name, town, address = map(norm, (rec['name'], rec['town'], rec['address']))
        if name and town:
            groups_name[name, town].append(i)
        if name and town and address:
            groups_address[address, town].append(i)
        if columns['phone'] and columns['website'] and not rec['phone'] and not rec['website']:
            add('NO_CONTACT_FIELDS', 'info', i, reason='No phone or website in feed; absence is not proof')

    def pairs(groups, kind):
        for indexes in groups.values():
            if len(indexes) < 2:
                continue
            if len(indexes) > max_block:
                add('BLOCK_SKIPPED', 'review', indexes[0], reason=f'{kind}: {len(indexes)} rows exceed cap {max_block}')
                continue
            for i, j in itertools.combinations(indexes, 2):
                yield i, j

    # Duplicate IDs must always be reported, even when a large group is capped.
    for indexes in groups_id.values():
        if len(indexes) > 1:
            for j in indexes[1:]:
                add('REPEATED_ID', 'high', indexes[0], j, reason='Same ID within county; inspect records, never merge automatically')

    for i, j in pairs(groups_name, 'same normalized name/town'):
        seen.add((i, j))
        add('POSSIBLE_MATCH_NAME_TOWN', 'review', i, j, 100,
            'Same normalized name and town; could represent distinct services')
    for i, j in pairs(groups_address, 'same normalized address/town'):
        if (i, j) in seen:
            continue
        score = float(similarity(norm(records[i]['name']), norm(records[j]['name'])))
        if score >= min_score:
            add('POSSIBLE_MATCH_ADDRESS_NAME', 'review', i, j, round(score, 2),
                'Same normalized address/town and similar name; human review only')

    return issues, {'total_rows': len(rows), 'columns': columns,
                    'missing_counts': dict(missing),
                    'unavailable_columns': [f for f, c in columns.items() if c is None],
                    'issue_counts': dict(Counter(x['kind'] for x in issues)),
                    'skipped_blocks': sum(x['kind'] == 'BLOCK_SKIPPED' for x in issues)}


def parse_pairs(values):
    out = {}
    for item in values:
        key, sep, val = item.partition('=')
        if not sep or not key or not val or key in out:
            raise ValueError(f'expected unique KEY=VALUE: {item}')
        out[key] = val
    return out


def self_test():
    rows = [{ 'id': 'A', 'name': 'Example Pantry', 'town': 'Sample', 'address': '1 Main', 'phone': '', 'website': ''},
            { 'id': 'A', 'name': 'Example Pantry', 'town': 'Sample', 'address': '1 Main', 'phone': '607-555-0101', 'website': ''},
            { 'id': 'B', 'name': 'Example Pantrie', 'town': 'Sample', 'address': '1 Main', 'phone': '', 'website': 'https://example.org'},
            { 'id': '', 'name': '', 'town': 'Sample', 'address': '2 Main', 'phone': '', 'website': ''}]
    # Inject fixed scorer to test control flow without pretending to run RapidFuzz.
    issues, summary = inspect('fixture', rows, mapping(rows, {}), lambda a, b: 95)
    assert summary['total_rows'] == 4
    assert summary['issue_counts']['REPEATED_ID'] == 1
    assert summary['issue_counts']['POSSIBLE_MATCH_NAME_TOWN'] == 1
    assert summary['issue_counts']['POSSIBLE_MATCH_ADDRESS_NAME'] == 2
    assert summary['issue_counts']['MISSING_REQUIRED'] == 2
    assert summary['issue_counts']['NO_CONTACT_FIELDS'] == 2
    assert len(issues) == 8
    try:
        mapping([{'id': '1', 'record_id': '2', 'name': 'sample'}], {})
    except ValueError:
        pass
    else:
        raise AssertionError('ambiguous mapping must fail')
    print('Fixture checks PASS (standard-library control flow; RapidFuzz/Pandera not exercised)')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--self-test', action='store_true')
    parser.add_argument('--feed', action='append', default=[], metavar='COUNTY=PATH')
    parser.add_argument('--column', action='append', default=[], metavar='FIELD=SOURCE_COLUMN')
    parser.add_argument('--records-key', help='top-level key for wrapped JSON arrays')
    parser.add_argument('--out', type=Path, help='NEW directory, never overwritten')
    parser.add_argument('--min-score', type=float, default=90)
    parser.add_argument('--max-block', type=int, default=100)
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    if not args.feed or args.out is None:
        parser.error('--feed and --out are required')
    if not (0 <= args.min_score <= 100 and 2 <= args.max_block <= 500):
        parser.error('score must be 0–100, block cap 2–500')
    if args.out.exists():
        parser.error('output directory already exists; use new dated directory')
    feeds, overrides = parse_pairs(args.feed), parse_pairs(args.column)
    if set(overrides) - set(FIELDS):
        parser.error('unknown --column field')
    import pandas as pd
    import pandera.pandas as pa
    from rapidfuzz import fuzz
    import importlib.metadata as metadata
    all_issues, summaries = [], {}
    for county, filename in feeds.items():
        path = Path(filename)
        rows, digest = load(path, args.records_key)
        cols = mapping(rows, overrides)
        issues, summary = inspect(county, rows, cols, fuzz.ratio, args.min_score, args.max_block)
        summary['source_path'] = str(path)
        summary['sha256'] = digest
        summaries[county] = summary
        all_issues.extend(issues)

    # Validate the generated review queue, not the authoritative input schema.
    frame = pd.DataFrame(all_issues, columns=REPORT_FIELDS).fillna('').astype(str)
    schema = pa.DataFrameSchema({f: pa.Column(str, nullable=False) for f in REPORT_FIELDS}, strict=True)
    schema.validate(frame, lazy=True)
    args.out.mkdir(parents=True, exist_ok=False)
    with (args.out / 'review.csv').open('w', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=REPORT_FIELDS)
        writer.writeheader()
        # Prevent formula interpretation if a reviewer opens the CSV in a spreadsheet.
        for issue in all_issues:
            writer.writerow({k: "'" + v if isinstance(v, str) and v.startswith(('=', '+', '-', '@', '\t', '\r')) else v
                             for k, v in issue.items()})
    result = {'generated_at': datetime.now(timezone.utc).isoformat(),
              'purpose': 'review candidates only; no merge, link, verification, or publish',
              'model': 'none', 'rapidfuzz': metadata.version('rapidfuzz'),
              'pandera': metadata.version('pandera'), 'min_score': args.min_score,
              'max_block': args.max_block, 'total_rows': sum(s['total_rows'] for s in summaries.values()),
              'total_issues': len(all_issues), 'counties': summaries}
    (args.out / 'summary.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, ImportError) as exc:
        sys.exit(f'Inspection stopped: {exc}')
