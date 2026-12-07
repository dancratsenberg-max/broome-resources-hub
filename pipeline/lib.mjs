// Shared helpers. No dependencies. Needs Node 18+.
import fs from 'node:fs';
import path from 'node:path';

export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = ''; if (row.some(x => x !== '')) rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  if (!rows.length) return [];   // F-19: an empty file is an empty table, not a crash
  const head = rows.shift().map(h => h.trim().toLowerCase());
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
export function toCSV(rows, cols) {
  const esc = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
}
export const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
export const domainOf = u => {
  if (!u) return '';
  try { return new URL(/^https?:/i.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, '').toLowerCase(); }
  catch { return ''; }
};
export const digits = p => String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
// Normalize text so quote matching ignores case, spacing, smart quotes, dashes.
export const normText = s => String(s || '').toLowerCase()
  .replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"')
  .replace(/[\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ')
  .replace(/\s+/g, ' ').trim();
const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', bull: '\u2022', middot: '\u00b7', copy: '\u00a9', reg: '\u00ae', deg: '\u00b0', frac12: '\u00bd' };
function decodeEntity(m, body) {
  if (body[0] === '#') { const n = body[1].toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m; }
  const v = ENTITIES[body.toLowerCase()]; return v === undefined ? m : v;
}
export function stripHtml(html) {
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, decodeEntity)   // F-07: one pass, so &amp;lt; is not decoded twice
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
export const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
// F-08: creates the folder if it is missing (fresh checkout / cloud routine) and writes atomically (temp file, then rename), so a crash never leaves half a file.
export const writeJSON = (f, o) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.tmp-${process.pid}`; fs.writeFileSync(tmp, JSON.stringify(o, null, 2)); fs.renameSync(tmp, f);
};
export const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? (process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1]) : def;
};

// ---- Listing normalizer shared by grouping and the audit.
// Real masters use `title` (not `name`), `what`/`who` (not `description`), and have no county/category column.
const first = (r, keys) => { for (const k of keys) if (r[k] !== undefined && String(r[k]).trim() !== '') return String(r[k]).trim(); return ''; };
export function normalizeListing(r, fileStem = '') {
  r.name = first(r, ['name', 'title', 'listing', 'listing_title', 'org', 'organization']);
  r.description = first(r, ['description']) || [first(r, ['what']), first(r, ['who'])].filter(Boolean).join(' ');
  r.website = first(r, ['website', 'url', 'web']).split(/[,\s;]/)[0];           // some rows carry provenance after a comma
  r.county = first(r, ['county']) || fileStem.replace(/[_-]?master$/i, '').replace(/^./, c => c.toUpperCase());
  r.category = first(r, ['category', 'hub_category']);
  r.city = first(r, ['city']) || ((String(r.address || '').match(/,\s*([^,]+),\s*NY\b/i) || [])[1] || '').trim();
  return r;
}

// ---- v2.2 additions -------------------------------------------------------------
// Run async jobs with a fixed number of workers. Results keep input order.
export async function pool(items, workers, fn) {
  const out = new Array(items.length); let next = 0;
  async function worker() { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(workers, items.length)) }, worker));
  return out;
}
// Social pages count as the org's OWN source (Source-Website Rule) but cannot be read by a robot:
// they go to a person, never to "no site".
export const SOCIAL = /(^|\.)(facebook\.com|fb\.com|m\.facebook\.com|instagram\.com)$/i;
export const isSocialUrl = u => SOCIAL.test(domainOf(u));
// The ONLY four valid hold reasons (Rulings Ledger / Source-Website Rule). Every hold names one.
export const HOLD = {
  NOT_READ: 'Source not read',
  WRONG: 'Wrong resource',
  UNSUPPORTED: 'Unsupported description',
  DUPLICATE: 'Exact duplicate with nothing new',
};
// Read a list of ids from a file: one per line, or a CSV with an org_id / id / listing_id column.
export function readIdList(f) {
  const t = fs.readFileSync(f, 'utf8');
  if (/,/.test(t.split('\n')[0])) {
    const rows = parseCSV(t); const col = ['org_id', 'id', 'listing_id'].find(c => c in (rows[0] || {}));
    return new Set(rows.map(r => r[col]).filter(Boolean));
  }
  return new Set(t.split(/\r?\n/).map(s => s.trim()).filter(Boolean));
}

// Parse an extractor reply: fenced, bare, or with a sentence before/after (manual pastes). Throws if there is no JSON.
// Moved here from 4_verify so 3_extract judges a saved reply by the SAME rule 4_verify does (F-04).
export function parseReply(t) {
  t = String(t).trim().replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try { return JSON.parse(t); } catch {}
  const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('no json');
  return JSON.parse(t.slice(a, b + 1));
}
// A reply is usable only if it parses to a plain object (not null, not a list, not a bare value).
export function usableReply(text) {
  try { const r = parseReply(text); return !!r && typeof r === 'object' && !Array.isArray(r); } catch { return false; }
}

// R-2: record dates (verified_on) are America/New_York calendar days, not UTC. 03:30Z on Dec 7 is still Dec 6 in New York.
export const dateNY = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

// ---- source classes (desk ruling Dec 7, Q-10: CONTROL decides, not the host) ---------------------------------------
export const GENERIC = ['facebook.com', 'instagram.com', 'linkedin.com', 'twitter.com', 'x.com', 'yelp.com', 'google.com', 'goo.gl', 'bit.ly',
  '211.org', 'findhelp.org', 'unitedway.org', 'linktr.ee', 'eventbrite.com', 'wixsite.com', 'weebly.com', 'sites.google.com',
  'yellowpages.com', 'mapquest.com', 'bbb.org', 'manta.com', 'tripadvisor.com', 'nextdoor.com', 'youtube.com', 'amazon.com', 'etsy.com',
  'ebay.com', 'patch.com', 'chamberofcommerce.com', 'opentable.com', 'doordash.com', 'grubhub.com', 'zillow.com', 'indeed.com', 'glassdoor.com'];
// Directory entries the org did not publish: phone-fallback tier only. They can corroborate a published phone; they NEVER verify a listing.
export const DIRECTORY = /(^|\.)(yellowpages\.com|yelp\.com|bbb\.org|manta\.com|mapquest\.com|chamberofcommerce\.com|tripadvisor\.com|211\.org|findhelp\.org|nextdoor\.com|opentable\.com|doordash\.com|grubhub\.com|zillow\.com|indeed\.com|glassdoor\.com|patch\.com)$/i;
// Pages an org itself controls on a generic host: they count as its own source ONLY when identifiably its own (name or phone on the page).
export const ORG_GENERIC = /(^|\.)(linktr\.ee|sites\.google\.com|wixsite\.com|weebly\.com|linkedin\.com|twitter\.com|x\.com|youtube\.com|eventbrite\.com)$/i;
const isGenericHost = d => !!d && GENERIC.some(g => d === g || d.endsWith('.' + g));
// 'social' | 'directory' | 'org_generic' | 'other_generic' | 'own' | ''
export function hostClass(u) {
  const d = domainOf(u); if (!d) return '';
  if (SOCIAL.test(d)) return 'social'; if (DIRECTORY.test(d)) return 'directory'; if (ORG_GENERIC.test(d)) return 'org_generic';
  return isGenericHost(d) ? 'other_generic' : 'own';
}

// F-19: file arguments of a script. An argument is skipped only if it is a --flag, or the VALUE of one of the flags that take a value;
// a file listed straight after a boolean flag is no longer eaten.
export const positionals = valueFlags => process.argv.slice(2).filter((a, i, arr) => !a.startsWith('--') && !(i > 0 && arr[i - 1].startsWith('--') && valueFlags.includes(arr[i - 1].slice(2))));

// F-21: the master id prefixes live in ONE place. A new prefix is added here (by a desk order), not in regexes scattered through the scripts.
export const ID_PREFIX_COUNTY = { P: 'Broome', JE: 'Jefferson', TI: 'Tioga' };
const PFX = Object.keys(ID_PREFIX_COUNTY).join('|');
// master ids: P-123, JE-10001 and the lettered ones (TI-K055, TI-DSS, JE-AER, JE-FRC)
export const idRegex = () => new RegExp(`\\b(?:${PFX})-[A-Z0-9]+\\b`, 'g');
export const countyOfId = id => ID_PREFIX_COUNTY[String(id).split('-')[0]] || '';
// something that LOOKS like a listing id (letters, hyphen, code) but has a prefix we do not know: never dropped silently
export const strayIds = text => [...new Set((String(text || '').match(/\b[A-Z]{1,3}-[A-Z0-9]*\d[A-Z0-9]*\b/g) || []).filter(x => !(x.split('-')[0] in ID_PREFIX_COUNTY)))];
