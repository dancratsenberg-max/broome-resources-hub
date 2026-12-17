/* Find My Situation flow (Dan, Dec 17): urgent needs first as a red button that opens over the page,
   then fewer situation boxes, then the plan. The urgent section stays in the page for anyone without scripts. */
(function(){
  var sec=document.getElementById('urgent-needs'); if(!sec) return;
  var find=document.getElementById('find');
  // 1. red button near the top
  var bar=document.createElement('div'); bar.className='fms-urgent-bar';
  bar.innerHTML='<button type="button" class="fms-urgent-btn" aria-haspopup="dialog" aria-controls="urgent-needs">'+
    '<b>Urgent needs: where to turn</b><span>A bed tonight, heat, food, money, safety, medical</span></button>';
  var art=document.querySelector('.ray-art'), anchor=art||find; if(anchor) anchor.parentNode.insertBefore(bar,anchor);
  // 2. the urgent section becomes a panel over the page
  var scrim=document.createElement('div'); scrim.className='fms-scrim'; scrim.hidden=true;
  var dlg=document.createElement('div'); dlg.className='fms-dialog'; dlg.setAttribute('role','dialog'); dlg.setAttribute('aria-modal','true'); dlg.setAttribute('aria-labelledby','fs-h');
  var x=document.createElement('button'); x.type='button'; x.className='brhg-pill fms-x'; x.textContent='✕ Close'; x.setAttribute('aria-label','Close urgent needs');
  sec.parentNode.insertBefore(scrim,sec); dlg.appendChild(x); dlg.appendChild(sec); scrim.appendChild(dlg);
  var last=null;
  function open(){last=document.activeElement; scrim.hidden=false; document.body.classList.add('fms-lock'); x.focus();}
  function close(back){scrim.hidden=true; document.body.classList.remove('fms-lock');
    if(location.hash==='#urgent-needs') history.replaceState(null,'',location.pathname+location.search);
    if(back!==false && last && last.focus) last.focus();}
  bar.querySelector('button').addEventListener('click',open);
  x.addEventListener('click',function(){close()});
  scrim.addEventListener('click',function(e){if(e.target===scrim) close();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!scrim.hidden) close();});
  // "Matching situations" buttons filter the list: close the panel and show the list
  sec.addEventListener('click',function(e){var b=e.target.closest('button[data-tile]'); if(!b) return;
    setTimeout(function(){close(false); var l=document.getElementById('list'); if(l) l.scrollIntoView({block:'start'});},0);});
  // links to #urgent-needs (homepage tile, "Urgent needs" link in the page) open the panel
  document.addEventListener('click',function(e){var a=e.target.closest('a[href$="#urgent-needs"]'); if(!a||dlg.contains(a)) return;
    var u=new URL(a.href,location.href); if(u.pathname!==location.pathname) return; e.preventDefault(); open();});

  // Dan, Dec 17: clicking a situation box that has a guide opens the guide itself (the Wikipedia-style page).
  // "Add to my plan" still works; boxes without a guide still open their pop-up.
  document.addEventListener('click',function(e){
    var sum=e.target.closest('details.sit > summary'); if(!sum) return;
    if(e.target.closest('button, .pickb')) return;
    var g=sum.querySelector('a.sit-guide'); if(!g) return;
    if(e.target.closest('a.sit-guide')) return; // the link handles itself
    e.preventDefault(); location.href=g.href;
  },true);
  function hash(){ if(location.hash==='#urgent-needs') open(); }
  window.addEventListener('hashchange',hash); hash();
})();
