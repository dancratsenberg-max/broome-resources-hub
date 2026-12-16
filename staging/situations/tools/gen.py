import json,sys,html
H=open('/home/claude/pages/sit/_head.tpl').read()
def esc(s): return html.escape(str(s),quote=True)
def sup(n): return ''.join(f'<sup><a href="#s{x}">{x}</a></sup>' for x in ([n] if isinstance(n,int) else n)) if n else ''
def build(p):
    o=[H.replace('{TITLE}',esc(p['title']))]
    o.append(f'<div class="draft"><div><b>Draft for Dan\'s look.</b> Not on the live site. Facts checked {p["checked"]} against the sources at the bottom. Built and verified by Sarge; the crew looks it over for anything missed. <a href="index.html">All draft pages</a></div></div>')
    o.append(f'<div class="top"><div><b>Broome Resources Hub</b><span>Situations › {esc(p["crumb"])} › {esc(p["title"])}</span></div></div>')
    toc=[('first','Do this first')]+([('which','Which one sounds like you?')] if p.get('which') else [])+[('steps','Step by step')]+[(s['id'],s['h']) for s in p.get('extra',[])]+([('words','Words you\'ll hear')] if p.get('words') else [])+[('qualify','Who may qualify'),('bring','What to bring'),('where','Where to go'),('related','Related situations'),('sources','Sources')]
    o.append('<div class="wrap"><nav class="toc" aria-label="Contents"><p>Contents</p>'+''.join(f'<a href="#{a}">{esc(b)}</a>' for a,b in toc)+'</nav><main>')
    o.append(f'<h1>{esc(p["title"])}</h1><p class="sub">{p["sub"]}</p>')
    o.append('<aside class="box" aria-label="At a glance"><h3>At a glance</h3><dl>'+''.join(f'<dt>{esc(a)}</dt><dd>{b}</dd>' for a,b in p['box'])+f'<dt>Last checked</dt><dd>{p["checked"]}</dd></dl></aside>')
    o.append(f'<p class="lead">{p["lead"][0]}</p>'+''.join(f'<p>{x}</p>' for x in p['lead'][1:]))
    o.append(f'<section class="first" id="first"><h2>Do this first</h2><p>{p["first"]}</p></section>')
    if p.get('which'):
        o.append('<h2 id="which">Which one sounds like you?</h2><div class="which">'+''.join(f'<div><b>{esc(a)}</b><p>{b}</p></div>' for a,b in p['which'])+'</div>')
    o.append('<h2 id="steps">Step by step</h2><ol class="steps">'+''.join(f'<li><h3>{esc(a)}</h3><p>{b}</p></li>' for a,b in p['steps'])+'</ol>')
    for s in p.get('extra',[]): o.append(f'<h2 id="{s["id"]}">{esc(s["h"])}</h2>{s["html"]}')
    if p.get('words'): o.append('<h2 id="words">Words you\'ll hear</h2><dl class="words">'+''.join(f'<dt>{esc(a)}</dt><dd>{b}</dd>' for a,b in p['words'])+'</dl>')
    o.append('<h2 id="qualify">Who may qualify</h2>'+''.join(f'<p>{x}</p>' for x in p['qualify']))
    o.append('<h2 id="bring">What to bring</h2><ul>'+''.join(f'<li>{x}</li>' for x in p['bring'])+'</ul>')
    o.append('<h2 id="where">Where to go</h2><p>These are Broome County listings on the Hub. Tap one for hours, address and directions.</p>')
    base='https://broome.resourcehubs.org/place/'
    for g,items in p['where']:
        o.append(f'<p class="group">{esc(g)}</p><div class="cards">'+''.join(f'<div class="card"><h3><a href="{base}{i}">{esc(n)}</a></h3><p>{esc(d)}</p>'+(f'<p class="ph">{esc(ph)}</p>' if ph else '')+f'<p class="src">{esc(src)} · {i}</p></div>' for i,n,d,ph,src in items)+'</div>')
    o.append('<h2 id="related">Related situations</h2><ul>'+''.join(f'<li><a href="{h}">{esc(t)}</a></li>' for t,h in p['related'])+'</ul>')
    o.append('<h2 id="sources">Sources</h2><ol class="src">'+''.join(f'<li id="s{k+1}">{esc(s)}</li>' for k,s in enumerate(p['sources']))+'</ol>')
    heads=['Records absorbed','Duplicates folded','Misfiled records found','Missing listings','Still open (not confirmed yet)']
    o.append('<section class="review"><h2>For Dan and the crew (not part of the public page)</h2><ul>'+''.join(f'<li><b>{h}:</b> {esc(p["review"][k])}</li>' for k,h in enumerate(heads))+'</ul></section>')
    o.append('</main></div></body></html>')
    return '\n'.join(o)
if __name__=='__main__':
    p=json.load(open(sys.argv[1])); open(sys.argv[2],'w').write(build(p)); print('built',sys.argv[2])
