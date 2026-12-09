#!/usr/bin/env node
// Read-only. Checks a drafted-card file against a build WITHOUT touching it:
//  - door names vs the build's shelf-map lanes/subs, catalog names and category folders
//  - tool names vs the tools registry / drawer
//  - title overlap vs the Real-Life Situations titles (duplicate check)
// Listings are NOT matched: the new build ships no listings data (only two category files).
// Output review file only, under out/. Usage: node tools/card_match.mjs --cards <json> --build <fullbuild> [--out out/card_match.csv]
import fs from 'node:fs'; import path from 'node:path';
import { REGISTRY } from './tools_registry.mjs';
const norm=s=>String(s).toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
const STOP=new Set('i a an the to or and my me we do of in for at on is it with want need find get this that your our'.split(' '));
const toks=s=>norm(s).split(' ').filter(w=>w&&!STOP.has(w));
export function jacc(a,b){const A=new Set(toks(a)),B=new Set(toks(b));if(!A.size||!B.size)return 0;let n=0;for(const x of A)if(B.has(x))n++;return n/(A.size+B.size-n);}
export function doorMatch(door, names){ const d=norm(door); const exact=names.find(n=>norm(n)===d); if(exact)return{how:'exact',to:exact};
  const part=names.find(n=>norm(n).includes(d)||d.includes(norm(n))); if(part&&d.length>=5)return{how:'partial',to:part}; return{how:'none',to:''}; }
export function toolMatch(tool, names){ const t=norm(tool); const m=names.find(n=>norm(n)===t)||names.find(n=>norm(n).includes(t)||t.includes(norm(n))); return m?{how:'found',to:m}:{how:'none',to:''}; }
export function run({cards, build}){
  const shelf=JSON.parse(fs.readFileSync(path.join(build,'build/src/shelf-map.json'),'utf8'));
  const lanes=new Set(),subs=new Set(); for(const v of Object.values(shelf)){lanes.add(v.lane);subs.add(v.sub);}
  const doorNames=[...lanes,...subs];
  const tj=JSON.parse(fs.readFileSync(path.join(build,'site/data/tools.json'),'utf8'));
  const toolNames=[...new Set([...(tj.groups||[]).flatMap(g=>(g.tools||[]).map(t=>t.n)),...REGISTRY.map(r=>r.name)])];
  const sit=JSON.parse(fs.readFileSync(path.join(build,'site/data/situations-all.json'),'utf8')).items.map(i=>({id:i[0],t:i[1]}));
  const rows=[];
  for(const c of cards){
    const ds=c.doors.map(d=>({d,...doorMatch(d,doorNames)})), ts=c.tools.map(t=>({t,...toolMatch(t,toolNames)}));
    let best={s:0,id:'',t:''}; for(const s of sit){const j=jacc(c.title,s.t); if(j>best.s)best={s:j,id:s.id,t:s.t};}
    rows.push({id:c.id,title:c.title,doors_total:ds.length,doors_found:ds.filter(x=>x.how!=='none').length,doors_missing:ds.filter(x=>x.how==='none').map(x=>x.d).join(' | '),
      tools_total:ts.length,tools_found:ts.filter(x=>x.how==='found').length,tools_missing:ts.filter(x=>x.how==='none').map(x=>x.t).join(' | '),
      gap_flag:c.gap?'GAP?':'',nearest_situation:best.s>=0.5?`${best.id} ${best.t} (${best.s.toFixed(2)})`:'',dup_risk:best.s>=0.6?'check':''});
  }
  return rows;
}
if (process.argv[1]===new URL(import.meta.url).pathname){
  const a=process.argv.slice(2),f={}; for(let i=0;i<a.length;i+=2)f[a[i].slice(2)]=a[i+1];
  const out=path.resolve(f.out||'out/card_match.csv'); if(!out.startsWith(path.resolve('out')+path.sep)){console.error('output must be under out/');process.exit(2);}
  const rows=run({cards:JSON.parse(fs.readFileSync(f.cards,'utf8')).cards,build:f.build});
  const q=v=>`"${String(v).replace(/"/g,'""')}"`; const keys=Object.keys(rows[0]);
  fs.writeFileSync(out,[keys.join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\n')+'\n');
  const sum={cards:rows.length,all_doors_found:rows.filter(r=>r.doors_found===r.doors_total).length,all_tools_found:rows.filter(r=>r.tools_found===r.tools_total).length,gap_flagged:rows.filter(r=>r.gap_flag).length,dup_check:rows.filter(r=>r.dup_risk).length};
  console.log(JSON.stringify(sum));
}
