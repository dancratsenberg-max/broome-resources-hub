// Pattern-based inventory of the protected set in a bundle tree (R-5 item 3; Q-1/Q-2 say the bundle carries them in more files than the ruling names).
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
export const PATTERNS = { crisis_988: /(?<![\d.])988(?![\d])/g, crisis_911: /(?<![\d.])911(?![\d])/g, crisis_741741: /741741/g, quick_exit: /quick[\s_-]?exit/gi, brh_mylist: /brh_mylist/g };
const TEXT = /\.(html?|js|mjs|css|json|md|txt|webmanifest|svg|xml|toml)$/i;
const SKIP = new Set(['node_modules', '.git', '.wrangler']);
export function* walk(dir, base = dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIP.has(e.name)) continue; const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p, base); else yield path.relative(base, p).split(path.sep).join('/');
  }
}
export function scanBundle(dir) {
  const out = {};
  for (const rel of walk(dir)) {
    if (!TEXT.test(rel)) continue; const buf = fs.readFileSync(path.join(dir, rel)); const txt = buf.toString('utf8');
    const counts = Object.fromEntries(Object.entries(PATTERNS).map(([k, rx]) => [k, (txt.match(rx) || []).length]));
    if (Object.values(counts).some(n => n)) out[rel] = { sha256: createHash('sha256').update(buf).digest('hex'), counts };
  }
  return out;
}
export const treeHash = dir => { const h = createHash('sha256'); for (const rel of walk(dir)) h.update(rel + '\0').update(fs.readFileSync(path.join(dir, rel))); return h.digest('hex'); };
