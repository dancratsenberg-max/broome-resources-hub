/* seasonal.js (Otis, R26 B3): a small date-driven strip on the homepage.
   Winter set shows Nov 1 to Mar 31, summer set Jun 1 to Aug 31, nothing otherwise. Summer copy is an empty slot until it is checked in May.
   No crisis numbers here. Nothing is stored or sent. Dates and rules were checked Dec 10, 2026; re-check the dates each season. */
(function(){'use strict';
var box=document.getElementById('brh-season');if(!box)return;
var county=box.getAttribute('data-county')||'broome';
var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
var now=new Date();try{var o=new URLSearchParams(location.search).get('seasondate');if(o&&/^\d{4}-\d{2}-\d{2}$/.test(o))now=new Date(o+'T12:00:00')}catch(e){}
var m=now.getMonth();
// keep the older "This <month>" label on the season line honest
try{var b=document.querySelector('nav.season > b');if(b)b.textContent='This '+MONTHS[m]}catch(e){}
var winter=(m>=10||m<=2),summer=(m>=5&&m<=7);
function ext(href,label){return '<a href="'+href+'" target="_blank" rel="noopener">'+label+' <span class="brh-ss-ext">(opens another website)</span></a>'}
var HEAP={
 broome:{links:[ext('https://broomecountyny.gov/dss/assistance/heap','Broome County HEAP page'),ext('https://mybenefits.ny.gov','mybenefits.ny.gov')],
  extra:' People 60 and over can apply at the Office for Aging. Heating repair and clean-and-tune benefits are open to eligible homeowners of any age this year.'},
 tioga:{links:[ext('https://www.tiogacountyny.gov/departments/social-services/','Tioga County Department of Social Services'),ext('https://mybenefits.ny.gov','mybenefits.ny.gov')],extra:''},
 jefferson:{links:['<a href="/sub/government-and-public-services--county-offices.html#r-JE-2500">Jefferson County Social Services (on this site)</a>',ext('https://mybenefits.ny.gov','mybenefits.ny.gov')],extra:''}
}[county]||{links:[ext('https://mybenefits.ny.gov','mybenefits.ny.gov')],extra:''};
function emergency(){var d=new Date(2027,0,4);var t=new Date(now.getFullYear(),now.getMonth(),now.getDate());return t>=d?'opened':'opens'}
var WINTER='<h2>Winter help</h2><div class="brh-ss-cards">'+
 '<div class="brh-ss-card"><h3>Heating help (HEAP)</h3><p>The 2026-2027 Regular HEAP benefit opened Nov 2, 2026, and the Emergency HEAP benefit '+emergency()+' Jan 4, 2027. Apply online at mybenefits.ny.gov or through the county DSS HEAP office.'+HEAP.extra+'</p><p>'+HEAP.links.join(' · ')+'</p></div>'+
 '<div class="brh-ss-card"><h3>Warming up: Code Blue</h3><p>New York\'s Code Blue rule (18 NYCRR 304.1) applies when the forecast is below 32°F, wind chill included, for at least two hours in a row. While it is in effect, shelters must take people in.</p><p><a href="/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html">Shelter tonight and warming centers</a> · <a href="/topics/holiday-and-seasonal-help.html">Staying warm and seasonal help</a></p></div></div>';
var SUMMER=null; // empty slot: cooling assistance and summer meals, copy to be checked in May
var html=winter?WINTER:(summer&&SUMMER?SUMMER:'');
if(!html){box.hidden=true;return}
if(!document.getElementById('brh-ss-style')){var st=document.createElement('style');st.id='brh-ss-style';st.textContent='#brh-season{margin:14px 0;padding:14px 16px;border-radius:20px;background:var(--brhg-sheen),var(--brhg-glass-panel);-webkit-backdrop-filter:var(--brhg-blur);backdrop-filter:var(--brhg-blur);color:var(--brhg-cream)}#brh-season h2{margin:0 0 8px;font-size:1.15rem;color:var(--brhg-cream)}#brh-season h3{margin:0 0 4px;font-size:1rem;color:var(--brhg-gold)}.brh-ss-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}.brh-ss-card{padding:12px 14px;border-radius:16px;background:var(--brhg-sheen),var(--brhg-glass-deep);border:var(--brhg-border);box-shadow:var(--brhg-lift),var(--brhg-rim);color:var(--brhg-cream)}.brh-ss-card p{margin:.3em 0}.brh-ss-card a{color:var(--brhg-gold);text-decoration:underline}.brh-ss-ext{font-size:.85em;opacity:.85}#brh-season nav.season{margin:12px 0 0;padding:0;background:transparent;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0}#brh-season.brh-ss-haspic{display:grid;grid-template-columns:minmax(0,240px) minmax(0,1fr);gap:16px;align-items:stretch}.brh-ss-pic{width:100%;height:100%;min-height:170px;object-fit:cover;border-radius:12px}@media(max-width:640px){#brh-season.brh-ss-haspic{grid-template-columns:minmax(0,1fr)}.brh-ss-pic{height:170px}}';document.head.appendChild(st)}
box.innerHTML='<img class="brh-ss-pic" src="/images/winter-frost-bench-v1.jpg" alt="Frost on a park bench and ivy" loading="lazy" width="512" height="341"><div>'+html+'</div>';box.classList.add('brh-ss-haspic');box.hidden=false;
/* Dan Dec 13: seasonal pill row duplicated cards above — move it into Winter help, no separate oval row. */
try{var nav=document.querySelector('nav.season');var host=box.querySelector('div');if(nav&&host&&winter){nav.classList.remove('brhg-glass');host.appendChild(nav)}}catch(e){}
})();
