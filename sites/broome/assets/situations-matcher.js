(()=>{'use strict';const cards=[...document.querySelectorAll('[data-situation-card]')],input=document.getElementById('sit-search-input'),status=document.getElementById('sit-match-status'),folders=[...document.querySelectorAll('.sit-folder-btn')];if(!input||!status)return;const active = new Set();
const picked = new Set();
const selection = document.getElementById('sit-selection');
const showPicked = document.getElementById('sit-show-picked');
const clearPicked = document.getElementById('sit-clear-picked');
let selectedOnly = false;
const groups=[['hungry','food','pantry','pantries','groceries','meal','meals','snap','ebt'],['eviction','evicted','rent','housing','landlord','shelter','homeless'],['electric','electricity','utility','nyseg','shutoff','heat','heap','gas','power'],['car','bus','ride','transportation','transit'],['work','working','nights','night','evening','weekend','saturday','hours','job','shift'],['sick','medical','doctor','clinic','diabetes','prescription','dental']];const stop=new Set(['the','and','for','with','that','this','have','need','help','from','can','not','my','about','how','what','where','when','get','find','are','was','but','our','your','around','today','missed','notice']);const words=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(t=>t.length>2&&!stop.has(t));const fields=cards.map((c,i)=>({c,i,title:words(c.dataset.title||''),key:words(c.dataset.keywords||''),body:words(Array.from(c.querySelectorAll('.sit-helper-line')).reduce((body,line)=>body.replace(line.textContent,''),c.textContent).replaceAll('No direct contact is listed on this card.','').replaceAll('No direct contact is listed for this option.',''))}));function rank(){
  window.BRHUrgent.update(input);
  const urgent = Boolean(window.BRHUrgent.classify(input.value));
  for (const node of [status, selection, document.querySelector('.sit-card-list')]) node.hidden = urgent;
  if (urgent) return;
  showPicked.textContent = selectedOnly ? 'Show all situations' : 'Show selected situations (' + picked.size + ')';
  showPicked.setAttribute('aria-pressed', String(selectedOnly));
  showPicked.disabled = !picked.size;
  clearPicked.disabled = !picked.size;
const direct=new Set(words(input.value)),expanded=new Set();for(const t of direct)for(const g of groups)if(g.includes(t))for(const x of g)if(!direct.has(x))expanded.add(x);const match=(arr,t)=>arr.includes(t)||arr.includes(t+'s')||(t.endsWith('s')&&arr.includes(t.slice(0,-1)));const score=(f,t)=>(match(f.title,t)?5:0)+(match(f.key,t)?3:0)+(match(f.body,t)?1:0);const rows=fields.map(f=>({...f,n:[...direct].reduce((n,t)=>n+score(f,t),0)*2+[...expanded].reduce((n,t)=>n+score(f,t),0)})).filter(f=>(selectedOnly ? picked.has(f.c) : (!active.size || active.has(f.c.dataset.folder)) && (!direct.size || f.n > 0))).sort((a,b)=>b.n-a.n||a.i-b.i);for(const c of cards){c.hidden=true;c.style.order='';if(c._sitPickBtn)c._sitPickBtn.hidden=true}const parent=cards[0]?.parentElement;if(parent&&cards.every(c=>c.parentElement===parent)){const ordered=new Set(rows.map(f=>f.c));const seq=rows.map(f=>f.c).concat(cards.filter(c=>!ordered.has(c)));const key=seq.map(c=>cards.indexOf(c)).join(',');if(key!==parent._sitOrderKey){parent._sitOrderKey=key;const frag=document.createDocumentFragment();for(const c of seq){if(c._sitPickBtn)frag.appendChild(c._sitPickBtn);frag.appendChild(c)}parent.appendChild(frag)}}rows.forEach((f,i)=>{f.c.hidden=false;if(f.c._sitPickBtn)f.c._sitPickBtn.hidden=false;if(f.c._sitPickBtn)f.c._sitPickBtn.hidden=false;f.c.open=selectedOnly||f.c.open||(direct.size>0&&i<3)});status.textContent=rows.length+' of '+cards.length+' guided scenarios'+(direct.size?' match your search':'');if(selectedOnly)status.textContent=rows.length+' selected situations';if(!rows.length)status.textContent+=' — try different words or All life areas.';folders.forEach(b=>{const yes=b.dataset.folder==='all' ? !active.size && !selectedOnly : active.has(b.dataset.folder) && !selectedOnly;b.classList.toggle('is-active',yes);b.setAttribute('aria-pressed',String(yes))});}folders.forEach(b=>b.addEventListener('click',()=>{selectedOnly = false;
const folder = b.dataset.folder;
if (folder === 'all') active.clear();
else if (active.has(folder)) active.delete(folder);
else active.add(folder);
rank()}));let sitInputTimer=0;input.addEventListener('input',()=>{selectedOnly=false;clearTimeout(sitInputTimer);sitInputTimer=setTimeout(rank,150)});document.getElementById('sit-clear-btn')?.addEventListener('click',()=>{input.value='';rank();input.focus()});function reveal(){const id=location.hash.slice(1);if(!id)return;const c=document.getElementById(id)?.closest('[data-situation-card]');if(c){active.clear();selectedOnly=false;input.value='';rank();c.open=true;c.scrollIntoView({block:'start'})}}for (const card of cards) {
  const option = document.createElement('button');
  option.type = 'button';
  option.className = 'sit-btn';
  option.textContent = 'Select this situation';
  option.setAttribute('aria-pressed', 'false');
  option.classList.add('sit-pick-btn');
  card.before(option);
  card._sitPickBtn = option;
  option.addEventListener('click', () => {
    if (picked.has(card)) picked.delete(card);
    else picked.add(card);
    if (!picked.size) selectedOnly = false;
    option.setAttribute('aria-pressed', String(picked.has(card)));
    option.textContent = picked.has(card) ? 'Remove from selection' : 'Select this situation';
    card.classList.toggle('sit-picked', picked.has(card));
    rank();
    if (card.hidden) showPicked.focus();
    else option.focus();
  });
}
showPicked.addEventListener('click', () => {
  selectedOnly = !selectedOnly;
  rank();
  if (selectedOnly) status.focus();
});
clearPicked.addEventListener('click', () => {
  for (const card of picked) {
    const option = card._sitPickBtn;
    if (option) {
      option.setAttribute('aria-pressed', 'false');
      option.textContent = 'Select this situation';
    }
    card.classList.remove('sit-picked');
  }
  picked.clear();
  selectedOnly = false;
  rank();
  input.focus();
});
rank();window.addEventListener('hashchange',reveal);if(location.hash)reveal();
const saveButtons = document.querySelectorAll('[data-situation-save]');
function syncSituationSaves() {
  let saved;
  try { saved = new Set(window.BRHMyList.getSavedIds()); }
  catch { return; }
  for (const button of saveButtons) {
    const retained = saved.has(button.dataset.situationSave);
    button.disabled = retained;
    button.textContent = retained ? 'Saved to My List' : '☆ Save to My List';
  }
}
window.addEventListener('brh-mylist-updated', syncSituationSaves);
window.addEventListener('pageshow', syncSituationSaves);
window.addEventListener('storage', event => {
  if (event.key === 'brh_mylist' || event.key === 'brh_help_finder_saved_v1' || event.key === null) syncSituationSaves();
});
syncSituationSaves();
})();
