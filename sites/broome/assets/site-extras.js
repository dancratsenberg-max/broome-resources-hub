/* site-extras.js (Otis, R26 B4): this county's Cloudflare Web Analytics beacon and the Turnstile widget on public forms.
   Tokens and the site key are public values from the desk's access sheet ("FOR BUILDERS: Cloudflare + GitHub access sheet, Dec 9").
   The Turnstile SECRET is never here: the server-side check stays switched off until the desk sets it as a Pages secret.
   Nothing in this file listens to or blocks a form's submit: forms send exactly as they did before. */
(function(){'use strict';
var TOKEN='d045610fa33d4e8ba2f202c2606f8003',SITEKEY='0x4AAAAAAGohVh45VS-52aou';
var live=/(^|\.)(resourcehubs\.org|pages\.dev)$/.test(location.hostname)||window.__BRH_EXTRAS_TEST===true;
if(!live)return;
// 1. analytics beacon (this county's token only)
if(TOKEN&&!window.__brhBeacon){window.__brhBeacon=1;var b=document.createElement('script');b.type='module';b.defer=true;b.src='https://static.cloudflareinsights.com/beacon.min.js';b.setAttribute('data-cf-beacon',JSON.stringify({token:TOKEN}));document.head.appendChild(b)}
// 2. Turnstile on the forms that send something to the Hub
var SEL='#hub-report,#tu,form#pj,#ev-share,#want-help form,form#want-help,[data-brh-turnstile-form]'+(location.pathname.indexOf('/alerts/')===0?',#f':'');
var loading=false,ready=false,queue=[];
function targets(){return Array.prototype.slice.call(document.querySelectorAll(SEL)).filter(function(f){return f.tagName==='FORM'&&!f.hasAttribute('data-brh-ts')&&!f.matches('[role="search"]')})}
function mount(form){form.setAttribute('data-brh-ts','1');var box=document.createElement('div');box.className='brh-ts';box.setAttribute('data-brh-turnstile','');
 var btn=form.querySelector('button[type="submit"],input[type="submit"],button:not([type])')||form.querySelector('button');
 if(btn&&btn.parentNode)btn.parentNode.insertBefore(box,btn);else form.appendChild(box);
 try{window.turnstile.render(box,{sitekey:SITEKEY,callback:function(t){var h=form.querySelector('input[name="cf-turnstile-response"]');if(!h){h=document.createElement('input');h.type='hidden';h.name='cf-turnstile-response';form.appendChild(h)}h.value=t},'error-callback':function(){},'expired-callback':function(){}})}catch(e){}}
function flush(){if(!ready)return;targets().forEach(mount)}
function load(){if(loading)return;loading=true;var s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.defer=true;s.onload=function(){ready=!!window.turnstile;flush()};s.onerror=function(){};document.head.appendChild(s)}
function scan(){if(targets().length){if(ready)flush();else load()}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
if(window.MutationObserver&&document.body!==undefined){var t=0;new MutationObserver(function(){if(t)return;t=setTimeout(function(){t=0;scan()},250)}).observe(document.documentElement,{childList:true,subtree:true})}
})();
