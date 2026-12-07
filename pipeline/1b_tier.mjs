// Step 1b: assign priority tiers to orgs (writes `tier` into data/orgs.json).
//   Tier 1 = crisis / high-need (housing, food, health, mental health, legal, immigration, LGBTQ, DV, substance use)
//   Tier 2 = large multi-program orgs (>=4 listings, hospitals, agencies, universities, county departments)
//   Tier 3 = long tail
// Keyword lists are at the top: edit them. Orgs that land in the wrong tier -> add the word, rerun (takes ~1 second).
import fs from 'node:fs';
import { readJSON, writeJSON, toCSV } from './lib.mjs';

const T1 = new RegExp('\\b(' + [
  // housing
  'housing', 'shelter', 'homeless\\w*', 'eviction', 'tenant\\w*', 'rental assistance', 'landlord', 'section 8', 'habitat for humanity',
  // food
  'food pantr\\w*', 'food bank', 'food assistance', 'soup kitchen', 'meals? on wheels', 'snap', 'wic', 'nutrition', 'hunger', 'free meals?', 'community meals?',
  // health / mental health / substance use
  'clinic', 'health center', 'community health', 'primary care', 'hospital', 'urgent care', 'medicaid', 'mental health', 'behavioral health', 'counsel\\w*',
  'therap\\w*', 'psych\\w*', 'crisis', 'suicide', 'substance', 'addiction', 'recovery', 'overdose', 'syringe', 'naloxone', 'detox', 'opioid', 'harm reduction',
  'hiv', 'aids', 'std', 'sti', 'planned parenthood', 'family planning', 'reproductive', 'dental clinic', 'sliding[- ]scale',
  // legal / immigration
  'legal aid', 'legal services?', 'legal help', 'attorney', 'immigra\\w*', 'refugee\\w*', 'asylum', 'naturalization', 'citizenship', 'know your rights',
  // LGBTQ family
  'lgbt\\w*', 'queer', 'q center', 'pride', 'gender[- ]affirming', 'gender wellness', 'transgender', 'trans@\\w+', 'gay and lesbian', 'two spirit', 'acr health',
  // domestic / sexual violence
  'domestic violence', 'sexual assault', 'victim\\w*', 'abuse', 'safe ?house', 'safe harbou?r', 'rape crisis', 'advocacy center', 'child advocacy'
].join('|') + ')\\b', 'i');
// Types that are ordinary businesses: a match on the "what" text alone does not make these Tier 1.
const BUSINESS = /(restaurant|diner|cafe|coffee|pizza|bakery|salon|barber|beauty|nail|retail|shop|store|grocery|convenience|trucking|hauling|contractor|construction|automotive|auto repair|real estate|insurance|hotel|motel|\bbar\b|\bpub\b|brewery|winery|farm|agricultur|fire station|place of worship|church|chamber of commerce|employers & industry|professional & licensed|bank|gas station|car wash|landscap|plumb|electric|hvac|roofing)/i;
const T2NAME = /\b(hospital|health system|medical center|catholic charities|county|department|dept|university|college|community action|united way|salvation army|ymca|red cross|center for|school district|bocees?)\b/i;

const orgs = readJSON('data/orgs.json');
for (const o of orgs) {
  const names = o.listing_names.join(' | '), what = (o.what || []).join(' | ');
  const nameHit = T1.test(names) || (o.categories || []).some(c => T1.test(c));
  const whatHit = T1.test(what) && !BUSINESS.test(what);
  o.tier = (nameHit || whatHit) ? 1 : (o.listing_ids.length >= 4 || T2NAME.test(names)) ? 2 : 3;
}
writeJSON('data/orgs.json', orgs);
const counties = [...new Set(orgs.map(o => o.county))];
console.log('county'.padEnd(14), 'tier1'.padStart(7), 'tier2'.padStart(7), 'tier3'.padStart(7), '  (tier 1 with a website)');
counties.forEach(c => console.log(c.padEnd(14), ...[1, 2, 3].map(t => String(orgs.filter(o => o.county === c && o.tier === t).length).padStart(7)), '  ', orgs.filter(o => o.county === c && o.tier === 1 && o.website).length));
// Review aid: a random sample of each tier so you can spot wrong placements fast.
// F-20: a stable pseudo-random order from a hash of the WHOLE org_id (FNV-1a). The old key used only the id's length and first letter, so most orgs tied and the "sample" was just the first rows of the file.
const fnv = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
const rnd = (a, n) => a.map(x => [fnv(String(x.org_id)), x]).sort((p, q) => p[0] - q[0] || String(p[1].org_id).localeCompare(String(q[1].org_id))).slice(0, n).map(p => p[1]);
fs.mkdirSync('out', { recursive: true });
const sample = [1, 2, 3].flatMap(t => rnd(orgs.filter(o => o.tier === t), 40).map(o => ({ tier: t, county: o.county, name: o.name, what: (o.what || [])[0] || '', has_site: o.website ? 'yes' : '' })));
fs.writeFileSync('out/tier_sample.csv', toCSV(sample, ['tier', 'county', 'name', 'what', 'has_site']));
console.log('Wrote out/tier_sample.csv (40 random orgs per tier) to eyeball wrong placements.');
