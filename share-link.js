// Letáky – nákupní seznam zabalený přímo v odkazu (cíl 1).
// Seznam se převede na krátký JSON, zkomprimuje (deflate) a zapíše do části odkazu za #.
// Část za # se nikdy neposílá na žádný server; data zůstávají jen v odkazu a v telefonu.
// Funguje v prohlížeči (Safari 16.4+) i v Node.js (testy).
(function(root){
'use strict';
const VERSION=1,MAX_ROWS=100,MAX_CATS=80;
// Fotky jen ze dvou známých adres Kauflandu; v odkazu se ukládá jen jejich konec.
const IMAGE_HOSTS=[['s','https://kaufland.media.schwarz/is/image/schwarz/'],['m','https://media.kaufland.com/images/PPIM/KMO/']];
const IMAGE_TAIL=/^[A-Za-z0-9_.-]{1,80}$/;

function packImage(url){
 if(typeof url!=='string')return '';
 for(const [k,prefix] of IMAGE_HOSTS)if(url.startsWith(prefix)&&IMAGE_TAIL.test(url.slice(prefix.length)))return k+url.slice(prefix.length);
 return '';
}
function unpackImage(code){
 if(typeof code!=='string'||!code)return '';
 const host=IMAGE_HOSTS.find(([k])=>k===code[0]),tail=code.slice(1);
 return host&&IMAGE_TAIL.test(tail)?host[1]+tail:'';
}
const str=(x,max)=>typeof x==='string'&&x.trim()&&x.length<=max?x.trim():'';
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max?x:null;

// list = {id, store, branch, edition, categoryOrder:[...], rows:[{id,name,q,unit,price,mode,cat,image}]}
function toCompact(list){
 const rows=(list.rows??[]).slice(0,MAX_ROWS);
 const cats=[...new Set([...(list.categoryOrder??[]),...rows.map(r=>r.cat)].filter(c=>str(c,80)))].slice(0,MAX_CATS);
 const r=rows.map(x=>{
  const out=[String(x.id),String(x.name),x.q,String(x.unit),x.price,cats.indexOf(x.cat),x.mode?String(x.mode):'',packImage(x.image)];
  while(out.length>5&&(out.at(-1)===''||out.at(-1)===-1))out.pop(); // prázdné konce vynechat
  return out;
 });
 const c={v:VERSION,c:cats,r};
 for(const [k,v] of [['i',list.id],['s',list.store],['n',list.storeName],['b',list.branch],['e',list.edition]])if(str(v,90))c[k]=str(v,90);
 return c;
}
function fromCompact(c){
 if(!c||typeof c!=='object'||c.v!==VERSION||!Array.isArray(c.r)||!Array.isArray(c.c))throw Error('Odkaz není seznam z aplikace Letáky.');
 if(c.r.length<1||c.r.length>MAX_ROWS||c.c.length>MAX_CATS)throw Error('Seznam v odkazu má neplatnou délku.');
 const cats=c.c.map(x=>str(x,80));
 const seen=new Set();
 const rows=c.r.map(a=>{
  if(!Array.isArray(a))throw Error('Poškozená položka v odkazu.');
  const [id,name,q,unit,price,cat=-1,mode='',img='']=a;
  const row={id:str(id,24),name:str(name,100),q:int(q,1,100000),unit:str(unit,20),price:int(price,0,10000000)};
  if(!row.id||!row.name||row.q===null||!row.unit||row.price===null||seen.has(row.id))throw Error('Poškozená položka v odkazu.');
  seen.add(row.id);
  if(Number.isSafeInteger(cat)&&cats[cat])row.cat=cats[cat];
  if(mode==='weight'||mode==='pieces')row.mode=mode;
  const image=unpackImage(img);if(image)row.image=image;
  return row;
 });
 const list={categoryOrder:cats.filter(Boolean),rows};
 for(const [k,name] of [['i','id'],['s','store'],['n','storeName'],['b','branch'],['e','edition']])if(str(c[k],90))list[name]=str(c[k],90);
 return list;
}

const enc=new TextEncoder(),dec=new TextDecoder();
function toBase64url(bytes){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function fromBase64url(text){
 if(!/^[A-Za-z0-9_-]+$/.test(text))throw Error('Odkaz je poškozený nebo neúplný.');
 const s=atob(text.replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(s,ch=>ch.charCodeAt(0));
}
async function pipe(bytes,stream){return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())}

// Vrací text, který se dává do odkazu za '#'. Začíná '1' = verze formátu.
async function encode(list){
 const packed=await pipe(enc.encode(JSON.stringify(toCompact(list))),new CompressionStream('deflate-raw'));
 return VERSION+toBase64url(packed);
}
async function decode(text){
 text=String(text??'').replace(/^#/,'').trim();
 if(text[0]!==String(VERSION))throw Error('Odkaz není seznam z aplikace Letáky.');
 const raw=fromBase64url(text.slice(1));
 if(raw.length>60000)throw Error('Odkaz je příliš dlouhý.');
 let json;try{json=dec.decode(await pipe(raw,new DecompressionStream('deflate-raw')));}catch{throw Error('Odkaz je poškozený nebo neúplný.')}
 if(json.length>300000)throw Error('Odkaz je příliš dlouhý.');
 let c;try{c=JSON.parse(json)}catch{throw Error('Odkaz je poškozený nebo neúplný.')}
 return fromCompact(c);
}
const api={encode,decode,toCompact,fromCompact,packImage,unpackImage,VERSION};
if(typeof module==='object'&&module.exports)module.exports=api;
root.LetakyShareLink=api;
})(typeof globalThis!=='undefined'?globalThis:this);
