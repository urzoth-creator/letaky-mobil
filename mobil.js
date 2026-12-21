// Letáky – nákupní seznam v telefonu, čtený přímo z odkazu (cíl 1).
// Nic se neposílá na server: seznam je v části odkazu za #, odškrtnutí si pamatuje telefon.
(function(){
'use strict';
const target=document.querySelector('#view'),errors=document.querySelector('#error');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('cs-CZ',{style:'currency',currency:'CZK'}).format(n/100);
const qty=globalThis.LetakyQuantity,link=globalThis.LetakyShareLink;
let list=null,state=null,storeKey='';

// Stav v telefonu: done = pořadí odškrtnutí (pro učení pořadí kategorií), skip, complete.
function blank(){return {done:[],skip:[],complete:false,times:{}}}
function load(){try{const v=JSON.parse(localStorage.getItem(storeKey)??'null');if(v&&Array.isArray(v.done)&&Array.isArray(v.skip))return {...blank(),...v};}catch{}return blank()}
function persist(){state.updatedAt=Date.now();try{localStorage.setItem(storeKey,JSON.stringify(state));}catch{errors.textContent='Telefon nedovolil uložit odškrtnutí (soukromé prohlížení?). Seznam funguje, ale po zavření se odškrtnutí ztratí.';}}
// JEDINÉ místo, odkud se stav nákupu může dostat ven z telefonu.
// Zatím nic neodesílá. Později sem přijde upozornění pro manželku (např. ntfy.sh, téma odvozené z list.id)
// nebo živý průběh nákupu. event: 'opened' | 'progress' | 'completed' | 'reopened'
function report(event){
 const info={listId:list.id,event,done:state.done.length,skip:state.skip.length,total:list.rows.length,at:Date.now()};
 void info; // zatím záměrně nikam
}
function stateOf(id){return state.done.includes(id)?'done':state.skip.includes(id)?'skip':'none'}

// Skupiny podle pořadí kategorií z odkazu; „Ostatní“ na konec.
function groups(){
 const order=list.categoryOrder??[],rank=new Map(order.map((c,i)=>[c,i])),map=new Map();
 if(!order.length&&!list.rows.some(r=>r.cat))return [{name:'',rows:list.rows}];
 for(const r of list.rows){const c=r.cat||'Ostatní';if(!map.has(c))map.set(c,[]);map.get(c).push(r);}
 const last=c=>c==='Ostatní'?1:0;
 return [...map].map(([name,rows],i)=>({name,rows,i})).sort((a,b)=>last(a.name)-last(b.name)||(rank.get(a.name)??order.length)-(rank.get(b.name)??order.length)||a.i-b.i);
}
function item(r){const s=stateOf(r.id),live=!state.complete,toggle=s==='done'?'clear':'done',id=esc(r.id);
 const sub=qty.subtotal(r),price=sub==null?'cena podle váhy':money(sub);
 return '<div class="item '+(s==='done'?'done':s==='skip'?'skipped':'')+'"'+(live?' data-a="'+toggle+'" data-id="'+id+'"':'')+'>'+
 (live?'<button class="check" data-a="'+toggle+'" data-id="'+id+'" aria-pressed="'+(s==='done')+'" aria-label="'+(s==='done'?'Vrátit: ':'Odškrtnout: ')+esc(r.name)+'"></button>':'<span class="check" aria-hidden="true"></span>')+
 '<div class="text"><span class="name">'+esc(r.name)+'</span><span class="meta">'+esc(qty.amount(r))+' · '+price+(s==='skip'?' · přeskočeno':'')+'</span></div>'+
  globalThis.LetakyRowTools.side(r,s,live)+'</div>'}
// Nahoře zůstává jen to, co se ještě musí koupit, po kategoriích; vyřízená kategorie zmizí.
function group(g){const rows=g.rows.filter(r=>stateOf(r.id)==='none');if(!rows.length)return '';
 if(!g.name)return '<div class="list">'+rows.map(item).join('')+'</div>';
 return '<section class="cat"><h2><span>'+esc(g.name)+'</span><span class="count">'+(g.rows.length-rows.length)+'/'+g.rows.length+'</span></h2><div class="list">'+rows.map(item).join('')+'</div></section>'}
// Sbalitelné sekce na konci: „V košíku“ (v pořadí odškrtnutí) a „Přeskočeno“.
function drawer(kind,title,ids){
 const rows=ids.map(id=>list.rows.find(r=>r.id===id)).filter(Boolean);if(!rows.length)return '';
 const open=!state.closed?.includes(kind);
 return '<section class="cat drawer" data-drawer="'+kind+'"><button type="button" class="fold" data-fold="'+kind+'" aria-expanded="'+open+'"><span>'+title+' · '+rows.length+'</span><span aria-hidden="true">'+(open?'▾':'▸')+'</span></button>'+(open?'<div class="list">'+rows.map(item).join('')+'</div>':'')+'</section>'}
function fold(kind){const c=state.closed??[];state.closed=c.includes(kind)?c.filter(x=>x!==kind):[...c,kind];persist();render();}

function render(){
 const all=list.rows.length,done=state.done.length,skip=state.skip.length,scroll=window.scrollY;
 const where=[[list.storeName,list.branch].filter(Boolean).join(' '),list.edition].filter(Boolean).join(' · ');
 target.innerHTML='<h1>Nákupní seznam</h1>'+(where?'<p class="muted small">'+esc(where)+'</p>':'')+
 '<div class="sum" role="status"><div class="row between"><strong>'+done+' z '+all+(skip?' · '+skip+' přeskočeno':'')+'</strong><span class="status '+(state.complete?'ok':'')+'">'+(state.complete?'Dokončeno':done+skip?'Probíhá nákup':'Připraveno')+'</span></div><div class="bar" role="progressbar" aria-label="Nakoupené položky" aria-valuenow="'+done+'" aria-valuemax="'+all+'"><span style="width:'+done/all*100+'%"></span></div></div>'+
 (groups().map(group).join('')||'<p class="all-done">Všechno je vyřízené.</p>')+
 drawer('done','V košíku',state.done)+drawer('skip','Přeskočeno',state.skip)+
 (state.complete?'<button data-a="reopen" class="finish">Pokračovat v nákupu</button>':'<button data-a="finish" class="primary finish">'+(done+skip===all?'Hotovo · ukončit nákup':'Ukončit nákup')+'</button>');
 window.scrollTo(0,scroll);
}
function act(action,id){
 if(action==='finish'){const left=list.rows.length-state.done.length-state.skip.length;
  if(left&&!confirm('Zbývá '+left+' nevyřízených položek. Opravdu ukončit nákup?'))return;
  state.complete=true;state.completedAt=Date.now();}
 else if(action==='reopen')state.complete=false;
 else{
  if(state.complete||!list.rows.some(r=>r.id===id))return;
  state.done=state.done.filter(x=>x!==id);state.skip=state.skip.filter(x=>x!==id);
  if(action==='done'){state.done.push(id);state.times[id]=Date.now();}
  else{delete state.times[id];if(action==='skip')state.skip.push(id);}
 }
 persist();render();
 report(action==='finish'?'completed':action==='reopen'?'reopened':'progress');
}

// Fotka přes celou obrazovku; klepnutí na ikonu položku neodškrtne.
function showPhoto(id){const r=list.rows.find(x=>x.id===id);if(!r?.image)return;
 const box=document.createElement('div');box.className='viewer';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Fotka: '+r.name);
 box.innerHTML='<button class="viewer-close" aria-label="Zavřít fotku">✕</button><img alt="'+esc(r.name)+'" referrerpolicy="no-referrer"><p class="viewer-name">'+esc(r.name)+'</p>';
 const img=box.querySelector('img'),back=document.activeElement;
 img.onerror=()=>{img.remove();box.querySelector('.viewer-name').textContent='Fotku se nepodařilo načíst z Kauflandu. Jste připojeni k internetu?'};img.src=r.image;
 const close=()=>{box.remove();document.removeEventListener('keydown',key);back?.focus?.({preventScroll:true})};
 const key=e=>{if(e.key==='Escape')close()};
 box.addEventListener('click',e=>{e.stopPropagation();if(e.target===box||e.target.closest('.viewer-close'))close()});
 document.addEventListener('keydown',key);document.body.append(box);box.querySelector('.viewer-close').focus();
}
// Po odškrtnutí se pod prst posune další položka; druhé klepnutí na stejné místo ji nesmí omylem odškrtnout.
let lastTap={at:0,y:0,id:''};
function doubleTap(e,id){const now=Date.now(),twice=e.detail!==0&&now-lastTap.at<450&&id!==lastTap.id&&Math.abs(e.clientY-lastTap.y)<40;if(!twice)lastTap={at:now,y:e.clientY,id};return twice;}
target.addEventListener('click',e=>{
 const f=e.target.closest('[data-fold]');if(f&&list){fold(f.dataset.fold);return}
 const p=e.target.closest('[data-photo]');if(p){e.stopPropagation();showPhoto(p.dataset.photo);return}
 const b=e.target.closest('[data-a]');if(!b||!list||b.dataset.id&&doubleTap(e,b.dataset.id))return;
 // Vrácení ze sekce dole přidá řádek nahoru: ať obrazovka pod prstem neposkočí.
 const kind=b.closest('[data-drawer]')?.dataset.drawer,top=()=>kind&&target.querySelector('[data-drawer="'+kind+'"]')?.getBoundingClientRect().top,before=top();
 act(b.dataset.a,b.dataset.id);
 const after=top();if(before!==undefined&&after!==undefined)window.scrollBy(0,after-before);
});

async function start(){
 const hash=location.hash.slice(1);
 if(!hash){target.innerHTML='<h1>Chybí seznam</h1><p>Otevřete celý odkaz, který vám přišel ze zprávy.</p>';return;}
 try{list=await link.decode(hash);}
 catch(e){target.innerHTML='<h1>Seznam se nepodařilo otevřít</h1><p>'+esc(e.message)+'</p><p class="small muted">Zkuste odkaz otevřít znovu přímo ze zprávy; někdy se při kopírování useknou poslední znaky.</p>';return;}
 // Každý seznam má vlastní id z odkazu; bez něj použijeme otisk odkazu.
 let key=list.id;if(!key){let h=0;for(const ch of hash)h=(h*31+ch.charCodeAt(0))|0;key='h'+(h>>>0).toString(36);}
 storeKey='letaky-mobile-v1:'+key;state=load();
 if(list.store)state.store=list.store;
 render();
 if(!state.openedAt){state.openedAt=Date.now();persist();report('opened');}
}
globalThis.LetakyMobile={groupsFor:(l,s)=>{const keep=[list,state];list=l;state=s??blank();try{return groups()}finally{[list,state]=keep}}};
start();
})();
