(()=>{'use strict';let C=BRHDayTools,county=document.documentElement.dataset.county;const $=id=>document.getElementById(id),make=(t,s)=>{let n=document.createElement(t);if(s!=null)n.textContent=s;return n},say=s=>$('status').textContent=s;
async function json(p){try{let r=await fetch(p,{credentials:'same-origin'});if(!r.ok)throw Error();return await r.json()}catch{return null}}
async function listings(){let [a,b,c]=await Promise.all([json('/data/'+county+'/listings.json'),json('/data/events96-saved.json'),json('/data/'+county+'/card-links.json')]);return{rows:C.listingRows(a,b),links:c,partial:!a||!b||!c}}
function uid(){return 'app-'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))}
async function copy(value){try{await navigator.clipboard.writeText(value);say('Copied.')}catch{$('output')?.focus();$('output')?.select();say('Copy blocked. Select and copy the text manually.')}}function download(name,type,value){let a=make('a');a.href=URL.createObjectURL(new Blob([value],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
window.DayShared={C,county,$,make,say,json,listings,uid,copy,download}
})();
