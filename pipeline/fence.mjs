// The fence guard (Dan's fences, R-5 and R-8). One shared module; scripts call it before they write.
//   1. Proposals (7_enrich review files) may never write a protected master field: id, website, source.
//   2. Outputs live under data/ or out/ only, and never overwrite an input file (a master, a ledger, a page).
//   3. A derived website (orgs.json) is a read-only copy of the master's website: it may differ only in scheme, "www.",
//      case and a trailing slash. mode 'warn' reports; mode 'enforce' throws. 1_group runs in 'warn' until F-01 is fixed.
// No dependencies.
import fs from 'node:fs';
import path from 'node:path';

export class FenceError extends Error { constructor(m) { super('FENCE: ' + m); this.name = 'FenceError'; } }
export const PROTECTED_FIELDS = new Set(['id', 'website', 'source']);
const ALLOWED_DIRS = ['data', 'out'];

export function guardProposals(rows, label = 'proposals') {
  const bad = rows.filter(r => PROTECTED_FIELDS.has(String(r.field || '').trim().toLowerCase()));
  if (bad.length) throw new FenceError(`${label}: ${bad.length} row(s) propose a change to a protected field (${[...new Set(bad.map(r => r.field))].join(', ')}). Master ids and websites are never written.`);
  const blank = rows.filter(r => !String(r.listing_id || '').trim());
  if (blank.length) throw new FenceError(`${label}: ${blank.length} row(s) have no listing_id`);
  return rows;
}

// file: where the script is about to write. inputs: files it read. requireDir=false only blocks overwriting an input.
export function guardOutputPath(file, inputs = [], { cwd = process.cwd(), requireDir = true } = {}) {
  const abs = path.resolve(cwd, file), rel = path.relative(cwd, abs);
  const top = rel.split(path.sep)[0];
  if (requireDir && (rel.startsWith('..') || path.isAbsolute(rel) || !ALLOWED_DIRS.includes(top))) throw new FenceError(`refusing to write ${file}: outputs go under ${ALLOWED_DIRS.join('/ or ')}/ only`);
  for (const i of inputs) if (path.resolve(cwd, i) === abs) throw new FenceError(`refusing to overwrite an input file: ${file}`);
  return abs;
}

const normSite = u => String(u || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
// orgs: [{org_id, website, listing_ids}], masterSite: Map(listing id -> the master's website as written)
export function derivedWebsiteViolations(orgs, masterSite) {
  const out = [];
  for (const o of orgs) {
    const sites = (o.listing_ids || []).map(i => normSite(masterSite.get(String(i)))).filter(Boolean), got = normSite(o.website);
    if (!got && sites.length) out.push({ org_id: o.org_id, name: o.name, county: o.county, derived_website: o.website || '', master_websites: [...new Set(sites)].join(' | '), problem: 'blanked: the master has a website, the derived copy does not' });
    else if (got && !sites.includes(got)) out.push({ org_id: o.org_id, name: o.name, county: o.county, derived_website: o.website, master_websites: [...new Set(sites)].join(' | '), problem: 'changed: the derived website matches no master listing of this org' });
  }
  return out;
}
export function guardDerivedWebsite(orgs, masterSite, { mode = 'enforce' } = {}) {
  const v = derivedWebsiteViolations(orgs, masterSite);
  if (v.length && mode === 'enforce') throw new FenceError(`${v.length} org(s) carry a website that is not a copy of the master's (R-8), e.g. ${v[0].org_id}`);
  return v;
}

// ENFORCE (desk ruling Dec 7): a derived website that is not a copy of the master's is REPAIRED (restored to the master's value) and the
// violation is routed to the review queue. A record is never dropped and the run is never silently green: the caller writes the returned rows.
export function enforceDerivedWebsite(orgs, masterSite) {
  const hits = derivedWebsiteViolations(orgs, masterSite);
  const byId = new Map(orgs.map(o => [o.org_id, o]));
  for (const h of hits) {
    const o = byId.get(h.org_id), first = (o.listing_ids || []).map(i => String(masterSite.get(String(i)) || '').trim()).find(Boolean) || '';
    o.website = first && (/^https?:/i.test(first) ? first : 'https://' + first);
    h.action = 'restored the master website';
  }
  return hits;
}
