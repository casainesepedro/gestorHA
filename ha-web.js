/* Gestor da Casa (versão web / iPhone)
   Faz de "pywebview.api" do casa.py, mas fala diretamente com o Home Assistant pelo browser:
   – entrada com a conta do Home Assistant (login do próprio HA, OAuth); não há token no código;
   – os tokens ficam só neste aparelho (localStorage) e renovam-se sozinhos;
   – o endereço do HA é pedido na primeira vez (tem de ser https, p. ex. o do Tailscale). */
'use strict';
(function(){
const LS=localStorage, K='gestor.';
const get=k=>{try{return JSON.parse(LS.getItem(K+k));}catch(e){return null;}};
const put=(k,v)=>v==null?LS.removeItem(K+k):LS.setItem(K+k,JSON.stringify(v));
const HERE=location.origin+location.pathname.replace(/[^/]*$/,'');      // client_id e redirect_uri
const norm=u=>{u=(u||'').trim().replace(/\/+$/,''); if(u&&!/^https?:\/\//.test(u)) u='https://'+u; return u;};
const DEMO=new URLSearchParams(location.search).has('demo');               // só para testes: dados de exemplo

/* ── versão nova no GitHub? O iPhone guarda a página antiga em cache; versao.txt nunca vem da cache.
   Se a versão publicada for outra, recarrega com ?v=nova (o que obriga a ir buscar tudo de novo). ── */
function checkVersion(){
  const q=new URLSearchParams(location.search);
  if(DEMO||q.has('code')) return;                                          // não estragar o regresso do login do HA
  fetch('versao.txt?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(v=>{ v=v.trim();
    if(!v||v===window.GESTOR_VERSAO||sessionStorage.getItem(K+'reload')===v) return;
    sessionStorage.setItem(K+'reload',v); location.replace(location.pathname+'?v='+encodeURIComponent(v)+location.hash);
  }).catch(()=>{});
}
checkVersion();
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') checkVersion(); });   // ao voltar à app

/* ── entrada ── */
function setup(msg){
  const ha=get('url')||'';
  document.body.innerHTML=`<div id="login"><img src="icon.png" alt=""><h1>Gestor da Casa</h1>
    <p>Endereço do teu Home Assistant</p>
    <input id="u" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://homeassistant.xxxx.ts.net" value="${ha.replace(/"/g,'&quot;')}">
    <button id="go">Entrar com a conta do Home Assistant</button>
    <small>${msg||'Usa o endereço https do Tailscale (o mesmo que abre o Home Assistant no telemóvel). O Tailscale tem de estar ligado no iPhone.'}</small></div>`;
  const go=()=>{ const u=norm(document.getElementById('u').value); if(!u) return;
    if(location.protocol==='https:'&&u.startsWith('http:')){ setup('O endereço tem de começar por https:// (o iPhone não deixa uma página https falar com um endereço http).'); return; }
    put('url',u); login(u); };
  document.getElementById('go').onclick=go;
  document.getElementById('u').onkeydown=e=>{ if(e.key==='Enter') go(); };
}
function login(ha){
  const state=Math.random().toString(36).slice(2); put('state',state);
  location.href=`${ha}/auth/authorize?response_type=code&client_id=${encodeURIComponent(HERE)}&redirect_uri=${encodeURIComponent(HERE)}&state=${state}`;
}
async function token(body){
  const r=await fetch(get('url')+'/auth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(body)});
  if(!r.ok) throw new Error(r.status===400?'sessão expirada':'HTTP '+r.status);
  const t=await r.json(); const old=get('tok')||{};
  const tok={access:t.access_token, refresh:t.refresh_token||old.refresh, until:Date.now()+(t.expires_in-60)*1000};
  put('tok',tok); return tok;
}
async function access(){
  let t=get('tok'); if(!t) throw new Error('sem sessão');
  if(Date.now()>t.until) t=await token({grant_type:'refresh_token',refresh_token:t.refresh,client_id:HERE});
  return t.access;
}
async function logout(){
  const t=get('tok');
  if(t&&t.refresh){ try{ await fetch(get('url')+'/auth/token',{method:'POST',body:new URLSearchParams({action:'revoke',token:t.refresh})}); }catch(e){} }
  put('tok',null); setup('Sessão terminada.');
}

/* ── ligação WebSocket (igual à do casa.py) ── */
let ws=null, mid=10, status='a ligar', states={}, version='', delay=2000, dirty={}, flushT=0;
const pending={};
const slim=s=>({s:s.state,a:s.attributes||{},lc:s.last_changed,lu:s.last_updated});
const push=(fn,d)=>{ const o=window.HA; if(o&&o[fn]) o[fn](d); };
const setStatus=s=>{ if(s!==status){ status=s; push('conn',s); } };
function send(m,want){ if(!ws||ws.readyState!==1) return null; m.id=++mid; if(want) pending[m.id]=want; ws.send(JSON.stringify(m)); return m.id; }
function request(m,timeout=15000){ return new Promise(res=>{
  const t=setTimeout(()=>{ delete pending[id]; res({ok:false,error:'o Home Assistant não respondeu'}); },timeout);
  const id=send(Object.assign({},m),r=>{ clearTimeout(t); res(r.success?{ok:true,result:r.result}:{ok:false,error:(r.error||{}).message||'erro'}); });
  if(id==null){ clearTimeout(t); res({ok:false,error:'sem ligação ao Home Assistant'}); } }); }
async function connect(){
  let tk;
  try{ tk=await access(); }
  catch(e){ if(/sess/.test(e.message)){ put('tok',null); setup('A sessão expirou. Entra outra vez.'); return; } setStatus('sem ligação'); return retry(); }
  const s=new WebSocket(get('url').replace(/^http/,'ws')+'/api/websocket'); ws=s; let getId=null;
  s.onmessage=ev=>{ const m=JSON.parse(ev.data);
    if(m.type==='auth_required') s.send(JSON.stringify({type:'auth',access_token:tk}));
    else if(m.type==='auth_invalid'){ put('tok',Object.assign(get('tok')||{},{until:0})); s.close(); }
    else if(m.type==='auth_ok'){ version=m.ha_version||''; delay=2000; send({type:'subscribe_events',event_type:'state_changed'}); getId=send({type:'get_states'}); }
    else if(m.type==='result'&&m.id===getId&&m.success){ states={}; for(const x of m.result) states[x.entity_id]=slim(x); push('all',states); setStatus('ligado'); }
    else if(m.type==='event'){ const d=m.event.data, n=d.new_state; if(n) states[d.entity_id]=slim(n); else delete states[d.entity_id];
      dirty[d.entity_id]=n?states[d.entity_id]:null; if(!flushT) flushT=setTimeout(()=>{ flushT=0; const x=dirty; dirty={}; push('upd',x); },300); }
    else if(m.type==='result'){ const f=pending[m.id]; delete pending[m.id]; if(f) f(m); else if(!m.success) push('err',(m.error||{}).message||'erro'); } };
  s.onclose=()=>{ if(ws!==s) return; ws=null; for(const k in pending){ pending[k]({success:false,error:{message:'ligação perdida'}}); delete pending[k]; }
    setStatus('sem ligação'); retry(); };
}
function retry(){ setTimeout(connect,delay); delay=Math.min(30000,delay*2); }
// ao voltar à app (iPhone suspende páginas em segundo plano) volta logo a ligar
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&!DEMO){
  if(!ws||ws.readyState>1){ delay=500; connect(); } else send({type:'ping'}); } });

/* ── a "api" que o app.js espera ── */
const VERSION=(window.GESTOR_VERSAO||'');
const api={
  ready:async()=>({states, status, version:VERSION, version_date:'', ha_url:get('url'), ha_version:version, page:get('page')||'inicio',
                   has_token:true, opts:{}, energy:get('energy')||{}, bar_exe:false, web:true}),
  call:async(domain,service,data)=>DEMO||send({type:'call_service',domain,service,service_data:data||{}})!=null,
  ws:async m=>DEMO?{ok:false,error:'demonstração'}:request(m),
  open_ha:async(p='')=>{ window.open(get('url')+p,'_blank'); },
  remember_page:async p=>put('page',p),
  set_energy:async v=>{ put('energy',v); return true; },
  set_opt:async()=>false,
  conn_load:async()=>({url_local:get('url'),url_remote:'',has_token:true}),
  conn_test:async()=>({ok:status==='ligado',msg:status==='ligado'?'Ligado ao Home Assistant '+version:'Sem ligação'}),
  conn_save:async()=>({ok:false,msg:''}),
  open_bar:async()=>false,
  logout,
  change_url:()=>{ put('tok',null); setup(); },
};

function boot(){
  window.pywebview={api};
  const sc=document.createElement('script'); sc.src='app.js?v='+encodeURIComponent(VERSION); document.body.appendChild(sc);
  if(DEMO){ fetch('demo.json').then(r=>r.json()).then(d=>{ for(const x of d) states[x.entity_id]=slim(x); version='demo'; push('all',states); setStatus('ligado'); }); }
  else connect();
}

/* ── arranque ── */
const q=new URLSearchParams(location.search);
if(DEMO){ boot(); return; }
if(q.get('code')){
  const ok=q.get('state')===get('state'); put('state',null);
  history.replaceState(null,'',location.pathname);
  if(!ok){ setup('A entrada não foi confirmada. Tenta outra vez.'); return; }
  token({grant_type:'authorization_code',code:q.get('code'),client_id:HERE}).then(boot).catch(e=>setup('Não consegui entrar ('+e.message+').'));
}else if(q.get('error')){ history.replaceState(null,'',location.pathname); setup('A entrada foi cancelada.'); }
else if(get('url')&&get('tok')) boot();
else setup();
})();
