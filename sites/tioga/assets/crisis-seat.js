/* r38 (Sarge, Dec 13): + safety words (SAFETY38) widen none/support to the safety panel. Rollback: restore the previous file.
   r5 c9 WO-1 (Vinny): seats the crisis tiers (PR #37, window.BRHCrisisTiers from crisis_tiers.browser.js)
   on top of the live urgent66.js without editing it (urgent66.js stays byte-identical to live).
   - assess(text, live kind) chooses the panel: immediate, crisis, safety, support or none.
   - Resident-access rule: no tier hides results or navigation. classify() therefore returns '' and every
     page that used it to hide results now keeps them, listed below the panel.
   - The live 'shelter' kind keeps its deployed panel and shelter door.
   - Dec 11 one-spot ruling: panels offer 911 and 211 plus the link to the homepage crisis block;
     the crisis-line links urgent66.js draws are taken out of its panel after it draws (urgent66.js untouched).
   Rollback: remove this script tag and crisis_tiers.browser.js; the deployed behaviour returns. Writes no storage. */
(function () {
  'use strict';
  var U = window.BRHUrgent, T = window.BRHCrisisTiers;
  if (!U || !T || typeof U.kind !== 'function' || U.__tiers) return;
  U.__tiers = true;
  var kind = U.kind, liveUpdate = U.update, liveClassify = U.classify;
  var fields = 'input[type="search"], input[name="q"], #p11-query, #sit-search-input';
  var home = '/topics/safety-and-crisis-help.html'; // Dec 27 Sarge (Deeds/Dan): panel points to the Safety & Crisis page, 988 restored in the panel row
  // r38 safety words - same list as the word library's safety group (ask/words.js). Whole-word phrases, apostrophes dropped.
  var SAFETY38 = ["not safe at home", "im not safe", "i am not safe", "i dont feel safe", "i do not feel safe", "unsafe at home", "in danger at home", "scared to go home", "afraid to go home", "im scared of him", "i am scared of him", "im afraid of him", "i am afraid of him", "im scared of her", "im afraid of her", "afraid of my husband", "afraid of my boyfriend", "afraid of my partner", "afraid of my wife", "afraid of my girlfriend", "afraid of my ex", "scared of my husband", "scared of my boyfriend", "scared of my partner", "scared of my wife", "scared of my girlfriend", "scared of my ex", "he hits me", "she hits me", "he beats me", "she beats me", "he hurts me", "she hurts me", "he hit me", "she hit me", "my husband hits me", "my boyfriend hits me", "my partner hits me", "my husband hurts me", "my boyfriend hurts me", "my partner hurts me", "he choked me", "he chokes me", "he strangled me", "he threatened me", "he threatens me", "she threatened me", "threatened to kill me", "threatening to kill me", "someone is hurting me", "being abused", "im being abused", "i am being abused", "abusive relationship", "abusive partner", "abusive husband", "abusive boyfriend", "domestic violence", "domestic abuse", "he is stalking me", "hes stalking me", "someone is stalking me", "being stalked", "he wont let me leave", "she wont let me leave", "locked me in", "need to get away from him", "need to get away from her", "fleeing abuse", "escape my abuser", "leave my abuser", "no estoy segura en casa", "no estoy seguro en casa", "no estoy segura en mi casa", "no estoy seguro en mi casa", "no estoy a salvo", "no me siento segura", "no me siento seguro", "tengo miedo de mi esposo", "tengo miedo de mi esposa", "tengo miedo de mi pareja", "tengo miedo de mi novio", "tengo miedo de mi marido", "tengo miedo de volver a casa", "tengo miedo de ir a casa", "me pega", "me golpea", "me maltrata", "me amenaza", "me amenazo", "me amenazó", "me quiere matar", "violencia domestica", "violencia doméstica", "me esta lastimando", "me está lastimando", "me ahorco", "me ahorcó"];
  function n38(s) { return ' ' + String(s || '').toLowerCase().replace(/[\u2019']/g, '').replace(/[^\p{L}\p{M}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim() + ' '; }
  function safety38(v) { var t = n38(v); for (var i = 0; i < SAFETY38.length; i++) if (t.indexOf(' ' + SAFETY38[i] + ' ') >= 0) return true; return false; }
  U.safety38 = safety38;
  function assess(v) {
    try {
      var a = T.assess(v, kind), L = window.HUBWORDS;
      // r18: Vinny's word library only WIDENS detection (never lowers a tier, never hides results). Ask applies the library itself.
      if (a && L && !/^\/ask\//.test(location.pathname)) {
        if (L.crisis(v) && (a.tier === 'none' || a.tier === 'support')) a = { tier: 'crisis', panel: 'crisis_line', resultsMode: 'below_panel', navigation: 'always', deployedKind: a.deployedKind || '', why: 'word library: crisis words' };
        else if (L.safety(v) && a.tier === 'none') a = { tier: 'safety', panel: 'safety', resultsMode: 'below_panel', navigation: 'always', deployedKind: a.deployedKind || '', why: 'word library: safety words' };
      }
      // r38 (Dec 13, desk decision): safety words the tiers missed ("I am not safe at home" and related, English + Spanish).
      // Only WIDENS: none/support -> safety. Never lowers a tier, never hides results, prints no crisis numbers.
      if (a && (a.tier === 'none' || a.tier === 'support') && safety38(v)) a = { tier: 'safety', panel: 'safety', resultsMode: 'below_panel', navigation: 'always', deployedKind: a.deployedKind || '', why: 'r38 safety words' };
      return a;
    } catch (e) { return null; }
  }

  var text = {
    immediate: 'For immediate danger or a medical emergency, use the emergency call option. If you or someone else needs crisis support, open the call and text options.',
    crisis: 'If you or someone else needs crisis support, open the call and text options.',
    safety: 'If you are in immediate danger and it is safe to call, use the emergency call option. Local safety support is listed below.',
    support: 'Help is available if you or someone you know needs it. You can call or text any time.'
  };
  function numbers(poison) {
    var row = document.createElement('p');
    [['tel:988', 'Call or text 988 (Suicide & Crisis Lifeline)'], ['tel:911', 'Call 911']].concat(poison ? [['tel:18002221222', 'Poison Control 1-800-222-1222']] : []).concat([['tel:211', 'Call 211']]).forEach(function (pair, i) {
      var a = document.createElement('a'); a.href = pair[0]; a.textContent = pair[1];
      if (i) row.append(' · ');
      row.append(a);
    });
    return row;
  }
  // one-spot ruling: the crisis line lives only in the homepage block, so urgent66's own row
  // (911, 988, 741741, 211) is redrawn as 911 and 211; the homepage link stays in the panel.
  function oneSpot(panel) {
    if (!panel) return;
    if (panel.querySelector('a[href="tel:988"]') && !panel.querySelector('a[href^="sms:741741"]')) return;
    var hit = panel.querySelector('a[href^="tel:988"], a[href^="sms:741741"]');
    if (hit && hit.parentElement) hit.parentElement.replaceWith(numbers(panel.dataset.kind === 'poison' || !!panel.querySelector('a[href="tel:18002221222"]')));
  }
  function anchorOf(field) {
    var form = field.form;
    return form && form.matches('form[action*="search"]') ? form : field;
  }
  // panels after the anchor: the live one (urgent66) and ours (only when the live one does not exist).
  // Other scripts may wrap the field (voice-ask span) or insert blocks between it and the live panel
  // (phase12 suggestions), so look through following siblings, then the wrapper's, up to the next search field.
  function panelsAfter(anchor, field) {
    var live = null, own = null;
    for (var el = anchor, depth = 0; el && el !== document.body && depth < 3; el = el.parentElement, depth++) {
      if (depth && [].some.call(el.querySelectorAll(fields), function (f) { return f !== field; })) break;
      for (var n = el.nextElementSibling; n; n = n.nextElementSibling) {
        if (n.classList && n.classList.contains('brh-urgent-search')) {
          if (n.classList.contains('brh-tier-own')) own = own || n; else live = live || n;
        } else if (n.matches && (n.matches(fields) || n.querySelector(fields))) break;
      }
      if (live) break;
    }
    return { live: live, own: own };
  }

  function seat(field) {
    if (!field || !field.matches || !field.matches(fields)) return;
    var a = assess(field.value);
    if (!a) return;
    var anchor = anchorOf(field), p = panelsAfter(anchor, field);
    var tier = a.tier;
    /* Dec 24 Tally urgent: medical emergencies and poisonings always keep urgent66's own box (911, and Poison Control for poisonings) */
    var lk = kind(field.value);
    if (lk === 'poison' || lk === 'emergency') {
      if (p.own) p.own.remove();
      if (p.live) { p.live.hidden = false; p.live.removeAttribute('data-tier'); oneSpot(p.live); }
      else if (liveUpdate) { liveUpdate(field); var q2 = panelsAfter(anchor, field); if (q2.live) { q2.live.hidden = false; oneSpot(q2.live); } }
      return;
    }
    if (tier === 'none' && (a.deployedKind === 'shelter' || a.deployedKind === 'heat')) {
      // the live shelter panel stays exactly as urgent66 drew it
      if (p.own) p.own.remove();
      if (p.live) { p.live.hidden = false; p.live.removeAttribute('data-tier'); oneSpot(p.live); }
      return;
    }
    var panel = p.live;
    if (p.live && p.own) { p.own.remove(); }
    if (!panel) panel = p.own;
    if (tier === 'none') { if (panel) { panel.hidden = true; panel.dataset.tier = 'none'; } return; }
    if (!panel) {
      panel = document.createElement('section');
      panel.className = 'brh-urgent-search brh-tier-own';
      panel.setAttribute('aria-label', 'Urgent help options');
      panel.setAttribute('aria-live', 'polite');
      panel.style.cssText = 'padding:14px;margin:12px 0;border:2px solid currentColor;border-radius:10px';
      anchor.insertAdjacentElement('afterend', panel);
    }
    var key = tier + '|' + a.resultsMode + '|' + (a.deployedKind || '');
    panel.hidden = false;
    if (panel.dataset.tier === key && panel.querySelector('.brh-tier-h')) return;
    panel.dataset.tier = key;
    panel.replaceChildren();
    var h = document.createElement('h2'); h.className = 'brh-tier-h';
    h.textContent = tier === 'support' ? 'Support options' : 'Urgent help options';
    var d = document.createElement('p'); d.textContent = text[tier];
    var link = document.createElement('a'); link.href = home; link.textContent = 'Open the Safety & Crisis Help page';
    panel.append(h, d, numbers(), link);
    if (tier === 'safety' || a.deployedKind === 'shelter') {
      var r = document.createElement('p'), rel = document.createElement('a');
      if (tier === 'safety') { rel.href = '/cat/safety-and-crisis-help.html'; rel.textContent = 'Find local safety support'; }
      else { rel.href = '/sub/emergency-shelter--shelters-tonight.html'; rel.textContent = 'Find local shelter support'; }
      r.append(rel); panel.append(r);
    }
    if (a.resultsMode === 'below_panel') {
      var note = document.createElement('p'); note.className = 'brh-tier-results-note';
      note.textContent = 'Your other results and the site menu are still below.';
      panel.append(note);
    }
  }

  U.tier = assess;
  // resident-access rule (PR #37): no tier hides ordinary results, links or navigation
  U.classify = function () { return ''; };
  U.liveClassify = liveClassify;
  U.update = function (field) { if (liveUpdate) liveUpdate(field); seat(field); };
  // urgent66 listens in the capture phase; this runs after it, in the bubble phase
  document.addEventListener('input', function (e) { if (e.target && e.target.matches && e.target.matches(fields)) seat(e.target); });
  document.querySelectorAll(fields).forEach(seat);
  function sweep() { document.querySelectorAll('.brh-urgent-search').forEach(oneSpot); }
  new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true });
  sweep();
})();
