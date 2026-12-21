(function(root){
'use strict';
const base=u=>u==='kg'?1000:u==='100 g'?100:0;
const maxGrams=99000; // Keep existing saved carts and shared lists readable.
const pickerMin=100,pickerFineEnd=2500,pickerMax=maxGrams;
const fineStep=50,coarseStep=500;
const valid=(q,u,mode)=>{
 if(!['kg','100 g','ks','bal.'].includes(u)||!Number.isSafeInteger(q))return false;
 if(mode==='weight')return !!base(u)&&q>=pickerMin&&q<=maxGrams&&q%fineStep===0;
 if(mode==='pieces'&&!base(u)||mode!==undefined&&mode!=='pieces')return false;
 return q>=1&&q<=99;
};
// Do 95 dkg v dekagramech, od 1 kg v kilogramech (1 kg, 1,05 kg).
const weightText=g=>g>=1000?String(g/1000).replace('.',',')+' kg':g/10+' dkg';
const amount=r=>r.mode==='weight'?weightText(r.q):r.mode==='pieces'?r.q+' ks':r.q+' × '+r.unit;
const subtotal=r=>r.mode==='pieces'?null:r.mode==='weight'?Math.round(r.q*r.price/base(r.unit)):r.q*r.price;
const clamp=n=>Math.min(pickerMax,Math.max(0,Number.isFinite(n)?n:0));
const pickerValues=Object.freeze([
 0,
 ...Array.from({length:Math.floor((pickerFineEnd-pickerMin)/fineStep)+1},(_,i)=>pickerMin+i*fineStep),
 ...Array.from({length:Math.floor((pickerMax-pickerFineEnd)/coarseStep)},(_,i)=>pickerFineEnd+(i+1)*coarseStep)
]);
const nextWeight=(grams,dir)=>{
 const g=clamp(grams);
 return dir<0?(pickerValues.findLast(n=>n<g)??0):(pickerValues.find(n=>n>g)??pickerMax);
};
const holdDelay=elapsed=>elapsed>=2200?65:elapsed>=1150?105:elapsed>=550?155:235;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pickerMarkup({id,name,grams,unit,price,formatMoney}){
 const g=clamp(grams),suffix=esc(name),key=esc(id);
 const estimate=g?'Odhad '+esc(formatMoney(subtotal({mode:'weight',q:g,unit,price}))):'';
 return '<div id="weight-'+key+'" class="weight-inline" data-weight-picker="'+key+'"><div class="weight-control" role="group" aria-label="Váha: '+suffix+'"><button class="weight-step" type="button" data-weight-dir="-1" aria-label="Snížit váhu: '+suffix+'"'+(!g?' disabled':'')+'>−</button><button class="weight-step" type="button" data-weight-dir="1" aria-label="Zvýšit váhu: '+suffix+'"'+(g>=pickerMax?' disabled':'')+'>+</button></div><div class="weight-summary" aria-live="polite"><output class="weight-grams" data-grams'+(!g?' hidden':'')+'>'+weightText(g)+'</output><small class="weight-estimate" data-weight-estimate'+(!g?' hidden':'')+'>'+estimate+'</small></div></div>';
}
const czMoney=new Intl.NumberFormat('cs-CZ',{style:'currency',currency:'CZK'});
function syncPicker(panel,{grams,unit,price}){
 const display=panel?.querySelector('[data-grams]');if(!display)return;
 const n=clamp(grams);
 display.textContent=weightText(n);
 display.hidden=!n;
 const estimate=panel.querySelector('[data-weight-estimate]');
 estimate.hidden=!n;estimate.textContent=n?'Odhad '+czMoney.format(subtotal({mode:'weight',q:n,unit,price})/100):'';
 panel.querySelector('[data-weight-dir="-1"]').disabled=!n;
 panel.querySelector('[data-weight-dir="1"]').disabled=n>=pickerMax;
}
function stepPicker(button,onStep){
 const panel=button.closest('[data-weight-picker]');
 if(!panel||typeof onStep!=='function')return false;
 const snapshot=onStep(panel.dataset.weightPicker,Number(button.dataset.weightDir));
 if(!snapshot)return false;
 syncPicker(panel,snapshot);
 return true;
}
function bindPicker(gallery,doc=globalThis.document,win=globalThis.window,onStep){
 if(!gallery||!doc||!win||typeof onStep!=='function')return;
 let active=null,suppressed=null;
 const clock=()=>win.performance?.now?.()??Date.now();
 function clear(cancelClick=false){
  if(!active)return;
  win.clearTimeout(active.timer);
  if(active.didRepeat||cancelClick)suppressed=active.button;
  active=null;
 }
 function repeat(state){
  if(active!==state||state.button.isConnected===false||state.button.disabled){if(active===state)clear(true);return;}
  state.didRepeat=true;
  if(!stepPicker(state.button,onStep)){clear(true);return;}
  if(state.button.disabled){clear(true);return;}
  state.timer=win.setTimeout(()=>repeat(state),holdDelay(clock()-state.started));
 }
 gallery.addEventListener('pointerdown',e=>{
  const button=e.target.closest?.('[data-weight-dir]');
  if(!button||button.disabled||e.button!==0||e.isPrimary===false||active)return;
  // A new physical click must not be suppressed by a previous held click.
  suppressed=null;
  const state={button,id:e.pointerId,x:e.clientX,y:e.clientY,started:clock(),didRepeat:false,timer:null};
  active=state;state.timer=win.setTimeout(()=>repeat(state),360);
 });
 win.addEventListener('pointermove',e=>{
  if(active?.id!==e.pointerId)return;
  if(Math.abs(e.clientX-active.x)>12||Math.abs(e.clientY-active.y)>12)clear(true);
 });
 win.addEventListener('pointerup',e=>{if(active?.id===e.pointerId)clear();});
 win.addEventListener('pointercancel',e=>{if(active?.id===e.pointerId)clear(true);});
 gallery.addEventListener('lostpointercapture',e=>{if(active?.id===e.pointerId)clear(true);});
 win.addEventListener('blur',()=>clear(true));
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clear(true);});
 gallery.addEventListener('click',e=>{
  const button=e.target.closest?.('[data-weight-dir]');
  if(!button)return;
  if(e.detail!==0&&suppressed===button){suppressed=null;return;}
  if(!button.disabled)stepPicker(button,onStep);
 });
}
const api={base,maxGrams,sliderMax:pickerMax,pickerMax,pickerMin,pickerFineEnd,pickerValues,valid,amount,weightText,subtotal,nextWeight,holdDelay,pickerMarkup,syncPicker,stepPicker,bindPicker};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.LetakyQuantity=api;
})(globalThis);
