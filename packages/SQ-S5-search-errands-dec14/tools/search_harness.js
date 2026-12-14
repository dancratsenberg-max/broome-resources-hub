// search_harness.js <phase20-search.js> <index.json> <queries.json>  -> top 5 ids/titles per query using the page's own rank()
const fs=require('fs');let s=fs.readFileSync(process.argv[2],'utf8');
const A='window.BRHUrgent.update(q);';if(!s.includes(A))throw Error('anchor');
s=s.replace(A,'globalThis.__rank=rank;globalThis.__valid=validSearchRow;'+A);
const P=()=>new Proxy(function(){},{get:(t,k)=>k==='value'?'':k===Symbol.toPrimitive?()=>'':P(),apply:()=>P(),set:()=>true});
globalThis.document={getElementById:()=>P(),createElement:()=>P(),querySelectorAll:()=>[],querySelector:()=>null,addEventListener:()=>{}};
globalThis.window=globalThis;window.BRHUrgent={update:()=>{},classify:()=>null};window.addEventListener=()=>{};
globalThis.location={search:'',href:'',pathname:'/search.html'};globalThis.fetch=()=>new Promise(()=>{});
try{globalThis.localStorage={getItem:()=>null,setItem:()=>{}}}catch(e){}
try{eval(s)}catch(e){console.error('EVAL',e.message)}
const rows=JSON.parse(fs.readFileSync(process.argv[3],'utf8')).filter(r=>{try{return __valid(r)}catch(e){return true}});
const qs=JSON.parse(fs.readFileSync(process.argv[4],'utf8'));const out={};
for(const q of qs){const r=__rank(q,rows)||[];out[q]=process.env.ALL?[...new Set(r.map(x=>x[1].id))].sort():r.slice(0,5).map(x=>x[1].id+' | '+String(x[1].title).slice(0,70))}
console.log(JSON.stringify(out));
