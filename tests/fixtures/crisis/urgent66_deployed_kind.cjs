// VERBATIM logic of kind() from https://broome.resourcehubs.org/urgent66.js as read Dec 9 2026 ~17:20 ET (browser read, one public file).
// Only the DOM half of the file is omitted. Used for read-only testing; never deployed from here.
function kind(value) {
    const t = String(value || '').toLowerCase().replace(/[’]/g, "'")
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9']/g, ' ').replace(/\s+/g, ' ').trim();
    const e = t.replace(/\boverdose (?:prevention|training|awareness|kits?)\b/g, ' ');
    if (/\b(chest pain|can't breathe|cannot breathe|can not breathe|difficulty breathing|not breathing|unconscious|choking|severe bleeding|severe injury|overdos(?:e|ed|ing)|active shooter|house on fire|being attacked|someone is attacking me|immediate danger|no puedo respirar|no respira|dolor de pecho|sobredosis)\b/.test(e) || /^(?:(?:call|text|dial) )?911$/.test(t)) return 'emergency';
    if (/\b(suicid(?:e|al)|kill myself|end my life|self harm|hurt myself|want to die|crisis help|mental health crisis|don'?t want to (?:be alive|live)|do not want to (?:be alive|live)|need help right now|end it all|(?:don'?t|do not) want to be here anymore|no reason to live|better off dead|take all (?:of )?my pills|cutting myself|killing myself|hurting myself|suicidio|suicidarme|suicidarse|quiero morir(?:me)?|me quiero morir|me quiero matar|quiero matarme|no quiero vivir|quitarme la vida|hacerme dano)\b/.test(t) || /^(?:(?:call|text|dial|text home to) )?(?:988|741741)$/.test(t)) return 'crisis';
    if (/\b(domestic violence|domestic abuse|unsafe relationship|being abused|abusive (?:partner|husband|wife|boyfriend|girlfriend|relationship)|stalking|being stalked|sexual assault|raped|rape crisis|(?:hits|beats|chokes|hitting|beating|choking) me|violencia domestica|violencia en (?:el hogar|la casa)|abuso sexual|agresion sexual|me violaron|me (?:pega|golpea|esta pegando|esta golpeando))\b/.test(t)) return 'safety';
    if (!/\b(animal|pet|dog|cat) shelters?\b/.test(t) && /\b(no place to sleep|nowhere to sleep|nowhere to go tonight|homeless|freezing outside|warming (?:center|shelter|place|station)s?|code blue|(?:need|find) (?:a )?(?:shelter|place to sleep)|shelters? (?:tonight|near me)|emergency (?:shelter|housing)|sleeping (?:outside|in (?:my )?car)|no tengo donde dormir|sin hogar|necesito (?:un )?refugio|refugio (?:para )?esta noche|albergue)\b/.test(t)) return 'shelter';
    return '';
}
module.exports = { kind, classify: v => { const k = kind(v); return k === 'emergency' || k === 'crisis' ? k : ''; } };
