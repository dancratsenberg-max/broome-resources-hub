/* finder.js (Sarge, Dec 26; Deeds ruling B-23/B-33/B-34/B-35): one small finder over shelves that already exist.
   The page sets data-county and data-shelves ("Lane|Sub;Lane|Sub"). Listings come from the county feed; nothing is stored. */
(function(){
  var root=document.getElementById('finder');if(!root)return;
  var c=root.dataset.county, want=root.dataset.shelves.split(';').map(function(s){return s.toLowerCase();});
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(x){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x];});};
  var tel=function(s){var m=/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(String(s||''));return m?'+1'+m[1]+m[2]+m[3]:'';};
  fetch('/data/'+c+'/listings.json').then(function(r){return r.json();}).then(function(L){
    var hits=L.filter(function(x){return x.lane&&(want.indexOf((x.lane+'|'+x.sub).toLowerCase())>=0||want.indexOf((x.lane+'|*').toLowerCase())>=0)&&!x.pulled;});
    var towns=Array.from(new Set(hits.map(function(x){return x.town||'';}).filter(Boolean))).sort();
    var sel=document.getElementById('finder-town');
    sel.innerHTML='<option value="">Every town</option>'+towns.map(function(t){return '<option>'+esc(t)+'</option>';}).join('');
    var DN=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'],dsel=document.getElementById('finder-day'),tsel=document.getElementById('finder-time');
    function onDay(x,d){ if(x.schedule&&x.schedule.length) return x.schedule.some(function(s){return s.day===d;}); var h=String(x.hours||'').toLowerCase(); if(!h) return false; if(/daily|every day|7 days/.test(h)) return true; return h.indexOf(DN[d].slice(0,3))>=0; }
    function slotOf(x){ var s=x.schedule&&x.schedule[0]&&x.schedule[0].start; var hh=null; if(s) hh=+s.slice(0,2); else { var m=/(\d{1,2})(?::\d{2})?\s*([ap])\.?m/i.exec(String(x.hours||'')); if(m) hh=(+m[1]%12)+(/p/i.test(m[2])?12:0); } return hh==null?'':hh<12?'morning':hh<17?'afternoon':'evening'; }
    function draw(){
      var t=sel.value, q=(document.getElementById('finder-q').value||'').toLowerCase(), d=dsel?dsel.value:'', tm=tsel?tsel.value:'';
      var show=hits.filter(function(x){return(!t||x.town===t)&&(!q||JSON.stringify([x.name,x.what,x.address]).toLowerCase().indexOf(q)>=0)&&(d===''||onDay(x,+d))&&(!tm||slotOf(x)===tm);});
      document.getElementById('finder-n').textContent=show.length?'':'Nothing listed here yet.';
      document.getElementById('finder-list').innerHTML=show.map(function(x){var p=tel(x.phone);
        return '<li class="fcard"><h3><a href="/place/'+esc(x.id)+'">'+esc(x.name)+'</a></h3>'+
        (x.town?'<p class="ft">'+esc(x.town)+'</p>':'')+(x.what?'<p>'+esc(String(x.what).slice(0,240))+'</p>':'')+
        (x.hours?'<p><b>Hours:</b> '+esc(x.hours)+'</p>':'<p>Call ahead to confirm hours.</p>')+
        '<p class="fa">'+(p?'<a href="tel:'+p+'">Call '+esc(x.phone)+'</a> ':'')+(x.address&&/\d/.test(x.address)?'<a href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.address)+'" rel="noopener">Map</a>':'')+'</p></li>';}).join('');
    }
    sel.onchange=draw;if(dsel)dsel.onchange=draw;if(tsel)tsel.onchange=draw;document.getElementById('finder-q').oninput=draw;draw();
  }).catch(function(){document.getElementById('finder-n').textContent='The list did not load. Try again, or call 2-1-1.';});
})();
