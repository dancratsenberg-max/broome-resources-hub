#!/usr/bin/env python3
"""make_r69.py <county> <config.json> <phase20-search.js in> <out>
"Someone died" searches: can't afford burial/funeral/cremation -> county DSS burial card first; death certificate -> the county's
registrar card first; children lost a parent / survivor benefits -> Social Security survivors card first; "my dad died what do I do
first" -> certificate, burial-assistance and survivors cards first; "my child is grieving" -> grief help, not daycare.
Pinned cards are this county's own listings named in config (checked to exist in the live search index by the test). Idempotent."""
import sys, json
c, cfgp, src, out = sys.argv[1:5]
cfg = json.load(open(cfgp))[c]
s = open(src, encoding='utf-8').read()
if '/*r69*/' not in s:
    pins = {k: cfg[k] for k in ('burial', 'cert', 'ssa')}
    FN = ("/*r69*/const D69=" + json.dumps({'pins': pins, 'grief': cfg['grief']}) + ";function brhDeath69(q){const t=String(q||'').toLowerCase().replace(/[’']/g,\"'\");const P=D69.pins;\n"
          "if(/\\b(?:dog|cat|pet|puppy|kitten|horse|bird|fish|hamster|rabbit)\\b/.test(t))return null;\n"
          "if(/\\b(?:bury|burial|buried|funeral|cremat\\w*)\\b/.test(t)&&/\\b(?:can'?t|cannot|no money|afford|pay|paying|help|assist\\w*|broke|cost)\\b/.test(t))return {q:'burial help',pins:[P.burial]};\n"
          "if(/\\bdeath certificates?\\b|\\b(?:certificado|acta) de defuncion\\b/.test(t))return {q:'death certificate',pins:[P.cert]};\n"
          "if(/\\b(?:child|kid|kids|children|son|daughter|teen)\\b[^.]*\\bgriev\\w*|\\bgriev\\w*[^.]*\\b(?:child|kid|kids|children|son|daughter|teen)\\b/.test(t))return {q:D69.grief,pins:[],r:/\\b(?:bereave\\w*|grief|griev\\w*|hospice|compassionate friends|loss)\\b/i};\n"
          "if(/\\bsurvivors? benefits?\\b|\\b(?:kids?|children|child|son|daughter)\\b[^.]*\\b(?:lost|without)\\b[^.]*\\b(?:dad|mom|father|mother|parent)\\b/.test(t))return {q:'survivors benefits',pins:[P.ssa],r:/\\b(?:survivors?(?:'|\\u2019)? (?:benefits?|pension|outreach|and dependents)|social security|death payment|dependents)\\b/i};\n"
          "if(/\\b(?:died|passed away|passed on|has passed|just passed|death in the family|someone died)\\b/.test(t))return {q:'death certificate',pins:[P.cert,P.burial,P.ssa]};\n"
          "return null}\n")
    A = 'function rank(query,rows){query=brhBridge68(query);'
    assert s.count(A) == 1, 'rank anchor (needs SQ-S2 r68)'
    B = ('function rank(query,rows,_n69){query=brhBridge68(query);if(!_n69){const d=brhDeath69(query);if(d){const res=rank(d.q,rows,1)||[];const pin=[];'
         'for(const id of d.pins){if(!id)continue;const r=rows.find(x=>x&&x.id===id);if(r)pin.push([999,r])}const ids=new Set(pin.map(x=>x[1].id));'
         'const rel=/\\b(?:burial|bury|buried|funeral|cremat\\w*|cemeter\\w*|memorial|bereave\\w*|grief|griev\\w*|death|died|deceased|survivors?|vital records|clerk|registrar|social security|estate|probate|hospice|medical examiner|coroner)\\b/i;'
         'return pin.concat(res.filter(x=>!ids.has(x[1].id)&&(d.r||rel).test(String(x[1].title||\'\')+\' \'+String(x[1].shelf||\'\'))&&!/\\b(?:pets?|animals?|veterinar\\w*)\\b/i.test(String(x[1].title||\'\')+\' \'+String(x[1].shelf||\'\'))))}}')
    s = s.replace(A, FN + B, 1)
open(out, 'w', encoding='utf-8').write(s)
