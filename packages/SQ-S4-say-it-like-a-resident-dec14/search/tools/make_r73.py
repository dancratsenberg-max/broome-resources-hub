#!/usr/bin/env python3
"""make_r73.py <county> <config.json> <phase20-search.js (SQ-S3 r69 file)> <out>
Maxine's "Say It Like a Resident" phrases, plain English, on Search:
food tonight -> free community meals; a place to sleep tonight -> the county shelter intake first; power/heat getting shut off -> HEAP;
a ride to the doctor (even "docter") -> medical rides; benefits cut off (even "benfits") -> county DSS + fair-hearing / legal aid;
"I need work" -> the county career center first; landlord won't fix the heat -> tenants' rights + code enforcement.
Pins are this county's own listings (tools/resident73-config.json, each checked in the live index by the test). Idempotent."""
import sys, json
c, cfgp, src, out = sys.argv[1:5]
k = json.load(open(cfgp))[c]
s = open(src, encoding='utf-8').read()
if '/*r73*/' not in s:
    FN = ("/*r73*/const R73=" + json.dumps(k) + ";function brhRes73(q){const t=' '+String(q||'').toLowerCase().replace(/[’']/g,\"'\")+' ';const A=/./;\n"
          "if(/\\b(?:food|meal|meals|eat|hungry|dinner|supper|lunch)\\b/.test(t)&&/\\b(?:tonight|today|right now|now|this evening)\\b/.test(t))return {q:'free meals',pins:[],r:A};\n"
          "if(/\\b(?:place to (?:sleep|stay)|somewhere to (?:sleep|stay)|sleep tonight|nowhere to (?:sleep|stay|go)|need (?:a )?shelter|homeless|sleeping in (?:my|the|our) car|kicked out)\\b/.test(t))return {q:'shelter',pins:R73.shelter,rt:/\\b(?:shelter\\w*|homeless\\w*|housing|warming|emergency|code blue|mission|safe house|motel placement)\\b/i};\n"
          "if(/\\bshut(?:ting)? (?:off )?(?:my |the |our )?(?:power|electric\\w*|heat|gas|lights|water)\\b|\\b(?:power|electric\\w*|heat|gas|lights|water)\\b[^.]{0,30}\\b(?:shut|cut) ?off\\b|\\bshut ?off notice\\b|\\bdisconnect\\w*\\b/.test(t))return {q:'heating assistance',pins:[],r:A};\n"
          "if(/\\b(?:ride|rides|transport\\w*|get to|way to)\\b/.test(t)&&/\\b(?:doctor|docter|doctors|doc|dr|appointment|appt|clinic|hospital|medical|dialysis|dentist)\\b/.test(t))return {q:'medical rides',pins:[],r:A};\n"
          "if(/\\b(?:benefits?|benfits?|benifits?|benefts?|snap|food stamps|medicaid|ssi|ssdi|cash assistance|temporary assistance|public assistance)\\b/.test(t)&&/\\b(?:cut|cut off|stopped|ended|denied|terminated|closed|lost|reduced|sanction\\w*|taken away)\\b/.test(t))return {q:R73.benefits_q,pins:R73.benefits,r:A};\n"
          "if(/\\b(?:need|want|looking for|find|get)\\s+(?:a\\s+|some\\s+)?(?:work|job|jobs)\\b(?!\\s*(?:boots|shoes|clothes|uniform|truck|van))/.test(t))return {q:'employment',pins:R73.jobs,r:A};\n"
          "if(/\\blandlord\\b/.test(t)&&/\\b(?:heat|heating|repair\\w*|fix|mold|leak\\w*|hot water|no water|broken|rats|mice|bugs|roaches|unsafe|won'?t turn)\\b/.test(t))return {q:'code enforcement',pins:R73.landlord,r:A};\n"
          "return null}\n")
    A1 = "if(!_n69){const d=brhDeath69(query);"
    assert s.count(A1) == 1, 'needs SQ-S3 (r69) file'
    s = s.replace(A1, "if(!_n69){const d=brhDeath69(query)||brhRes73(query);", 1)
    A3 = "(d.r||rel).test(String(x[1].title||'')+' '+String(x[1].shelf||''))"
    assert s.count(A3) == 1, 'filter anchor'
    s = s.replace(A3, "(d.rt?d.rt.test(String(x[1].title||'')):(d.r||rel).test(String(x[1].title||'')+' '+String(x[1].shelf||'')))", 1)
    A2 = "function rank(query,rows,_n69){"
    assert s.count(A2) == 1, 'rank anchor'
    s = s.replace(A2, FN + A2, 1)
open(out, 'w', encoding='utf-8').write(s)
