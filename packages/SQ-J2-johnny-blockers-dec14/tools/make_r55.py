#!/usr/bin/env python3
"""make_r55.py <county> <child-safety-config.json> <listings.json> <live ask/index.html> <out dir>
Ask fixes (same code change on all 3 Hubs):
 1) A child + abuse/safety words -> a child-safety panel from the county's OWN listings (name + number exactly as listed), shown before any housing content;
    housing-hazard situations (mold / unsafe home / unsafe rental) never appear under a safety screen.
 2) Developmental words (autistic, developmental, special needs, IEP) -> disability/autism situation; a child struggling after a move or
    family change -> parenting/family support, school-stability and mental health situations, not child care; caregiver / respite -> respite situations.
 3) Typo: "pantrie(s)" / "food bank" count as food.
Writes ask/index.html and ask/child-safety.js. Exit 2 if any anchor is missing or a listing / number doesn't match."""
import sys, os, re, json, html
c, cfgp, lp, ip, out = sys.argv[1:6]
L = {x['id']: x for x in json.load(open(lp))}; cfg = json.load(open(cfgp))[c]
items = []
for label, lid in cfg:
    x = L.get(lid)
    if not x: sys.exit('r55: %s not a %s listing' % (lid, c))
    ph = (x.get('phone') or '').split(';')[0].strip(); d = re.sub(r'\D', '', ph)
    items.append({'label': label, 'id': lid, 'name': x.get('name') or '', 'phone': ph, 'tel': ('+1' + d[-10:]) if len(d) >= 10 else ''})
s = open(ip, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    if s.count(old) != count: sys.exit('r55: anchor found %d times: %r' % (s.count(old), old[:60]))
    s = s.replace(old, new)
rep("for(const k in W.concepts)if(C[k])C[k].push(...W.concepts[k]);",
    "for(const k in W.concepts)if(C[k])C[k].push(...W.concepts[k]);\n"
    "/*r55*/C.disability.push('autis','developmental','special needs','iep ');C.food.push('pantri','food bank','foodbank');"
    "C.transition=['move ','moved','moving ','divorce','separat','family change','new school','new home','lost our home','lost our house'];"
    "C.caregiver=['caregiver','care giver','respite','caring for my','take care of my'];"
    "LABEL.transition='a family change';LABEL.caregiver='caregiving';"
    "Object.assign(MANUAL,{'Autism and developmental disability support':['disability','kids'],'Parenting classes and family support':['transition','kids'],"
    "'Keep my child in school when we move or lose housing':['transition','kids','school'],'Home care, respite and caregiver relief':['caregiver','disability','senior'],"
    "'Make a backup plan if my caregiver is unavailable':['caregiver']});/*r55-end*/")
rep("const NOAUTO=new Set(['discharge','today','kids','senior','money']);",
    "const NOAUTO=new Set(['discharge','today','kids','senior','money','transition','caregiver']);/*r55*/")
rep("const hit=concepts(q);if(safe)hit.safety=hit.safety||['(safety words)'];",
    "const hit=concepts(q);if(safe)hit.safety=hit.safety||['(safety words)'];"
    "/*r55*/if(hit.transition&&!hit.kids)delete hit.transition;if(hit.kids&&/ (struggl\\w*|acting out|behavior\\w*|withdrawn) /.test(t)){hit.mental=hit.mental||['(child struggling)'];if(!hit.transition)hit.transition=['(change)']}"
    "const CW='(child|children|kid|kids|son|daughter|teen|teenager|boy|girl|niño|niña|niños|hijo|hija|hijos|menor)';"
    "const childSafe=new RegExp(' '+CW+\"('s)? \").test(t)&&((safe&&/abus|molest|neglect|hurt|hit|beat|told me/.test(t))||/neglect|molest|touch\\w* (him|her|them)|inappropriate/.test(t))&&!new RegExp(' (my |our )?'+CW+' (hits|hit|beats|beat|abuses|threatens|attacks|scares) (me|us) ').test(t);"
    "if(childSafe)hit.safety=hit.safety||['(child safety)'];/*r55-end*/")
rep("const norm=s=>' '+s.toLowerCase()", "const norm=s=>' '+s.toLowerCase().replace(/\\bpantr(?:ie|ys|ey|ee)\\b/g,'pantry').replace(/\\bfood ?banks?\\b/g,'food bank')")
rep("const r=rank(q,hit);", "let r=rank(q,hit);if(safe||childSafe)r=r.filter(x=>!/mold|unsafe (home|rental)/i.test(x.s.t));/*r55*/")
rep("const places=(crisis||safe)?[]:W.places(q);", "const places=(crisis||safe||childSafe)?[]:W.places(q.replace(/\\bpantr(?:ie|ys|ey|ee)\\b/gi,'pantry'));/*r55*/")
rep("if(safe)html+=safetyPanel();", "if(safe)html+=safetyPanel();if(childSafe)html+=childPanel();/*r55*/")
rep("function safetyPanel(){",
    "function childPanel(){const K=window.HUB_CHILD||[];/*r55*/\n"
    " return `<div class=\"card crisis\" id=\"childsafe\"><h2>If a child told you about abuse</h2><p>Stay calm, listen, and don't promise to keep it secret. These are this county's listed places:</p><ul style=\"margin:0 0 8px 18px\">${K.map(k=>`<li><b>${esc(k.label)}</b>: ${esc(k.name)}${k.tel?` · <a href=\"tel:${esc(k.tel)}\" style=\"color:#fff\">${esc(k.phone)}</a>`:''}</li>`).join('')}</ul><p><a href=\"/search.html?q=child%20abuse\" style=\"color:#fff\">More child-safety listings ›</a></p></div>`}\n"
    "function safetyPanel(){")
rep("<script src=\"words.js\"></script>", "<script src=\"words.js\"></script><script src=\"child-safety.js\"></script>")
os.makedirs(os.path.join(out, 'ask'), exist_ok=True)
open(os.path.join(out, 'ask', 'index.html'), 'w', encoding='utf-8').write(s)
open(os.path.join(out, 'ask', 'child-safety.js'), 'w', encoding='utf-8').write('/* r55: child-safety panel entries, from this county\'s own listings (make_r55.py) */\nwindow.HUB_CHILD=' + json.dumps([{k: v for k, v in i.items() if k != 'id'} | {'id': i['id']} for i in items], ensure_ascii=False) + ';\n')
print('r55 %s: %d child-safety entries' % (c, len(items)))
