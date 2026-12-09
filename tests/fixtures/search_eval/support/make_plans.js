const fs=require('fs'),vm=require('vm');
function mkSP(path){const el=()=>({addEventListener(){},appendChild(){},insertBefore(){},parentNode:{insertBefore(){}},classList:{remove(){},toggle(){}},querySelector(){return null},querySelectorAll(){return []},setAttribute(){},value:'',innerHTML:'',textContent:''});
 const win={addEventListener(){}};const sb={window:win,document:{getElementById:()=>el(),createElement:()=>el(),head:el()},fetch:()=>Promise.reject(new Error('x')),MutationObserver:function(){this.observe=()=>{}},setTimeout:()=>0,clearTimeout(){},console};
 vm.createContext(sb);vm.runInContext(fs.readFileSync(path,'utf8'),sb);return win.BRHSearchPlus}
const here=__dirname, root=require('path').resolve(here,'../../../..');
const SP=mkSP(process.argv[2]||here+'/search-plus.fixed.js');   // arg 2: path to search-plus.js (a test copy, or the deployed file once the desk exports it)
const lib=JSON.parse(fs.readFileSync(here+'/patch_library.json','utf8'));const w2={window:{}};vm.createContext(w2);w2.window.HUBWORDDATA=lib.data;vm.runInContext(lib.runtime,w2);const HW=w2.window.HUBWORDS;
const {kind:deployedKind}=require(process.env.BRH_URGENT_KIND||root+'/tests/fixtures/crisis/urgent66_deployed_kind.cjs');   // needs PR #35 or #37's fixture, or point BRH_URGENT_KIND at the deployed logic
const liveCls=s=>deployedKind(s)||'';
const draftSrc=fs.readFileSync(''+root+'/docs/drafts/search-combined.js','utf8');
const dw={BRHUrgent:{classify:liveCls}};dw.globalThis=dw;
const qs=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const plans={};
for(const q of qs){const s=q.q;
  const live=['emergency','crisis','safety'].includes(liveCls(s)),libC=!!(HW.crisis&&HW.crisis(s)),safety=!!(HW.safety&&HW.safety(s));const crisis=live||libC;
  const L=HW.places(s).map(p=>({label:p.door,terms:[p.term]}));
  const e=SP.expand(s);const S=e.says.length?[{label:e.says.join('; '),terms:e.terms.slice(0,12)}]:[];
  // combined: library intents first; search-plus only when the library found nothing for the sentence
  const C=L.length?L:S;
  const dsb={HUBWORDS:HW,BRHSearchPlus:SP,BRHUrgent:{classify:liveCls}};dsb.globalThis=dsb;vm.createContext(dsb);vm.runInContext(draftSrc,dsb);
  const D=dsb.BRHSearchCombined.plan(s);
  plans[s]={draft:D.intents.map(i=>({label:i.label,terms:i.terms})),draft_crisis:D.crisis||D.safety,crisis,safety,live,library_crisis:libC,library:L,searchplus:S,combined:C,combined_union:L.concat(S)};}
fs.writeFileSync(process.argv[4],JSON.stringify(plans,null,1));console.log(Object.keys(plans).length,'plans');
