/* home.js — homepage weather strip (hourly + 7-day, Open-Meteo, same source as before) and the town pick.
   One file for every county: each town <option> carries data-lat / data-lon (Dec 10, shared homepage). */
(function(){'use strict';
var EM={0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',48:'🌫️',51:'🌦️',53:'🌦️',55:'🌦️',56:'🌧️',57:'🌧️',61:'🌧️',63:'🌧️',65:'🌧️',66:'🌧️',67:'🌧️',71:'🌨️',73:'🌨️',75:'🌨️',77:'🌨️',80:'🌦️',81:'🌦️',82:'🌦️',85:'🌨️',86:'🌨️',95:'⛈️',96:'⛈️',99:'⛈️'};
var LB={0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Cloudy',45:'Fog',48:'Fog',51:'Drizzle',53:'Drizzle',55:'Drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',71:'Light snow',73:'Snow',75:'Heavy snow',80:'Showers',81:'Showers',82:'Heavy showers',85:'Snow showers',86:'Snow showers',95:'Thunderstorms'};
var sel=document.getElementById('home-town-select'),$=function(i){return document.getElementById(i)};if(!sel)return;
try{var saved=localStorage.getItem('brh_home_town');if(saved)for(var i=0;i<sel.options.length;i++)if(sel.options[i].text===saved)sel.selectedIndex=i}catch(_){}
function load(){var o=sel.options[sel.selectedIndex]||sel.options[0];if(!o||!o.dataset.lat)return;var name=o.dataset.name||o.text;$('wxtown').textContent=name;
 fetch('https://api.open-meteo.com/v1/forecast?latitude='+o.dataset.lat+'&longitude='+o.dataset.lon+'&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=7')
 .then(function(r){return r.json()}).then(function(d){var cw=d.current.weather_code;$('wxsym').textContent=EM[cw]||'⛅';$('wxtemp').textContent=Math.round(d.current.temperature_2m)+'°';$('wxcond').textContent=LB[cw]||'';
   $('wxrange').textContent='Today: high '+Math.round(d.daily.temperature_2m_max[0])+'°, low '+Math.round(d.daily.temperature_2m_min[0])+'°';
   var now=Date.now(),h='',n=0;d.hourly.time.forEach(function(t,i){var ts=new Date(t).getTime();if(ts>=now-3600e3&&n<8){n++;h+='<div>'+new Date(t).toLocaleTimeString([], {hour:'numeric'})+'<br>'+(EM[d.hourly.weather_code[i]]||'')+'<br>'+Math.round(d.hourly.temperature_2m[i])+'°</div>'}});$('wxrow').innerHTML=h;
   $('wxdaily').innerHTML=d.daily.time.map(function(t,i){return '<div>'+(i?new Date(t+'T12:00').toLocaleDateString([], {weekday:'short'}):'Today')+'<br>'+(EM[d.daily.weather_code[i]]||'')+'<br>'+Math.round(d.daily.temperature_2m_max[i])+'° / '+Math.round(d.daily.temperature_2m_min[i])+'°</div>'}).join('')})
 .catch(function(){$('wxcond').textContent='Weather';$('wxtemp').textContent=''})}
sel.addEventListener('change',function(){try{localStorage.setItem('brh_home_town',sel.options[sel.selectedIndex].text)}catch(_){}load()});load();
})();
