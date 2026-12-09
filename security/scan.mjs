#!/usr/bin/env node
// Zero-dependency scanner: secrets, personal data and committed master files in a git working tree. Read-only; prints findings, exits 1 if any.
// Usage: node security/scan.mjs [--root <dir>] [--staged]   (--staged scans only files staged for commit)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const RULES = [
  { id: 'private-key', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/ },
  { id: 'aws-key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: 'github-token', re: /\b(?:ghp|gho|ghs|ghu|github_pat)_[A-Za-z0-9_]{20,}\b/ },
  { id: 'slack-token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/ },
  { id: 'generic-secret-assign', re: /\b(?:api[_-]?key|secret|token|password|passwd)\b["']?\s*[:=]\s*["'][A-Za-z0-9_\-/+=]{16,}["']/i },
  { id: 'ssn', re: /\b\d{3}-\d{2}-\d{4}\b/ },
  { id: 'card-number', re: /\b(?:\d{4}[ -]?){3}\d{4}\b/, check: luhnOk },
];
// Master catalog CSVs hold client/resource data and must never be committed (standing rule).
export const FORBIDDEN_FILES = [/(^|\/)master[^/]*\.csv$/i, /(^|\/)\.env(\.|$)/, /\.pem$/i, /\.p12$/i, /(^|\/)id_rsa$/];
// Exact, reviewed false positives (public identifiers, not secrets). Matched on the whole trimmed line, so a real secret added to the same file is still caught.
export const ALLOWED_LINES = [
  { rule: 'generic-secret-assign', text: "export const TOKEN = 'broomeresourceshub';", why: 'robots.txt user-agent product token (public; appears in the published User-Agent string)' }, // scan-allow: the allowlist entry itself
];
export function luhnOk(m) { const d = m.replace(/\D/g, ''); let s = 0, alt = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } return d.length >= 13 && s % 10 === 0; }

export function scanText(name, text) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    if (/scan-allow:/.test(line)) return;
    for (const r of RULES) { const m = line.match(r.re); if (m && (!r.check || r.check(m[0])) && !ALLOWED_LINES.some(a => a.rule === r.id && a.text === line.trim())) out.push({ file: name, line: i + 1, rule: r.id }); }
  });
  return out;
}
export function scanFileName(name) { return FORBIDDEN_FILES.some(re => re.test(name)) ? [{ file: name, line: 0, rule: 'forbidden-file' }] : []; }

function listFiles(root, staged) {
  const args = staged ? ['diff', '--cached', '--name-only', '--diff-filter=ACM'] : ['ls-files', '-co', '--exclude-standard'];
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
}
function main() {
  const argv = process.argv.slice(2); const root = path.resolve(argv.includes('--root') ? argv[argv.indexOf('--root') + 1] : '.');
  const found = [];
  for (const f of listFiles(root, argv.includes('--staged'))) {
    found.push(...scanFileName(f));
    const p = path.join(root, f); let st; try { st = fs.statSync(p); } catch { continue; }
    if (!st.isFile() || st.size > 2_000_000 || /\.(png|jpe?g|gif|ico|pdf|zip|woff2?)$/i.test(f)) continue;
    found.push(...scanText(f, fs.readFileSync(p, 'utf8')));
  }
  for (const x of found) console.log(`${x.rule}\t${x.file}${x.line ? ':' + x.line : ''}`);   // never prints the matched value
  console.log(found.length ? `${found.length} finding(s). Values are not printed.` : 'clean');
  process.exit(found.length ? 1 : 0);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
