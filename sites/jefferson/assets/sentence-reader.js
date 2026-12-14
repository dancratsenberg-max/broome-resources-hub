/* sentence-reader.js: on the Ask page, offers to split a long sentence into separate needs.
   Words are sent only when the person taps the button. Crisis and safety sentences are never offered or sent. */
(function(){'use strict';
var q=document.getElementById('q'),out=document.getElementById('out');
if(!q||!out)return;
/* Copy of the Ask page's own crisis and safety screens (they are private to that page's script). */
var CRISIS=[/suicid/,/kill(ing)? (myself|me\b)/,/(don'?t|do not|dont) want to (be alive|live|be here|wake up)/,/end (it all|my life|things)/,/want(ed)? to die/,/better off dead/,/no reason to live/,/hurt(ing)? myself/,/self[- ]?harm/,/cut(ting)? myself/,/overdos/,/quiero morir/,/matarme/,/no quiero vivir/,/hacerme da[nñ]o/,/quitarme la vida/];
var SAFETY=[/(hits|hit|beats|beat|chok\w*|slaps?) me/,/(afraid|scared) (of|for) (my|him|her|them)/,/abus/,/not safe (at home|with|here)/,/stalk/,/rap(e|ed)\b/,/sexual(ly)? assault/,/violencia/,/me (pega|golpea)/,/no estoy (a )?salvo/];
function norm(s){return ' '+s.toLowerCase().replace(/[\u2018\u2019']/g,"'").replace(/[^\p{L}\p{N}' ]+/gu,' ').replace(/\s+/g,' ').trim()+' '}
var topics=null,box,btn,list,seq=0;
function urgent(){try{var t=norm(q.value);return CRISIS.concat(SAFETY).some(function(r){return r.test(t)})}catch(_){return true}}
function el(tag,text,parent){var e=document.createElement(tag);if(text)e.textContent=text;if(parent)parent.appendChild(e);return e}
function name(slug){return slug.replace(/-/g,' ').replace(/^./,function(c){return c.toUpperCase()})}
function reset(){seq++;list.textContent='';btn.disabled=false;box.hidden=urgent()||q.value.trim().split(/\s+/).length<3}
function build(){
  box=el('div');box.id='sentence-reader';box.className='brhg-glass card';box.style.cssText='margin:16px auto;max-width:1240px;padding:16px';
  el('h2','Need more than one thing?',box);
  btn=el('button','✨ Sort my sentence',box);btn.type='button';btn.className='brhg-pill brhg-pill--gold';btn.style.color='#102746';
  el('p','Tapping this sends your words to the Hub’s AI helper. The Hub does not save them. Leave out names and addresses.',box);
  list=el('div','',box);list.setAttribute('aria-live','polite');
  out.parentNode.insertBefore(box,out);
  btn.addEventListener('click',send);q.addEventListener('input',reset);
  new MutationObserver(function(){box.hidden=urgent()||q.value.trim().split(/\s+/).length<3}).observe(out,{childList:true});
  reset();
}
function send(){
  if(urgent()){reset();return}
  var my=++seq;btn.disabled=true;list.textContent='Sorting…';
  fetch('/api/sentence',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:q.value.trim(),cats:Object.keys(topics)})})
  .then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(a){
    if(my!==seq)return;btn.disabled=false;list.textContent='';
    if(a.urgent){var p=el('p','Please call 911 if you are in danger now, or open crisis help on the homepage.',list);p.style.fontWeight='700';return}
    if(!a.asks||!a.asks.length){el('p','The helper could not sort that. Try the results below, or call 211.',list);return}
    var ol=el('ol','',list);
    a.asks.forEach(function(x){
      var li=el('li','',ol);el('strong',x.label,li);el('br','',li);
      if(x.cat&&topics[x.cat]){el('a','Open '+name(x.cat),li).href=topics[x.cat]}
      if(x.cat&&x.term)el('span',' · ',li);
      if(x.term){el('a','Search for “'+x.term+'”',li).href='/search.html?q='+encodeURIComponent(x.term)}
    });
  }).catch(function(){if(my!==seq)return;btn.disabled=false;list.textContent='The helper is not answering right now. The results below still work.'});
}
Promise.all([fetch('/api/sentence').then(function(r){return r.ok?r.json():null}),fetch('/assets/sentence-topics.json').then(function(r){return r.ok?r.json():null})])
.then(function(x){if(x[0]&&x[0].on&&x[1]&&Object.keys(x[1]).length){topics=x[1];build()}}).catch(function(){});
})();
