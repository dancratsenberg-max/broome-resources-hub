/* search-pages.js (Sarge, Dec 29 2026): the search box also finds the Hub's own pages (answers, step-by-step guides, health topics, topic pages, tools).
   Reads /data/search-pages.json (made by tools/search_pages.py at build time), only after someone types. Shows up to 5 page links in
   their own block above the listing results. Changes no search, saving or crisis code. Crisis words show nothing here. No outside calls. */
(function(){'use strict';
var q=document.getElementById('q'),out=document.getElementById('results');if(!q||!out)return;
var box=document.createElement('div');box.id='pg-box';box.className='pg-box';box.setAttribute('aria-live','polite');out.parentNode.insertBefore(box,out);
var css=document.createElement('style');css.textContent='.pg-box{margin:0 0 16px}.pg-box:empty{display:none}.pg-box .pg-head{font-weight:700;margin:0 0 6px}.pg-box ul{list-style:none;margin:0;padding:0}.pg-box li{margin:0 0 8px;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18)}.pg-box a{font-weight:700}.pg-box .pg-kind{display:inline-block;margin-left:8px;font-size:.85em;opacity:.85}.pg-box p{margin:4px 0 0}';document.head.appendChild(css);
var STOP={to:1,of:1,in:1,on:1,at:1,my:1,me:1,is:1,it:1,an:1,or:1,do:1,we:1,be:1,am:1,as:1,by:1,so:1,up:1,if:1,no:1,us:1,he:1,the:1,and:1,for:1,with:1,from:1,that:1,this:1,what:1,where:1,when:1,how:1,can:1,need:1,want:1,help:1,get:1,have:1,has:1,are:1,was:1,not:1,you:1,your:1,near:1,find:1,about:1,does:1,who:1,why:1,out:1,our:1,any:1,all:1,its:1,into:1,there:1,some:1,please:1,looking:1,got:1,get:1,just:1,did:1,will:1,would:1,should:1,could:1,been:1,being:1,they:1,them:1,their:1,she:1,her:1,him:1,his:1,but:1,because:1,much:1,many:1,before:1,after:1,back:1,going:1,wont:1,cant:1,dont:1,isnt:1,doesnt:1};
function norm(s){return String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function stem(w){if(w.length<5)return w.length>3?w.replace(/s$/,''):w;var v=w.replace(/(ies)$/,'y').replace(/(ing|ed|es|s)$/,'');return v.length>3?v:w}
function toks(s){return norm(s).split(' ').filter(function(w){return w.length>1&&!STOP[w]}).map(stem)}
var rows=null,loading=null;
/* two lists: the Hub's own pages, and (Dec 30) places whose own website answers a resident question (/data/asked-search.json, made by tools/asked_build.py; fine if it is not there) */
function get(u){return fetch(u).then(function(r){if(!r.ok)throw Error();return r.json()}).then(function(a){return Array.isArray(a)?a:[]}).catch(function(){return []})}
function load(){if(rows)return Promise.resolve();if(!loading)loading=Promise.all([get('/data/search-pages.json'),get('/data/asked-search.json')]).then(function(L){rows=L[0].concat(L[1]).filter(function(r){return r&&typeof r.t==='string'&&typeof r.h==='string'&&/^[a-z0-9][a-z0-9\/._-]*\.html(#r-[A-Za-z0-9-]+)?$/i.test(r.h)}).map(function(r){return {r:r,T:toks(r.t),X:toks(r.x),S:(Array.isArray(r.s)?r.s:[]).map(toks)}})}).catch(function(){rows=[]});return loading}
function crisis(v){try{var U=window.BRHUrgent;return !!(U&&U.kind&&U.kind(v))}catch(e){return false}}
function hit(set,w){for(var i=0;i<set.length;i++){var v=set[i];if(v===w||(w.length>4&&v.length>4&&(v.indexOf(w)===0||w.indexOf(v)===0)))return true}return false}
/* said(): the site's own list of things residents say (situations-all.json) is tied to each guide. A guide matches when ONE of its sentences holds the typed words. */
function said(p,ws){var best=0,need=ws.length<=2?ws.length:Math.ceil(ws.length*0.6);for(var i=0;i<p.S.length;i++){var st=p.S[i],n=0;for(var j=0;j<ws.length;j++)if(hit(st,ws[j]))n++;if(n>=need){var v=n*2+2*n/Math.max(st.length,1);if(v>best)best=v}}return best}
function score(ws){var res=[];rows.forEach(function(p){var inT=0,inX=0;ws.forEach(function(w){if(hit(p.T,w))inT++;else if(hit(p.X,w))inX++});
  var cover0=inT/Math.max(p.T.length,1),need0=ws.length<=2?ws.length:Math.ceil(ws.length*0.6);
  if(!inT||(inT+inX<need0&&cover0<1)||(ws.length>1&&inT<2&&cover0<1)){var sv=p.S.length?said(p,ws):0;if(sv)res.push([sv,p.r,1]);return}
  var cover=inT/p.T.length,need=ws.length<=2?ws.length:Math.ceil(ws.length*0.6);
  if(inT+inX<need&&cover<1)return;               /* most of what was typed is on the page, or the whole title was typed */
  if(ws.length>1&&inT<2&&cover<1)return;          /* one shared word is not a match */
  res.push([inT*3+inX+cover*4+(p.r.k==='Answer'||p.r.k==='Step-by-step guide'?1.5:0),p.r])});
 res.sort(function(a,b){return b[0]-a[0]||a[1].t.length-b[1].t.length});
 var out=[],ns=0;res.forEach(function(a){if(out.length>=5)return;if(a[2]){if(ns>=3)return;ns++}out.push(a)});   /* at most 3 matched only by a resident sentence */
 if(out.length)return out;
 /* nothing matched: a specific word (one that only a few guides' sentences use) can still point to its guide, e.g. "dementia", "diapers". At most 2. */
 var cand=[];ws.forEach(function(w){if(w.length<5)return;var pg=[];rows.forEach(function(p){var n=0;for(var i=0;i<p.S.length;i++)if(p.S[i].indexOf(w)>=0)n++;if(n)pg.push([n,p.r])});if(pg.length&&pg.length<=6)cand=cand.concat(pg)});
 cand.sort(function(a,b){return b[0]-a[0]});var seen={};return cand.filter(function(a){if(seen[a[1].h])return false;seen[a[1].h]=1;return true}).slice(0,2)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var seq=0,timer=null;
function run(){var text=q.value.trim(),my=++seq;box.innerHTML='';if(!text||crisis(text))return;var ws=toks(text);if(!ws.length)return;
 load().then(function(){if(my!==seq)return;var hits=score(ws);if(!hits.length)return;
  box.innerHTML='<p class="pg-head">'+(hits.every(function(a){return a[1].k==='Place'})?'Places whose own website says so':'Hub pages about this')+'</p><ul>'+hits.map(function(a){var r=a[1];return '<li><a href="/'+esc(r.h)+'">'+esc(r.t)+'</a><span class="pg-kind">'+esc(r.k)+'</span>'+(r.x?'<p>'+esc(r.x)+'</p>':'')+'</li>'}).join('')+'</ul>'})}
q.addEventListener('input',function(){clearTimeout(timer);timer=setTimeout(run,250)});if(q.value)run();
})();
