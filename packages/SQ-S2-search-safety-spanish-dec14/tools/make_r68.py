#!/usr/bin/env python3
"""make_r68.py <phase20-search.js in> <out> — search understands "someone at home is scaring me" style safety sentences
(English and Spanish) and everyday Spanish needs (comida, refugio, renta, calefacción, trabajo, abogado, médico, ropa, pañales...).
The search is run with the matching English Hub words; nothing else changes. Same on all 3 Hubs. Idempotent."""
import sys
src, out = sys.argv[1], sys.argv[2]; s = open(src, encoding='utf-8').read()
if '/*r68*/' not in s:
    FN = r"""/*r68*/function brhBridge68(q){const t=String(q||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const R=[[/\b(?:scar(?:ing|es|ed) me|afraid of (?:my|him|her)|(?:hits|beats|threatens|chokes|slaps|kicks|pushes|abuses|punches|strangles) me|(?:he|she|they|someone|somebody|partner|husband|wife|boyfriend|girlfriend|ex) (?:hurts|hurt) me|hitting me|beating me|threatening me|(?:not|don'?t feel) safe (?:at|in my) home|unsafe at home)\b/,'domestic violence'],
[/\b(?:asust\w*|me pega\w*|me golpea\w*|me lastima\w*|me amenaza\w*|violencia|maltrat\w*|abus\w*|tengo miedo|no estoy segur[ao])\b/,'domestic violence'],
[/\b(?:refugio|albergue|donde dormir|sin hogar|sin casa|en la calle|donde quedarme)\b/,'shelter'],
[/\b(?:comida|hambre|despensa|alimentos?|comer|cena|almuerzo|desayuno)\b/,'FOOD'],
[/\b(?:renta|alquiler|desalojo|casero)\b/,'rent help'],
[/\b(?:calefaccion|corte de luz|la luz|electricidad|gas natural|heap)\b/,'heating assistance'],
[/\b(?:inmigracion|inmigrante|asilo|visa|ciudadania)\b/,'immigration'],
[/\b(?:abogad[oa]|ayuda legal|corte)\b/,'legal aid'],
[/\b(?:trabajo|empleo|chamba)\b/,'jobs'],
[/\b(?:medico|doctor[a]?|clinica|enferm[oa]|salud)\b/,'primary care'],
[/\b(?:panales)\b/,'diapers'],[/\b(?:formula para bebe|leche para bebe|formula)\b/,'baby formula'],
[/\b(?:ropa|abrigo|chaqueta)\b/,'free clothes']];
const isES=/[\u00f1\u00bf\u00a1]|[\u00e1\u00e9\u00ed\u00f3\u00fa]/.test(String(q||'').toLowerCase())||/\b(?:necesito|quiero|busco|tengo|ayuda|para|mis?|esta|hoy|donde|una?|los|las|del|que|hay|por favor|comida|hambre|despensa|alimentos?|refugio|albergue|renta|alquiler|desalojo|calefaccion|trabajo|empleo|abogad[oa]|inmigracion|medico|clinica|panales|ropa|asust\w*|maltrat\w*|violencia)\b/.test(t);
for(const [rx,to] of R){if(R.indexOf(R.find(x=>x[0]===rx))>0&&!isES)continue;if(rx.test(t)){if(to==='FOOD')return /\b(?:esta noche|hoy|ahora|cena)\b/.test(t)?'free meals':'food pantry';return to}}return q}
"""
    A = 'function rank(query,rows){'
    assert s.count(A) == 1, 'rank anchor'
    s = s.replace(A, FN + A + 'query=brhBridge68(query);', 1)
open(out, 'w', encoding='utf-8').write(s)
