/* ask-in-search.js (Dan Dec 8: "get that into all the search bars ... not separate from it, ... somebody can click on it at the end").
   Puts a small "✨ Ask" button INSIDE every Hub search box, at its right end. Tapping it takes what was typed to the
   Ask page, which answers it and offers "Sort my sentence" (Vinny's sentence reader). Search and Enter work as before.
   Built from Vinny's Dec 8 ask-in-search.js (same file name, so his patch script installs this one unchanged).
   Typed words travel in this tab's sessionStorage, never in the web address. Changes no search, saving or crisis code. */
(function(){'use strict';
var BARS='form.sh-search,form.sline,form.sbox,.srch[role="search"],form[role="search"],.searchbar';
var INPUTS='input[type="search"][name="q"],input[type="search"]#q,input[type="search"]#hq,input[type="search"]#home-q';
var KEY='vask-words';
var CSS='.vask-wrap{position:relative;display:block;flex:1 1 auto;min-width:0;max-width:100%}'
+'.vask-wrap>input{width:100%!important;box-sizing:border-box!important;padding-right:84px!important;margin:0!important}'
+'.vask{position:absolute;right:5px;top:50%;transform:translateY(-50%);min-height:36px;min-width:44px;margin:0;padding:4px 12px;border:0;border-radius:9999px;background:#f1d6a2;color:#102746;font:700 15px/1 system-ui,sans-serif;white-space:nowrap;cursor:pointer;box-shadow:none;z-index:1}'
+'.vask:hover{background:#ffe6b8}.vask:focus-visible{outline:3px solid #fff;outline-offset:2px}'
+'html.a-plain .vask{background:#fff!important;color:#000!important;border:2px solid #000!important}'
+'@media print{.vask{display:none}}';
function onAsk(){return /^\/ask(\/|\/index\.html)?$/.test(location.pathname)}
function go(input){
 try{var v=input.value.trim();if(v)sessionStorage.setItem(KEY,v.slice(0,300))}catch(_){}
 location.href='/ask/';
}
function arrive(){
 var v='';try{v=sessionStorage.getItem(KEY)||'';sessionStorage.removeItem(KEY)}catch(_){}
 var q=document.getElementById('q'),ask=document.getElementById('ask');
 if(v&&q&&ask){q.value=v;q.dispatchEvent(new Event('input',{bubbles:true}));ask.click()}
}
function add(input){
 if(input.closest('.vask-wrap')||input.hasAttribute('data-no-ask'))return false;
 if(input.offsetParent===null&&!input.closest(BARS))return false;
 var wrap=document.createElement('span');wrap.className='vask-wrap';
 input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
 var b=document.createElement('button');b.type='button';b.className='vask';
 b.textContent='✨ Ask';b.title='Ask in your own words';
 b.setAttribute('aria-label','Ask in your own words: the Hub reads what you typed');
 b.addEventListener('click',function(e){e.preventDefault();go(input)});
 wrap.appendChild(b);
 return true;
}
/* the older separate Ask buttons go away on pages that now have the one inside the box */
function tidy(){
 if(!document.querySelector('.vask'))return;
 document.querySelectorAll('a,button').forEach(function(a){
  if(a.classList.contains('vask'))return;
  var h=a.getAttribute('href')||'',t=a.textContent.replace(/\s+/g,' ').trim();
  var askLink=/(^|\/)ask\/(index\.html)?(\?.*)?$/.test(h)||a.id==='home-ask';
  if(askLink&&/^✨? ?Ask (in your own words|the Hub)$/.test(t))a.style.setProperty('display','none','important');
 });
}
function run(){
 var n=0;document.querySelectorAll(INPUTS).forEach(function(i){if(add(i))n++});
 if(n&&!document.getElementById('vask-css')){var s=document.createElement('style');s.id='vask-css';s.textContent=CSS;document.head.appendChild(s)}
 tidy();
}
function start(){
 if(onAsk()){arrive();return}
 run();
 var t=null,mo=new MutationObserver(function(){clearTimeout(t);t=setTimeout(run,150)});
 mo.observe(document.body,{childList:true,subtree:true});
 setTimeout(function(){mo.disconnect()},8000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
