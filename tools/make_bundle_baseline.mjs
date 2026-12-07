// Writes tests/fixtures/bundle_protected_baseline.json from an unzipped bundle: which files carry the protected patterns
// (crisis numbers 988 / 911 / 741741, Quick Exit, brh_mylist) and the sha256 of each. Run by hand when the DESK approves a bundle change.
// Usage: node tools/make_bundle_baseline.mjs <bundle-dir> [out.json]     (read-only on the bundle)
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { scanBundle } from '../tests/bundle_lib.mjs';
const dir = process.argv[2]; if (!dir) { console.error('usage: node tools/make_bundle_baseline.mjs <bundle-dir> [out.json]'); process.exit(1); }
const out = process.argv[3] || 'tests/fixtures/bundle_protected_baseline.json';
const files = scanBundle(dir);
fs.writeFileSync(out, JSON.stringify({ note: 'Protected-pattern inventory of the Dec 6 bundle (pattern-based fence, Q-1/Q-2 open). Do not edit by hand.', patterns: Object.keys(Object.values(files)[0]?.counts || {}), files }, null, 1) + '\n');
console.log(`${Object.keys(files).length} files carry a protected pattern -> ${out}`);
