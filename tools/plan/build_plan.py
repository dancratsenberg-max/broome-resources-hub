#!/usr/bin/env python3
"""Plan Your Day (Sarge, Dec 24, 2026; Dan's idea).
The second front door, next to Find Your Situation: everyday life, not trouble. Movies, dinner, a haircut,
a walk in the park, an oil change. People pick a few things and the page lines them up into a day
(morning, afternoon, evening), or a week. Every activity is tied to real shelves of places in that county,
and to Scott's trigger phrases (tools/plan/everyday_phrases.csv) so the search box finds it in plain words.
An activity with no places in a county is not shown there; it goes on the door-hunt list (data/plan-door-hunts.json).
Run: python3 tools/plan/build_plan.py <county|all>
"""
import csv, html as H, json, os, re, runpy, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
e = lambda s: H.escape(str(s or ''), quote=True)
TOP = runpy.run_path(os.path.join(HERE, 'topic_shelves.py'))['M']
PH = list(csv.DictReader(open(os.path.join(HERE, 'everyday_phrases.csv'), encoding='utf-8')))

PILLAR = {  # Scott's pillar -> what the page calls it, plus when in the day it usually fits
 '3. Dining Coffee & Night Out': ('Eat and drink', '🍽️'),
 '9. Events Live Music & Culture': ('Shows, music and events', '🎭'),
 '7. Kids Teens & Family Fun': ('Kids and family fun', '🧒'),
 '4. Parks Trails & Outdoors': ('Get outside', '🌲'),
 '8. Fitness Hobbies & Clubs': ('Move, make and meet people', '🏃'),
 '2. Everyday Errands & Personal Care': ('Errands and looking good', '✂️'),
 '10. Local Shopping Gifts & Home/Garden': ('Shop local', '🛍️'),
 '5. Auto Garage & Getting Around': ('Car and getting around', '🚗'),
 '6. Pets & Animal Life': ('Pets', '🐾'),
 '11. Weekend Trips Lodging & Visitors': ('Day trips and visitors', '🧳'),
 '12. Career Networking Seniors Leisure & Tech Repair': ('Work, tech and older adults', '💻'),
 '1. Home Services & Trades': ('Fix up the house', '🔧'),
}
ORDER = list(PILLAR)
SLOT = {  # default part of the day by topic word
 'morning': r'coffee|breakfast|brunch|farmers-market|yoga|gym|jogging|walking|hiking|oil-change|auto|tire|dmv|bank|post-office|shipping|pharmacy|vet|grooming|library|hardware|garden',
 'evening': r'dinner|date-night|bar|brewery|late-night|live-music|comedy|trivia|performing|movie|theater|bowling',
}
def slot(t):
    for k, rx in SLOT.items():
        if re.search(rx, t): return k
    return 'afternoon'
NICE = {'Allergy friendly dining':'Allergy-friendly dining','Bakery dessert':'Bakery and dessert','Bar night out':'Bar or night out','Breakfast brunch':'Breakfast or brunch','Brewery winery':'Brewery or winery','Catering private dining':'Catering and private dining','Pizza takeout':'Pizza and takeout','Craft flea markets':'Craft fairs and flea markets','Bowling arcade minigolf':'Bowling, arcade or mini golf','Farm zoo picking':'Farm, zoo or u-pick','Library storytime teen':'Library storytime and teen events','Movie theater drive-in':'Movie theater or drive-in','Museum science center':'Museum or science center','Rainy day kids':'Rainy day with kids','Summer camp sports':'Summer camps and sports','Biking rail trail':'Biking and rail trails','Birding nature center':'Birding and nature centers','Camping rv':'Camping and RV parks','Courts disc golf':'Courts and disc golf','Kayaking canoeing':'Kayaking or canoeing','Playground picnic':'Playground and picnic','Swimming beach pool':'Swimming: beach or pool','Art galleries photo':'Art galleries and photo spots','Book board games':'Book clubs and board games','Community theater choir':'Community theater and choir','Golf driving range':'Golf and driving ranges','Gym weights':'Gym and weights','Makerspace craft':'Makerspace and crafts','Martial arts boxing':'Martial arts and boxing','Running cycling club':'Running and cycling clubs','Volunteer give back':'Volunteer and give back','Yoga pilates':'Yoga and pilates','Bank credit union':'Bank or credit union','Notary copy print':'Notary, copies and printing','Pharmacy pickup':'Pharmacy pickup','Shipping post office':'Shipping and post office','Spa massage':'Spa and massage','Tailor alterations':'Tailor and alterations','Watch jewelry repair':'Watch and jewelry repair','Bookstore comics':'Bookstore and comics','Farm stand maple':'Farm stands and maple','Florist plants':'Florist and plants','Furniture mattress':'Furniture and mattresses','Local gift shop':'Local gift shops'}
_LBL = lambda t: t.replace('-', ' ').replace(' bnb', ' B&B').replace('drivein', 'drive-in').replace('dmv', 'DMV').replace('ev ', 'EV ').capitalize()
LABEL = lambda t: NICE.get(_LBL(t), _LBL(t))

