#!/usr/bin/env python3
"""qfill_run.py (Sarge side-panel thread, Dec 30 2026; Dan's go the same day): ONE command for a batch of question-fill returns.

It runs the steps you already run by hand, in your order, with your tools. It adds no new checks and changes none.

  python3 tools/qfill_run.py <folder of return .md files> [--job NAME] [--write] [--rules RULES.json]

  1. tidy     copies the returns to a work folder and straightens Google Doc export quirks ([shown](address) links,
              "- **Q1.**" bullets, `[PAGE FILTER]` in back-ticks, a card cell written "TI-2093 (Name)", and a question
              cell written as a range "Q1–Q3, Q5": one row per question). Your originals are not touched.
  2. parse    tools/qfill_parse.py on every file
  3. check    tools/wiki_fill_check.py. An address that cannot be read as an address is blanked first, so one bad cell
              cannot stop the whole run (it then counts as a LEAD, which is dropped anyway).
  4. to read  addresses the check marked NOT READ are listed, one per line, ready for the Read pages job.
  5. load     tools/qa_load.py (report only, unless --write)
  ---- everything below runs only with --write ----
  6. build    tools/hub_build.py build <county>, only for counties whose master the load changed (minutes per county)
  7. cards    tools/asked_from_masters.py, then tools/asked_build.py --install with the RULE rows from this batch
              (and --rules RULES.json if you pass one)
  8. list     writes staging/read/qfill-<job>.txt (the NOT READ addresses). Pushing that file is what starts Read pages.

It NEVER commits, pushes or deploys. Without --write nothing in the repo changes: you get the same report and stop.
Work files and the report go to staging/qfill-runs/<job>/ (answers.json, checked.json, checked.md, to-read.txt, run.md).
After Read pages has saved the NOT READ pages, run the same command again: rows that were NOT READ get settled."""
import sys, os, re, json, glob, shutil, subprocess, datetime, collections, hashlib
from urllib.parse import urlparse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))


def tidy(text):
    t = re.sub(r'\[[^\]\n]*\]\((https?://[^)\s]+)\)', r'\1', text)        # [shown](address) -> address
    t = t.replace('\\:', ':')
    t = re.sub(r'(?m)^\s*[-*]\s*\*\*(Q\d+)\.\*\*\s*', r'\1. ', t)          # - **Q1.** -> Q1.
    t = re.sub(r'`\[((?:CARD|PAGE|RULE|FILTER)[A-Z ,/]*)\]`', r'[\1]', t)  # `[PAGE FILTER]` -> [PAGE FILTER]
    out = []
    for line in t.split('\n'):                                              # table rows: "TI-2093 (Name) | Q1–Q3, Q5 | ..." -> one row per question, bare ID
        if line.lstrip().startswith('|'):
            c = [x.strip() for x in line.strip().strip('|').split('|')]
            m = re.match(r'^\**([A-Z]+-[A-Za-z0-9]+)\**(?:\s*\(.*\))?$', c[0]) if c else None
            qs = expand_q(c[1]) if m and len(c) > 2 else None
            if m and qs and (len(qs) > 1 or c[0] != m.group(1) or c[1] != qs[0]):
                out += ['| ' + ' | '.join([m.group(1), q] + c[2:]) + ' |' for q in qs]; continue
        out.append(line)
    return re.sub(r'(?m)[ \t]+$', '', '\n'.join(out))


def expand_q(cell):
    """'Q1–Q3, Q5-Q6, Q8' -> ['Q1','Q2','Q3','Q5','Q6','Q8']; None if the cell is anything else"""
    cell = cell.replace('\\', '').replace('*', '').strip()
    if not re.fullmatch(r'Q\d+(?:\s*[–—-]\s*Q?\d+)?(?:\s*[,;&]\s*Q\d+(?:\s*[–—-]\s*Q?\d+)?)*', cell): return None
    out = []
    for part in re.split(r'\s*[,;&]\s*', cell):
        n = [int(x) for x in re.findall(r'\d+', part)]
        if len(n) == 2 and 0 < n[1] - n[0] < 40: out += [f'Q{i}' for i in range(n[0], n[1] + 1)]
        else: out.append(f'Q{n[0]}')
    return out


