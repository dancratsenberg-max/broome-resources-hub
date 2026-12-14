// test_h1.js <packet dir>: HEAP walkthrough checks on the built pages, incl. clicking through every step with a small DOM.
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const VOID=new Set(['br','img','input','meta','link','hr','source','wbr']);
class El{constructor(tag,attrs,parent){this.tagName=tag;this.attrs=attrs||{};this.children=[];this.parentNode=parent||null;this.text='';this._l={}}
 getAttribute(k){return k in this.attrs?this.attrs[k]:null}hasAttribute(k){return k in this.attrs}setAttribute(k,v){this.attrs[k]=String(v)}
 get hidden(){return 'hidden' in this.attrs}set hidden(v){if(v)this.attrs.hidden='';else delete this.attrs.hidden}
 get textContent(){return this.text+this.children.map(c=>c.textContent).join('')}set textContent(v){this.text=String(v);this.children=[]}
 matches(sel){return sel.split(',').some(s=>{s=s.trim();if(s[0]==='.')return (this.attrs.class||'').split(/\s+/).includes(s.slice(1));if(s[0]==='#')return this.attrs.id===s.slice(1);return this.tagName===s})}
 all(){let o=[];for(const c of this.children){o.push(c);o=o.concat(c.all())}return o}
 querySelectorAll(s){return this.all().filter(e=>e.matches(s))}querySelector(s){return this.querySelectorAll(s)[0]||null}
 closest(s){let e=this;while(e){if(e.matches&&e.matches(s))return e;e=e.parentNode}return null}
 contains(x){while(x){if(x===this)return true;x=x.parentNode}return false}
 addEventListener(t,f){(this._l[t]=this._l[t]||[]).push(f)}focus(){FOC=this}click(){let e=this;const ev={target:this};while(e){(e._l.click||[]).forEach(f=>f(ev));e=e.parentNode}}}
