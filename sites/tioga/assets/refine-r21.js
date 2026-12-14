/* r21 (Vinny, Dec 12): one "Refine" dropdown for listing + search pages, and "Look it up elsewhere" links on 101 Situations.
   Additive only: moves the existing filter controls into one <details>, adds category / county / phone (+ search-page sort,
   town and open-now mirrors). Never touches Search, Ask, Speak, Sign in, Translator, Quick Exit, ids or source links. */
(()=>{
const me=document.currentScript, COUNTY=(me&&me.dataset.county)||'broome';
const HUBS=[['broome','Broome'],['tioga','Tioga'],['jefferson','Jefferson']];
const NAME=(HUBS.find(h=>h[0]===COUNTY)||HUBS[0])[1];
const css=`#p14:has(.r21-refine){display:block!important}
.r21-refine{display:block;width:100%;box-sizing:border-box;grid-column:1/-1;margin:10px 0 14px;border:2px solid #f2d39b;border-radius:14px;background:#0b1d44;color:#fff}
.r21-refine>summary{cursor:pointer;list-style:none;padding:12px 16px;font-weight:700;font-size:17px;display:flex;align-items:center;gap:8px;min-height:44px;border-radius:12px;background:#f2d39b;color:#0b1d44!important}
.r21-refine>summary *{color:#0b1d44!important}
.r21-refine>summary::-webkit-details-marker{display:none}
.r21-refine>summary .r21-arrow{margin-left:auto;font-size:14px}
.r21-refine[open]>summary .r21-arrow{transform:rotate(180deg)}
.r21-refine>summary .r21-on{font-weight:600;font-size:14px}
.r21-refine .r21-body{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px 14px;padding:14px 16px}
.r21-refine .r21-body label{display:flex!important;flex-direction:column;gap:4px;font-weight:600;font-size:15px;color:#f2d39b!important;margin:0}
.r21-refine .r21-body label.r21-check{flex-direction:row!important;align-items:center!important;gap:10px;color:#fff!important;align-self:end}
.r21-refine .r21-body select,.r21-refine .r21-body input:not([type=checkbox]){font-size:16px;min-height:42px;padding:6px 8px;border:1px solid #8a97ad;border-radius:8px;background:#fff!important;color:#10213f!important;width:100%;box-sizing:border-box}
.r21-refine .r21-body input[type=checkbox]{width:22px!important;min-width:22px!important;max-width:22px!important;height:22px!important;min-height:22px!important;flex:0 0 22px!important;margin:0!important;padding:0!important}
.r21-refine .r21-body label.r21-check span{flex:1 1 auto}
.r21-refine .r21-body button{min-height:42px;font-size:15px;align-self:end}
.r21-refine .r21-body small{grid-column:1/-1;color:#dfe6f3}
[data-r21-hide]{display:none!important}
.r21-note:empty{display:none}
.r21-look{margin:12px 0 4px;padding:10px 12px;border:1px dashed #8a97ad;border-radius:10px;background:#f6f8fc;color:#10213f;font-size:15px}
.r21-look b{display:block;margin-bottom:6px;color:#10213f}
.r21-look a{display:inline-block;margin:0 14px 6px 0;color:#0b3d91!important;font-weight:600}
.r21-look small{display:block;color:#3a4a66}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const el=(t,a={},kids=[])=>{const e=document.createElement(t);for(const k in a){if(k==='text')e.textContent=a[k];else e.setAttribute(k,a[k]);}for(const c of kids)e.append(c);return e;};
const sel=(label,opts,cls)=>{const s=el('select',{'data-r21':label.toLowerCase()});for(const [v,t] of opts)s.add(new Option(t,v));const l=el('label',cls?{class:cls}:{},[label,s]);return [l,s];};
function shell(){const d=el('details',{class:'r21-refine'});const sm=el('summary',{},[el('span',{text:'Refine ▾'}),el('span',{class:'r21-on','aria-live':'polite'}),el('span',{class:'r21-arrow','aria-hidden':'true',text:'▾'})]);sm.firstChild.textContent='Refine';const body=el('div',{class:'r21-body'});d.append(sm,body);return [d,body,sm.querySelector('.r21-on')];}
function countySel(){const [l,s]=sel('County',HUBS.map(([v,t])=>[v,t+' County']));s.value=COUNTY;s.addEventListener('change',()=>{if(s.value!==COUNTY)location.href='https://'+s.value+'.resourcehubs.org'+location.pathname+location.search;});return l;}
const hasPhone=r=>!!r.querySelector('a[href^="tel:"]')||/\(\d{3}\)\s?\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/.test((r.querySelector('summary')||r).textContent);
function lookRow(q,topic){const enc=encodeURIComponent;const where=` in ${NAME} County, NY`;const box=el('div',{class:'r21-look'});box.append(el('b',{text:'Look it up elsewhere (opens outside the Hub)'}));
 const a=(h,t)=>el('a',{href:h,target:'_blank',rel:'noopener noreferrer',text:t});
 box.append(a('https://www.google.com/search?q='+enc(q+where),'Search Google'),a('https://www.google.com/search?udm=50&q='+enc('How do I get help with: '+q+where+'?'),'Ask Google AI'));
 if(topic)box.append(a('https://en.wikipedia.org/w/index.php?go=Go&search='+enc(topic),'Background on Wikipedia'));
 box.append(el('small',{text:'Outside sites are not checked by the Hub. Call ahead to confirm.'}));return box;}

/* A. listing pages: the existing #p14 "Refine your results" box */
function listing(){const root=document.getElementById('p14');if(!root||root.querySelector('.r21-refine'))return;
 const [d,body,on]=shell();const h=root.querySelector('h2');const status=root.querySelector('[role=status]');
 const folders=[...document.querySelectorAll('.brh5-nav a')];
 if(folders.length){const [l,s]=sel('Category',[['','This page']].concat(folders.map(a=>[a.getAttribute('href'),a.textContent.trim()])));s.addEventListener('change',()=>{if(s.value)location.href=s.value;});body.append(l);}
 for(const n of [...root.children]){if(n===h||n===status)continue;body.append(n);}
 const small=body.querySelector('small');
 body.insertBefore(countySel(),small||null);
 const ph=el('input',{type:'checkbox','data-r21':'phone'});body.insertBefore(el('label',{class:'r21-check'},[ph,el('span',{text:'Only places with a phone number'})]),small||null);
 if(h)h.replaceWith(d);else root.prepend(d);if(status)d.after(status);
 const rows=[...document.querySelectorAll('details.lrow')];const note=el('p',{class:'r21-note','aria-live':'polite'});(status||d).after(note);
 const apply=()=>{let n=0;for(const r of rows){const hide=ph.checked&&!hasPhone(r);if(hide){r.setAttribute('data-r21-hide','');if(!r.hidden)n++;}else r.removeAttribute('data-r21-hide');}
  note.textContent=ph.checked?`Phone filter on: ${n} place${n===1?'':'s'} without a phone number hidden.`:'';
  const act=[...body.querySelectorAll('select,input')].filter(x=>x.dataset.r21!=='county'&&x.dataset.r21!=='category'&&(x.type==='checkbox'?x.checked:(x.value&&x.value!=='original'))).length;on.textContent=act?`(${act} on)`:'';};
 ph.addEventListener('change',apply);body.addEventListener('input',()=>setTimeout(apply,0));body.addEventListener('change',()=>setTimeout(apply,0));
 const clr=[...body.querySelectorAll('button')].find(b=>/clear/i.test(b.textContent));if(clr)clr.addEventListener('click',()=>{ph.checked=false;setTimeout(apply,0);});
 new MutationObserver(()=>apply()).observe(rows[0]?.parentNode||root,{attributes:true,subtree:true,attributeFilter:['hidden']});apply();}

/* B. search page */
function search(){const res=document.getElementById('results');if(!res||document.querySelector('.r21-refine'))return;
 const [d,body,on]=shell();
 const [cl,cs]=sel('Category',[['','All categories']]);
 const town=document.getElementById('townSel');let ts=null;
 if(town){const [tl,t]=sel('Town',[...town.options].map(o=>[o.value,o.textContent]));t.value=town.value;t.addEventListener('change',()=>{town.value=t.value;town.dispatchEvent(new Event('change',{bubbles:true}));});ts=tl;}
 const [dl,ds]=sel('Day and time',[['','Any time'],['open','Open right now']]);
 const [sl,ss]=sel('Sort',[['','Best match'],['az','Name A–Z'],['za','Name Z–A']]);
 const ph=el('input',{type:'checkbox','data-r21':'phone'});
 body.append(cl);if(ts)body.append(ts);body.append(dl,countySel(),el('label',{class:'r21-check'},[ph,el('span',{text:'Only places with a phone number'})]),sl,el('small',{text:'Day and time use published hours only; places without readable hours drop out when "Open right now" is on. Call ahead to confirm.'}));
 const qbox=document.getElementById('q');res.parentNode.insertBefore(d,res);
 const look=el('div');d.after(look);
 let busy=false;
 const apply=()=>{if(busy)return;busy=true;
  const cards=[...res.querySelectorAll(':scope > .card[data-resource-card]')];
  const cats=[...new Set(cards.map(c=>(c.querySelector('p')?.textContent||'').split(' / ')[0].trim()).filter(Boolean))].sort();
  const keep=cs.value;cs.length=1;for(const c of cats)cs.add(new Option(c,c));cs.value=cats.includes(keep)?keep:'';
  const op=document.getElementById('cp-open');if(op&&(ds.value==='open')!==op.checked){op.checked=ds.value==='open';op.dispatchEvent(new Event('change',{bubbles:true}));}
  for(const c of cards){const cat=(c.querySelector('p')?.textContent||'').split(' / ')[0].trim();const hide=(cs.value&&cat!==cs.value)||(ph.checked&&!c.querySelector('a[href^="tel:"]'));const row=c.nextElementSibling&&c.nextElementSibling.classList.contains('cp-row')?c.nextElementSibling:null;for(const x of [c,row])if(x){if(hide)x.setAttribute('data-r21-hide','');else x.removeAttribute('data-r21-hide');}}
  if(ss.value){const pairs=cards.map(c=>[c,c.nextElementSibling&&c.nextElementSibling.classList.contains('cp-row')?c.nextElementSibling:null]);const nm=c=>(c.querySelector('b')?.textContent||'').trim();pairs.sort((a,b)=>ss.value==='az'?nm(a[0]).localeCompare(nm(b[0])):nm(b[0]).localeCompare(nm(a[0])));const after=cards.length?cards[cards.length-1].nextElementSibling?.classList.contains('cp-row')?cards[cards.length-1].nextElementSibling.nextSibling:cards[cards.length-1].nextSibling:null;const frag=document.createDocumentFragment();for(const [c,r] of pairs){frag.append(c);if(r)frag.append(r);}res.insertBefore(frag,after&&after.parentNode===res?after:res.querySelector(':scope > button')||null);}
  const n=[cs.value,ds.value,ss.value,ph.checked].filter(Boolean).length;on.textContent=n?`(${n} on)`:'';
  const q=(qbox&&qbox.value.trim())||new URLSearchParams(location.search).get('q')||'';look.replaceChildren(q?lookRow(q,''):'');
  setTimeout(()=>{busy=false;},0);};
 for(const x of [cs,ds,ss,ph])x.addEventListener('change',apply);
 new MutationObserver(()=>{if(!busy)setTimeout(apply,30);}).observe(res,{childList:true});apply();}

/* C. 101 Situations: look-it-up links on each situation (not the Safety/Crisis group) */
const WIKI={'Children, Teens & Education':'Child care','Community, Recreation & Connection':'Community centre','Disability, Equipment & Caregiving':'Caregiver','Food & Nutrition':'Food bank','Grief, End of Life & Remembrance':'Grief','Health Care & Medical Costs':'Medicaid','Home & Personal Essentials':'Social safety net','Housing & Shelter':'Homeless shelter','Legal Help, Family Court & Rights':'Legal aid','Money, Benefits & Documents':'Social programs in the United States','Older Adults':'Elderly care','Pets & Animals':'Animal shelter','Pregnancy, Babies & Parenting':'Prenatal care','Recovery & Mental Health':'Mental health','Technology, Language & Access':'Digital divide','Transportation':'Public transport','Veterans & Military Families':'United States Department of Veterans Affairs','Work, Training & Small Business':'Vocational education'};
function situations(){for(const card of document.querySelectorAll('details.sit-card[data-title]')){if(card.querySelector('.r21-look'))continue;
 const topic=(card.querySelector('.sit-card-topic')?.textContent||'').split('·')[0].trim();if(/safety|crisis|survivor/i.test(topic))continue;
 card.append(lookRow(card.dataset.title,WIKI[topic]||''));}}

const go=()=>{try{listing();}catch(e){}try{search();}catch(e){}try{situations();}catch(e){}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(go,0));else setTimeout(go,0);
})();
