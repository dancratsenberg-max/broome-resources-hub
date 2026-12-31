#!/usr/bin/env python3
"""qwen_fill.py (Sarge, Dec 30 2026): let a local model on Dan's laptop do the question fill from pages we already saved.

Why: the Google seats have mostly stopped copying the sites' words, and an answer with no copied words cannot be checked.
This reads the page text already in staging/read/out/ (nothing is fetched), asks the local model (Ollama, a Qwen model) to
COPY one sentence from that text for each question, and then checks every sentence it gave back is really in the text.
A sentence that is not on the page is thrown away here, before anything else sees it.

  python tools/qwen_fill.py                      ten-card trial, counseling cards
  python tools/qwen_fill.py --cards 50 --family "Shelters tonight" --out staging/wiki/qfill-qwen/shelter-01.json

It only writes its --out file and a report next to it. It never touches masters or the sites, never commits, never pushes.
No keys, no spending, no web: it talks only to Ollama on this computer (at OLLAMA_HOST if that is set, else localhost:11434).
Needs: Ollama running (open the Ollama app, or `ollama serve`) and a Qwen model pulled (`ollama list` shows it)."""
import csv, json, os, re, socket, sys, time, urllib.request, urllib.error, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_fill_check as F, wiki_check as C


def ollama_url():
    """Where Ollama listens: OLLAMA_HOST, the same setting Ollama itself reads, else localhost. Refuses another computer."""
    h = os.environ.get('OLLAMA_HOST', '').strip().strip('"\'') or 'localhost'
    u = urllib.parse.urlsplit(h if '://' in h else 'http://' + h)
    host, port = u.hostname or 'localhost', u.port or 11434
    if host in ('0.0.0.0', '::'): host = 'localhost'      # "listen everywhere" is not an address to call
    try:                                                  # only an address of this computer can be bound
        fam, kind, proto, _, addr = socket.getaddrinfo(host, 0, type=socket.SOCK_STREAM)[0]
        with socket.socket(fam, kind, proto) as s: s.bind(addr)
    except OSError:
        sys.exit(f'OLLAMA_HOST is {h}, which is not this computer. This script only talks to Ollama on this computer.')
    return f'{u.scheme}://{"[" + host + "]" if ":" in host else host}:{port}'


OLLAMA = ollama_url()
MAX_TEXT = 14000          # characters of page text per card (a small local model loses the thread past this)


def arg(name, default):
    a = sys.argv[1:]
    return a[a.index(name) + 1] if name in a else default


