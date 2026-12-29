// Wraps safety/crisis_tiers.cjs as a browser script exposing window.BRHCrisisTiers.assess(text, kindFn). Pure text wrap; no new logic.
// Usage: node safety/build_browser.mjs   (writes safety/crisis_tiers.browser.js). Nothing here loads it into any site.
import fs from 'node:fs';
const src = fs.readFileSync(new URL('./crisis_tiers.cjs', import.meta.url), 'utf8');
export const wrapped = `/* GENERATED from safety/crisis_tiers.cjs by safety/build_browser.mjs. PROPOSED, not deployed. Do not edit by hand. */\n(function () {\n  var module = { exports: {} };\n${src}\n  window.BRHCrisisTiers = module.exports;\n})();\n`;
if (import.meta.url === `file://${process.argv[1]}`) { fs.writeFileSync(new URL('./crisis_tiers.browser.js', import.meta.url), wrapped); console.log('wrote safety/crisis_tiers.browser.js'); }
