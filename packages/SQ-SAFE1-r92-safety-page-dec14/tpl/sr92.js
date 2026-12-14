/*r92 Dan Dec 14 2026: Safety & Crisis Help. Urgent-first order, a call line on every card face, duplicates folded together
  (the other records stay listed inside the card), routed boxes in place of empty topics, Poison Control on its shelf.
  Every number here comes from the county's own records or a provider's own site (see SR92CFG.src); nothing is made up. */
window.SR92=(function(){
 var C=window.SR92CFG||{};
 var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
 var TOLL={'800':1,'833':1,'844':1,'855':1,'866':1,'877':1,'888':1};
 function nums(p){var s=String(p||''),out=[],seen={},re=/(?:\+?1[\s.\-]*)?\(?([2-9]\d{2})\)?[\s.\-]*(\d{3})[\s.\-]*(\d{4})(?!\d)/g,m;
  while((m=re.exec(s))){var d=m[1]+m[2]+m[3];if(seen[d])continue;seen[d]=1;
   var rest=s.slice(re.lastIndex),after=rest.match(/^\s*\(([^)]{1,48})\)/)||rest.match(/^\s*((?:opt(?:ion)?\.?\s*\d|ext\.?\s*\d+|press\s*\d|TTY|TDD)[^;|\n,()]{0,14})(?=$|[;|\n,(])/i);
   var cut=Math.max(s.lastIndexOf(';',m.index),s.lastIndexOf('|',m.index),s.lastIndexOf('\n',m.index))+1;
   var before=s.slice(cut,m.index).replace(/[\s:\-\u2013\u2014,*]+$/,'').trim();
   out.push({tel:'+1'+d,show:(TOLL[m[1]]?'1-':'')+m[1]+'-'+m[2]+'-'+m[3],lab:after?after[1].trim():(before&&before.length<=28?before:'')})}
  return out}
 var NO={},RANK={};
 var URG=/24\s*\/\s*7|24[\s\-]*hours?|around the clock|hot\s*line|\bcrisis\b|lifeline/i;
 var ROUTINE=/\b(trainings?|courses?|class(es)?|donations?|smoke alarms?|speakers? bureau|community education|search (and|&) rescue|impact panel|volunteer fire|fire department|cpr|first aid)\b/i;
 var LIMITED=/fort drum|\bsharp\b|\bdod\b|department of defense|military|campus|binghamton university|\bvarcc\b/i;
 function tier(it){var ph=nums(it.p).length>0;if(ROUTINE.test(it.n||''))return 3;if(ph&&URG.test([it.n,it.p,it.d,it.a,it.t].join(' ')))return 0;return ph?1:2}
 function local(it){if(LIMITED.test(it.n||''))return 2;var n=nums(it.p);return n.length&&(C.local||[]).indexOf(n[0].tel.slice(2,5))>=0?0:1}
 function rank(a,b){return tier(a)-tier(b)||local(a)-local(b)||((RANK[a.sh]==null?99:RANK[a.sh])-(RANK[b.sh]==null?99:RANK[b.sh]))||String(a.n||'').localeCompare(String(b.n||''))}
 function prep(SH){
  var hide={};(C.hide||[]).forEach(function(x){hide[x.id||x]=1});
  SH.forEach(function(s){s.items=s.items.filter(function(it){return !hide[it.id]})});
  var F=C.fix||{};
  SH.forEach(function(s){s.items.forEach(function(it){var f=F[it.id];if(!f)return;
   if(f.p!=null){if(it.p&&it.p!==f.p&&(String(it.p).length>45||!nums(it.p).length))it._pnote=it.p;it.p=f.p}
   if(f.a!=null)it.a=f.a;if(f.d!=null)it.d=f.d;if(f.n!=null)it.n=f.n;if(f.w!=null)it.w=f.w;if(f.note)it._note=f.note})});
  (C.add||[]).forEach(function(x){var s=SH.find(function(z){return z.slug===x.shelf});if(!s)return;var had=null;
   SH.forEach(function(z){z.items=z.items.filter(function(it){if(it.id===x.item.id){had=it;return false}return true})});
   var it=Object.assign({t:''},had||{sch:[]},x.item);if(x.pin)it._pin=1;it.sh=s.no;it.shn=s.label;if(x.note)it._note=x.note;if(x.pin)s.items.unshift(it);else s.items.push(it)});
  (C.merge||[]).forEach(function(g){var keep=null;SH.forEach(function(s){s.items.forEach(function(it){if(it.id===g.keep)keep=it})});if(!keep)return;
   SH.forEach(function(s){s.items=s.items.filter(function(it){if(it===keep||g.also.indexOf(it.id)<0)return true;
    (keep._also=keep._also||[]).push({id:it.id,n:it.n,p:it.p,a:it.a,shn:it.shn});return false})})});
  (C.xplace||[]).forEach(function(x){var s=SH.find(function(z){return z.slug===x.shelf});if(!s)return;
   x.ids.forEach(function(id){var it=null;SH.forEach(function(z){z.items.forEach(function(i){if(i.id===id)it=i})});
    if(!it||s.items.indexOf(it)>=0)return;s.items.push(it);(it._xsh=it._xsh||[]).push(s.no)})});
  var cnt={},once=[];SH.forEach(function(s){s.items.forEach(function(it){if(once.indexOf(it)>=0)return;once.push(it);var k=String(it.n||'').toLowerCase().trim();cnt[k]=(cnt[k]||0)+1})});
  once.forEach(function(it){var k=String(it.n||'').toLowerCase().trim();
   if(cnt[k]>1&&it.s&&String(it.s).length<=70&&String(it.n).indexOf(it.s)<0)it.n=it.n+' \u2014 '+it.s});
  for(var i=SH.length-1;i>=0;i--)if(SH[i].slug==='unsorted'&&!SH[i].items.length)SH.splice(i,1);
  var ord=C.order||[];var r=function(s){if(s.slug==='unsorted')return 999;var i=ord.indexOf(s.slug);return i<0?500:i};
  SH.sort(function(a,b){return r(a)-r(b)});
  SH.forEach(function(s,i){RANK[s.no]=i;NO[s.no]=s.slug;s.items.sort(function(a,b){return (b._pin?1:0)-(a._pin?1:0)||rank(a,b)})});
  return SH}
 function sms(t){return (C.sms||{})[t]}
 function hasCall(it){return nums(it.p).length>0}
 function faceCall(it){var seen={},list=[];
  var all=nums(it.p);(it._also||[]).forEach(function(x){all=all.concat(nums(x.p))});
  all.forEach(function(x){if(!seen[x.tel]){seen[x.tel]=1;list.push(x)}});
  var h=list.slice(0,3).map(function(x){var t=sms(x.tel);
   return t?'<a class="sr92-tel" href="sms:'+x.tel+'">Text '+esc(x.show)+' <small>'+esc(t)+'</small></a>'
    :'<a class="sr92-tel" href="tel:'+x.tel+'">Call '+esc(x.show)+(x.lab&&!/^main$/i.test(x.lab)?' <small>'+esc(x.lab)+'</small>':'')+'</a>'}).join('');
  if(!list.length)h=NO[it.sh]==='emergency-medical-services'?'<span class="sr92-none">No phone number on file for this one. In an emergency, call 911 with the <a href="#sr92-strip">button at the top of this page</a>.</span>':'<span class="sr92-none">No phone number on file for this one. For help now, use the <a href="#sr92-strip">call buttons at the top of this page</a>.</span>';
  if(list.length&&NO[it.sh]==='emergency-medical-services')h+='<span class="sr92-note">In an emergency, call 911 with the button at the top of this page.</span>';
  if((C.elig||{})[it.id])h+='<span class="sr92-note">Who it\u2019s for: '+esc(C.elig[it.id])+'</span>';
  if(it._note)h+='<span class="sr92-note">'+esc(it._note)+'</span>';
  return '<div class="sr92-face">'+h+'</div>'}
 function det(it){var o='';
  if(it._also&&it._also.length)o+='<p class="sr92-also"><b>Also listed as:</b> '+it._also.map(function(x){return esc(x.n)+(x.p?' ('+esc(x.p)+')':'')+(x.a?', '+esc(x.a):'')}).join('; ')+'</p>';
  if(it._pnote)o+='<p class="sr92-also"><b>From the listing:</b> '+esc(it._pnote)+'</p>';
  return o}
 function tools(T){var u=C.urgentTool,out=u?[u]:[],have={};if(u)have[u.link]=1;
  T.forEach(function(t){if(u&&(/help-right-now|urgent-needs/.test(t.link||'')||/^urgent needs/i.test(t.t||'')))return;var k=t.link||t.id;if(have[k])return;have[k]=1;out.push(t)});
  if(C.beforeTool&&!out.some(function(t){return t.id==='before'}))out.splice(1,0,C.beforeTool);
  return out.slice(0,6)}
 function emptyLabel(s){return 'Where to turn'}
 function emptyBody(s){var r=(C.routes||{})[s.slug]||'<p>No listings here yet. For help now, use the <a href="#sr92-strip">call buttons at the top of this page</a>.</p>';
  return '<div class="sr92-route">'+r+'<a class="brhg-pill sr92-tell" href="/tools/contact.html">Tell us what\u2019s missing</a></div>'}
 function uniq(A){var o=[];A.forEach(function(x){if(o.indexOf(x)<0)o.push(x)});return o}
 function inShelf(it,no){return it.sh===no||!!(it._xsh&&it._xsh.indexOf(no)>=0)}
 function topicCount(SH){return SH.filter(function(s){return s.no!=='19.99'}).length}
 return {uniq:uniq,inShelf:inShelf,prep:prep,rank:rank,faceCall:faceCall,det:det,hasCall:hasCall,tools:tools,emptyLabel:emptyLabel,emptyBody:emptyBody,topicCount:topicCount,nums:nums,tier:tier}
})();
