// test_r80.js <packet>
const fs=require('fs'),path=require('path');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
for(const c of ['broome','tioga','jefferson']){const s=fs.readFileSync(path.join(P,'02_files',c,'assets/letter.js'),'utf8'),o=fs.readFileSync(path.join(P,'03_check/live-dec14',c,'assets/letter.js'),'utf8');
 const grab=(src,name)=>{const i=src.indexOf('function '+name+'(');let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'){d--;if(!d)break}}return src.slice(i,j+1)};
 const pre=src=>{const a=src.indexOf("var MON="),b=src.indexOf('function dates(');return src.slice(a,b)};const mk=src=>eval('(function(){'+pre(src)+grab(src,'dates')+';return dates})()');
 let dN,dO;try{dN=mk(s);dO=mk(o)}catch(e){ok(false,c+' eval '+e.message);continue}
 const T='Return the form within 10 days of receiving this notice. Call 607-555-0100.';
 const wN=dN(T).within,wO=dO(T).within;
 ok(wO[0]==='within 10 days','live shortens (reproduces Maxine): '+wO[0]);ok(wN[0]==='within 10 days of receiving this notice',c+': full instruction kept: '+wN[0]);
 ok(dN('You must respond within 30 days.').within[0]==='within 30 days',c+': plain form unchanged');
 ok(dN('Send it within fourteen business days after the date of this letter. Thanks').within[0]==='within fourteen business days after the date of this letter',c+': after-phrase kept');
 const i=s.indexOf('It says “');const seg=s.slice(i,i+600);
 ok(!/postmark/.test(seg),c+': no postmark advice');ok(/Count from what the letter says/.test(seg)&&/does not say when to start counting/.test(seg),c+': both new lines present');
 ok(s.split('/*r80*/').length===2&&Math.abs(s.length-o.length)<600,c+': small change only');}
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0);
