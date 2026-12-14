(()=>{
'use strict';
const root=document.querySelector('[data-p11]');if(!root)return;
const county=root.dataset.county, plansKey='brh_phase11_plans_v1', key='brh_shared_tasks_v1', priorities=['Must','Need','Should','Want'];
const read=k=>{try{const x=JSON.parse(localStorage.getItem(k)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}};
const plans=()=>Object.fromEntries(Object.entries(read(plansKey)).filter(([k,v])=>k.startsWith(county+':')&&v&&typeof v==='object'));
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
const panel=el('section');panel.className='brh84-kit brh85-shared';panel.setAttribute('aria-label','Shared tasks');
const heading=el('h3','Shared tasks');panel.append(heading,el('p','Create one task for multiple saved plans. Completion and priority stay the same wherever that shared task appears. Existing action kit steps remain separate.'));
const status=el('p');status.setAttribute('role','status');panel.append(status);
const form=el('div'), rows=el('div');panel.append(form,rows);root.append(panel);
const list=root.querySelector('[data-plans]'), guide=root.dataset.guide, current=guide?county+':guide:'+guide:null;
const taskLabel=el('label','Task name '),input=el('input');input.type='text';input.maxLength=240;taskLabel.append(input);form.append(taskLabel);
const choices=el('fieldset');choices.append(el('legend','Choose at least two saved plans'));form.append(choices);
const selectPriority=(value)=>{const s=el('select');priorities.forEach(p=>{const o=el('option',p);o.value=p;s.append(o)});s.value=priorities.includes(value)?value:'Need';return s};
const pl=el('label','Priority '),initial=selectPriority('Need');pl.append(initial);form.append(pl);
function write(mutator){try{const all=read(key);mutator(all);localStorage.setItem(key,JSON.stringify(all));status.textContent='Shared task saved on this device.';renderRows();return true}catch{status.textContent='Unable to save shared task.';renderRows();return false}}
function selection(box){return [...box.querySelectorAll('input:checked')].map(c=>c.value).filter(k=>Object.hasOwn(plans(),k))}
function fillChoices(box,selected){while(box.children.length>1)box.lastChild.remove();for(const [id,p] of Object.entries(plans())){const l=el('label'),c=el('input');c.type='checkbox';c.value=id;c.checked=selected.includes(id);l.append(c,document.createTextNode(' '+(p.title||id)));box.append(l)}}
form.append(button('Add shared task',()=>{const title=input.value.trim(), ids=selection(choices);if(!title||ids.length<2){status.textContent='Enter a task and choose at least two saved plans.';return}const id=county+':'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));if(write(a=>{a[id]={title,planIds:ids,done:false,priority:initial.value}})){input.value='';fillChoices(choices,current?[current]:[])}}));
function renderRows(){rows.replaceChildren();const available=plans();for(const [id,t] of Object.entries(read(key))){if(!id.startsWith(county+':')||!t||!Array.isArray(t.planIds))continue;const active=t.planIds.filter(k=>Object.hasOwn(available,k));if(current&&(!active.includes(current)))continue;const box=el('fieldset');box.append(el('legend','Shared task'));const l=el('label'),check=el('input');check.type='checkbox';check.checked=!!t.done;l.append(check,document.createTextNode(' '+t.title));box.append(l);const priority=el('label','Priority '),s=selectPriority(t.priority);priority.append(s);box.append(priority,el('p','Linked plans: '+(active.map(k=>available[k].title||k).join(' · ')||'None currently saved')));check.onchange=()=>write(a=>{if(a[id])a[id].done=check.checked});s.onchange=()=>write(a=>{if(a[id])a[id].priority=s.value});const edit=el('details');edit.append(el('summary','Edit linked plans'));const links=el('fieldset');links.append(el('legend','Choose at least two saved plans'));fillChoices(links,active);edit.append(links,button('Save linked plans',()=>{const ids=selection(links);if(ids.length<2){status.textContent='Choose at least two saved plans.';return}if(write(a=>{if(a[id])a[id].planIds=ids})&&current&&!ids.includes(current))status.textContent='Shared task updated and unlinked from this guide.'}));box.append(edit);box.append(button('Remove shared task',()=>{if(confirm('Remove this shared task from all linked plans?'))write(a=>delete a[id])}));rows.append(box)}if(!rows.children.length)rows.append(el('p','No shared tasks here yet.'))}
function refresh(){const selected=selection(choices);fillChoices(choices,selected.length?selected:current?[current]:[]);renderRows()}
refresh();if(list)new MutationObserver(refresh).observe(list,{childList:true});root.querySelector('[data-save-guide]')?.addEventListener('click',()=>queueMicrotask(refresh));window.addEventListener('storage',e=>{if(e.key===key||e.key===plansKey)refresh()});
})();