let FOC=null;
function parse(html){const root=new El('#root');let cur=root;const re=/<!--[\s\S]*?-->|<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;let m;
 while((m=re.exec(html))){if(m[4]!==undefined){cur.children.push(Object.assign(new El('#text',{},cur),{text:m[4]}));continue}if(!m[2])continue;const tag=m[2].toLowerCase();
  if(m[1]){let e=cur;while(e&&e.tagName!==tag)e=e.parentNode;if(e)cur=e.parentNode||root;continue}
  const attrs={};m[3].replace(/([a-zA-Z_:.\-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g,(_,k,v)=>{attrs[k]=v?v.replace(/^["']|["']$/g,''):'';return ''});
  const el=new El(tag,attrs,cur);cur.children.push(el);if(!VOID.has(tag)&&!/\/\s*$/.test(m[3])&&tag!=='script'&&tag!=='style')cur=el;
  if(tag==='script'||tag==='style'){const end=html.indexOf('</'+tag,re.lastIndex);el.text=html.slice(re.lastIndex,end);re.lastIndex=end+tag.length+3}}
 return root}
const CFG=JSON.parse(fs.readFileSync(path.join(P,'tpl/heap-config.json'),'utf8')).counties;
const allPhones={};for(const [c,k] of Object.entries(CFG))allPhones[c]=[k.dssTel,k.ofaTel].filter(Boolean);
for(const c of Object.keys(CFG)){const k=CFG[c];const f=path.join(P,'02_files',c,'guides/apply-for-heap.html');const h=fs.readFileSync(f,'utf8');
 const base=fs.readFileSync(path.join(P,'03_base',c,'guides/first-time-rent-housing-help.html'),'utf8');
 ok(!/\{[A-Z]+\}/.test(h),c+': no unfilled placeholders');ok((h.match(/<h1[ >]/g)||[]).length===1,c+': one heading');
 ok(!/tel:(\+1)?(911|988)\b|741741|sms:/.test(h),c+': no crisis numbers on this page (they live on the homepage and Safety page)');
 const tels=[...h.matchAll(/href="tel:([^"]+)"/g)].map(m=>m[1]);tels.forEach(t=>ok(allPhones[c].includes(t)||(c==='broome'&&t==='+16073660833'),c+': '+t+' is this county\'s own number'));
 for(const o of Object.keys(CFG).filter(x=>x!==c))allPhones[o].forEach(t=>ok(!h.includes(t),c+': no '+o+' number '+t));
 ok(h.includes('id="brh-quick-exit"')&&h.slice(h.indexOf('<button type="button" id="brh-quick-exit"')).split('</script>')[1]===base.slice(base.indexOf('<button type="button" id="brh-quick-exit"')).split('</script>')[1],c+': Quick Exit button and script unchanged');
 ok(h.includes('mylist-store.js')&&h.includes('signin-bar.js'),c+': My List store and sign-in bar still load');
 ok(h.includes('/guides/apply-for-heap.html"')&&!h.includes('first-time-rent-housing-help'),c+': canonical points at the new page, nothing left of the rent guide');
 ok(/Checked December 14, 2026/.test(h)&&/governor\.ny\.gov/.test(h),c+': sources and date shown');
 for(const s of [...h.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]))try{new vm.Script(s)}catch(e){ok(false,c+': script parse '+e.message)}
 // click through
 const root=parse(h);const doc={getElementById:id=>root.querySelector('#'+id)};const saved=[];
 const ctx={document:doc,window:{BRHMyList:{add:id=>saved.push(id)}}};vm.createContext(ctx);vm.runInContext(h.match(/<script id="heap-h1-js">([\s\S]*?)<\/script>/)[1],ctx);
 const hw=doc.getElementById('hw');const vis=()=>hw.querySelectorAll('.hw-step').filter(s=>!s.hidden).map(s=>s.getAttribute('data-step'));
 ok(vis().join()==='start',c+': opens on the first step only');
 const btn=(txt)=>hw.querySelectorAll('button').filter(b=>!b.closest('.hw-step').hidden&&b.textContent.trim().startsWith(txt))[0];
 btn('Start').click();ok(vis().join()==='auto'&&/Step 1 of 7/.test(doc.getElementById('hw-prog').textContent),c+': Start goes to step 1 of 7, progress shown');
 ok(FOC&&FOC.tagName==='h2',c+': focus moves to the step heading');
 btn('Not sure').click();ok(!doc.getElementById('auto-yes').hidden,c+': Not sure shows the check-your-status answer');
 btn('Keep going').click();ok(vis().join()==='age',c+': Keep going moves on');
 btn('Yes').click();ok(!doc.getElementById('age-yes').hidden,c+': 60+ answer shows');btn('Keep going').click();
 btn('Yes').click();const em=doc.getElementById('emerg-yes');ok(!em.hidden&&/January 4, 2027/.test(em.textContent),c+': emergency answer with the Emergency HEAP date');btn('Keep going').click();
 ok(vis().join()==='income',c+': income step');btn('Next').click();ok(vis().join()==='bring',c+': bring list');btn('Next').click();ok(vis().join()==='how',c+': ways to apply');
 ok(hw.querySelectorAll('.hw-way').length===4,c+': four ways to apply');btn('Next').click();ok(vis().join()==='next',c+': what happens after');
 hw.querySelectorAll('button').filter(b=>b.getAttribute('data-save')===k.save)[0].click();ok(saved[0]===k.save&&/Saved/.test(hw.querySelector('.hw-saved').textContent),c+': Save to My List stores '+k.save);
 btn('Start over').click();ok(vis().join()==='start'&&doc.getElementById('auto-yes').hidden===true,c+': Start over resets');
 // shelf page: only the box added
 const sh=fs.readFileSync(path.join(P,'02_files',c,'sub/money-bills-and-benefits--utility-and-heating-help.html'),'utf8'),sb=fs.readFileSync(path.join(P,'03_base',c,'sub/money-bills-and-benefits--utility-and-heating-help.html'),'utf8');
 ok(sh.replace(/<div class="u2-title" id="heap-walk-h1"[\s\S]*?<\/div>/,'')===sb,c+': shelf page = live source plus one link box');
}
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F.slice(0,12)}));process.exit(F.length?1:0);
