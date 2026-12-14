#!/usr/bin/env python3
"""make_r70.py <card-tools.js (SQ-M2 r65 version)> <out>
Call Prep never ends on "Helper service temporarily unavailable": if the writing helper fails or returns nothing, the card shows a
plain checklist built only from what is on that card (its call links and hour lines) plus neutral questions to ask and what to
write down. Questions are questions, never stated requirements. Idempotent."""
import sys
src, out = sys.argv[1], sys.argv[2]; s = open(src, encoding='utf-8').read()
if '/*r70*/' not in s:
    A0 = "function show(){cancelPending();serial++;drawer.hidden=false;drawer.replaceChildren();return serial}"
    assert s.count(A0) == 1, 'show anchor'
    FN = r"""/*r70*/function localPrep(){drawer.replaceChildren();const mk=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e};const ul=a=>{const u=mk('ul');a.forEach(x=>{const li=mk('li');if(typeof x==='string')li.textContent=x;else li.append(x);u.append(li)});return u};
const lc=(title+' '+text).toLowerCase();drawer.append(mk('b','Before you call '+title));
const seen=new Set(),calls=[];card.querySelectorAll('a[href^="tel:"]').forEach(a=>{const h=a.getAttribute('href');if(!h||seen.has(h)||a.closest('.card-tool-drawer'))return;seen.add(h);const b=document.createElement('a');b.href=h;b.textContent='Call '+(a.textContent||'').trim();calls.push(b)});
drawer.append(mk('p','Number on this card:'));drawer.append(calls.length?ul(calls.slice(0,3)):mk('p','No phone number is on this card. Use the website or visit link on the card.'));
const hrs=[];host.querySelectorAll('p,li').forEach(p=>{if(p.closest('.card-tool-drawer,.card-action-bar'))return;const t=(p.textContent||'').replace(/\s+/g,' ').trim();if(t&&t.length<220&&/\b(?:hours?|open|closed|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|weekdays?|24\/7)\b|\b\d{1,2}(?::\d{2})?\s?(?:am|pm|a\.m\.|p\.m\.)/i.test(t)&&hrs.indexOf(t)<0)hrs.push(t)});
if(hrs.length){drawer.append(mk('p','Hours as listed on this card (check before you go):'));drawer.append(ul(hrs.slice(0,3)))}
drawer.append(mk('p','You can start with: "Hi, I found you on the Resource Hub. I am calling about help with ____."'));
const q=['Am I calling the right place for this, or who should I call instead?','Are you open today? What are the hours for this service?','Do I need an appointment, or can I walk in?','What should I bring?','Is there any cost?'];
if(/pantr|food|meal|grocer/.test(lc))q.splice(1,1,'When is food pickup? Is that different from your office hours?');
if(/\bdss\b|social services|medicaid|snap|heap|benefit|temporary assistance/.test(lc))q.splice(1,0,'Which line or program handles this? Is it different from the main number?');
if(/clinic|health|medical|dental|doctor|primary care/.test(lc))q.splice(1,0,'Are you taking new patients? Do you have a sliding fee scale?');
drawer.append(mk('p','Questions you could ask:'));drawer.append(ul(q));
drawer.append(mk('p','Write down:'));drawer.append(ul(['Who you spoke with, and the date and time','What they told you to bring or do','Your next step and when']));
drawer.append(mk('small','Made from this card only. Hours and rules can change, so ask the provider.'))}
"""
    s = s.replace(A0, A0 + FN, 1)
    A1 = "drawer.textContent=data.rewritten||data.error||'Helper service temporarily unavailable.';if(res.ok&&data.rewritten){"
    assert s.count(A1) == 1, 'success anchor'
    s = s.replace(A1, "if(!(res.ok&&data&&data.rewritten)){localPrep();return}drawer.textContent=data.rewritten;if(res.ok&&data.rewritten){", 1)
    A2 = "catch{if(id===serial&&!controller.signal.aborted)drawer.textContent='Helper service temporarily unavailable.'}"
    assert s.count(A2) == 1, 'catch anchor'
    s = s.replace(A2, "catch{if(id===serial&&!controller.signal.aborted)localPrep()}", 1)
    A3 = "const data=await res.json();"
    assert s.count(A3) == 1, 'json anchor'
    s = s.replace(A3, "const data=await res.json().catch(()=>null);", 1)
open(out, 'w', encoding='utf-8').write(s)
