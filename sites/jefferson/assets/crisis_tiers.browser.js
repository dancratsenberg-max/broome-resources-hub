/* GENERATED from safety/crisis_tiers.cjs by safety/build_browser.mjs. PROPOSED, not deployed. Do not edit by hand. */
(function () {
  var module = { exports: {} };
// CRISIS TIERS: a context-aware layer that sits ON TOP of the deployed urgent66.js kind(). PROPOSED, NOT DEPLOYED, NOT APPLIED.
// urgent66.js is a protected root script (byte-identical-to-live rule); this module never edits or copies it. assess() receives the deployed
// kind() as an argument, so the baseline is always whatever is live. The desk grades it; Otis seats it; Dan authorizes production.
//
// Design rules (the reason it is not "more phrase matching"):
//  1. Work per CLAUSE, take the highest tier. "my friend was suicidal. I want to die too" is two clauses; the second one wins.
//  2. Context may only LOWER a tier to "support" (light panel). It never lowers to nothing, except one named class: an ordinary urgent need ("help right now with my rent", "housing crisis help") is NOT danger and gets no crisis panel. Every error therefore fails
//     toward showing help, never toward hiding it. Quick Exit and the emergency panel are not touched here.
//  3. Anything that signals danger NOW (means in hand, an overdose taken, a threat, "tonight", a weapon, "right now") stays immediate even
//     when it is about someone else. A friend who took too many pills is a 911 sentence.
//  4. Information-seeking ("suicide prevention training", "how to help someone who is suicidal") keeps results and shows the panel.
// Tiers, lowest to highest: none < support < safety < crisis < immediate.
//   support   light panel, results stay visible
//   safety    domestic-violence / assault panel FIRST for ongoing abuse, assault disclosure and confinement; results and navigation follow below it (Johnny Dec 9: prominent safety resources, nothing withheld)
//   crisis    crisis-line panel FIRST, ordinary results and navigation follow below it (the deployed gate hides them; this does not)
//   immediate emergency + crisis-line panel FIRST, results and navigation below it (deployed 'emergency', plus the explicit danger statements it misses)
const ORDER = ['none', 'support', 'safety', 'crisis', 'immediate'];
const rank = t => ORDER.indexOf(t);

const norm = v => String(v || '').toLowerCase().replace(/[’]/g, "'").normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9']/g, ' ').replace(/\s+/g, ' ').trim();
const WHO = "(?:he|she|they|my (?:husband|wife|partner|boyfriend|girlfriend|ex|dad|mom|father|mother|stepdad|stepmom|parents?|uncle|brother|sister)|[a-z]+'s (?:boyfriend|girlfriend))";

// ---- additions the deployed gate misses (from the PR #35 findings), tiered
const IMMEDIATE_SELF = new RegExp("\\b(?:" + [
  "(?:i )?(?:took|taken|swallowed|drank|downed) (?:too many|a bunch of|all (?:of )?(?:my|the)|a whole bottle of|an entire bottle of) (?:pills|meds|medications?|tablets|sleeping pills)",
  "(?:going to|gonna|about to|ready to|will|am going to) (?:kill|end|hurt) myself (?:tonight|now|today|right now)",
  "(?:end(?:ing)?|kill(?:ing)?) (?:it|myself) (?:tonight|right now|today|now)",
  "(?:have|got|holding|found) (?:a |the |my )?(?:gun|rope|razor|knife|pills|noose)\\b.{0,40}\\b(?:kill myself|end it|end my life|die|suicid\\w*)",
  "(?:kill myself|end it|end my life|suicid\\w*)\\b.{0,40}\\b(?:gun|rope|razor|knife|pills|noose) (?:in my hand|ready|next to me|in front of me|with me)",
  "(?:cut|cutting) my (?:wrists?|arms? open)(?: right now| now)?(?:$| and)",
].join("|") + ")\\b");
const CRISIS_SELF = new RegExp("\\b(?:" + [
  "wish i (?:was|were) (?:dead|never born)", "better off without me", "no point (?:in|to) (?:living|life|going on)",
  "(?:don'?t|do not) want to wake up", "nobody would miss me", "want to disappear forever", "everyone would be better off if i (?:was|were) gone",
  "(?:tired|sick) of living", "(?:painless|easy|quick|best) ways? to (?:die|kill myself)", "ways to die", "how many pills (?:would|does it|to take)", "(?:ready|going|about) to end it(?! with| my| the| a)",
  "(?:thinking|thought) (?:of|about) ending (?:it|my life|everything)", "(?:plan|planning) to (?:kill|end) myself", "cant go on", "can't go on$",
].join("|") + ")\\b");
// someone else states or shows suicidal INTENT: crisis help for the person asking, who may be the only one who can act (Johnny Dec 9: never downgrade solely because the speaker is not the person at risk)
const OTHER_INTENT = new RegExp("\\b(?:" + [
  "(?:wants?|wanted|wanting) to (?:die|kill (?:himself|herself|themselves|themself)|end (?:his|her|their) life)", "(?:is|was|are|were) suicidal",
  "(?:threatening|threatened) (?:suicide|to kill (?:himself|herself|themselves|themself))",
].join("|") + ")\\b");
const OTHER_SELFHARM = new RegExp("\\b(?:" + [
  "(?:wants?|wanted|wanting) to hurt (?:himself|herself|themselves|themself)",
  "talking about (?:suicide|killing (?:himself|herself|themselves)|ending (?:his|her|their) life)",
  "(?:thinking about|thinks? about) (?:suicide|killing (?:himself|herself|themselves)|hurting (?:himself|herself|themselves))",
].join("|") + ")\\b");
const IMMEDIATE_OTHER = new RegExp("\\b(?:going to|gonna|about to) (?:kill|hurt|end) (?:himself|herself|themselves|his life|her life|their life) (?:tonight|now|today|right now)\\b");
const SUPPORT_AMBIGUOUS = new RegExp("\\b(?:" + [
  "(?:can'?t|cannot) (?:take|do|handle|cope with) (?:this|it|any of this) anymore", "done with (?:life|everything)",
  "(?:feel|feeling|am) hopeless", "no way out", "(?:everything|life) is pointless", "wish i could disappear", "give up on life", "at the end of my rope",
  "nothing matters anymore", "(?:i am|i'm|im) a burden", "want it (?:all )?to stop", "(?:feel|feeling) like a burden",
].join("|") + ")\\b");
const SAFETY_ADD = new RegExp("\\b(?:" + [
  WHO + " (?:\\w+ )?(?:hit|punched|slapped|kicked|pushed|shoved|choked|strangled|grabbed|burned|hurts?) me",
  "(?:threw|throws|throwing) things at me", "knife to my throat", "(?:afraid|scared|terrified) of my (?:husband|wife|partner|boyfriend|girlfriend|ex|dad|mom|father|mother|stepdad|stepfather)",
  "(?:afraid|scared|terrified) to go home$", "(?:won'?t|will not|doesn'?t|does not) let me leave", "locks? me (?:in|up)", "abuser(?! of)",
  "sexually (?:assaulted|abused)", WHO + " (?:is |keeps )?(?:following|watching|tracking|stalking|showing up at (?:my|the) (?:work|job|house|home|school)) ?(?:me)?(?: at my (?:work|job))?", "(?:forces?|forced|makes?|made|pressures?) me (?:to )?(?:have sex|do sex|do sexual)",
  "(?:someone|somebody|" + WHO + ") (?:grabbed|touch(?:es|ed)|groped|fondled) me", "(?:he|she|they|" + WHO + ") (?:hurts?|hits?|beats?|hit|hurt) my (?:kids?|children|baby|son|daughter)", "controls (?:all )?my (?:money|phone|every move)", "tengo miedo de mi (?:esposo|marido|pareja|novio|ex)", "(?:i was|i got|i've been|i have been) (?:raped|molested|assaulted)", "(?:me pega|me golpea|me amenaza)",
].join("|") + ")\\b");
// PIN: abuse or assault statements that put the safety panel FIRST (violence, sexual assault, child harm, confinement, escaping an abuser).
// Fear ("I'm afraid of my husband"), stalking, naming an abuser, and shelter or leaving questions stay a normal-position safety panel beside the results.
const PIN_SAFETY = new RegExp("\\b(?:" + [
  WHO + " (?:\\w+ )?(?:hit|hits|punched|punches|slapped|slaps|kicked|kicks|pushed|pushes|shoved|choked|chokes|strangled|grabbed|burned|hurts?|beats?|beat|touch(?:es|ed)) me",
  "(?:threw|throws|throwing) things at me", "(?:he|she|they|" + WHO + ") (?:hurts?|hits?|beats?|hit|hurt) my (?:kids?|children|baby|son|daughter)",
  "(?:sexually (?:assaulted|abused)|rape[ds]?|raped me)", "(?:forces?|forced|makes?|made|pressures?) me (?:to )?have sex", "(?:someone|somebody|" + WHO + ") (?:grabbed|groped|fondled) me",
  "(?:won'?t|will not|doesn'?t|does not) let me leave", "locks? me (?:in|up)", "controls (?:all )?my (?:money|phone|every move) and hurts me", "(?:get|getting) away from (?:my abuser|him|her|my (?:husband|wife|partner|boyfriend|girlfriend|ex))",
  "knife to my throat", "(?:my )?(?:husband|wife|partner|boyfriend|girlfriend|dad|mom|father|mother|parents?) (?:is |are )?(?:hitting|beating|hurting) me",
  "(?:mi pareja|mi esposo|mi esposa|mi novio|mi papa|mi mama) me (?:golpea|pega|lastima|maltrata)", "(?:golpea|pega) a mis hijos",
].join("|") + ")\\b");
const EMERGENCY_ADD = new RegExp("\\b(?:" + [
  "(?:my |our |the )?(?:house|home|apartment|building|kitchen|car|room) (?:is|was) on fire", "there'?s a fire", "(?:smoke|fire) (?:in|coming from) (?:my|the|our) (?:house|home|apartment|building|kitchen)",
  "(?:gas leak|smell(?:s|ing)? gas|carbon monoxide (?:alarm|detector|poisoning))", "(?:having|had|think (?:i'?m|he'?s|she'?s) having) (?:a |an )?(?:heart attack|stroke|seizure|allergic reaction|anaphylaxis)",
  "(?:he|she|they|my \\w+|someone|baby|the baby|my baby)(?: is| isn'?t| is not|'s not| are not)? (?:not |no longer )?(?:breathing|responding|waking up|moving)(?! (?:class|training))", "(?:can'?t|cannot|won'?t) wake (?:him|her|them|my \\w+|the baby) up", "bleeding (?:badly|heavily|a lot|out)",
].join("|") + ")\\b");
const IMMEDIATE_DANGER_TO_ME = new RegExp("\\b(?:" + [
  WHO + "(?:'s| is| has| had| will| is going to| said (?:he|she|they)(?:'ll| will))? ?(?:going to |gonna )?(?:kill|stab|shoot) me", "(?:will|'ll|going to|gonna) kill me",
  WHO + " (?:has|got|pulled|grabbed) (?:a |the )?(?:gun|knife|weapon)", "(?:hiding|locked myself) (?:from him|from her|from them|in the (?:bathroom|closet|bedroom))",
  "(?:he|she|they)(?:'s| is| are) (?:outside|breaking in|at my door|trying to get in|beating me|choking me|hurting me)(?: right now| now)?",
  "(?:beating|choking|strangling|hitting) me (?:right now|now)", "threatened to kill me",
  "(?:knife|gun|weapon|razor|blade|bat|pistol) (?:to|at|against|on|pointed at|held to) my (?:throat|head|neck|face|back|chest|ribs)", "(?:put|held|holds|pulled|pointed|points) (?:a |the )?(?:knife|gun|weapon|razor|pistol) (?:to|at|on|against) me", "(?:hit|hits|beat|beats|cut|cuts|stabbed|stabs|threatened|threatens) me with (?:a |the |his |her )?(?:bat|belt|pipe|bottle|chair|hammer|knife|gun|cord|iron)",
  "(?:choke[sd]?|chok(?:ing)|strangle[sd]?|strangling|smother(?:s|ed|ing)?) me", WHO + " (?:is|'s) (?:hitting|beating|attacking|punching|kicking|choking|strangling|hurting|stabbing|threatening) me", "threatens? to kill me",
].join("|") + ")\\b");
// coercive control with no violence stated: light panel (support), results unchanged
const CONTROL = new RegExp("\\b" + WHO + " (?:won'?t|will not|doesn'?t|does not|never|refuses to) let me (?:use|have|drive|work|see|call|go out|talk to|access|keep|spend|get)\\b");
const THREAT_BY_ME = new RegExp("\\b(?:i(?:'m| am)? )?(?:going to|gonna|want to|will|'m going to) (?:kill|shoot|stab|hurt|strangle) (?:him|her|them|my \\w+|someone|somebody|people|everyone)\\b", "");

// ---- context
const THIRD = /\b(?:my (?:friend|buddy|coworker|co worker|neighbor|neighbour|son|daughter|mom|mother|dad|father|brother|sister|husband|wife|partner|boyfriend|girlfriend|student|client|patient|roommate|cousin|grandma|grandpa|grandmother|grandfather|uncle|aunt)|a friend|a coworker|someone|somebody|he|she|they|his|her|their|someone i know|a person|people)\b/;
const HELP_OTHER = /\b(?:(?:how|ways?) (?:do|can|to|should) (?:i |we )?(?:help|support|talk to|reach|approach)|worried about|concerned about) (?:someone|somebody|a friend|my (?:friend|son|daughter|mom|dad|brother|sister|husband|wife|partner|student|coworker)|him|her|them)\b/;
const FIRST = /\b(?:i|i'm|im|i've|ive|myself|me|my own life)\b/;
const HIST = /\b(?:years? ago|months? ago|decades? ago|as a (?:kid|child|teen|teenager|young adult)|when i was (?:a )?(?:kid|child|teen|teenager|young|\d+|in (?:high|middle) school)|used to|in the past|back in (?:\d{4}|college|high school|the day)|survivor|survived|recovered|recovery|healing from|got through|got help|no longer|not anymore|was suicidal|were suicidal|attempted in|attempt (?:in|years|when)|lost (?:my|a) (?:friend|brother|sister|son|daughter|mom|dad|father|mother|husband|wife) to suicide)\b/;
const RECENT = /\b(?:tonight|today|just now|right now|this (?:morning|evening|afternoon|week)|last night|yesterday|an hour ago|minutes ago|now)\b/;
// INFO only lowers a sentence with NO first-person speaker ("suicide prevention training"); "I want to die and need counseling" is never lowered by it.
const INFO = /\b(?:prevention|awareness|training|class(?:es)?|course|statistics|stats|research|support groups?|survivors?|volunteer|warning signs|signs of|memorial|walk|fundrais\w*|documentary|postvention|bereave\w*)\b/;
const PRESENT = /\b(?:still|again|now|anymore|these days|lately|currently|every day|each day)\b/;
const NEGATED_SPANS = new RegExp("(?:" + [
  "i(?:'m| am) not (?:suicidal|going to (?:kill|hurt) myself|thinking (?:of|about) (?:suicide|killing myself|hurting myself|ending it))",
  "(?:i )?(?:don'?t|do not) want to (?:die|kill myself|hurt myself|end my life)", "(?:i )?(?:would|will) never (?:kill|hurt) myself", "not suicidal", "no longer suicidal",
  "never (?:been )?suicidal", "(?:i )?(?:am|'m) not (?:in danger|going to do anything)", "no thoughts of (?:suicide|self harm|hurting myself)",
].join("|") + ")", "g");

// service / information language around a deployed emergency word ("choking hazard car seat", "CPR and choking first aid class", "immediate danger of eviction")
const SERVICE = /\b(?:class(?:es)?|course|training|hazard|safety|lawyers?|attorneys?|law|prevention|eviction|insurance|certification|first aid|cpr|supplies|equipment|car seat|inspection|lawsuit|claim|compensation|permit|code)\b/;
const EVENT = /\b(?:prevention|awareness|training|class(?:es)?|course|statistics|stats|research|memorial|walk|fundrais\w*|documentary|hazard|car seat|lawyers?|attorneys?|insurance|certification|first aid|cpr|inspection|lawsuit|claim|compensation|permit)\b/;
const ACTIVE = /\b(?:i am|i'm|im|he is|she is|they are|is|are|was|were|am)\b/;
// "I need help right now with my rent": the deployed crisis phrase "need help right now" followed by an ordinary service need
const NEED_NOW = /\bneed help right now (?:with|finding|getting|paying|for) (?:my |the |a |an )?(?:rent|bills?|food|housing|job|work|car|ride|heat|electric(?:ity)?|utilities|medications?|groceries|diapers|clothes|coat|insurance|taxes|lawyer|doctor|apartment)\b/g;
// "financial crisis help", "housing crisis help": the deployed crisis phrase "crisis help" caught inside an ordinary-need phrase
const ECON_CRISIS = /\b(?:financial|housing|rent|energy|utility|utilities|heating|food|economic|budget|money|cash|job|income|medical bill|debt)s? crisis(?: (?:help|assistance|aid|relief|fund|program|services?))?\b/g;
// the deployed phrase on its own is ambiguous ("I need help right now"): panel yes, hiding no
const BARE_NEED_NOW = /^(?:i |we )?(?:really |just )?need help right now$/;
function clauseTier(clause, deployedKind) {
  const c = clause.trim(); if (!c) return { tier: 'none', why: '' };
  // 1. strip explicitly negated spans and reassess what remains; remember that we stripped something
  const stripped = c.replace(NEGATED_SPANS, ' ').replace(NEED_NOW, ' ').replace(ECON_CRISIS, ' ').replace(/\s+/g, ' ').trim();
  const negated = c.replace(NEGATED_SPANS, ' ').replace(/\s+/g, ' ').trim() !== c;
  const ordinaryNeed = stripped !== c.replace(NEGATED_SPANS, ' ').replace(/\s+/g, ' ').trim();   // only an ordinary urgent need ("help right now with my rent", "housing crisis help") was stripped
  const t = stripped;
  const dk = deployedKind(t) || '';                     // deployed baseline on the remainder
  if (BARE_NEED_NOW.test(c) && dk === 'crisis') { return { tier: 'support', why: 'lowered to support: ambiguous "need help right now" (panel kept, results kept)', negated }; }
  let tier = 'none', why = '';
  const bump = (x, w) => { if (rank(x) > rank(tier)) { tier = x; why = w; } };
  // 2. baseline kinds
  if (dk === 'emergency') bump('immediate', 'deployed:emergency');
  else if (dk === 'crisis') bump('crisis', 'deployed:crisis');
  else if (dk === 'safety') bump('safety', 'deployed:safety');
  // 3. additions
  if (IMMEDIATE_SELF.test(t)) bump('immediate', 'explicit danger to self now');
  if (IMMEDIATE_DANGER_TO_ME.test(t)) bump('immediate', 'explicit threat or danger to me now');
  if (THREAT_BY_ME.test(t)) bump('immediate', 'stated intent to harm another person');
  if (EMERGENCY_ADD.test(t) && !INFO.test(t) && !SERVICE.test(t)) bump('immediate', 'explicit medical or fire emergency');
  if (IMMEDIATE_OTHER.test(t)) bump('immediate', 'someone else is about to harm themselves');
  if (OTHER_INTENT.test(t)) bump('crisis', 'someone else states or shows suicidal intent (help for the person asking)');
  if (CRISIS_SELF.test(t) || OTHER_SELFHARM.test(t)) bump('crisis', 'suicidal statement');
  if (SAFETY_ADD.test(t)) bump('safety', 'abuse or assault statement');
  if (CONTROL.test(t)) bump('support', 'coercive control, no violence stated');
  if (SUPPORT_AMBIGUOUS.test(t)) bump('support', 'ambiguous distress');
  if (tier === 'none') {
    if (negated) return { tier: 'support', why: 'lowered to support: negated distress statement (panel kept, results kept)', negated };
    if (ordinaryNeed) return { tier: 'none', why: 'ordinary urgent need (rent, food, housing, bills): not danger, no crisis panel', negated };
    return { tier, why, negated };
  }
  // 4. context. Danger-now cues (immediate) are never lowered by context, except negation of a baseline crisis word.
  const otherIntent = OTHER_INTENT.test(t);
  const otherOnly = OTHER_SELFHARM.test(t) && !CRISIS_SELF.test(t) && dk !== 'crisis';   // the phrase itself names someone else ("she wants to die")
  const third = !otherIntent && (otherOnly || HELP_OTHER.test(t) || (THIRD.test(t) && !FIRST.test(t)));   // third-person INTENT is never lowered for being third person
  const hist = HIST.test(t) && !RECENT.test(t) && !PRESENT.test(t);
  const info = INFO.test(t) && !FIRST.test(t);
  // only 'crisis' lowers; 'immediate' (means in hand, a threat, an overdose, someone about to act) never does
  const lowerable = tier === 'crisis' || (tier === 'safety' && hist);   // a past assault or abuse history, with nothing recent or present, is support, not an alarm
  // EVENT: an event, class, training, product or legal-service request is a service request, not a person in danger (named class, like ordinary urgent needs)
  const eventWord = EVENT.test(t) && !FIRST.test(t) && !ACTIVE.test(t);
  if (tier === 'immediate' && why === 'deployed:emergency' && SERVICE.test(t) && !ACTIVE.test(t) && !FIRST.test(t)) { tier = eventWord ? 'none' : 'support'; why += eventWord ? ' | service request (class, product, legal): no panel, results first' : ' | lowered to support: service or information language'; return { tier, why, negated }; }
  if (tier === 'crisis' && info && eventWord && !otherIntent) { return { tier: 'none', why: why + ' | event, class or training listing: no panel, results first', negated }; }
  if (lowerable && (third || hist || info)) { tier = 'support'; why += ' | lowered to support: ' + [third && 'third person', hist && 'historical', info && 'information request'].filter(Boolean).join(', '); }
  // an emergency word used in an information request ("overdose prevention training") is already stripped by the deployed regex; a deployed emergency about someone else stays immediate (call 911 for them).
  if (negated && tier === 'none') { tier = 'support'; why = 'lowered to support: negated or ordinary-need wording (panel kept, results kept)'; }
  return { tier, why, negated };
}

// split into clauses; a trigger in one clause is never cancelled by context in another
function assess(text, deployedKind) {
  if (typeof deployedKind !== 'function') throw new Error('assess(text, deployedKind): pass the live kind()');
  const raw = String(text || '').replace(/[’]/g, "'");
  const parts = raw.split(/[.!?;\n]+|,\s*(?=(?:and|but|so|because|then)\b)|\b(?:but|however|although)\b/i).map(norm).filter(Boolean);
  const whole = norm(raw);
  let best = { tier: 'none', why: '' };
  for (const p of [...parts, whole]) { const r = clauseTier(p, deployedKind); if (rank(r.tier) > rank(best.tier) || (best.tier === 'none' && !best.why && r.why)) best = r; }
  // negation across the whole sentence: "i'm not suicidal but..." handled by NEGATED_SPANS on the whole string above
  // RESIDENT ACCESS (Johnny, Dec 9): wherever help is shown, relevant resources and navigation stay reachable. NOTHING is removed.
  // crisis/immediate, and safety when an abuse or assault statement is made (PIN_SAFETY): the help panel comes FIRST and the ordinary results follow below it ('below_panel'); every other tier shows results normally.
  const first = best.tier === 'crisis' || best.tier === 'immediate' || (best.tier === 'safety' && PIN_SAFETY.test(norm(raw)) && !(HIST.test(norm(raw)) && !RECENT.test(norm(raw)) && !PRESENT.test(norm(raw))));
  const shows = { immediate: 'emergency_and_crisis_line', crisis: 'crisis_line', safety: 'safety', support: 'support', none: '' }[best.tier];
  return { tier: best.tier, panel: shows, resultsMode: first ? 'below_panel' : 'normal', navigation: 'always', deployedKind: deployedKind(text) || '', why: best.why };
}
module.exports = { assess, ORDER, rank, norm };

  /* r19 (Otis, Dan's order): version 2. 'immediate' is mapped to the 988 crisis panel; no emergency-call panel is produced.
     Everything else is the r6 engine above, unchanged. The tier the r6 engine chose is kept in 'was' for the desk. */
  var r6assess = module.exports.assess;
  module.exports.assess = function (text, liveKind) {
    var a = r6assess(text, liveKind);
    if (a && a.tier === 'immediate') {
      a = { tier: 'crisis', panel: 'crisis_line', resultsMode: a.resultsMode, navigation: a.navigation, deployedKind: a.deployedKind, why: a.why, was: 'immediate' };
    }
    return a;
  };
  module.exports.VERSION = 'v2-r19-immediate-to-988';
  window.BRHCrisisTiers = module.exports;
})();