def call(path, body=None, timeout=600):
    req = urllib.request.Request(OLLAMA + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8', 'replace'))


def pick_model():
    want = arg('--model', '')
    try:
        names = [m['name'] for m in call('/api/tags', timeout=10).get('models', [])]
    except Exception as e:
        sys.exit(f'Ollama is not answering at {OLLAMA} ({e}). Open the Ollama app or run "ollama serve", then run this again.')
    if want:
        if want not in names: sys.exit(f'model {want} is not pulled. Pulled: {names}')
        return want
    q = [n for n in names if 'qwen' in n.lower()]
    if not q: sys.exit(f'No Qwen model is pulled. Pulled: {names}. Nothing was downloaded; pick one with --model or pull one yourself.')
    return sorted(q)[0]


def clean(t):
    t = re.sub(r'<!--.*?-->', ' ', t, flags=re.S)
    t = re.sub(r'!\[[^\]]*\]\([^)]*\)', ' ', t)
    t = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', t)
    t = '\n'.join(l.strip() for l in t.split('\n') if len(l.strip()) > 25 and not l.startswith(('Title:', 'URL Source:', 'Final URL:', 'Markdown Content:')))
    return re.sub(r'\n{2,}', '\n', t)


PROMPT = """You are copying sentences out of a web page. You never write your own words.

Below is text from one organization's own website, then a list of questions.
For each question, find ONE sentence in the text that answers it and copy that sentence exactly, word for word.
If no sentence in the text answers the question, write NONE. Do not guess. Do not combine sentences. Do not fix or shorten the words.
Leave out any sentence that names a single staff member. Leave out any sentence that gives 911, 988 or a crisis line number.

Answer with JSON only, one key per question: {keys}

TEXT FROM THEIR WEBSITE:
{text}

QUESTIONS:
{questions}
"""


def main():
    family = arg('--family', 'Counseling'); n = int(arg('--cards', '10'))
    out = os.path.join(ROOT, arg('--out', 'staging/wiki/qfill-qwen/trial-01.json')); os.makedirs(os.path.dirname(out), exist_ok=True)
    fams = json.load(open(os.path.join(ROOT, 'staging/wiki/qfill-safety/questions.json'), encoding='utf-8'))['families']
    fams = list(fams.values()) if isinstance(fams, dict) else fams
    fam = next((f for f in fams if family in f.get('kinds', [])), None)
    if not fam: sys.exit(f'no question list for "{family}". Kinds with lists: ' + '; '.join(k for f in fams for k in f.get('kinds', [])))
    qs = [x for x in fam['questions'] if set(x.get('marks', [])) - {'RULE'} and set(x.get('marks', [])) != {'CARD'}]
    qs = [x for x in qs if not re.search(r'(?i)before my first appointment|after 5|are full', x['q'])]   # these draw crisis numbers or rules
    cards = [r for r in csv.DictReader(open(os.path.join(ROOT, 'staging/wiki/qfill-safety/cards.csv'), encoding='utf-8'))
             if r['kind'] in fam['kinds'] and r.get('website')]
    # cards with the most of their own pages saved go first: one saved home page rarely answers anything (trial 1, Dec 30)
    cards.sort(key=lambda r: -len(F.site_pages(r['website'])))
    model = pick_model(); print('model:', model, '| family:', family, '| questions:', len(qs))
    rows, done, t0, stats = [], 0, time.time(), {'answers kept': 0, 'said NONE': 0, 'thrown out: not on the page': 0, 'thrown out: rule': 0}
    for r in cards:
        if done >= n: break
        if C.HOLDS.search(r['name'] + ' ' + r['website']): continue
        pages = [(u, F.page_text(u)) for u in F.site_pages(r['website'])]
        pages = [(u, clean(t)) for u, t in pages if t]
        text = ''
        for u, t in pages:
            if len(text) > MAX_TEXT: break
            text += f'\n[page: {u}]\n' + t[:MAX_TEXT - len(text)]
        if len(text) < 400: continue                      # nothing of theirs was read: skip, do not ask the model to invent
        keys = [f'Q{i}' for i in range(1, len(qs) + 1)]
        p = PROMPT.format(keys=', '.join(keys), text=text, questions='\n'.join(f'{k}. {x["q"]}' for k, x in zip(keys, qs)))
        try:
            res = call('/api/generate', {'model': model, 'prompt': p, 'stream': False, 'format': 'json', 'options': {'temperature': 0, 'num_ctx': 8192}})
            ans = json.loads(res.get('response') or '{}')
        except Exception as e:
            print(' ', r['card'], 'model call failed:', str(e)[:100]); continue
        done += 1
        for k, x in zip(keys, qs):
            a = str(ans.get(k) or 'NONE').strip().strip('"')
            row = {'card': r['card'], 'q': 'qwen:' + k, 'question': x['q'], 'marks': ' '.join(sorted(x.get('marks', []))), 'answer': 'NOT STATED', 'url': '', 'quote': '', 'by': 'qwen ' + model}
            if a.upper().startswith('NONE') or len(a) < 12:
                stats['said NONE'] += 1
            elif C.BANNED.search(a) or re.search(r'\b(Dr\.|M\.?D\.?|LCSW|LMSW|LMHC|NP|PA-C)\b', a):
                stats['thrown out: rule'] += 1
            else:
                src = next((u for u, t in pages if F.found(a, t)), None)
                if src: row.update(answer=a, url=src, quote=a); stats['answers kept'] += 1
                else: stats['thrown out: not on the page'] += 1; row['note'] = 'model gave words that are not on the page: ' + a[:160]
            rows.append(row)
        print(f'  {done}/{n} {r["card"]} {r["name"][:40]} | pages {len(pages)} | kept {sum(1 for y in rows if y["card"] == r["card"] and y["quote"])} of {len(qs)} | {time.time() - t0:.0f}s')
    json.dump(rows, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    rep = out.replace('.json', '-report.md')
    with open(rep, 'w', encoding='utf-8') as f:
        f.write(f'# Qwen fill — {family} — {done} cards — model {model} — {time.strftime("%b %d %Y %H:%M")}\n\n')
        for k, v in stats.items(): f.write(f'- {k}: {v}\n')
        f.write(f'- seconds per card: {(time.time() - t0) / max(done, 1):.0f}\n\n')
        for y in rows:
            if y['quote']: f.write(f'- {y["card"]} | {y["question"]}\n  "{y["quote"]}"\n  {y["url"]}\n')
            elif y.get('note'): f.write(f'- {y["card"]} | {y["question"]}\n  THROWN OUT: {y["note"]}\n')
    print(stats, '| seconds per card:', round((time.time() - t0) / max(done, 1)))
    print('wrote', os.path.relpath(out, ROOT), 'and', os.path.relpath(rep, ROOT), '(nothing else changed)')


if __name__ == '__main__':
    main()
