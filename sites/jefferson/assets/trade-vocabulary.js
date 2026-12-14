/* GENERATED from search/trade_vocabulary.cjs (PR #38) by r5/tools/make_c9.py. Do not edit by hand. */
(function () {
  var module = { exports: {} };
// TRADE VOCABULARY: maps the plain word a resident types for a trade ("plumber") to the words listings actually use ("plumbing").
// PROPOSED, not wired into any site. Independent of the crisis patch. Otis owns search-plus.js and decides how to seat this.
// Dan's trades rulings (RULINGS-LEDGER): trades are found by their plain name through the same search and carry basic info only,
// so no phrase hunting: this is one small table plus one guard, not a phrase library.
// Guard (a real wrong-match found in the Nov 14 language notes): "electric bill help" must NEVER expand to electricians.
// This is NOT the electrician transportation case, which is a separate case not yet located (see docs/INTEGRATION_MANIFEST.md).
const TABLE = [
  { say: ['plumber', 'plumbers', 'plumbing'], terms: ['plumbing', 'plumbers', 'plumber'] },
  { say: ['electrician', 'electricians', 'electrical contractor', 'electrical work', 'rewire', 'rewiring'], terms: ['electrician', 'electricians', 'electrical contractor', 'electrical contractors', 'electrical services'], needs: 'work' },
  { say: ['roofer', 'roofers', 'roofing', 'roof repair', 'leaky roof', 'roof leak'], terms: ['roofing', 'roofers', 'roofer'] },
  { say: ['mechanic', 'mechanics', 'auto mechanic', 'car repair', 'auto repair', 'car is making a noise', 'car wont start', 'car will not start'], terms: ['auto repair', 'mechanic', 'automotive', 'garage', 'car repair'] },
  { say: ['hvac', 'furnace', 'heating repair', 'heating contractor', 'air conditioning repair', 'ac repair', 'boiler repair'], terms: ['heating', 'hvac', 'furnace', 'air conditioning', 'boiler'] },
  { say: ['locksmith', 'locked out', 'locked myself out', 'rekey', 'change my locks'], terms: ['locksmith', 'locksmiths'] },
  { say: ['carpenter', 'carpenters', 'carpentry'], terms: ['carpentry', 'carpenter', 'carpenters', 'woodworking'] },
  { say: ['painter', 'painters', 'house painting', 'paint my house'], terms: ['painting', 'painters', 'painter'] },
  { say: ['landscaper', 'landscapers', 'lawn care', 'mow my lawn', 'lawn mowing', 'lawn service'], terms: ['landscaping', 'lawn care', 'lawn service', 'landscapers'] },
  { say: ['tree removal', 'tree service', 'tree trimming', 'tree cutting', 'stump grinding'], terms: ['tree service', 'tree removal', 'tree trimming', 'arborist'] },
  { say: ['mover', 'movers', 'moving company', 'moving help', 'help me move'], terms: ['moving', 'movers', 'moving company'] },
  { say: ['house cleaner', 'house cleaning', 'cleaning service', 'maid', 'cleaning lady'], terms: ['cleaning', 'house cleaning', 'cleaning service', 'maid service'] },
  { say: ['exterminator', 'pest control', 'bed bugs', 'mice in my house', 'roaches'], terms: ['pest control', 'exterminating', 'exterminator'] },
  { say: ['appliance repair', 'washer repair', 'dryer repair', 'fridge repair', 'refrigerator repair', 'stove repair'], terms: ['appliance repair', 'appliance'] },
  { say: ['dentist', 'dentists', 'dental', 'tooth hurts', 'toothache'], terms: ['dentist', 'dental', 'dentistry'] },
  { say: ['tax preparer', 'tax preparation', 'tax help', 'accountant', 'bookkeeper', 'do my taxes'], terms: ['tax preparation', 'tax', 'accountant', 'accounting', 'bookkeeping'] },
  { say: ['handyman', 'general contractor', 'contractor', 'remodeling', 'home repair'], terms: ['handyman', 'contractor', 'contractors', 'remodeling', 'home repair'] },
  { say: ['notary', 'notary public'], terms: ['notary'] },
];
// "electric" in a bill/utility sense is a UTILITY need, not a trade
const UTILITY_GUARD = /\b(?:electric|electricity|power|gas|utility|utilities|heat|water|nyseg|national grid)\s+(?:bill|bills|shut ?off|shutoff|disconnect|disconnection|assistance|help|arrears|company)\b|\b(?:bill|bills|shut ?off|shutoff|disconnect\w*|pay)\b.{0,25}\b(?:electric|electricity|power)\b|\bheap\b/;
const norm = v => String(v || '').toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const has = (t, phrase) => new RegExp('(?:^| )' + phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?: |$)').test(t);

// expand("I need a plumber") -> { matched: ['plumber'], terms: ['plumbing','plumbers','plumber'] }; never throws; no match -> empty arrays.
function expand(sentence) {
  const t = norm(sentence), matched = [], terms = [];
  const utility = UTILITY_GUARD.test(t);
  for (const row of TABLE) {
    if (row.needs === 'work' && utility) continue;                       // the electrician row is skipped for utility-bill wording
    const hit = row.say.find(s => has(t, norm(s)));
    if (!hit) continue;
    matched.push(hit); for (const x of row.terms) if (!terms.includes(x)) terms.push(x);
  }
  return { matched, terms, utilityBill: utility };
}
// Generic fallback for trade words NOT in the table: an agent noun ending in -er becomes its -ing form ("welder" -> "welding", "sider" is not a word, so only
// real stems pass the length check). Returned SEPARATELY as `stems` (lower confidence): the integrator decides whether to search them. Skipped when the table matched.
const STEM_SKIP = new Set(['water', 'after', 'other', 'under', 'over', 'number', 'order', 'center', 'letter', 'paper', 'summer', 'winter', 'dinner', 'computer', 'father', 'mother', 'brother', 'sister', 'daughter', 'never', 'ever', 'help', 'better', 'rather', 'offer', 'answer', 'partner', 'member', 'manager', 'owner', 'power', 'tower', 'river', 'cover', 'driver', 'teacher', 'worker', 'customer', 'insurer', 'carrier', 'lawyer', 'counselor', 'caregiver', 'volunteer', 'provider', 'transfer', 'trailer', 'dealer', 'broker', 'sitter', 'builder']);
function stems(sentence) {
  const out = [];
  for (const w of norm(sentence).split(' ')) {
    if (w.length < 6 || !w.endsWith('er') || STEM_SKIP.has(w)) continue;
    const base = w.slice(0, -2); const ing = base + 'ing';   // runner->running, installer->installing, baker->baking, welder->welding
    if (!out.includes(ing)) out.push(ing);
  }
  return out;
}
const expandAll = s => { const r = expand(s); return { ...r, stems: r.matched.length || r.utilityBill ? [] : stems(s) }; };
module.exports = { expand: expandAll, TABLE, UTILITY_GUARD, stems };

  window.BRHTrade = module.exports;
})();
