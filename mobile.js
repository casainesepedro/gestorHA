/* Gestor da Casa (web): menu lateral em gaveta, separadores em baixo e título da página. */
'use strict';
(function(){
const $=id=>document.getElementById(id);
const open=v=>document.body.classList.toggle('drawer',v);
const TITLES={inicio:'Início',casa3d:'Casa 3D',clima:'Clima e tempo',estores:'Estores',sala:'TV e música',eletro:'Eletrodomésticos',energia:'Energia',
  seguranca:'Porta e sensores',familia:'Família',listas:'Listas',automacoes:'Automações',dispositivos:'Dispositivos',definicoes:'Definições'};
document.addEventListener('click',e=>{
  if(e.target.closest('#menu')||e.target.closest('[data-more]')){ open(!document.body.classList.contains('drawer')); return; }
  if(e.target.closest('#shade')||e.target.closest('#side [data-go]')||e.target.closest('#tabs [data-go]')) open(false);
},true);
// depois de cada desenho do app.js: separador ativo, título e ponto de ligação
function sync(){
  const p=typeof PAGE==='string'?PAGE:'inicio';
  document.querySelectorAll('#tabs [data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===p));
  const more=document.querySelector('#tabs [data-more]'); if(more) more.classList.toggle('on',!['inicio','estores','clima','casa3d'].includes(p));
  const t=$('ttl'); if(t) t.textContent=TITLES[p]||'Gestor da Casa';
  const c=$('conn'), d=$('dot'); if(c&&d) d.className=c.className;
}
document.addEventListener('DOMContentLoaded',()=>{ const n=$('nav'); if(n) new MutationObserver(sync).observe(n,{childList:true}); });
})();
