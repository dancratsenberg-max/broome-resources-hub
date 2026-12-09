#!/usr/bin/env node
// Read-only. Renders an UNPUBLISHED draft Tools index page from out/tools_registry.json into out/tools-index-draft.html.
// Does not touch any site tree. Quick Exit and crisis numbers are NOT included (homepage-only rule); the desk's shell supplies them.
import fs from 'node:fs'; import path from 'node:path';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function render(reg){
  const li=r=>`<li><a href="/${esc(r.page)}">${esc(r.name)}</a>${r.counties==='broome'?' <small>(Broome only)</small>':''}</li>`;
  const grp=(t,f)=>`<h2>${t}</h2><ul>${reg.rows.filter(f).map(li).join('')}</ul>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>All tools (DRAFT, not published)</title><meta name="robots" content="noindex"><body><h1>All tools</h1><p>Draft index of the ${reg.total} tools and mini-apps. Not published.</p>`
   +grp('Tools on every county site',r=>r.counties==='all')+grp('Broome-only tools',r=>r.counties==='broome')+`</body></html>`;
}
if (process.argv[1]===new URL(import.meta.url).pathname){
  const reg=JSON.parse(fs.readFileSync('out/tools_registry.json','utf8'));
  fs.writeFileSync('out/tools-index-draft.html',render(reg)); console.log('wrote out/tools-index-draft.html');
}
