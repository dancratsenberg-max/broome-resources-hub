#!/usr/bin/env python3
"""make_r81.py <live weather.html> <live homepage index.html> <out weather.html>
Full Weather page follows the resident's town (Maxine MX-034, MX-037, MX-179, MX-195).
- Town picker on the page, built from the SAME town list the homepage uses (copied from the homepage markup, no new coordinates).
- Starts on the town saved by the homepage picker (localStorage 'brh_home_town'); changing it here saves it back, so both agree.
- Forecast, National Weather Service alerts and radar all use the chosen town's point.
- Says which town and when it was checked; says plainly when there are no alerts, and when alerts did not load.
- Fallback link is the NWS point forecast for that town (the old link sent Jefferson to the Binghamton office; Watertown is NWS Buffalo).
Idempotent. Quick Exit, crisis wording and everything else untouched."""
import re, sys
wx_in, home_in, out = sys.argv[1:4]
s = open(wx_in, encoding='utf-8').read(); h = open(home_in, encoding='utf-8').read()
if 'id="wx-town"' not in s:
    m = re.search(r'<select[^>]*id="home-town-select"[^>]*>(.*?)</select>', h, re.S); assert m, 'homepage town list'
    opts = m.group(1).strip()
    assert opts.count('<option') >= 5 and 'data-lat' in opts
    A = re.search(r'(<p class="muted">[^<]*Free, no account\.</p>)', s); assert A, 'subtitle anchor'
    pick = ('<p class="wx-pick" style="margin:10px 0"><label for="wx-town" style="font-weight:700;margin-right:6px">Town</label>'
            '<select id="wx-town" class="brhg-pill" style="font-size:16px;padding:6px 10px">' + opts + '</select> '
            '<span id="wx-for" class="muted" aria-live="polite" style="margin-left:6px"></span></p>')
    s = s.replace(A.group(1), A.group(1) + '\n' + pick, 1)
    i = s.index('<script>\nvar WMO'); j = s.index('</script>', i)
    js = s[i+len('<script>'):j]
    lat, lon = re.search(r'latitude=([\d.-]+)&longitude=([\d.-]+)', js).groups()
    assert js.count(lat) == 2 and js.count(lon) == 2, 'fixed point used twice'
    js = js.replace('latitude=%s&longitude=%s' % (lat, lon), "latitude='+LAT+'&longitude='+LON+'", 1)
    js = js.replace("alerts/active?point=%s,%s'" % (lat, lon), "alerts/active?point='+LAT+','+LON", 1)
    js = js.replace('<a style="color:#f1d6a2" href="https://www.weather.gov/bgm/">weather.gov/bgm</a>',
                    '<a style="color:#f1d6a2" href="\'+NWS()+\'">the National Weather Service forecast for \'+esc(WXN)+\'</a>', 1)
    old_alert = re.search(r"fetch\('https://api\.weather\.gov/alerts/active\?point='\+LAT\+','\+LON\)\.then\(function\(r\)\{return r\.json\(\)\}\)\.then\(function\(d\)\{\n if\(d\.features&&d\.features\.length\)\{document\.getElementById\('alerts'\)\.innerHTML=d\.features\.map\(function\(x\)\{var p=x\.properties;return '<div class=\"alert\"><strong>'\+p\.event\+'</strong> — '\+\(p\.headline\|\|''\)\+'<br><span style=\"font-size:14px\">Until '\+\(p\.ends\?new Date\(p\.ends\)\.toLocaleString\(\):'further notice'\)\+'</span></div>'\}\)\.join\(''\)\}\n\}\)\.catch\(function\(\)\{\}\);", js)
    assert old_alert, 'alert block'
    new_alert = ("fetch('https://api.weather.gov/alerts/active?point='+LAT+','+LON).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){var A=document.getElementById('alerts');\n"
                 " if(d.features&&d.features.length){A.innerHTML=d.features.map(function(x){var p=x.properties;return '<div class=\"alert\"><strong>'+esc(p.event)+'</strong> — '+esc(p.headline||'')+'<br><span style=\"font-size:14px\">Until '+(p.ends?new Date(p.ends).toLocaleString():'further notice')+'</span></div>'}).join('')}\n"
                 " else A.innerHTML='<p class=\"muted\">No active National Weather Service alerts for '+esc(WXN)+' as of '+CHK+'.</p>';\n"
                 "}).catch(function(){document.getElementById('alerts').innerHTML='<p class=\"muted\">Weather alerts did not load. Before you travel, check <a style=\"color:#f1d6a2\" href=\"'+NWS()+'\">the National Weather Service forecast for '+esc(WXN)+'</a>.</p>'});")
    js = js.replace(old_alert.group(0), new_alert, 1)
    fs = js.index("fetch('https://api.open-meteo.com")
    head, body = js[:fs], js[fs:]
    assert body.count(".then(function(d){\n var c=d.current;") == 1 and body.count(".then(function(d){var A=") == 1
    body = body.replace(".then(function(d){\n var c=d.current;", ".then(function(d){if(G!==GEN)return;\n var c=d.current;", 1)
    body = body.replace(".then(function(d){var A=", ".then(function(d){if(G!==GEN)return;var A=", 1)
    js = (head + "/*r81*/var WXS=document.getElementById('wx-town'),LAT,LON,WXN,CHK,GEN=0;\n"
          "function esc(t){return String(t==null?'':t).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]})}\n"
          "function NWS(){return 'https://forecast.weather.gov/MapClick.php?lat='+LAT+'&lon='+LON}\n"
          "try{var sv=localStorage.getItem('brh_home_town');if(sv)for(var k=0;k<WXS.options.length;k++)if(WXS.options[k].text===sv){WXS.selectedIndex=k;break}}catch(_){}\n"
          "function wxLoad(){var G=++GEN,o=WXS.options[WXS.selectedIndex]||WXS.options[0];LAT=o.getAttribute('data-lat');LON=o.getAttribute('data-lon');WXN=o.getAttribute('data-name')||o.text;\n"
          " CHK=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});\n"
          " document.getElementById('wx-for').textContent='Showing '+WXN+' · checked '+CHK;\n"
          " document.getElementById('alerts').innerHTML='';document.getElementById('now').innerHTML='<p class=\"muted\">Loading the weather…</p>';\n"
          " var rf=document.querySelector('iframe[src*=\"rainviewer\"]');if(rf)rf.src=rf.src.replace(/loc=[\\d.,-]+?,(\\d+)&/,'loc='+LAT+','+LON+',$1&');\n"
          + body.rstrip() + "\n}\n"
          "WXS.addEventListener('change',function(){try{localStorage.setItem('brh_home_town',WXS.options[WXS.selectedIndex].text)}catch(_){}wxLoad()});\nwxLoad();\n")
    s = s[:i+len('<script>')] + js + s[j:]
open(out, 'w', encoding='utf-8').write(s)
