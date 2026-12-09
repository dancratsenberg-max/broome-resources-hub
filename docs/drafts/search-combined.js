/* DRAFT for Otis's review. NOT wired into any page. Not deployed. Proposal only (Q-24 is Dan's build order).
   One function: plan(sentence) -> { crisis, safety, intents:[{label, terms[]}] }.
   Order of authority:
     1. CRISIS FIRST, ALWAYS. crisis = the live word screen (BRHUrgent.classify, urgent66.js) OR the library's crisis phrases.
        safety = the library's safety phrases. If either is true, intents is [] and the caller shows the crisis block. Routing never runs.
        (Dan, Dec 9: no 911 panel in Ask; the 988 panel stays; Frank's 24 crisis phrases route to shelves, not to a 911 screen.)
     2. LIBRARY INTENTS (exact whole-word phrases, auditable): one intent per phrase found, so a sentence with two needs keeps two.
     3. SEARCH-PLUS INTENT (broad meaning words): added only for terms the library did not already cover. One fused intent.
   Nothing here writes a listing, id, source link or My List. It only returns search terms; the caller ranks listings. */
(function (root) {
  function safe(fn, dflt) { try { return fn(); } catch (e) { return dflt; } }
  function plan(sentence) {
    var s = String(sentence || ''), W = root.HUBWORDS, SP = root.BRHSearchPlus, U = root.BRHUrgent;
    var live = !!safe(function () { return U && U.classify && U.classify(s); }, false);
    var libC = !!safe(function () { return W && W.crisis && W.crisis(s); }, false);
    var safety = !!safe(function () { return W && W.safety && W.safety(s); }, false);
    if (live || libC || safety) return { crisis: live || libC, safety: safety, intents: [] };
    var intents = [], seen = {};
    (safe(function () { return W && W.places ? W.places(s) : []; }, [])).forEach(function (p) {
      var k = String(p.door) + '|' + String(p.term); if (seen[k]) return; seen[k] = 1;
      intents.push({ label: p.door, terms: [p.term], source: 'library' });
      seen[String(p.term).toLowerCase()] = 1;
    });
    var e = safe(function () { return SP && SP.expand ? SP.expand(s) : null; }, null);
    if (e && e.says && e.says.length) {
      var extra = (e.terms || []).slice(0, 12).filter(function (t) { return !seen[String(t).toLowerCase()]; });
      if (extra.length) intents.push({ label: e.says.join('; '), terms: extra, source: 'search-plus' });
    }
    return { crisis: false, safety: false, intents: intents };
  }
  root.BRHSearchCombined = { plan: plan };
})(typeof window !== 'undefined' ? window : globalThis);
