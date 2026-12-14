// test_r88.js <packet>
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const HELP=fs.readFileSync(path.join(P,'tools/brhtel88.js'),'utf8').trim();const ctx={window:{}};vm.createContext(ctx);vm.runInContext(HELP,ctx);const T=ctx.window.brhTel;
const cases=[['607-771-8888 opt3; CPEP 607-762-2302','+16077718888'],['607-778-1100 / 607-778-3885','+16077781100'],['(607) 778-1100 ext 5','+16077781100'],['1-800-572-1111','+18005721111'],['+1 315 785 7772','+13157857772'],['315.782.8440','+13157828440'],['211','211'],['988','988'],['',''],[null,''],['Call 607-723-8326 ext. 322','+16077238326'],['6077781100','+16077781100']];
for(const [i,o] of cases)ok(T(i)===o,'brhTel('+JSON.stringify(i)+') = '+T(i)+' want '+o);
const STRIP=/(String\([^()\n]*\)|[A-Za-z_$][\w$.]*)\.replace\(\/\[\^(?:\\d\+|\+\\d|0-9\+)\]\/g,\s*(?:''|"")\)/g;
function walk(d,o=[]){for(const f of fs.readdirSync(d)){const p=path.join(d,f);fs.statSync(p).isDirectory()?walk(p,o):o.push(p)}return o}
const files=walk(path.join(P,'02_files'));ok(files.length===26,'26 files');
for(const nf of files){const rel=path.relative(path.join(P,'02_files'),nf),bf=path.join(P,'03_check/base',rel);const s=fs.readFileSync(nf,'utf8'),b=fs.readFileSync(bf,'utf8');
 let left=0;for(const m of s.matchAll(STRIP)){const t=s.lastIndexOf('tel:',m.index);if(t>=0&&m.index-t<=60)left++}ok(left===0,rel+': no digit-stripping Call link left');
 const nb=(b.match(STRIP)||[]).length;let fixed=(s.match(/brhTel\(/g)||[]).length;ok(fixed>=1,rel+': fixed '+fixed);
 // nothing else changed: put the old expressions back and drop the helper -> must equal base
 let back=s.split(HELP+'\n').join('');const olds=[];for(const m of b.matchAll(STRIP)){const t=b.lastIndexOf('tel:',m.index);if(t>=0&&m.index-t<=60)olds.push(m[0])}
 let k=0;back=back.replace(/brhTel\((String\([^()\n]*\)|[A-Za-z_$][\w$.]*)\)/g,(all,x)=>{const o=olds[k++];return o&&o.startsWith(x)?o:all});
 ok(back===b,rel+': only the Call-link expressions changed');
 if(nf.endsWith('.html')){for(const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){if(/src=|json/.test(m[1])||!m[2].includes('brhTel'))continue;let okk=true;try{new vm.Script(m[2])}catch(e){okk=/import|export/.test(m[2])}ok(okk,rel+': inline script parses')}}
 ok(!/location\.replace|741741/.test(s.replace(b,''))||s.includes('brhTel'),rel+': sanity')}
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0);
