// minidom.js — just enough DOM for card-tools.js tests (no installs)
class Node_{constructor(){this.parentNode=null}}
class Text_ extends Node_{constructor(t){super();this.data=String(t)} get textContent(){return this.data} cloneNode(){return new Text_(this.data)}}
function parseSel(sel){return sel.split(',').map(s=>s.trim()).filter(Boolean).map(s=>s.split(/\s+/).map(parseCompound))}
function parseCompound(c){const o={tag:null,id:null,cls:[],attrs:[]};const re=/^([a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:(\^?=)"([^"]*)")?\]/g;let m;let rest=c;while((m=re.exec(c))){if(m[1])o.tag=m[1].toLowerCase();else if(m[2])o.id=m[2];else if(m[3])o.cls.push(m[3]);else o.attrs.push({n:m[4],op:m[5],v:m[6]});re.lastIndex=m.index+m[0].length;if(re.lastIndex>=c.length)break;rest=c.slice(re.lastIndex);re.lastIndex=0;c=rest}return o}
function matchC(el,o){if(!(el instanceof El))return false;if(o.tag&&el.tagName.toLowerCase()!==o.tag)return false;if(o.id&&el.getAttribute('id')!==o.id)return false;for(const k of o.cls)if(!(el.getAttribute('class')||'').split(/\s+/).includes(k))return false;for(const a of o.attrs){const v=el.getAttribute(a.n);if(v==null)return false;if(a.op==='='&&v!==a.v)return false;if(a.op==='^='&&!v.startsWith(a.v))return false}return true}
function matchSel(el,chains){for(const ch of chains){if(!matchC(el,ch[ch.length-1]))continue;let i=ch.length-2,p=el.parentNode;while(i>=0&&p){if(matchC(p,ch[i]))i--;p=p.parentNode}if(i<0)return true}return false}
class El extends Node_{constructor(tag){super();this.tagName=tag.toUpperCase();this.childNodes=[];this.attributes={};this.style={};this.dataset={};this._h={}}
 get children(){return this.childNodes.filter(n=>n instanceof El)}
 setAttribute(k,v){this.attributes[k]=String(v)} getAttribute(k){return k in this.attributes?this.attributes[k]:null} hasAttribute(k){return k in this.attributes} removeAttribute(k){delete this.attributes[k]}
 get id(){return this.getAttribute('id')||''} set id(v){this.setAttribute('id',v)} get className(){return this.getAttribute('class')||''} set className(v){this.setAttribute('class',v)}
 get href(){return this.getAttribute('href')||''} set href(v){this.setAttribute('href',v)} get type(){return this.getAttribute('type')} set type(v){this.setAttribute('type',v)}
 get hidden(){return this.hasAttribute('hidden')} set hidden(v){if(v)this.setAttribute('hidden','');else this.removeAttribute('hidden')}
 get textContent(){return this.childNodes.map(n=>n.textContent).join('')} set textContent(v){this.childNodes=[];if(v!==''&&v!=null)this.append(String(v))}
 append(...ns){for(let n of ns){if(typeof n==='string')n=new Text_(n);if(n.parentNode)n.parentNode.childNodes=n.parentNode.childNodes.filter(x=>x!==n);n.parentNode=this;this.childNodes.push(n)}} appendChild(n){this.append(n);return n}
 replaceChildren(...ns){this.childNodes=[];this.append(...ns)} remove(){if(this.parentNode)this.parentNode.childNodes=this.parentNode.childNodes.filter(x=>x!==this);this.parentNode=null}
 insertAdjacentElement(pos,n){this.append(n)} after(n){this.parentNode&&this.parentNode.append(n)}
 cloneNode(deep){const e=new El(this.tagName.toLowerCase());e.attributes={...this.attributes};if(deep)this.childNodes.forEach(c=>e.append(c.cloneNode(true)));return e}
 querySelectorAll(sel){const ch=parseSel(sel),out=[];const walk=n=>{for(const c of n.childNodes)if(c instanceof El){if(matchSel(c,ch))out.push(c);walk(c)}};walk(this);out.forEach=Array.prototype.forEach;return out}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null} closest(sel){const ch=parseSel(sel);let p=this;while(p&&p instanceof El){if(matchSel(p,ch))return p;p=p.parentNode}return null}
 addEventListener(){} set onclick(f){this._h.click=f} get onclick(){return this._h.click} click(){this._h.click&&this._h.click()} focus(){} scrollIntoView(){}
}
function h(tag,attrs,...kids){const e=new El(tag);for(const k in (attrs||{}))e.setAttribute(k,attrs[k]);e.append(...kids);return e}

// tiny innerHTML for simple markup (a, span, button, b with attributes + text; entities &#NNN; &amp;)
function decodeEnt(t){return t.replace(/&#(\d+);/g,(m,n)=>String.fromCodePoint(+n)).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'")}
Object.defineProperty(El.prototype,'innerHTML',{set(html){this.childNodes=[];const st=[this];const re=/<\/([a-z]+)>|<([a-z]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/gi;let m;while((m=re.exec(html))){if(m[1]){st.pop()}else if(m[2]){const e=new El(m[2]);(m[3]||'').replace(/([\w-]+)(?:="([^"]*)")?/g,(x,k,v)=>{e.setAttribute(k,decodeEnt(v||''));return x});st[st.length-1].append(e);if(!/^(br|img|input)$/i.test(m[2]))st.push(e)}else if(m[4]){st[st.length-1].append(decodeEnt(m[4]))}}},get(){return ''}});
El.prototype.insertBefore=function(n,ref){if(n.parentNode)n.parentNode.childNodes=n.parentNode.childNodes.filter(x=>x!==n);n.parentNode=this;const i=this.childNodes.indexOf(ref);if(i<0)this.childNodes.push(n);else this.childNodes.splice(i,0,n);return n};
Object.defineProperty(El.prototype,'firstChild',{get(){return this.childNodes[0]||null}});
El.prototype.removeChild=function(n){this.childNodes=this.childNodes.filter(x=>x!==n);n.parentNode=null;return n};
module.exports={El,Text_,h};
