const fs=require('fs');const s=fs.readFileSync(process.argv[2],'utf8');
const norm=eval(s.match(/const norm=(s=>.*?);\/\*R32/)[1]);
const stop=new Set('i me my a an the to for of in is am can need want find get help with please where how do'.split(' '));
const a=s.indexOf('function tokens(s){');const b=s.indexOf('function distanceOne');const tk=eval('('+s.slice(a,b)+')');
const qs=['food pantrie','food pantri','food pantry','food pantrys','fod pantrey','panty hose'];console.log(JSON.stringify(Object.fromEntries(qs.map(q=>[q,tk(q)]))));