def good_address(u):
    try:
        p = urlparse(u)
        return p.scheme in ('http', 'https') and bool(p.netloc) and ' ' not in u
    except ValueError:
        return False


def run(cmd, log):
    r = subprocess.run([sys.executable] + cmd, cwd=ROOT, capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    log.append('$ python3 ' + ' '.join(cmd)); log.append(out or '(no output)'); log.append('')
    print(out)
    return r.returncode, out


def main():
    try: sys.stdout.reconfigure(line_buffering=True)
    except Exception: pass
    a = sys.argv[1:]
    if not a or a[0].startswith('--'): sys.exit(__doc__)
    src = os.path.abspath(a[0]); write = '--write' in a
    job = a[a.index('--job') + 1] if '--job' in a else datetime.datetime.now().strftime('%b%d-%H%M').lower()
    if not re.fullmatch(r'[A-Za-z0-9_-]+', job): sys.exit('--job: letters, numbers, dash and underscore only')
    rules = os.path.abspath(a[a.index('--rules') + 1]) if '--rules' in a else None
    files = sorted(glob.glob(os.path.join(src, '*.md')))
    if not files: sys.exit('no .md files in ' + src)
    work = os.path.join(ROOT, 'staging', 'qfill-runs', job); ret = os.path.join(work, 'returns')
    os.makedirs(ret, exist_ok=True)
    log = [f'# Question-fill run {job}: {len(files)} return files, {"WRITE" if write else "report only"}', '']

    # 1. tidy
    changed = 0
    for f in files:
        t = open(f, encoding='utf-8', errors='ignore').read(); t2 = tidy(t); changed += t != t2
        open(os.path.join(ret, os.path.basename(f)), 'w', encoding='utf-8').write(t2)
    print(f'1. tidy: {len(files)} files copied to {os.path.relpath(ret, ROOT)}, {changed} needed straightening')

    # 1b. ID gate (Sarge, Dec 30 night; Gus's call): a return is about OUR cards only if the place it names beside each
    # card ID is the place that ID really is. One seat hung our IDs on a made-up list of clinics; 990 rows, all about the
    # wrong cards. A file where the named places do not match the masters is bounced whole, before any quote is read.
    M = {}
    for c in ('broome', 'tioga', 'jefferson'):
        for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')): M[r['id']] = r['name']
    wd = lambda x: set(re.findall(r'[a-z]{4,}', x.lower())) - {'broome', 'county', 'tioga', 'jefferson', 'center', 'program', 'services', 'service'}
    bounced = []
    for f in sorted(glob.glob(os.path.join(ret, '*.md'))):
        seen, bad, ex = set(), 0, []
        for m in re.finditer(r'(?m)^[|\s#*-]*\d+\s*·\s*\**((?:P|TI|JE)-[A-Z0-9-]+)\**\s*·\s*([^|\n(]{4,70})', open(f, encoding='utf-8').read()):
            i, name = m.group(1), m.group(2).strip()
            if i in seen: continue
            seen.add(i)
            if i not in M or not (wd(name) & wd(M[i])): bad += 1; ex.append(f'{i} is called "{name[:40]}" but is "{M.get(i, "not a card")[:40]}"')
        if len(seen) >= 3 and bad / len(seen) > 0.3:
            bounced.append(os.path.basename(f)); os.rename(f, f + '.BOUNCED')
            log += [f'BOUNCED (the places named do not match our cards for {bad} of {len(seen)} IDs): {os.path.basename(f)}'] + ['    ' + e for e in ex[:4]]
    print(f'1b. ID gate: {len(bounced)} files bounced whole' + (': ' + '; '.join(bounced) if bounced else ''))

    # 2. parse
    import qfill_parse as P
    rows = []
    for f in sorted(glob.glob(os.path.join(ret, '*.md'))): rows += P.parse(f)
    noq = sum(1 for r in rows if not r.get('question'))
    blanked = 0
    for r in rows:
        if r.get('url') and not good_address(r['url']):
            blanked += bool(re.search(r'https?:|www\.|\.[a-z]{2,4}(/|$)', r['url'], re.I))   # count only cells that were trying to be an address, not "NOT STATED" or a dash
            r['url'] = ''
    ans = os.path.join(work, 'answers.json')
    json.dump(rows, open(ans, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(f'2. parse: {len(rows)} rows, {len({r["card"] for r in rows})} cards, {noq} rows with no question text, {blanked} broken addresses blanked')
    by_file = collections.Counter(r['file'] for r in rows)
    empty = [os.path.basename(f) for f in files if not by_file.get(os.path.basename(f))]
    if empty: print('   NO ROWS READ FROM:', '; '.join(empty))

    # 3. check
    import wiki_fill_check as F
    res = F.check(json.load(open(ans, encoding='utf-8')))
    json.dump(res, open(os.path.join(work, 'checked.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    c = collections.Counter(r['verdict'] for r in res)
    print('3. check:', ' · '.join(f'{k} {v}' for k, v in c.most_common()))

    # 4. to read
    need = sorted({r['url'] for r in res if r['verdict'] == 'NOT READ' and good_address(r.get('url') or '')})
    open(os.path.join(work, 'to-read.txt'), 'w', encoding='utf-8').write('\n'.join(need) + ('\n' if need else ''))
    print(f'4. to read: {len(need)} addresses the check could not see yet')

    # 5. load
    sig = lambda: {c: (os.path.getsize(os.path.join(ROOT, 'masters', c + '.json')), hashlib.sha1(open(os.path.join(ROOT, 'masters', c + '.json'), 'rb').read()).hexdigest()) for c in ('broome', 'tioga', 'jefferson')}
    before = sig()
    print('5. load (tools/qa_load.py' + (' --write' if write else ', report only') + '):')
    code, _ = run(['tools/qa_load.py', ans] + (['--write'] if write else []), log)
    if code: sys.exit('qa_load.py stopped with an error. Nothing after it was run.')

    log[1:1] = [f'- parse: {len(rows)} rows, {len({r["card"] for r in rows})} cards, {noq} with no question text, {blanked} addresses blanked',
                '- check: ' + ' · '.join(f'{k} {v}' for k, v in c.most_common()), f'- to read: {len(need)} addresses (to-read.txt)',
                ('- files with no rows read: ' + '; '.join(empty)) if empty else '- every file gave rows', '']
    if not write:
        open(os.path.join(work, 'run.md'), 'w', encoding='utf-8').write('\n'.join(log))
        print(f'\nReport only. Nothing in masters or sites changed. Work files: {os.path.relpath(work, ROOT)}. Add --write to load, build and put the cards on.')
        return

    # 6. build (only the counties whose master the load changed; the build takes minutes per county)
    after = sig(); changed_c = [c for c in ('broome', 'tioga', 'jefferson') if before[c] != after[c]]
    if not changed_c: print('6. build: no master changed, nothing to build')
    for county in changed_c:
        print(f'6. build {county}:')
        code, _ = run(['tools/hub_build.py', 'build', county], log)
        if code: sys.exit(f'hub_build.py build {county} stopped with an error. The cards step was not run.')

    # 7. cards
    out = os.path.join(work, 'from-masters.json')
    print('7. cards:')
    code, _ = run(['tools/asked_from_masters.py', out], log)
    if code: sys.exit('asked_from_masters.py stopped with an error.')
    cmd = ['tools/asked_build.py', '.', out, '--rule-rows', os.path.join(work, 'checked.json'), '--returns', ret,
           '--date', (lambda d: f'{d:%b} {d.day}, {d.year}')(datetime.date.today()), '--install'] + (['--rules', rules] if rules else [])
    code, _ = run(cmd, log)
    if code: sys.exit('asked_build.py stopped with an error.')

    # 8. list for Read pages
    if need:
        lst = os.path.join(ROOT, 'staging', 'read', f'qfill-{job}.txt')
        os.makedirs(os.path.dirname(lst), exist_ok=True)
        open(lst, 'w', encoding='utf-8').write('\n'.join(need) + '\n')
        print(f'8. list: {os.path.relpath(lst, ROOT)} written ({len(need)} addresses). Pushing it starts Read pages. Then run this command again.')
    open(os.path.join(work, 'run.md'), 'w', encoding='utf-8').write('\n'.join(log))
    print(f'\nDone. Nothing was committed, pushed or deployed. Look at git status, run your tests, then push when you are ready. Report: {os.path.relpath(work, ROOT)}/run.md')


if __name__ == '__main__':
    main()
