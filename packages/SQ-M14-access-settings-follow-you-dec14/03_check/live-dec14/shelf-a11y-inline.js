
(function(){var b=document.getElementById('speakBtn'),q=document.getElementById('hq');
if(b){var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SR){b.addEventListener('click',function(){var r=new SR();r.lang='en-US';var old=b.innerHTML;
b.innerHTML='&#127908; Listening…';
r.onresult=function(e){b.innerHTML=old;q.value=e.results[0][0].transcript;b.form.submit();};
r.onerror=function(){b.innerHTML=old;alert('Voice search did not work here — please type your search instead.');q.focus();};
r.onend=function(){b.innerHTML=old;};r.start();});}else{b.addEventListener('click',function(){alert('Voice search is not available in this browser — please type your search instead.');q.focus();});}}
var ap=document.getElementById('accessPanel'),ab=document.getElementById('accessBtn');
if(ab){ab.addEventListener('click',function(){ap.hidden=!ap.hidden;});}
var bt=document.getElementById('bigText'),st=document.getElementById('smallText'),hc=document.getElementById('hiContrast'),nv=document.getElementById('nightView'),cm=document.getElementById('calmMotion');
var a11y={};try{a11y=JSON.parse(localStorage.getItem('brh_a11y')||'{}');}catch(e){}
function applyA11y(){if(bt.checked)st.checked=false;if(st.checked)bt.checked=false;
document.body.style.fontSize=bt.checked?'125%':(st.checked?'87.5%':'');
var f=[];if(hc.checked)f.push('grayscale(1) contrast(1.15)');if(nv.checked)f.push('brightness(.72)');
document.body.style.filter=f.join(' ');
var m=document.getElementById('calmStyle');
if(cm.checked&&!m){m=document.createElement('style');m.id='calmStyle';m.textContent='*{animation:none!important;transition:none!important;scroll-behavior:auto!important}';document.head.appendChild(m);}
if(!cm.checked&&m)m.remove();
try{localStorage.setItem('brh_a11y',JSON.stringify({big:bt.checked,small:st.checked,plain:hc.checked,night:nv.checked,calm:cm.checked}));}catch(e){}}
if(bt){bt.checked=!!a11y.big;st.checked=!!a11y.small;hc.checked=!!a11y.plain;nv.checked=!!a11y.night;cm.checked=!!a11y.calm;
[bt,st,hc,nv,cm].forEach(function(el){el.addEventListener('change',applyA11y);});applyA11y();}})();