READY = [  # ready-made days; each topic only shows if the county has it
 ('Date night', ['date-night', 'movie-theater-drivein', 'bakery-dessert']),
 ('Rainy day with the kids', ['rainy-day-kids', 'museum-science-center', 'bowling-arcade-minigolf', 'pizza-takeout']),
 ('Saturday errands', ['coffee-shop', 'oil-change', 'hardware-store', 'barber', 'farmers-market']),
 ('Treat yourself', ['breakfast-brunch', 'hair-salon', 'nail-salon', 'spa-massage', 'bookstore-comics']),
 ('Outdoor day', ['coffee-shop', 'hiking-trail', 'scenic-overlook', 'brewery-winery']),
 ('Family day out', ['farm-zoo-picking', 'playground-picnic', 'splash-pad', 'family-dinner']),
 ('Night out', ['family-dinner', 'live-music', 'bar-night-out', 'late-night-food']),
 ('Out-of-town guests', ['hotel-visitors', 'local-history-tour', 'museum-science-center', 'local-gift-shop', 'family-dinner']),
 ('Older adults, a good day', ['senior-social-club', 'lifelong-learning', 'quick-lunch', 'library-storytime-teen']),
]

def build(c):
    cat = json.load(open(f'{ROOT}/sites/{c}/data/catalog.json', encoding='utf-8'))
    pages = {f"{x['slug']}--{t['slug']}": (t['label'], x['name'], '/' + t['page']) for x in cat['categories'] for t in x['topics']}
    M = json.load(open(f'{ROOT}/masters/{c}.json', encoding='utf-8'))
    n = collections.Counter(s for r in M if not r.get('pulled') for s in (r.get('shelves') or []))
    phr = collections.defaultdict(list); pil = {}
    for r in PH:
        t = r['Parent_Guide_Slug']; phr[t].append(r['Short_Situation_Entry']); pil.setdefault(t, r['Pillar'])
    acts, hunts = [], []
    cats = {x['slug']: [f"{x['slug']}--{t['slug']}" for t in x['topics']] for x in cat['categories']}
    for t, shelves in TOP.items():
        shelves = [y for s0 in shelves for y in (cats.get(s0.replace('NEW:', ''), [s0]))]
        live = [s.replace('NEW:', '') for s in shelves if s.replace('NEW:', '') in pages and n[s.replace('NEW:', '')] > 0]
        if not live:
            hunts.append({'topic': t, 'label': LABEL(t), 'shelves_wanted': shelves}); continue
        words = sorted({w for p in phr[t] for w in re.findall(r'[a-z]{4,}', p.lower())} | set(t.split('-')))
        acts.append({'t': t, 'l': LABEL(t), 'p': pil.get(t, ''), 's': slot(t),
                     'go': [[pages[s][0], pages[s][2], n[s]] for s in sorted(live, key=lambda s: -n[s])[:4]], 'ex': phr[t][:3], 'kw': ' '.join(words)})
    byp = collections.defaultdict(list)
    for a in acts: byp[a['p']].append(a)
    have = {a['t'] for a in acts}
    ready = [(nm, [x for x in ts if x in have]) for nm, ts in READY]
    ready = [(nm, ts) for nm, ts in ready if len(ts) >= 2]

    # shell: borrow head/top bar/footer from a live situation guide in this county
    g = sorted(f for f in os.listdir(f'{ROOT}/sites/{c}/situations/guide') if f.endswith('.html') and f != 'index.html')
    s = open(f'{ROOT}/sites/{c}/situations/guide/{g[0]}', encoding='utf-8').read()
    i, j = s.find('<main>'), s.find('</main>')
    head = re.sub(r'<title>.*?</title>', f'<title>Plan your day · {NAMES[c]} Resources Hub</title>', s[:i], count=1, flags=re.S)
    head = re.sub(r'<meta name="description"[^>]*>', f'<meta name="description" content="Plan a day, a week or a night out in {NAMES[c]} County: movies, dinner, a haircut, a walk in the park, errands. Real places, lined up for you.">', head, count=1)
    head = re.sub(r'<p class="crumbline">.*?</p>', '<p class="crumbline"><a href="/index.html">Home</a> › Plan your day</p>', head, count=1, flags=re.S)
    head = re.sub(r'<nav class="toc"[^>]*>.*?</nav>', '', head, count=1, flags=re.S)
    head = head.replace('<a href="/situations/index.html">Find My Situation</a>', '<a href="/situations/index.html">Find My Situation</a><a href="/plan-your-day/">Plan Your Day</a>', 1)
    head = re.sub(r'<link rel="canonical"[^>]*>', f'<link rel="canonical" href="https://{c}.resourcehubs.org/plan-your-day/">', head, count=1)
    body = [f'<main class="pyd"><h1>Plan your day</h1><p class="sub">{NAMES[c]} County · everyday things to do, and the places to do them</p>',
            '<p class="lead">Pick what you want to do. We line it up into a morning, afternoon and evening, with real places for each. '
            'Need help with a problem instead? <a href="/situations/">Find your situation</a>.</p>',
            '<div class="pyd-search"><label for="pyd-q">What do you feel like doing?</label><input id="pyd-q" type="search" autocomplete="off" placeholder="Try: movie, haircut, walk the dog, oil change, brunch"><div id="pyd-hits" aria-live="polite"></div></div>',
            '<section class="pyd-my" aria-labelledby="pyd-my-h"><h2 id="pyd-my-h">My day</h2><div id="pyd-day"><p class="pyd-empty">Nothing picked yet. Tap <b>Add to my day</b> on anything below.</p></div>'
            '<p class="pyd-tools"><button type="button" id="pyd-clear">Start over</button> <button type="button" id="pyd-print">Print or save</button></p></section>',
            '<section aria-labelledby="pyd-ready-h"><h2 id="pyd-ready-h">Ready-made days</h2><div class="pyd-ready">']
    for nm, ts in ready:
        body.append(f'<button type="button" class="pyd-rd" data-ts="{e(" ".join(ts))}"><b>{e(nm)}</b><small>{e(", ".join(LABEL(x).lower() for x in ts))}</small></button>')
    body.append('</div></section>')
    for p in ORDER:
        if not byp.get(p): continue
        nm, ic = PILLAR[p]
        body.append(f'<section class="pyd-p" aria-labelledby="h-{e(nm)}"><h2 id="h-{e(nm)}"><span aria-hidden="true">{ic}</span> {e(nm)}</h2><div class="pyd-grid">')
        for a in sorted(byp[p], key=lambda a: a['l']):
            go = ' · '.join(f'<a href="{e(u)}">{e(lb)}</a> <span class="pyd-n">{k}</span>' for lb, u, k in a['go'])
            ex = f'<p class="pyd-ex">Like: {e(a["ex"][0].rstrip("."))}</p>' if a['ex'] else ''
            body.append(f'<article class="pyd-a" id="a-{a["t"]}" data-t="{a["t"]}" data-kw="{e(a["kw"])}"><h3>{e(a["l"])}</h3>{ex}<p class="pyd-go">{go}</p>'
                        f'<button type="button" class="pyd-add" data-t="{a["t"]}">Add to my day</button></article>')
        body.append('</div></section>')
    body.append('<p class="pyd-note">Places change. We check each one against its own website, but call ahead before you go.</p></main>')
    data = {a['t']: {'l': a['l'], 's': a['s'], 'go': a['go'][0][1], 'gl': a['go'][0][0]} for a in acts}
    css = '''<style>.pyd{grid-column:1/-1;max-width:1100px;margin:0 auto;padding:18px}.pyd .lead{font-size:1.08rem}.pyd-search{margin:16px 0}.pyd-search input{width:100%;font-size:1.1rem;padding:12px 14px;border-radius:12px;border:2px solid #14406e}
.pyd-search label{display:block;font-weight:700;margin-bottom:6px}#pyd-hits a{display:inline-block;margin:6px 8px 0 0;padding:6px 12px;border-radius:999px;background:#14406e;color:#fff;text-decoration:none}
.pyd-my{border:2px solid #b8860b;border-radius:14px;padding:12px 16px;background:#fffaf0;color:#14213d;margin:18px 0}.pyd-my h2{margin-top:0;color:#14213d!important;text-shadow:none!important}.pyd-my p,.pyd-my li,.pyd-my small{color:#14213d!important}.pyd-tools button{min-height:40px;padding:6px 12px;border-radius:10px}.pyd-slot h3{margin:.6em 0 .2em;font-size:1rem;text-transform:uppercase;letter-spacing:.05em;color:#7a4a00}
.pyd-slot li{margin:4px 0}.pyd-slot button{margin-left:8px;font-size:.85rem}.pyd-my a{color:#14406e}.pyd-ready{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.pyd-rd{text-align:left;padding:12px;border-radius:12px;border:1px solid #14406e;background:#fff;color:#14213d;cursor:pointer;min-height:44px}.pyd-rd small{display:block;color:#444;margin-top:4px}
.pyd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}.pyd-a{border:1px solid rgba(20,64,110,.35);border-radius:12px;padding:10px 12px;background:#fff;color:#14213d}
.pyd-a h3{margin:0 0 4px;font-size:1.05rem}.pyd-ex{margin:0 0 6px;color:#555;font-size:.9rem}.pyd-go a{color:#14406e}.pyd-n{color:#666;font-size:.8rem}.pyd-add{margin-top:6px;min-height:40px;padding:6px 12px;border-radius:10px;border:0;background:#14406e;color:#fff;cursor:pointer}
.pyd-a.on{outline:3px solid #b8860b}.pyd-note{margin-top:24px;color:#555}@media print{.pyd-search,.pyd-p,.pyd-ready,.pyd-tools,header,footer,nav{display:none!important}}</style>'''
    js = '''<script>(function(){var A=%s,K='pyd-%s',day={morning:[],afternoon:[],evening:[]};
function load(){try{var v=JSON.parse(localStorage.getItem(K)||'null');if(v&&v.morning)day=v}catch(e){}}
function save(){try{localStorage.setItem(K,JSON.stringify(day))}catch(e){}}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function has(t){return day.morning.concat(day.afternoon,day.evening).indexOf(t)>=0}
function add(t){if(!A[t]||has(t))return;day[A[t].s].push(t);save();draw()}
function drop(t){['morning','afternoon','evening'].forEach(function(k){day[k]=day[k].filter(function(x){return x!==t})});save();draw()}
function move(t,to){drop(t);day[to].push(t);save();draw()}
function draw(){var el=document.getElementById('pyd-day'),h='',n=0;['morning','afternoon','evening'].forEach(function(k){if(!day[k].length)return;h+='<div class="pyd-slot"><h3>'+k+'</h3><ul>';day[k].forEach(function(t){n++;var a=A[t];h+='<li><a href="'+esc(a.go)+'">'+esc(a.l)+'</a> <small>('+esc(a.gl)+')</small>'+
'<button type="button" data-mv="'+t+'">Move</button><button type="button" data-rm="'+t+'">Remove</button></li>'});h+='</ul></div>'});
el.innerHTML=n?h:'<p class="pyd-empty">Nothing picked yet. Tap <b>Add to my day</b> on anything below.</p>';
document.querySelectorAll('.pyd-a').forEach(function(x){x.classList.toggle('on',has(x.getAttribute('data-t')))})}
document.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b)return;
if(b.classList.contains('pyd-add'))add(b.getAttribute('data-t'));
else if(b.classList.contains('pyd-rd')){b.getAttribute('data-ts').split(' ').forEach(add);document.getElementById('pyd-my-h').scrollIntoView({behavior:'smooth'})}
else if(b.hasAttribute('data-rm'))drop(b.getAttribute('data-rm'));
else if(b.hasAttribute('data-mv')){var t=b.getAttribute('data-mv'),o=['morning','afternoon','evening'],cur=o.filter(function(k){return day[k].indexOf(t)>=0})[0];move(t,o[(o.indexOf(cur)+1)%%3])}
else if(b.id==='pyd-clear'){day={morning:[],afternoon:[],evening:[]};save();draw()}
else if(b.id==='pyd-print')window.print()});
var q=document.getElementById('pyd-q'),hits=document.getElementById('pyd-hits'),cards=[].slice.call(document.querySelectorAll('.pyd-a'));
q.addEventListener('input',function(){if(window.BRHUrgent){var uk=window.BRHUrgent.kind(q.value);if(uk&&uk!=='heat'&&uk!=='shelter'){hits.innerHTML='';window.BRHUrgent.update&&window.BRHUrgent.update(q);return}}var w=q.value.toLowerCase().split(/[^a-z]+/).filter(function(x){return x.length>2});if(!w.length){hits.innerHTML='';return}
var r=cards.map(function(c){var k=c.getAttribute('data-kw')+' '+c.querySelector('h3').textContent.toLowerCase(),s=0;w.forEach(function(x){if(k.indexOf(x)>=0)s++});return[s,c]}).filter(function(x){return x[0]>0}).sort(function(a,b){return b[0]-a[0]}).slice(0,8);
hits.innerHTML=r.length?r.map(function(x){return '<a href="#'+x[1].id+'">'+esc(x[1].querySelector('h3').textContent)+'</a>'}).join(''):'<p>Nothing matched. Try another word, or <a href="/search.html?q='+encodeURIComponent(q.value)+'">search the whole Hub</a>.</p>'});
load();draw()})();</script><script defer src="/urgent66.js?v=20261224t"></script><script defer src="/assets/crisis_tiers.browser.js"></script><script defer src="/assets/crisis-seat.js?v=20261224t"></script>''' % (json.dumps(data, ensure_ascii=False), c)
    out = head + css + '\n'.join(body) + js + s[j + len('</main>'):]
    os.makedirs(f'{ROOT}/sites/{c}/plan-your-day', exist_ok=True)
    open(f'{ROOT}/sites/{c}/plan-your-day/index.html', 'w', encoding='utf-8').write(out)
    json.dump(hunts, open(f'{ROOT}/sites/{c}/data/plan-door-hunts.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return {'county': c, 'activities': len(acts), 'door_hunts': len(hunts), 'ready_days': len(ready)}

for c in (NAMES if sys.argv[1:] in ([], ['all']) else sys.argv[1:]):
    print(json.dumps(build(c)))

# Dec 24: disclaimer line on every wiki page (Dan's rule)
import subprocess as _sp, sys as _sys
_sp.run([_sys.executable, __import__('os').path.join(ROOT, 'tools', 'wiki_disclaimer.py')] + ([county] if 'county' in dir() and isinstance(globals().get('county'), str) else []), check=False)
