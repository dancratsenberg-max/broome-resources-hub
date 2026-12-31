/* Search brain (Dan, Dec 17): makes the Hub's search feel like Google.
   - Suggestions while you type, in the top search box and the search page box.
   - Understands everyday words (Frank's phrase lists) and fixes typos.
   - On the search page: a "Best match" card on top with the step-by-step guides, and "Showing results for" when a typo is fixed.
   Data: /data/search-brain.json (tools/search/build_brain.py). Loaded only when someone uses search. */
(function(){
  if(window.__brhBrain) return; window.__brhBrain=1;
  var B=null, loading=null;
  function load(){ if(B) return Promise.resolve(B); if(loading) return loading;
    loading=fetch('/data/search-brain.json?v=20261231a').then(function(r){return r.json();}).then(function(d){
      d.vset={}; d.fq={}; d.vocab.forEach(function(w,i){d.vset[w]=1; d.fq[w]=(d.freq||[])[i]||1;}); d.dom={}; (d.domain||[]).forEach(function(w){d.dom[w]=1;}); d.tmap=d.tmap||{};
      d.byLen={}; d.vocab.forEach(function(w){(d.byLen[w.length]=d.byLen[w.length]||[]).push(w);});
      d.sits.forEach(function(s){s.phs=s.ph.map(function(p){return {p:p,t:toks(p)};}); s.lt=toks(s.label);});
      d.gt=(d.guides||[]).map(function(g){return {s:g[0],t:g[1],tk:toks(g[1])};});
      d.orgs=d.orgs||[]; B=d;
      // new organization pages (Wiki Sarge's /org/) show up in search as soon as they're on the org index, no rebuild needed
      return fetch('/org/index.html',{cache:'no-cache'}).then(function(r){if(!r.ok) throw 0; return r.text();}).then(function(h){
        var doc=new DOMParser().parseFromString(h,'text/html'), have={}; d.orgs.forEach(function(o){have[o[0]]=1;});
        [].forEach.call(doc.querySelectorAll('a[href$=".html"]'),function(a){var hr=a.getAttribute('href'); if(/^(https?:|\/\/)/.test(hr)||/index\.html$/.test(hr)) return;
          var u='/org/'+hr.split('/').pop().replace('.html',''), t=a.textContent.trim(); if(t&&!have[u]){have[u]=1; d.orgs.push([u,t,'']); toks(t).forEach(function(w){if(!d.vset[w]){d.vset[w]=1;d.fq[w]=50;}});}});
        return d;}).catch(function(){return d;});
      }).catch(function(){loading=null; return null;});
    return loading; }
  var STOP={i:1,a:1,an:1,the:1,and:1,or:1,to:1,of:1,in:1,on:1,for:1,my:1,me:1,is:1,it:1,im:1,with:1,at:1,from:1,be:1,am:1,was:1,do:1,so:1,but:1,just:1,can:1,how:1,what:1,where:1,who:1,we:1,our:1,us:1,this:1,that:1,get:1,got:1,have:1,has:1,need:1,want:1,help:1,please:1,near:1,some:1,any:1};
  function norm(s){return (s||'').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();}
  var WEAK={tonight:1,today:1,now:1,right:1,asap:1,tomorrow:1,week:1,weekend:1,place:1,places:1,somewhere:1,local:1,area:1,free:1,cheap:1,good:1,best:1,new:1,find:1,go:1,going:1,open:1,around:1,here:1,there:1,thing:1,things:1,stuff:1,time:1,day:1,night:1};
  function toks(s){return norm(s).split(' ').filter(function(w){return w&&!STOP[w];});}
  function stem(w){return w.length>4?w.replace(/(ings|ing|ies|ed|es|s)$/,''):w;}
  function ed(a,b,max){ // Levenshtein with early exit
    if(Math.abs(a.length-b.length)>max) return max+1; var p=[],i,j; for(j=0;j<=b.length;j++)p[j]=j;
    for(i=1;i<=a.length;i++){var c=[i],m=i; for(j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); if(c[j]<m)m=c[j];} if(m>max) return max+1; p=c;} return p[b.length]; }
  var KEEP={abortion:1,abortions:1,hate:1,hated:1,didnt:1,doesnt:1,wasnt:1,cant:1,wont:1,isnt:1,arent:1,rape:1,raped:1,rapist:1,unpaid:1,wages:1,stalker:1,stalking:1,stalked:1,groomed:1,trafficked:1,trafficking:1,evicted:1,eviction:1,overdose:1,overdosed:1,narcan:1,suboxone:1,methadone:1,detox:1,sober:1,relapse:1,relapsed:1,transgender:1,trans:1,queer:1,lgbtq:1,asylum:1,deported:1,deportation:1,miscarriage:1,pregnant:1,contraception:1,condoms:1,plumber:1,haircut:1,barber:1,movies:1}; /* Dec 24 audit F-020: real words are never respelled */
  function fixWord(w){ if(!B||w.length<4||/\d/.test(w)||KEEP[w]) return w; if(B.tmap[w]) return B.tmap[w]; if(B.vset[w]) return w;
    var max=w.length>=6?2:1, best=w, bs=-1;
    for(var L=w.length-max;L<=w.length+max;L++){(B.byLen[L]||[]).forEach(function(v){ if(v[0]!==w[0]) return; var d=ed(w,v,max); if(d>max) return;
      var sc=(max+1-d)*100+(B.dom[v]?60:0)+Math.min(40,Math.log(1+(B.fq[v]||1))*8); if(sc>bs){bs=sc;best=v;} });}
    return best; }
  function fix(q){ /* Dec 24 audit F-001: never respell a search the danger check matches */ try{ if(window.BRHUrgent&&window.BRHUrgent.kind&&window.BRHUrgent.kind(q)) return norm(q); }catch(e){}
    var words=norm(q).split(' '), out=words.map(fixWord); return out.join(' '); }
  function orgHits(q){ var qt=norm(q).split(' ').filter(function(w){return w.length>1;}); if(!qt.length||!B||!B.orgs) return [];
    return B.orgs.filter(function(o){var ws=norm(o[1]+' '+o[2]).split(' '); return qt.every(function(w){return ws.some(function(x){return x.indexOf(w)===0;});});}); }
  function match(q){ // best situations for a query
    var qn=norm(q), qt=toks(q).map(stem); if(!qt.length) return []; var strong=qt.filter(function(w){return !WEAK[w];});
    return B.sits.map(function(s){ var best=0;
      s.phs.forEach(function(p){ if(p.p===qn){best=Math.max(best,10);return;} if(qn.length>5&&(p.p.indexOf(qn)>=0)){best=Math.max(best,6+qn.length/40);return;}
        var pt=p.t.map(stem), hw=qt.filter(function(w){return pt.indexOf(w)>=0;}), hit=hw.length; if(hit&&strong.length&&!hw.some(function(w){return !WEAK[w];})) hit=0; if(hit){var sc=hit/Math.max(qt.length,1)*4+hit/Math.max(pt.length,1)*2; if(sc>best)best=sc;} });
      if(best>0){var lt=s.lt.map(stem); best+=qt.filter(function(w){return lt.indexOf(w)>=0;}).length*1.5;}
      return [best,s]; }).filter(function(x){return x[0]>=2.2;}).sort(function(a,b){return b[0]-a[0];}).filter(function(x,i,arr){return x[0]>=arr[0][0]*0.62;}).map(function(x){return x[1];}); }
  function guideHits(q){ var qt=toks(q).map(stem); if(!qt.length||!B.gt.length) return [];
    var strong=qt.filter(function(w){return !WEAK[w];});
    return B.gt.map(function(g){var gt=g.tk.map(stem),hw=qt.filter(function(w){return gt.some(function(x){return x===w||(w.length>3&&x.indexOf(w)===0);});}); if(strong.length&&!hw.some(function(w){return !WEAK[w];})) return [0,g]; var n=qt.filter(function(w){return gt.some(function(x){return x===w||(w.length>3&&x.indexOf(w)===0);});}).length; return [n/qt.length,g];})
      .filter(function(x){return x[0]>=0.6;}).sort(function(a,b){return b[0]-a[0];}).slice(0,4).map(function(x){return x[1];}); }

  /* Dec 24 Sarge: trigger words for every shelf (data/trigger-words.json, tools/search/build_triggers.py) */
  var TW=null,twL=null; function loadTW(){ if(TW) return Promise.resolve(TW); if(twL) return twL;
    twL=fetch('/data/trigger-words.json?v=20261224a').then(function(r){return r.json();}).then(function(d){TW=(d.s||[]).map(function(x){var w=x[4].split(' '),pos={};w.forEach(function(y,i){if(!(y in pos))pos[y]=i;});return {u:x[0],l:x[1],c:x[2],n:x[3],pos:pos,w:w};});return TW;}).catch(function(){TW=[];return TW;}); return twL; }
  function shelfHits(q,k){ if(!TW||!TW.length) return []; var qt=toks(q).filter(function(w){return w.length>2;}); if(!qt.length) return [];
    return TW.map(function(s){ var sc=0,hit=0; qt.forEach(function(w){ var p=s.pos[w]; if(p===undefined&&w.length>4){ var st=w.replace(/(ings|ing|ies|es|s|ed)$/,''); for(var i=0;i<s.w.length&&i<60;i++){ if(s.w[i].indexOf(st)===0){p=i;break;} } }
        if(p!==undefined){hit++; sc+=3-Math.min(2,p/20);} });
      if(!hit) return [0,s]; sc=sc*(hit/qt.length)+Math.log(1+s.n)*0.15; return [sc,s]; })
      .filter(function(x){return x[0]>=2;}).sort(function(a,b){return b[0]-a[0];}).slice(0,k||3).map(function(x){return x[1];}); }
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function sitHref(s){ if(s.u) return s.u; return s.guides.length?'/situations/guide/'+s.guides[0][0]+'.html':'/search.html?q='+encodeURIComponent(s.q); }

  /* ---------- suggestions while typing ---------- */
  var css=document.createElement('style'); css.textContent=
   '.bb-sug{position:absolute;z-index:960;left:0;right:0;top:calc(100% + 6px);background:#0b1f6e;border:1px solid rgba(255,255,255,.25);border-radius:16px;box-shadow:0 18px 50px rgba(0,8,40,.55);padding:6px;max-height:70vh;overflow:auto;text-align:left}'+
   '.bb-sug a{display:block;padding:9px 12px;border-radius:10px;color:#fff;text-decoration:none;font:600 15px/1.3 "Schibsted Grotesk",system-ui,sans-serif}'+
   '.bb-sug a small{display:block;font-weight:500;font-size:12.5px;opacity:.8;margin-top:2px}.bb-sug a.on,.bb-sug a:hover{background:rgba(242,201,107,.22)}'+
   '.bb-sug .bb-h{padding:6px 12px 2px;color:#f2c96b;font:800 11.5px/1 "Schibsted Grotesk",system-ui;text-transform:uppercase;letter-spacing:.07em}'+
   '.bb-sug .bb-urg{background:rgba(163,18,58,.55)}'+
   '.bb-best{margin:6px 0 14px;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.1);border:1px solid rgba(242,201,107,.6);color:#fff}'+
   '.bb-best h2{margin:0 0 4px;font-size:19px;color:#fff}.bb-best p{margin:4px 0 8px;font-size:14px;opacity:.9}.bb-best .bb-row{display:flex;flex-wrap:wrap;gap:8px}'+
   '.bb-best .bb-row a{padding:8px 14px;border-radius:999px;background:rgba(242,201,107,.16);border:1px solid rgba(242,201,107,.6);color:#fff;text-decoration:none;font-weight:600;font-size:14px}'+
   '.bb-best .bb-row a.bb-first{background:linear-gradient(135deg,#f2c96b,#d9a43c);color:#1a1402;border:0}'+
   '.bb-best .bb-urgent{display:inline-block;margin:0 0 8px;padding:6px 12px;border-radius:12px;background:#8e1035;color:#fff;text-decoration:none;font-weight:700;font-size:14px}'+
   '.bb-fix{margin:4px 0 10px;color:#fff;font-size:15px}.bb-fix a{color:#f2c96b}';
  document.head.appendChild(css);
  function attach(inp){
    if(!inp||inp.__bb) return; inp.__bb=1;
    var host=inp.closest('form')||inp.parentNode; if(getComputedStyle(host).position==='static') host.style.position='relative';
    var box=document.createElement('div'); box.className='bb-sug'; box.hidden=true; box.setAttribute('role','listbox'); host.appendChild(box);
    var sel=-1,t;
    function render(){ var q=inp.value; if(norm(q).length<2||!B){box.hidden=true;return;}
      var fq=fix(q), ms=match(fq).slice(0,4), gs=guideHits(fq).filter(function(g){return !ms.some(function(s){return s.guides.some(function(x){return x[0]===g.s;});});}).slice(0,3), h='';
      var os=orgHits(q); if(!os.length) os=orgHits(fq); if(os.length){h+='<div class="bb-h">Organization</div>'+os.slice(0,3).map(function(o){return '<a href="'+o[0]+'">'+esc(o[1])+'<small>Everything they offer, in one place'+(o[2]?' · also called '+esc(o[2]):'')+'</small></a>';}).join('');}
      if(fq!==norm(q)) h+='<div class="bb-h">Did you mean</div><a href="/search.html?q='+encodeURIComponent(fq)+'">'+esc(fq)+'</a>';
      if(ms.length){h+='<div class="bb-h">Best matches</div>'+ms.map(function(s){return '<a class="'+(s.urgent?'bb-urg':'')+'" href="'+sitHref(s)+'">'+esc(s.label)+'<small>'+(s.guides.length?'Step-by-step guide: '+esc(s.guides[0][1]):'Places that help')+'</small></a>';}).join('');}
      if(gs.length){h+='<div class="bb-h">Guides</div>'+gs.map(function(g){return '<a href="/situations/guide/'+g.s+'.html">'+esc(g.t)+'</a>';}).join('');}
      var ph=(ms[0]&&ms[0].urgent)?[]:shelfHits(fq,3);/*Dec31: no shop shelves under an emergency*/ if(ph.length){h+='<div class="bb-h">Places for this</div>'+ph.map(function(x){return '<a href="'+x.u+'">'+esc(x.l)+'<small>'+esc(x.c)+' · '+x.n+' places</small></a>';}).join('');}
      h+='<div class="bb-h">Search</div><a href="/search.html?q='+encodeURIComponent(q)+'">Search all places for “'+esc(q)+'”</a>';
      box.innerHTML=h; box.hidden=false; sel=-1; }
    inp.addEventListener('input',function(){clearTimeout(t); t=setTimeout(function(){Promise.all([load(),loadTW()]).then(render);},90);});
    inp.addEventListener('focus',function(){load(); if(inp.value) load().then(render);});
    inp.addEventListener('keydown',function(e){ var a=box.querySelectorAll('a'); if(box.hidden||!a.length) return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault(); sel=(sel+(e.key==='ArrowDown'?1:-1)+a.length)%a.length; [].forEach.call(a,function(x,i){x.classList.toggle('on',i===sel);}); a[sel].scrollIntoView({block:'nearest'});}
      else if(e.key==='Enter'&&sel>=0){e.preventDefault(); (window.BRH_GO||function(u){location.href=u})(a[sel].href);}
      else if(e.key==='Escape'){box.hidden=true;} });
    document.addEventListener('click',function(e){if(!host.contains(e.target)) box.hidden=true;});
  }
  function scan(){ ['hq','home-q'].concat(/\/search(\.html)?$/.test(location.pathname)?['q']:[]).forEach(function(id){var el=document.getElementById(id); if(el&&el.type==='search') attach(el);}); }
  scan(); document.addEventListener('DOMContentLoaded',scan); setTimeout(scan,1500);

  /* ---------- search results page: typo fix + Best match card ---------- */
  var onSearch=/\/search(\.html)?$/.test(location.pathname);
  if(onSearch){
    var p=new URLSearchParams(location.search), q=p.get('q')||'', was=p.get('was');
    if(q) Promise.all([load(),loadTW()]).then(function(){ if(!B) return;
      var fq=fix(q);
      if(fq!==norm(q)&&!was&&!orgHits(q).length&&p.get('fix')!=='0'){ (window.BRH_GO||function(u){location.replace(u)})('/search.html?q='+encodeURIComponent(fq)+'&was='+encodeURIComponent(q),true); return; }
      var ms=match(q), out=document.getElementById('results'), anchor=out&&out.parentNode?out:null; if(!anchor) return;
      var wrap=document.createElement('div');
      if(was) wrap.innerHTML+='<p class="bb-fix">Showing results for <b>'+esc(q)+'</b>. <a href="/search.html?q='+encodeURIComponent(was)+'&fix=0">Search for “'+esc(was)+'” instead</a></p>';
      /* Dec 24 audit F-021: sexual assault words go straight to the sexual assault shelf */
      if(/\b(rape|raped|raping|rapist|sexual(ly)? assault(ed)?|sexually abused|molested)\b/i.test(q)) wrap.innerHTML+='<section class="bb-best" aria-label="Best match"><h2>Sexual assault support</h2><p>Free, confidential help after a sexual assault, any time it happened.</p><div class="bb-row"><a class="bb-first" href="/sub/safety-and-crisis-help--sexual-assault-support.html">Open sexual assault support ›</a></div></section>';
      var ph2=(ms[0]&&ms[0].urgent)?[]:shelfHits(q,4); if(ph2.length) wrap.innerHTML+='<section class="bb-best" aria-label="Places for this"><h2>Places for this</h2><div class="bb-row">'+ph2.map(function(x){return '<a class="bb-first" href="'+x.u+'">'+esc(x.l)+' ('+x.n+') ›</a>';}).join(' ')+'</div></section>';
      var os=orgHits(q); if(os.length) wrap.innerHTML+='<section class="bb-best" aria-label="Organization"><h2>'+esc(os[0][1])+'</h2><p>Every program they run, how to reach them, and where they are.</p><div class="bb-row"><a class="bb-first" href="'+os[0][0]+'">Open the '+esc(os[0][2]||os[0][1])+' page ›</a></div></section>';
      if(ms.length){ var s=ms[0];
        wrap.innerHTML+='<section class="bb-best" aria-label="Best match"><h2>'+esc(s.label)+'</h2>'+
          (s.urgent?'<a class="bb-urgent" href="/situations/#urgent-needs">Need help right now? Urgent needs: where to turn ›</a>':'')+
          (s.guides.length?'<p>Step-by-step: what to do first, who may qualify, what to bring, where to go.</p><div class="bb-row">'+s.guides.map(function(g,i){return '<a class="'+(i?'':'bb-first')+'" href="/situations/guide/'+g[0]+'.html">'+esc(g[1])+'</a>';}).join('')+'</div>'
                          :'<p>Places that help with this are below.</p>')+'</section>';
        if(ms[1]) wrap.innerHTML+='<p class="bb-fix">Also: '+ms.slice(1,3).map(function(x){return '<a href="'+sitHref(x)+'">'+esc(x.label)+'</a>';}).join(' · ')+'</p>'; }
      var qi=document.getElementById('q'), sb=qi&&(qi.closest('.searchbar')||qi.closest('form')||qi.parentNode); if(wrap.innerHTML){ if(sb&&sb.parentNode) sb.parentNode.insertBefore(wrap,sb.nextSibling); else anchor.parentNode.insertBefore(wrap,anchor); } if(qi&&wrap.innerHTML){ var q0=qi.value; qi.addEventListener('input',function(){ if(qi.value.trim()!==q0.trim()&&wrap.parentNode) wrap.parentNode.removeChild(wrap); }); }/*Dec31 Tally: old Best match never sits under new words*/
    });
  }
})();
