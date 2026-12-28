/* Error tracking (Sentry) + Clarity, restored Dec 28 2026 per Dan's verdicts; privacy conditions in Deeds' spec.
   Sentry: errors-only bundle (no Session Replay, no tracing), sendDefaultPii false, IP storage prevented in the
   project, page addresses sent without anything after "?" or "#". Release = commit SHA, stamped at deploy.
   Clarity: per-county project, Strict masking set in the project; search inputs also masked here explicitly. */
(function(){
  'use strict';
  var COUNTY='jefferson', CLARITY='100cmyq5rki', RELEASE='__SENTRY_RELEASE__';
  function clean(u){try{var x=new URL(u,location.href);x.search='';x.hash='';return x.href}catch(e){return ''}}
  // Mask search boxes before Clarity starts, and any added later.
  var SEL='input[type=search],input[name=q],input[name=search],[role=search] input,form[role=search] input,#q,.brhg-search input';
  function mask(root){try{(root.querySelectorAll?root:document).querySelectorAll(SEL).forEach(function(el){el.setAttribute('data-clarity-mask','true')})}catch(e){}}
  mask(document);
  try{new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1){if(n.matches&&n.matches(SEL))n.setAttribute('data-clarity-mask','true');mask(n)}})})}).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}
  // Microsoft Clarity
  (function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",CLARITY);
  // Sentry, errors only
  var s=document.createElement('script');
  s.src='https://browser.sentry-cdn.com/11.29.0/bundle.min.js';s.crossOrigin='anonymous';s.async=true;
  s.onload=function(){try{
    var opts={dsn:'https://49cd887b6bd9211855f45a8350363b26@o4512590608400384.ingest.us.sentry.io/4512591911124992',sendDefaultPii:false,environment:'production',
      beforeSend:function(ev){try{if(ev.request){ev.request.url=clean(ev.request.url);delete ev.request.query_string;delete ev.request.cookies;if(ev.request.headers){delete ev.request.headers.Referer;delete ev.request.headers.referer}}}catch(e){}return ev},
      beforeBreadcrumb:function(b){try{if(b&&b.data){if(b.data.url)b.data.url=clean(b.data.url);if(b.data.from)b.data.from=clean(b.data.from);if(b.data.to)b.data.to=clean(b.data.to)}}catch(e){}return b}};
    if(RELEASE.indexOf('__')!==0)opts.release=RELEASE;
    window.Sentry.init(opts);window.Sentry.setTag('county',COUNTY);
  }catch(e){}};
  (document.head||document.documentElement).appendChild(s);
})();
