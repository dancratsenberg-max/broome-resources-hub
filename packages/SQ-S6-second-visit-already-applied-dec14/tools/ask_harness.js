// ask_harness.js <index.html> <data.js> <words.js> <queries.json> [extra.js...] -> JSON of first 3 situation headings + panels per query
const fs=require('fs'),vm=require('vm');
const [idx,dataf,wordsf,qf,...extra]=process.argv.slice(2);
const els={};function mk(id){const base={id,value:'',innerHTML:'',textContent:'',hidden:false,style:{},dataset:{},checked:false,children:[],classList:{add(){},remove(){},toggle(){},contains(){return false}},querySelector(){return null},querySelectorAll(){return []},getAttribute(){return null},closest(){return null}};return new Proxy(base,{get(t,k){if(k in t)return t[k];if(typeof k==='symbol')return undefined;return function(){return null}},set(t,k,v){t[k]=v;return true}})}
function el(id){if(!els[id])els[id]=mk(id);return els[id]}
const document={getElementById:el,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el('x'+Math.random()),body:el('body'),documentElement:el('html'),head:el('head')};
const window={document,addEventListener(){},location:{search:'',hash:'',hostname:'x',href:''},localStorage:{getItem(){return null},setItem(){}},sessionStorage:{getItem(){return null},setItem(){}},navigator:{},matchMedia:()=>({matches:false,addEventListener(){}}),speechSynthesis:null};
window.window=window;const ctx=vm.createContext(Object.assign(window,{console,setTimeout:()=>0,clearTimeout(){},URLSearchParams,fetch:()=>Promise.reject()}));
vm.runInContext(fs.readFileSync(dataf,'utf8'),ctx);vm.runInContext(fs.readFileSync(wordsf,'utf8'),ctx);
for(const e of extra)vm.runInContext(fs.readFileSync(e,'utf8'),ctx);
const html=fs.readFileSync(idx,'utf8');const inl=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('function rank('));
let code=inl.replace(/\nfunction run\(\)\{/,'\nwindow.__run=function(){return run()};\nfunction run(){');
vm.runInContext(code,ctx);
const qs=JSON.parse(fs.readFileSync(qf,'utf8'));const out={};
for(const q of qs){el('q').value=q;try{ctx.__run()}catch(e){out[q]={err:String(e)};continue}
 const h=el('out').innerHTML;out[q]={heads:[...h.matchAll(/<h3>([^<]*)<\/h3>/g)].map(m=>m[1]).slice(0,3),panels:[...h.matchAll(/<h2>([^<]*)<\/h2>/g)].map(m=>m[1]),tags:[...h.matchAll(/<span class="tag">([^<]*)<\/span>/g)].map(m=>m[1])}}
console.log(JSON.stringify(out));
