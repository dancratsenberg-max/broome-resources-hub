/* Dec 28 Sarge (Tally My List audit item 3): a Quick Exit on pages that carry none of their own.
   Same-origin, no outside calls (works under the apps' own Content-Security-Policy). Leaves with location.replace,
   so the browser's Back button can't return here. Esc pressed twice quickly also leaves. */
(function(){
  'use strict';
  if (document.querySelector('#brh-quick-exit,[data-quick-exit],#qx,#qexit,.qxf,.brh-qx-lite')) return;
  var URL = 'https://weather.com/';
  function leave(e){ if(e) e.preventDefault(); try{ document.body.style.display='none'; document.title='Weather'; }catch(_){} location.replace(URL); }
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'brh-qx-lite'; b.setAttribute('data-quick-exit','');
  b.setAttribute('aria-label','Quick exit — leave this site immediately'); b.textContent = '✕ Quick Exit';
  b.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483647;background:#b00020;color:#fff;border:0;border-radius:999px;padding:8px 14px;font:700 15px/1.2 system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.35);cursor:pointer';
  b.addEventListener('click', leave, true);
  var last = 0;
  document.addEventListener('keydown', function(e){ if(e.key==='Escape'){ var n=Date.now(); if(n-last<700) leave(e); last=n; } });
  function put(){ (document.body||document.documentElement).appendChild(b); }
  if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
})();
