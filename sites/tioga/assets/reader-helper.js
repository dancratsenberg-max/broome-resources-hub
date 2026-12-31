(()=>{'use strict';
const bar=document.createElement('section');bar.className='rh-float-bar';bar.hidden=true;bar.setAttribute('aria-label','Reading helper');
const actions=document.createElement('div');actions.className='rh-actions';const result=document.createElement('div');result.className='rh-result';result.hidden=true;result.setAttribute('role','status');bar.append(actions,result);document.body.append(bar);
let text='',generation=0,spoken='',lang='en-US',pending=null;
function cancelPending(){if(pending){pending.abort();pending=null}}
function position(){if(bar.hidden)return;const r=bar.getBoundingClientRect();bar.style.left=Math.max(8,Math.min(innerWidth-bar.offsetWidth-8,r.left))+'px';bar.style.top=Math.max(8,Math.min(innerHeight-bar.offsetHeight-8,r.top))+'px'}
function close(){generation++;cancelPending();spoken='';text='';bar.hidden=true;result.hidden=true;window.speechSynthesis?.cancel()}
function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;actions.append(b);return b}
async function rewrite(mode){cancelPending();const id=++generation;const controller=new AbortController();pending=controller;spoken='';result.hidden=false;result.textContent='Working…';try{if(text.length>3000)throw new Error('Select no more than 3,000 characters.');const res=await fetch('/api/rewrite',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({text,mode,targetLang:'Spanish'})});const data=await res.json();if(id!==generation)return;if(!res.ok||typeof data.rewritten!=='string'||!data.rewritten.trim())throw new Error(data.error||'Helper service temporarily unavailable.');spoken=data.rewritten;lang=mode==='translate'?'es':'en-US';result.textContent=spoken;const note=document.createElement('small');note.textContent='AI-generated helper. Check the original information before acting.';result.append(document.createElement('br'),note);bar.style.top=Math.max(8,Math.min(innerHeight-bar.offsetHeight-8,bar.getBoundingClientRect().top))+'px';}catch(e){if(id===generation)result.textContent=e.message==='Failed to fetch'?'Helper service temporarily unavailable.':e.message||'Helper service temporarily unavailable.'}finally{if(pending===controller)pending=null;position()}}
button('Plain English',()=>rewrite('plain'));button('1-2-3 Steps',()=>rewrite('steps'));button('Español',()=>rewrite('translate'));button('Listen',()=>{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){result.hidden=false;result.textContent='Read aloud is unavailable in this browser.';return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(spoken||text);u.lang=spoken?lang:'en-US';u.rate=.95;speechSynthesis.speak(u)});const closeButton=button('Close',close);closeButton.setAttribute('aria-label','Close reading helper');
function selection(e){if(e?.target instanceof Element&&e.target.closest('.rh-float-bar,.hw-popover,input,textarea,[contenteditable],button'))return;if(document.activeElement?.matches('input,textarea,[contenteditable]'))return;const s=window.getSelection();if(!s?.rangeCount)return;const r=s.getRangeAt(0),v=s.toString().trim(),node=r.commonAncestorContainer,el=node.nodeType===1?node:node.parentElement;if(el?.closest('.rh-float-bar,.hw-popover,input,textarea,[contenteditable]'))return;if(v.length<15)return;if(v===text&&!bar.hidden)return;generation++;cancelPending();window.speechSynthesis?.cancel();text=v;spoken='';result.hidden=true;bar.hidden=false;const rect=r.getBoundingClientRect();bar.style.left=Math.max(8,Math.min(innerWidth-bar.offsetWidth-8,rect.left))+'px';bar.style.top=Math.max(8,Math.min(innerHeight-bar.offsetHeight-8,rect.bottom+8))+'px'}
window.addEventListener('resize',position);document.addEventListener('pointerup',selection);document.addEventListener('keyup',e=>{if(e.key==='Escape')close();else if(e.shiftKey)selection(e)});document.addEventListener('selectionchange',()=>{if(document.getSelection()?.toString().trim().length>=15)selection()});

/* Dec 31 Sarge: one obvious "Read this to me" button. Reads the whole page out loud (the phone's own voice, nothing sent anywhere),
   and opens the same helper so Plain English / 1-2-3 Steps / Espanol work on the page without highlighting. */
(function(){
 if(document.querySelector('.rh-page-btn'))return;
 const skip='nav,header,footer,script,style,noscript,button,select,input,textarea,form,.rh-float-bar,.rh-page-btn,#brh-quick-exit,.brh78-nav,[aria-hidden="true"],[hidden]';
 function pageText(){const root=document.querySelector('main,#main,[role=main]')||document.body;const c=root.cloneNode(true);c.querySelectorAll(skip).forEach(e=>e.remove());
  return (c.innerText||c.textContent||'').replace(/[ \t]+/g,' ').replace(/\n{2,}/g,'\n').trim()}
 let chunks=[],reading=false;
 function stop(){reading=false;chunks=[];try{speechSynthesis.cancel()}catch(e){};pb.textContent='\uD83D\uDD0A Read this to me';pb.setAttribute('aria-pressed','false')}
 function next(){if(!reading||!chunks.length){stop();return}const u=new SpeechSynthesisUtterance(chunks.shift());u.lang=document.documentElement.lang&&/^es/.test(document.documentElement.lang)?'es':'en-US';u.rate=.95;u.onend=next;u.onerror=stop;speechSynthesis.speak(u)}
 const pb=document.createElement('button');pb.type='button';pb.className='rh-page-btn';pb.textContent='\uD83D\uDD0A Read this to me';pb.setAttribute('aria-pressed','false');
 pb.setAttribute('aria-label','Read this to me');
 pb.style.cssText='position:fixed;left:12px;bottom:'+(innerWidth<=760?'calc(84px + env(safe-area-inset-bottom))':'12px')+';z-index:9997;background:#102746;color:#fff3dc;border:1.5px solid #f1d6a2;border-radius:999px;padding:9px 14px;font:600 15px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.35);cursor:pointer';
 pb.onclick=()=>{if(reading){stop();return}
  const t=pageText();if(!t)return;
  text=t.slice(0,3000);spoken='';result.hidden=true;bar.hidden=false;bar.style.left='8px';bar.style.top=Math.max(8,innerHeight-bar.offsetHeight-70)+'px';
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){result.hidden=false;result.textContent='Read aloud is unavailable in this browser. The buttons above can still put this page in plain words.';return}
  speechSynthesis.cancel();chunks=(t.match(/[^.!?\n]+[.!?]*\s*/g)||[t]).reduce((a,s)=>{if(a.length&&(a[a.length-1]+s).length<220)a[a.length-1]+=s;else a.push(s);return a},[]);
  reading=true;pb.textContent='\u23F9 Stop reading';pb.setAttribute('aria-pressed','true');next()};
 const go=()=>document.body.append(pb);if(document.body)go();else document.addEventListener('DOMContentLoaded',go);
 addEventListener('pagehide',stop);
 const _close=closeButton.onclick;closeButton.onclick=()=>{stop();_close()};
})();
})();
