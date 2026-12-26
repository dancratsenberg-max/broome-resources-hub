(function () {
  'use strict';

  const home = '/#crisis-help';
  // kind(): what to show help for. classify(): only the kinds where search hides ordinary results.
  function kind(value) {
    const t = String(value || '').toLowerCase().replace(/[’]/g, "'")
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9']/g, ' ').replace(/\s+/g, ' ').trim();
    /* Dec 24 Tally urgent: more real emergencies, typed the way people type them */
    const u = t.replace(/'/g, '');
    const notEvent = /\b(support group|support groups|group|awareness|walk|run|prevention|class|classes|training|recovery|rehab|rehabilitation|survivors?|program|cpr|first aid|month|education|foundation|association)\b/;
    /* Dec 24 Tally retest: the 35 phrases that still missed */
    if (/^poison$/.test(u)) return 'poison';
    if (/\b(someone is breaking in|someone breaking in|break in in progress|house fire|my house is on fire|carbon monoxide|co alarm|co detector going off|pregnant and bleeding|bleeding and pregnant|water broke|fell and cant get up|fell and can t get up|cant get up|electrocuted|electric shock|someone took my child|someone took my kid|missing child|my child is missing|kid is missing|stop breathing|stopped breathing|burned badly|bad burn|dog attack|attacked by a dog|shooting(?! range| club| sports| lessons| ranges)|shots fired|frostbite)\b/.test(u) && !/\b(detectors?|smoke detector|free|install|buy|program|prevention|class|training|safety tips)\b/.test(u)) return 'emergency';
    if (/\b(suiside|sucide|suicde|sucidal|suisidal|kil myself|kill my self|life isnt worth living|life is not worth living|not worth living|hearing voices|mental breakdown|nervous breakdown|panic attack|having a panic attack)\b/.test(u)) return 'crisis';
    if (/\b(child abuse|abused child|elder abuse|abusing my (?:mom|dad|grandma|grandpa|mother|father)|human trafficking|being trafficked|stalker|my (?:son|daughter|kid|child) ran away|runaway (?:child|teen|kid))\b/.test(u)) return 'safety';
    if (/\b(i am freezing|im freezing|kicked out tonight|got kicked out|stranded)\b/.test(u)) return 'shelter';
    if (/\b(poison(?:ed|ing)?|drank|drink|drinking|ate|eaten|swallowed|swallow|licked|chewed|ingested)\b[a-z ]{0,25}\b(bleach|poison|drain cleaner|antifreeze|anti freeze|detergent|laundry pod|tide pod|pods?|battery|button battery|pills|medicine|meds|rat poison|chemicals?|cleaner|lighter fluid|gasoline|lamp oil|windshield fluid|mushrooms?)\b/.test(u) || /\bpoison control\b/.test(u) || /\b(my |our )?(kid|kids|baby|child|toddler|son|daughter|dog)\b[a-z ]{0,20}\b(drank|ate|swallowed|got into)\b/.test(u) && /\b(bleach|poison|pills|medicine|cleaner|chemical|battery|pod|antifreeze)\b/.test(u)) return 'poison';
    if (!notEvent.test(u) && /\b(heart attack|having a heart attack|cardiac arrest|stroke|having a stroke|face drooping|seizure|seizures|having a seizure|convulsing|cant breathe|can t breathe|cannot breathe|cant breath|trouble breathing|hard to breathe|not breathing|stopped breathing|turning blue|passed out|wont wake up|won t wake up|cant wake (?:him|her|them|up)|unresponsive|anaphylaxis|anaphylactic|allergic reaction|throat (?:is )?closing|bleeding (?:a lot|badly|heavily|wont stop)|wont stop bleeding|gunshot|been shot|got shot|stabbed|car (?:crash|accident)|hit by a car|drowning|choking|overdosing|od ing|od d)\b/.test(u)) return 'emergency';
    const e = t.replace(/\boverdose (?:prevention|training|awareness|kits?)\b/g, ' ');
    if (/\b(chest pain|can't breathe|cannot breathe|can not breathe|difficulty breathing|not breathing|unconscious|choking|stopped breathing|swallowed (?:bleach|poison|drain cleaner)|(?:been |got |was )?poisoned|cut my wrists?|severe bleeding|severe injury|overdos(?:e|ed|ing)|active shooter|(?:my )?(?:house|home|apartment) (?:is )?on fire|fire in my (?:house|home|apartment)|being attacked|someone is attacking me|immediate danger|no puedo respirar|no respira|dolor de pecho|sobredosis)\b/.test(e) || /^(?:(?:call|text|dial) )?911$/.test(t)) return 'emergency';
    if (/\b(suicid(?:e|al)|kill myself|end my life|self harm|hurt myself|want to die|crisis help|mental health crisis|don'?t want to (?:be alive|live)|do not want to (?:be alive|live)|need help right now|end it all|(?:don'?t|do not) want to be here anymore|no reason to live|better off dead|take all (?:of )?my pills|cutting myself|killing myself|hurting myself|suicidio|suicidarme|suicidarse|quiero morir(?:me)?|me quiero morir|me quiero matar|quiero matarme|no quiero vivir|quitarme la vida|hacerme dano|wish i (?:was|were) (?:dead|never born)|better off without me|no point (?:in|to) (?:living|life)|(?:ready|going|about) to end it(?! with| my| the| a)|end(?:ing)? it tonight|(?:don'?t|do not) want to wake up|nobody would miss me|want to disappear forever|(?:can'?t|cannot|can not) go on$|(?:painless|easy|quick|best) ways? to (?:die|kill myself)|ways to die|how many pills (?:would|does it|to take)|(?:took|taken|swallowed) (?:too many|a bunch of|all (?:of )?my) pills|wants? to (?:kill|hurt) (?:himself|herself|themselves)(?! (?:less|more|at |in |on ))|going to (?:kill|hurt) (?:himself|herself|themselves)|quiero acabar con mi vida|me voy a matar)\b/.test(t) || /^(?:(?:call|text|dial|text home to) )?(?:988|741741)$/.test(t)) return 'crisis';
    if (/\b(domestic violence|domestic abuse|unsafe relationship|being abused|abusive (?:partner|husband|wife|boyfriend|girlfriend|relationship)|stalking|being stalked|sexual assault|raped|rape crisis|(?:hits|beats|chokes|hitting|beating|choking) me|violencia domestica|violencia en (?:el hogar|la casa)|abuso sexual|agresion sexual|me violaron|me (?:pega|golpea|esta pegando|esta golpeando)|(?:he|she|they|my (?:husband|wife|partner|boyfriend|girlfriend|ex|dad|mom|father|mother|stepdad|stepmom|parents?|uncle|brother|sister)|[a-z]+'s (?:boyfriend|girlfriend)) (?:\w+ )?(?:hit|punched|slapped|kicked|pushed|shoved|choked|strangled|grabbed|burned|hurts?) me|(?:threw|throws|throwing) things at me|(?:threatened|threatens|going|gonna|said (?:he|she|they)(?:'ll| will)) (?:to )?kill me|(?:will|'ll) kill me|knife to my throat|(?:afraid|scared|terrified) of my (?:husband|wife|partner|boyfriend|girlfriend|ex|dad|mom|father|mother|stepdad|stepfather)|(?:afraid|scared|terrified) to go home$|(?:won'?t|will not|doesn'?t|does not) let me leave|locks? me (?:in|up)|abuser(?! of)|sexually (?:assaulted|abused)|(?:i was|i'?ve been|been) (?:assaulted|molested)(?! by a| by the)|forc(?:e|es|ed|ing) me to have sex|(?:ex|he|she|someone|boyfriend|husband) (?:is |keeps |kept )?following me(?! on)|hurts? my (?:kids|children|baby)|(?:me|nos) (?:amenaza|amenazo) de muerte|tengo miedo de mi (?:esposo|pareja|novio|marido)|(?:controls?|controlling) (?:all )?(?:of )?my (?:money|life|phone|every move)|(?:keeps?|kept) showing up (?:at|outside) (?:my )?(?:work|home|house|school)|(?:i )?(?:couldn'?t|could not) say no(?: to (?:him|her|them))?$|(?:he|she|they|someone|boyfriend|girlfriend|stepdad|stepfather|uncle) (?:\w+ )?touch(?:es|ed|ing) me)\b/.test(t)) return 'safety';
    if (!/\b(animal|pet|dog|cat) shelters?\b/.test(t) && /\b(no place to sleep|nowhere to sleep|nowhere to go tonight|homeless|freezing outside|warming (?:center|shelter|place|station)s?|code blue|(?:need|find) (?:a )?(?:shelter|place to sleep)|shelters? (?:tonight|near me)|emergency (?:shelter|housing)|sleeping (?:outside|in (?:my )?car)|no tengo donde dormir|sin hogar|necesito (?:un )?refugio|refugio (?:para )?esta noche|albergue)\b/.test(t)) return 'shelter';
    if (/\b(?:my )?(?:heat|heater|furnace|boiler|heating)(?: is| has| got| was)?(?: already| just| been)? (?:off|out|shut off|turned off|cut off|broken|broke|not working|stopped working|went out|died)\b|\bno (?:heat|heating)\b|\b(?:they|nyseg|the gas company|landlord) (?:shut|turned|cut) (?:off )?(?:my |the )?(?:heat|gas)(?: off)?\b|\b(?:ran|run|running) out of (?:oil|propane|kerosene|fuel|heating oil)\b|\bhouse is (?:freezing|too cold)\b|\bsin calefaccion\b|\bno tengo calefaccion\b/.test(t)) return 'heat';
    return '';
  }
  function classify(value) {
    const k = kind(value);
    return k === 'emergency' || k === 'crisis' || k === 'poison' ? k : '';
  }
  if (typeof module !== 'undefined') module.exports = { classify, kind };
  if (typeof document === 'undefined') return;
  window.BRHUrgent = { classify, kind };

  const fields = 'input[type="search"], input[name="q"], #p11-query, #sit-search-input';
  const messages = {
    emergency: 'This may be an emergency. Call 911 now.',
    poison: 'Possible poisoning: call Poison Control at 1-800-222-1222 (free, any time). If the person collapses, has a seizure, has trouble breathing or can\u2019t be woken, call 911 now.',
    crisis: 'If you or someone else needs crisis support, open the call and text options.',
    safety: 'If you are in immediate danger and it is safe to call, use the emergency call option.',
    shelter: 'If exposure is life-threatening, use the emergency call option.',
    heat: 'No heat? Get warm first: a warming center or a warm public place. If the cold is putting someone in danger, call 911.'
  };
  const panels = new WeakMap();

  function numbers(found) {
    const row = document.createElement('p');
    [['tel:911', 'Call 911']].concat(found === 'poison' ? [['tel:18002221222', 'Poison Control 1-800-222-1222']] : []).concat([ ['tel:988', 'Call or text 988'], ['sms:741741?&body=HOME', 'Text HOME to 741741'], ['tel:211', 'Call 211']]).forEach((pair, i) => {
      const a = document.createElement('a');
      a.href = pair[0];
      a.textContent = pair[1];
      if (i) row.append(' · ');
      row.append(a);
    });
    return row;
  }

  function update(field) {
    const found = kind(field.value);
    let panel = panels.get(field);
    if (!found && !panel) return;
    if (!panel) {
      panel = document.createElement('section');
      panel.className = 'brh-urgent-search';
      panel.setAttribute('aria-label', 'Urgent help options');
      panel.setAttribute('aria-live', 'polite');
      panel.style.cssText = 'padding:14px;margin:12px 0;border:2px solid currentColor;border-radius:10px';
      const form = field.form;
      const anchor = form?.matches('form[action*="search"]') ? form : field;
      anchor.insertAdjacentElement('afterend', panel);
      panels.set(field, panel);
    }
    if (panel.dataset.kind === found) return;
    panel.dataset.kind = found;
    panel.hidden = !found;
    panel.replaceChildren();
    if (!found) return;
    const heading = document.createElement('h2');
    heading.textContent = 'Urgent help options';
    const description = document.createElement('p');
    description.textContent = messages[found];
    const link = document.createElement('a');
    link.href = home;
    link.textContent = 'Open immediate help and crisis contacts';
    panel.append(heading, description, numbers(found), link);
    if (found === 'heat') {
      [['/sub/emergency-shelter--warming-and-cooling-centers.html', 'Warming centers'], ['/sub/emergency-shelter--shelters-tonight.html', 'Shelter tonight'], ['/sub/money-bills-and-benefits--utility-and-heating-help.html', 'Help getting the heat back on']].forEach(([h, txt]) => {
        const row = document.createElement('p'); const a = document.createElement('a'); a.href = h; a.textContent = txt; row.append(a); panel.append(row);
      });
    }
    if (found === 'safety' || found === 'shelter') {
      const related = document.createElement('a');
      related.href = found === 'safety' ? '/cat/safety-and-crisis-help.html' : '/sub/emergency-shelter--shelters-tonight.html';
      related.textContent = found === 'safety' ? 'Find local safety support' : 'Find local shelter support';
      const row = document.createElement('p');
      row.append(related);
      panel.append(row);
    }
  }
  window.BRHUrgent.update = update;
  document.addEventListener('input', event => {
    if (event.target.matches?.(fields)) update(event.target);
  }, true);
  document.querySelectorAll(fields).forEach(update);
  // Dec 16 Sarge: search pages fill the box from ?q= after this runs, so check again once the page has loaded.
  const recheck = () => document.querySelectorAll(fields).forEach(update);
  window.addEventListener('load', () => { recheck(); setTimeout(recheck, 900); });
})();

;(function(){/* Dec 17: search brain (suggestions, typo fixes, best match) */if(document.querySelector("script[src*=\"search-brain.js\"]"))return;var s=document.createElement("script");s.src="/assets/search-brain.js?v=20261226a";s.defer=true;(document.head||document.documentElement).appendChild(s);})();
