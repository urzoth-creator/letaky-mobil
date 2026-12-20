// Letáky – pravý sloupec řádku nákupního seznamu (společné pro mobil.html i starý seznam).
// Dvě stejná kulatá tlačítka pod sebou: nahoře přeskočit, dole fotka. Prázdné místo zůstává,
// aby tlačítka nikdy neposkakovala.
(function(root){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=p=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
const ICONS={
 skip:svg('<circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/>'),        // přeškrtnutý kroužek
 unskip:svg('<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 6 17.5"/>'),           // šipka zpět = vrátit
 photo:svg('<path d="M3.5 8.5h3.2l1.8-2.5h7l1.8 2.5h3.2v10h-17z"/><circle cx="12" cy="13.3" r="3.4"/>')
};
const empty='<span class="tool tool-empty" aria-hidden="true"></span>';
// r = položka, s = 'none' | 'done' | 'skip', live = lze měnit
function side(r,s,live){
 const id=esc(r.id),name=esc(r.name);
 const skip=live&&s!=='done'
  ?'<button type="button" class="tool" data-a="'+(s==='skip'?'clear':'skip')+'" data-id="'+id+'" title="'+(s==='skip'?'Vrátit do nákupu':'Přeskočit (nekupuji)')+'" aria-label="'+(s==='skip'?'Vrátit do nákupu: ':'Přeskočit: ')+name+'">'+(s==='skip'?ICONS.unskip:ICONS.skip)+'</button>'
  :empty;
 const photo=r.image?'<button type="button" class="tool" data-photo="'+id+'" title="Fotka" aria-label="Fotka: '+name+'">'+ICONS.photo+'</button>':empty;
 return '<div class="side">'+skip+photo+'</div>';
}
root.LetakyRowTools={side,ICONS};
})(typeof globalThis!=='undefined'?globalThis:this);
