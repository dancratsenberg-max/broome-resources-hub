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
    function draw(){
      var t=sel.value, q=(document.getElementById('finder-q').value||'').toLowerCase();
      var show=hits.filter(function(x){return(!t||x.town===t)&&(!q||JSON.stringify([x.name,x.what,x.address]).toLowerCase().indexOf(q)>=0);});
      document.getElementById('finder-n').textContent=show.length?'':'Nothing listed here yet.';
      document.getElementById('finder-list').innerHTML=show.map(function(x){var p=tel(x.phone);
        return '<li class="fcard"><h3><a href="/place/'+esc(x.id)+'">'+esc(x.name)+'</a></h3>'+
        (x.town?'<p class="ft">'+esc(x.town)+'</p>':'')+(x.what?'<p>'+esc(String(x.what).slice(0,240))+'</p>':'')+
        (x.hours?'<p><b>Hours:</b> '+esc(x.hours)+'</p>':'<p>Call ahead to confirm hours.</p>')+
        '<p class="fa">'+(p?'<a href="tel:'+p+'">Call '+esc(x.phone)+'</a> ':'')+(x.address&&/\d/.test(x.address)?'<a href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(x.address)+'" rel="noopener">Map</a>':'')+'</p></li>';}).join('');
    }
    sel.onchange=draw;document.getElementById('finder-q').oninput=draw;draw();
  }).catch(function(){document.getElementById('finder-n').textContent='The list did not load. Try again, or call 2-1-1.';});
})();
