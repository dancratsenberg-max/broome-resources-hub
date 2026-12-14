// test_r67.js <packet> <phones dir> : call-link fix checks
const fs=require('fs'),path=require('path');const P=process.argv[2],PD=process.argv[3];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const cases=[["607-771-8888 opt3; CPEP 607-762-2302","+16077718888"],["(607) 687-8500","+16076878500"],["+13157857772","+13157857772"],["1-800-342-3720","+18003423720"],["211","211"],["315-782-4470 ext. 2","+13157824470"],["607.778.1100","+16077781100"],["",""],["call the office","" ],["(607)-763-4464 (Main)","+16077634464"],["607-687-1010, option 1","+16076871010"]];
for(const c of ['broome','tioga','jefferson']){
  for(const f of ['assets/places.js','assets/situations.js']){
    const src=fs.readFileSync(path.join(P,'02_files',c,f),'utf8');const old=fs.readFileSync(path.join(P,'03_check/live-dec14',c,f),'utf8');
    const m=src.match(/^\/\*r67\*\/var brhTel67=(.*);\n/);ok(!!m,c+' '+f+': helper first line');if(!m)continue;
    const tel=eval('('+m[1]+')');for(const [i,o] of cases)ok(tel(i)===o,c+' '+f+': '+JSON.stringify(i)+' -> '+tel(i));
    try{new Function(src)}catch(e){ok(false,c+' '+f+' parse '+e.message)}
    ok(!/replace\(\/\[\^\\d\+\]\/g,''\)\)\+'">Call|o\.p\.replace\(\/\[\^\\d\+\]/.test(src),c+' '+f+': old digit-join gone');
    ok(src.split('\n').slice(1).join('\n').replace(/brhTel67\((p|o\.p)\)/g,'X')===old.replace(/String\(p\)\.replace\(\/\[\^\\d\+\]\/g,''\)|o\.p\.replace\(\/\[\^\\d\+\]\/g,''\)/g,'X'),c+' '+f+': nothing else changed');
    const phones=JSON.parse(fs.readFileSync(path.join(PD,c+'-phones.json'),'utf8'));let badFmt=0,clean=0,cleanSame=0;
    for(const p of phones){if(!p)continue;const t=tel(p);if(t&&!/^(\+1[2-9]\d{9}|[2-9]11)$/.test(t))badFmt++;
      if(/^[+0-9(). -]+$/.test(p)){const d=p.replace(/\D/g,'');if((d.length===10||(d.length===11&&d[0]==='1'))&&/^[2-9]/.test(d.slice(-10))){clean++;if(t==='+1'+d.slice(-10))cleanSame++}}}
    let inval=0;for(const p of phones){if(p&&/^[+0-9(). -]+$/.test(p)){const d=p.replace(/\D/g,'');if((d.length===10||(d.length===11&&d[0]==='1'))&&!/^[2-9]/.test(d.slice(-10))&&tel(p)!=='')inval++}}ok(inval===0,c+' '+f+': impossible numbers (area code 0/1) get no call link');ok(badFmt===0,c+' '+f+': every dial string well-formed');ok(clean===cleanSame,c+' '+f+': plain numbers dial exactly as before ('+cleanSame+'/'+clean+')');
  }
  const td=path.join(P,'02_files',c,'topics');for(const nme of fs.readdirSync(td)){
    const s=fs.readFileSync(path.join(td,nme),'utf8'),o=fs.readFileSync(path.join(P,'03_check/live-dec14',c,'topics',nme),'utf8');
    ok((s.match(/\/\*r67\*\//g)||[]).length===1,c+' '+nme+': one fix');
    for(const sc of s.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)){if(/json|module/.test(sc[1]))continue;try{new Function(sc[2])}catch(e){ok(false,c+' '+nme+' parse '+e.message)}}
    const mm=s.match(/\(\((\(s\)=>\{const m=String\(s\|\|''\)[\s\S]*?return \/\^\[2-9\]11\$\/\.test\(d\)\?d:''\})\)\(it\.p\)\)/);ok(!!mm,c+' '+nme+': topic helper found');
    if(mm){const tel=eval('('+mm[1]+')');ok(tel("607-771-8888 opt3; CPEP 607-762-2302")==='+16077718888',c+' '+nme+': Mobile Crisis dials base number')}
    ok(!s.includes("it.p.split(/[;,]/)[0].replace(/[^\\d+]/g,'')"),c+' '+nme+': old expression gone');
    ok(s.length-o.length<700&&s.length>o.length,c+' '+nme+': small change only');
  }
}
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F.slice(0,12)}));process.exit(F.length?1:0);
