/* Casa – interface da aplicação de Windows (fala com o Home Assistant através do casa.py) */
'use strict';
const E={
  temp:'sensor.sensor_th_temperatura', hum:'sensor.sensor_th_humidade', thBat:'sensor.sensor_th_bateria',
  weather:'weather.maia', fire:'sensor.maia_risco_de_incendio', uv:'sensor.maia_indice_uv', alert:'sensor.maia_alerta_meteorologico',
  ac:'climate.sala_de_estar_ac_sala', hp:'climate.lavandaria_bomba_de_calor',
  // tomada com medição (SONOFF S60ZBTPF) onde está ligada a bomba de calor
  hpPlug:'switch.lavandaria_tomada_bomba_de_calor', hpW:'sensor.lavandaria_tomada_bomba_de_calor_potencia',
  hpKwh:'sensor.lavandaria_tomada_bomba_de_calor_resumo_entregue', hpV:'sensor.lavandaria_tomada_bomba_de_calor_tensao',
  acTurbo:'switch.sala_de_estar_ac_sala_turbo', acFan:'switch.sala_de_estar_ac_sala_xtra_fan', acLight:'switch.sala_de_estar_ac_sala_panel_light',
  tv:'media_player.sala_de_estar_tv_hisense_television_2', tvMute:'switch.sala_de_estar_tv_hisense_silenciar_2', remoteBat:'sensor.remote_control_bateria',
  echoDot:'media_player.echo_dot', echoShow:'media_player.escritorio_echo_show', echoSpot:'media_player.echo_spot', casaToda:'media_player.everywhere',
  announce:'notify.casa_toda_anuncio',
  natal:'switch.lavandaria_tomada_lavandaria', natalAuto:'automation.luzes_de_natal_horario_17_15_as_00_30',
  door:'binary_sensor.sensor_de_porta_janela', doorBat:'sensor.sensor_de_porta_janela_bateria', motionQto:'binary_sensor.echo_spot_movimento',
  dish:'sensor.cozinha_maquina_de_lavar_loica_estado_da_operacao', dishProg:'sensor.cozinha_maquina_de_lavar_loica_progresso_do_programa',
  dishEnd:'sensor.cozinha_maquina_de_lavar_loica_hora_de_fim_do_programa', dishDoor:'sensor.cozinha_maquina_de_lavar_loica_porta',
  dishSel:'select.cozinha_maquina_de_lavar_loica_programa_selecionado', dishStop:'button.cozinha_maquina_de_lavar_loica_parar_programa',
  dishOpts:[['switch.cozinha_maquina_de_lavar_loica_meia_carga','Meia carga'],['switch.cozinha_maquina_de_lavar_loica_extra_seco','Extra seco'],
            ['switch.cozinha_maquina_de_lavar_loica_higiene','Higiene'],['switch.cozinha_maquina_de_lavar_loica_silencio_a_pedido','Silêncio']],
  wash:'sensor.lavandaria_maquina_da_roupa_estado_atual', washLeft:'sensor.lavandaria_maquina_da_roupa_tempo_restante',
  washTotal:'sensor.lavandaria_maquina_da_roupa_tempo_total', washCycles:'sensor.lavandaria_maquina_da_roupa_ciclos',
  washKwh:'sensor.lavandaria_maquina_da_roupa_energia_hoje', washKwhY:'sensor.lavandaria_maquina_da_roupa_energia_ontem',
  washKwhM:'sensor.lavandaria_maquina_da_roupa_energia_este_mes', washKwhPM:'sensor.lavandaria_maquina_da_roupa_energia_no_mes_passado',
  blindEsc:'cover.estore_escritorio', blindQto:'cover.estores_quarto', blackout:'cover.blackout',
  sunRise:'sensor.sun_next_rising', sunSet:'sensor.sun_next_setting',
  backup:'sensor.backup_last_successful_automatic_backup',
  people:[{p:'person.pedro_ferreira',n:'Pedro',k:'iphone_de_pedro'},{p:'person.ines_fonseca',n:'Inês',k:'iphone_de_ines'}],
  todos:[['todo.lista_de_compras','Lista de compras','🛒'],['todo.casainesepedro_gmail_com_lista_de_compras','Compras (Alexa)','🛍️'],['todo.casainesepedro_gmail_com_lista_de_tarefas','Tarefas (Alexa)','✅']],
};
// medidores de temperatura e humidade, um por divisão
const TH=[{k:'in',n:'Sala',em:'🛋️',c:'#e8710a',t:E.temp,h:E.hum,b:E.thBat},
  {k:'qto',n:'Quarto',em:'🛏️',c:'#c2378f',t:'sensor.th_quarto_temperatura',h:'sensor.th_quarto_humidade',b:'sensor.th_quarto_bateria'},
  {k:'esc',n:'Escritório',em:'💻',c:'#12907f',t:'sensor.th_escritorio_temperatura',h:'sensor.th_escritorio_humidade',b:'sensor.th_escritorio_bateria'}];
const BLINDS=[E.blindEsc,E.blindQto,E.blackout];
const SOLID=new Set([E.blackout]);   // tecido inteiro: sem frestas

/* ═════════════ estado ═════════════ */
let ST={}, STATUS='a ligar', INFO={}, PAGE='inicio', lastHTML='', busyUntil=0, rafPending=false;
const D={};          // dados pedidos ao HA (previsão, histórico, listas, registo)
const api=()=>window.pywebview&&window.pywebview.api;
const S=id=>ST[id]||null;
const st=id=>{const s=ST[id]; return s?s.s:'unavailable';};
const at=(id,a)=>{const s=ST[id]; return s&&s.a?s.a[a]:undefined;};
const na=v=>v===undefined||v===null||v==='unknown'||v==='unavailable'||v==='';
const num=(id,d=null)=>{const v=parseFloat(st(id)); return isNaN(v)?d:v;};
const fmt=(v,d=1)=>{const n=parseFloat(v); return isNaN(n)?'--':n.toLocaleString('pt-PT',{minimumFractionDigits:d,maximumFractionDigits:d});};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=id=>at(id,'friendly_name')||id;
function call(domain,service,data){ const a=api(); if(!a){toast('Sem ligação');return;} a.call(domain,service,data||{}).then(ok=>{ if(!ok) toast('Sem ligação ao Home Assistant'); }); }
async function wsq(msg){ const a=api(); if(!a) return {ok:false,error:'sem ligação'}; return a.ws(msg); }
function toast(t){const el=document.getElementById('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>el.classList.remove('show'),2200);}
function ago(id){const s=S(id); if(!s||!s.lc) return ''; return agoT(new Date(s.lc));}
function agoT(d){const m=Math.round((Date.now()-d)/60000);
  return m<1?'agora mesmo':m<60?'há '+m+' min':m<1440?'há '+Math.round(m/60)+' h':'há '+Math.round(m/1440)+(m<2880?' dia':' dias');}
const hm=d=>d.toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'});
const TR={on:'Ligado',off:'Desligado',playing:'A tocar',paused:'Em pausa',idle:'Inativo',standby:'Em espera',open:'Aberto',closed:'Fechado',
  opening:'A abrir',closing:'A fechar',heat:'Aquecer',cool:'Arrefecer',dry:'Desumidificar',fan_only:'Ventilar',auto:'Automático',heat_cool:'Auto',
  heat_pump:'Bomba de calor',eco:'Eco',performance:'Desempenho',electric:'Elétrico',
  run:'A lavar',ready:'Pronta',finished:'Terminou',inactive:'Desligada',delayedstart:'Início diferido',pause:'Em pausa',aborting:'A cancelar',
  power_off:'Desligada',end:'Terminou',running:'A lavar',rinsing:'A enxaguar',spinning:'A centrifugar',drying:'A secar',initial:'Pronta',
  unavailable:'Indisponível',unknown:'—',home:'Em casa',not_home:'Fora',above_horizon:'Dia',below_horizon:'Noite',
  green:'Sem avisos',yellow:'Aviso amarelo',orange:'Aviso laranja',red:'Aviso vermelho',charging:'a carregar',full:'carregado',not_charging:'',unplugged:''};
const tr=s=>TR[s]??TR[String(s).toLowerCase()]??s;
const HV_EM={off:'⏻',cool:'❄️',heat:'🔥',dry:'💧',fan_only:'🌀',auto:'♻️',heat_cool:'♻️'};
const FAN={auto:'Auto',low:'Baixa',medium:'Média',middle:'Média',high:'Alta',silent:'Silêncio',turbo:'Turbo',quiet:'Silêncio',strong:'Forte',diffuse:'Difusa',focus:'Foco'};
const WX={sunny:'☀️','clear-night':'🌙',partlycloudy:'⛅',cloudy:'☁️',rainy:'🌧️',pouring:'🌧️',fog:'🌫️',snowy:'❄️','snowy-rainy':'🌨️',hail:'🌨️',windy:'💨','windy-variant':'💨',lightning:'⛈️','lightning-rainy':'⛈️',exceptional:'⚠️'};
const WX_PT={sunny:'Sol','clear-night':'Céu limpo',partlycloudy:'Pouco nublado',cloudy:'Nublado',rainy:'Chuva',pouring:'Chuva forte',fog:'Nevoeiro',snowy:'Neve','snowy-rainy':'Água-neve',hail:'Granizo',windy:'Vento','windy-variant':'Vento e nuvens',lightning:'Trovoada','lightning-rainy':'Trovoada e chuva',exceptional:'Excecional'};
const WASH_IDLE=['power_off','end','unavailable','unknown','off','ready','initial'];
const washing=()=>!WASH_IDLE.includes(String(st(E.wash)).toLowerCase());
const dishRun=()=>String(st(E.dish)).toLowerCase()==='run';
function coverPos(id){const p=at(id,'current_position'), s=st(id); return p==null?(s==='open'?100:s==='closed'?0:null):p;}

/* ═════════════ ponte HA → páginas ═════════════ */
window.HA={
  all(s){ ST=s; changed(); },
  upd(d){ for(const [k,v] of Object.entries(d)){ if(v) ST[k]=v; else delete ST[k]; } changed(); },
  conn(s){ STATUS=s; if(s==='ligado'){ for(const k in D) D[k].t=0; } changed(); },
  err(m){ toast('Home Assistant: '+m); },
};
function changed(){ bridge3d(); sched(); }
/* a Casa 3D lê window.parent.CASA_HASS como se fosse o hass do Home Assistant */
function conv(id){const s=ST[id]; if(!s) return undefined; let a=s.a||{};
  if(a.entity_picture&&a.entity_picture.startsWith('/')) a=Object.assign({},a,{entity_picture:INFO.ha_url+a.entity_picture});
  return {entity_id:id,state:s.s,attributes:a,last_changed:s.lc,last_updated:s.lu};}
let b3t=0;
function setHass3d(){ window.CASA_HASS={states:new Proxy({},{get:(_,id)=>typeof id==='string'?conv(id):undefined}),callService:(d,s,data)=>new Promise(r=>{call(d,s,data);r();})}; }
function bridge3d(){ if(!document.getElementById('frame3d').src) return; clearTimeout(b3t); b3t=setTimeout(setHass3d,120); }

/* ═════════════ páginas ═════════════ */
const PAGES=[
  {id:'inicio',em:'🏠',t:'Início'},
  {id:'casa3d',em:'🧊',t:'Casa 3D'},
  {sep:1},
  {id:'clima',em:'🌡️',t:'Clima e tempo'},
  {id:'estores',em:'🪟',t:'Estores'},
  {id:'sala',em:'📺',t:'TV e música'},
  {id:'eletro',em:'🧺',t:'Eletrodomésticos'},
  {id:'energia',em:'⚡',t:'Energia'},
  {id:'seguranca',em:'🔒',t:'Porta e sensores'},
  {sep:1},
  {id:'familia',em:'👨‍👩',t:'Família'},
  {id:'listas',em:'🛒',t:'Listas'},
  {id:'automacoes',em:'⚙️',t:'Automações'},
  {id:'dispositivos',em:'🔌',t:'Todos os dispositivos'},
  {sep:1},
  {id:'definicoes',em:'🔧',t:'Definições'},
];
function go(p){ if(!PAGES.some(x=>x.id===p)) p='inicio'; PAGE=p; lastHTML=''; document.getElementById('page').scrollTop=0;
  document.body.classList.toggle('p3d',p==='casa3d');
  if(p==='casa3d'){ const f=document.getElementById('frame3d'); if(!f.src){ f.src='casa3d.html'; setHass3d(); } }
  load(p); render(); api()&&api().remember_page(p); }
function navHTML(){
  const badge={inicio:alertsCount()?`<span class="dot"></span>`:'', automacoes:`<span class="cnt">${ids('automation').filter(i=>st(i)==='on').length}</span>`,
    definicoes:updates().length?`<span class="cnt">${updates().length}</span>`:''};
  return PAGES.map(p=>p.sep?'<div class="navsep"></div>':`<button class="nav ${PAGE===p.id?'on':''}" data-go="${p.id}"><span class="em">${p.em}</span>${p.t}${badge[p.id]||''}</button>`).join('');
}
const ids=dom=>Object.keys(ST).filter(i=>i.startsWith(dom+'.'));
const updates=()=>ids('update').filter(i=>st(i)==='on');

/* ── cartões ── */
const sec=t=>`<div class="sec">${t}</div>`;
const tog=(on,a,extra='')=>`<button class="tog ${on?'on':''}" data-a="${a}" ${extra}></button>`;
function hd(t,sub,act=''){return `<div class="hd"><div><h1>${t}</h1>${sub?`<div class="sub">${sub}</div>`:''}</div>${act?`<div class="act">${act}</div>`:''}</div>`;}

function cClimate(id,title,em,extras=[]){
  const s=st(id); if(na(s)) return `<div class="card"><div class="row"><div class="ico">${em}</div><div class="grow"><div class="ti">${title}</div><div class="st">Indisponível</div></div></div></div>`;
  const on=s!=='off', cur=at(id,'current_temperature'), tgt=at(id,'temperature'), step=at(id,'target_temp_step')||0.5;
  const cls=!on?'':(s==='cool'?'cool':'warm');
  const modes=(at(id,'hvac_modes')||[]).filter(m=>m!=='off');
  const fans=at(id,'fan_modes')||[], fan=at(id,'fan_mode'), sw=at(id,'swing_modes')||[], swm=at(id,'swing_mode');
  const pre=at(id,'preset_modes')||[], prm=at(id,'preset_mode');
  return `<div class="card"><div class="row"><div class="ico ${cls}">${em}</div>
    <div class="grow"><div class="ti">${title}</div><div class="st">${tr(s)}${cur!=null?' · está '+fmt(cur)+' °C':''}${at(id,'hvac_action')&&on?' · '+tr(at(id,'hvac_action')):''}</div></div>
    ${tog(on,'climtog',`data-e="${id}"`)}</div>
    ${tgt!=null?`<div class="tgt"><button data-a="climt" data-e="${id}" data-d="${-step}">−</button><div class="v"><b>${fmt(tgt,step<1?1:0)}°</b><div>${on?'pretendido':'desligado'}</div></div><button data-a="climt" data-e="${id}" data-d="${step}">+</button></div>`:''}
    <div class="btns">${modes.map(m=>`<button class="b ${m==='cool'?'cool':m==='heat'?'warm':''} ${s===m?'on':''}" data-a="climmode" data-e="${id}" data-m="${m}">${HV_EM[m]||'•'} ${tr(m)}</button>`).join('')}</div>
    ${fans.length?`<div class="st" style="margin-top:14px">Ventoinha</div><div class="btns" style="margin-top:6px">${fans.map(f=>`<button class="b sm ${fan===f?'on':''}" data-a="climfan" data-e="${id}" data-m="${esc(f)}">${FAN[f]||esc(f)}</button>`).join('')}</div>`:''}
    ${sw.length>1?`<div class="st" style="margin-top:14px">Lâminas</div><div class="btns" style="margin-top:6px">${sw.map(f=>`<button class="b sm ${swm===f?'on':''}" data-a="climswing" data-e="${id}" data-m="${esc(f)}">${esc(({off:'Paradas',vertical:'Vertical',horizontal:'Horizontal',both:'Ambas',on:'A mexer'})[f]||f)}</button>`).join('')}</div>`:''}
    ${pre.length?`<div class="st" style="margin-top:14px">Modo</div><div class="btns" style="margin-top:6px">${pre.map(f=>`<button class="b sm ${prm===f?'on':''}" data-a="climpreset" data-e="${id}" data-m="${esc(f)}">${esc(tr(f))}</button>`).join('')}</div>`:''}
    ${extras.filter(([e])=>S(e)).map(([e,l])=>`<div class="opt"><div class="grow">${l}</div>${tog(st(e)==='on','toggle',`data-e="${e}"`)}</div>`).join('')}
  </div>`;
}
/* janela desenhada com o estore à altura real (anima quando mexe) */
/* 0% = fechado. Ao abrir, primeiro afastam-se as lâminas (aparecem as frestas) e só depois o estore sobe. */
const BL_GAP=10;
const blindH=(p,so)=>so?100-p:p<=BL_GAP?100:Math.round((100-p)*100/(100-BL_GAP)*10)/10;
const blindG=(p,so)=>so?0:Math.min(1,Math.max(0,p/BL_GAP));
const blindCss=(p,so)=>`height:${blindH(p,so)}%;--g:${blindG(p,so)}`;
function setBlind(bl,p){ const so=bl.classList.contains('fabric'); bl.style.height=blindH(p,so)+'%'; bl.style.setProperty('--g',blindG(p,so)); bl.dataset.p=p; }
function winVis(id,pos,mv,s){
  const day=st('sun.sun')!=='below_horizon', wc=st(E.weather);
  const wx=WX[wc==='clear-night'&&day?'sunny':wc]||(day?'☀️':'🌙');
  return `<div class="win ${day?'day':'night'}"><div class="box"></div>
    <div class="glass" data-a="winpos" data-e="${id}" title="Clica na janela para pôr o estore a essa altura">
      <span class="sky">${wx}</span>${day?'':'<i class="stars"></i>'}
      <div class="blind${SOLID.has(id)?' fabric':''}" data-bl="${id}" data-p="${pos}" style="${blindCss(pos,SOLID.has(id))}">${SOLID.has(id)?'':'<i class="slits"></i>'}${mv?`<b class="arrow">${s==='opening'?'▲':'▼'}</b>`:''}</div>
      <div class="mull"></div></div><div class="sill"></div></div>`;
}
function cCover(id,title,vis){
  const s=st(id), p=coverPos(id), pos=p??0, mv=s==='opening'||s==='closing';
  const body=coverBody(id,title,s,p,pos,mv);
  return vis?`<div class="card"><div class="cv">${winVis(id,pos,mv,s)}<div class="grow">${body}</div></div></div>`:`<div class="card">${body}</div>`;
}
function coverBody(id,title,s,p,pos,mv){
  return `<div class="row"><div class="ico ${pos>0?'on':''}">${SOLID.has(id)?'🕶️':'🪟'}</div>
    <div class="grow"><div class="ti">${title}</div><div class="st">${na(s)?'Indisponível':mv?tr(s):pos===0?'Fechado':pos===100?'Aberto':'Aberto '+pos+'%'} · ${ago(id)}</div></div>
    <div class="big">${p==null?'--':pos}<small>%</small></div></div>
    <input class="slider" type="range" min="0" max="100" step="5" value="${pos}" style="--p:${pos}%" data-a="cover" data-e="${id}">
    <div class="btns"><button class="b" data-a="svc" data-s="cover.open_cover" data-e="${id}">▲ Abrir</button>
    <button class="b" data-a="svc" data-s="cover.stop_cover" data-e="${id}">■ Parar</button>
    <button class="b" data-a="svc" data-s="cover.close_cover" data-e="${id}">▼ Fechar</button></div>
    <div class="btns">${[25,50,75].map(v=>`<button class="b sm ${pos===v?'on':''}" style="flex:1" data-a="pos" data-e="${id}" data-v="${v}">${v}%</button>`).join('')}</div>`;
}
function cSwitch(id,title,em,sub){
  const on=st(id)==='on';
  return `<div class="card"><div class="row"><div class="ico ${on?'on':''}">${em}</div><div class="grow"><div class="ti">${title}</div><div class="st">${sub||(na(st(id))?'Indisponível':tr(st(id))+' · '+ago(id))}</div></div>
    ${tog(on,'toggle',`data-e="${id}"`)}</div></div>`;
}
/* Alexas (integração oficial alexa_devices): só volume / silenciar / parar / tocar media.
   Tocar, pausa e seguinte vão como comando de texto, como se falasses com a Alexa. */
const MF={PAUSE:1,VOL:4,MUTE:8,PREV:16,NEXT:32,STOP:4096,PLAY:16384};
const has=(id,f)=>((at(id,'supported_features')||0)&f)===f;
function cMedia(id,title,em){
  const s=st(id), off=na(s), vol=at(id,'volume_level'), muted=at(id,'is_volume_muted'), t=at(id,'media_title'), ar=at(id,'media_artist'), pic=at(id,'entity_picture');
  const img=pic?`<img src="${esc(pic.startsWith('/')?INFO.ha_url+pic:pic)}" style="width:42px;height:42px;border-radius:10px;object-fit:cover">`:`<div class="ico ${s==='playing'?'on':''}">${em}</div>`;
  const dis=off?'disabled':'';
  const btn=(lbl,svc,cmd,tip)=>`<button class="b" ${dis} title="${tip}" data-a="media" data-e="${id}" data-s="${svc}" data-c="${esc(cmd)}">${lbl}</button>`;
  const playing=s==='playing';
  return `<div class="card"><div class="row">${img}<div class="grow"><div class="ti">${title}</div>
    <div class="st">${off?'Indisponível':t?esc(t)+(ar?' · '+esc(ar):''):tr(s)}</div></div>
    ${has(id,MF.MUTE)&&!off?`<button class="b sm ${muted?'on':''}" title="Silenciar" data-a="mute" data-e="${id}">${muted?'🔇':'🔈'}</button>`:''}</div>
    <div class="btns">${btn('⏮',has(id,MF.PREV)?'media_previous_track':'','música anterior','Anterior')}
    ${playing?btn('⏸ Pausa',has(id,MF.PAUSE)?'media_pause':'','pausa','Pausa'):btn('▶ Tocar',has(id,MF.PLAY)?'media_play':'','toca música','Tocar música')}
    ${btn('⏭',has(id,MF.NEXT)?'media_next_track':'','próxima música','Seguinte')}
    ${playing&&has(id,MF.STOP)?btn('■',`media_stop`,'','Parar'):''}</div>
    ${vol!=null&&!off?`<div class="row" style="margin-top:12px"><span class="muted">🔈</span><input class="slider" style="margin:0;--p:${Math.round(vol*100)}%" type="range" min="0" max="100" step="5" value="${Math.round(vol*100)}" data-a="vol" data-e="${id}"><span class="muted" style="width:34px;text-align:right">${Math.round(vol*100)}%</span></div>`:''}
    ${off?'':`<div class="add" style="display:flex;gap:8px;margin-top:12px"><input class="inp" id="ask-${id}" placeholder="Pedir à Alexa… (ex.: toca rádio comercial)" data-enter="ask" data-e="${id}"><button class="b sm" data-a="ask" data-e="${id}">Enviar</button></div>`}</div>`;
}
const DEVID={};
async function deviceOf(id){
  if(DEVID[id]) return DEVID[id];
  const r=await wsq({type:'config/entity_registry/get',entity_id:id});
  return DEVID[id]=r&&r.ok&&r.result?r.result.device_id:null;
}
async function alexaSay(id,cmd){
  const dev=await deviceOf(id);
  if(!dev){ toast('Não encontrei esta Alexa no Home Assistant'); return; }
  call('alexa_devices','send_text_command',{device_id:dev,text_command:cmd});
  toast('🗣️ «'+cmd+'»');
}
function annTarget(){ return [E.announce,'notify.everywhere_anuncio','notify.echo_dot_anuncio'].find(e=>S(e)&&!na(st(e)))||'notify.everywhere_anuncio'; }
function kpi(k,v,s=''){return `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div>${s?`<div class="s">${s}</div>`:''}</div>`;}

/* ── avisos (início) ── */
function alertsList(){
  const L=[];
  if(st(E.door)==='on') L.push(['red','🚪','Porta de entrada aberta',ago(E.door)]);
  const al=st(E.alert); if(!na(al)&&!['green','0','Sem alertas'].includes(al)) L.push([/red|vermelh|orange|laranj/i.test(al)?'red':'gold','⚠️','IPMA: '+tr(al),at(E.alert,'awareness_type')||at(E.alert,'text')||'']);
  const fr=num(E.fire); if(fr!=null&&fr>=3) L.push([fr>=4?'red':'gold','🔥','Risco de incêndio '+(['','reduzido','moderado','elevado','muito elevado','máximo'][fr]||fr),'IPMA – Maia']);
  const uv=num(E.uv); if(uv!=null&&uv>=6) L.push(['gold','🕶️','Índice UV '+fmt(uv,0)+' – protege-te do sol','']);
  if(washing()){ const m=num(E.washLeft); L.push(['blue','👕','Máquina da roupa: '+tr(st(E.wash)),m?'faltam '+minTxt(m):'']); }
  else if(String(st(E.wash)).toLowerCase()==='end') L.push(['ok','👕','A roupa está lavada','Terminou '+ago(E.wash)]);
  if(dishRun()) L.push(['blue','🍽️','Máquina da loiça a lavar',fmt(num(E.dishProg,0),0)+'%'+dishEndTxt()]);
  for(const p of E.people){ const b=num('sensor.'+p.k+'_battery_level'); if(b!=null&&b<20&&!/charg/i.test(st('sensor.'+p.k+'_battery_state'))) L.push(['gold','🔋',`iPhone de ${p.n} com ${b}% de bateria`,'']); }
  for(const [id,n] of [[E.doorBat,'sensor da porta'],...TH.map(r=>[r.b,'sensor TH ('+r.n.toLowerCase()+')']),[E.remoteBat,'comando IR']]){ const b=num(id); if(b!=null&&b<15) L.push(['gold','🪫',`Bateria fraca no ${n} (${b}%)`,'']); }
  if(updates().length) L.push(['blue','⬆️',updates().length+' atualizaç'+(updates().length>1?'ões':'ão')+' do Home Assistant','Vê em Definições']);
  return L;
}
const alertsCount=()=>alertsList().filter(a=>a[0]==='red').length;
function minTxt(m){m=Math.round(m); return m>=60?Math.floor(m/60)+' h '+String(m%60).padStart(2,'0'):m+' min';}
function dishEndTxt(){const e=st(E.dishEnd); if(na(e)) return ''; const d=new Date(e); return isNaN(d)?'':' · acaba às '+hm(d);}
function kwh(id){const v=num(id); if(v==null) return '--'; const u=at(id,'unit_of_measurement')||'kWh'; return u==='Wh'?(v>=1000?fmt(v/1000,2)+' kWh':fmt(v,0)+' Wh'):fmt(v,2)+' '+u;}
function prog(o){const s=String(o).replace(/^.*?program_/,'').replace(/_/g,' '); const m=s.match(/^(.*?)\s*(\d+)$/); const n=m?m[1]+' '+m[2]+'°':s; return n.charAt(0).toUpperCase()+n.slice(1);}
function greet(){const h=new Date().getHours(); return h<6?'Boa noite':h<13?'Bom dia':h<20?'Boa tarde':'Boa noite';}

/* ════════ Início ════════ */
function pInicio(){
  const w=E.weather, wc=st(w), now=new Date();
  const al=alertsList();
  const people=E.people.map(p=>{const home=st(p.p)==='home'; return `<span class="pill ${home?'ok':''}">${home?'🏠':'📍'} ${p.n}${home?'':' · '+esc(tr(st(p.p)))}</span>`;}).join(' ');
  const q=[];
  const acOn=!['off'].includes(st(E.ac))&&!na(st(E.ac));
  q.push(qb('ac',acOn?(st(E.ac)==='cool'?'cool':'warm'):'', '❄️','Ar condicionado',acOn?tr(st(E.ac))+' · '+fmt(at(E.ac,'temperature'),0)+'°':'Desligado'));
  q.push(qb('natal',st(E.natal)==='on'?'on':'','🎄','Luzes de Natal',st(E.natal)==='on'?'Ligadas':'Desligadas'));
  const bp=BLINDS.map(coverPos), allOpen=bp.every(p=>p>0);
  q.push(qb('blinds',allOpen?'on':'','🪟',allOpen?'Fechar estores':'Abrir estores',`Escritório ${bp[0]??'--'}% · Quarto ${bp[1]??'--'}% · Sala ${bp[2]??'--'}%`));
  const tvOn=!['off','standby'].includes(st(E.tv))&&!na(st(E.tv));
  q.push(qb('tv',tvOn?'on':'','📺','TV da sala',tvOn?tr(st(E.tv)):'Desligada'));
  q.push(qb('hp',st(E.hp)!=='off'&&!na(st(E.hp))?'warm':'','♨️','Água quente',(na(st(E.hp))?'Indisponível':st(E.hp)==='off'?'Desligada':fmt(at(E.hp,'temperature'),0)+'° · '+tr(st(E.hp)))+(num(E.hpW)!=null?' · '+wTxt(num(E.hpW)):'')));
  q.push(qb('door',st(E.door)==='on'?'alert':'','🚪','Porta de entrada',(st(E.door)==='on'?'Aberta':'Fechada')+' · '+ago(E.door)));
  return hd(`${greet()}!`,now.toLocaleDateString('pt-PT',{weekday:'long',day:'numeric',month:'long'})+' · '+people)+
  `<div class="hero">
    <div class="card wx"><div class="row" style="gap:20px"><div class="em">${WX[wc]||'🌤️'}</div>
      <div class="grow"><div class="st">Lá fora · IPMA Maia</div><div class="big" style="font-size:52px">${fmt(at(w,'temperature'))}<small>°C</small></div>
      <div class="st" style="font-size:14px;color:#4a5568">${WX_PT[wc]||tr(wc)} · 💧 ${fmt(at(w,'humidity'),0)}% · 💨 ${fmt(at(w,'wind_speed'),0)} ${at(w,'wind_speed_unit')||'km/h'}</div></div>
      <div class="inside"><div class="st">Dentro de casa</div>${TH.map(r=>`<div class="rm"><span>${r.em} ${r.n}</span><b>${fmt(st(r.t))}°</b><small>💧 ${fmt(st(r.h),0)}%</small></div>`).join('')}</div></div>
      ${fcStrip(5)}
    </div>
    <div class="card alerts"><h3>Agora <span class="r">${al.length?al.length+' aviso'+(al.length>1?'s':''):''}</span></h3>
      ${al.length?al.map(([c,em,t,s])=>`<div class="al ${c}"><span style="font-size:20px">${em}</span><div class="grow"><div class="ti" style="font-size:14px;white-space:normal">${esc(t)}</div>${s?`<div class="st">${esc(s)}</div>`:''}</div></div>`).join(''):
      `<div class="al ok"><span style="font-size:20px">✅</span><div class="grow"><div class="ti" style="font-size:14px">Está tudo tranquilo</div><div class="st">Porta fechada, sem avisos do IPMA</div></div></div>`}
    </div>
  </div>
  <div class="quick">${q.join('')}</div>
  ${sec('Eletrodomésticos e energia')}
  <div class="grid k">
    ${kpi('👕 Máquina da roupa',esc(tr(st(E.wash))),washing()&&num(E.washLeft)?'faltam '+minTxt(num(E.washLeft)):'energia hoje '+kwh(E.washKwh))}
    ${kpi('🍽️ Máquina da loiça',esc(tr(st(E.dish))),dishRun()?fmt(num(E.dishProg,0),0)+'%'+dishEndTxt():ago(E.dish))}
    ${S(E.hpW)?kpi('♨️ Bomba de calor',num(E.hpW)!=null?wTxt(num(E.hpW)):'--',st(E.hpPlug)==='off'?'tomada desligada':'agora · '+kwhTxt(hpToday())+' hoje'):''}
    ${kpi('☀️ Sol',st(E.sunRise)&&!na(st(E.sunRise))?hm(new Date(st(E.sunRise))):'--','pôr do sol '+(na(st(E.sunSet))?'--':hm(new Date(st(E.sunSet)))))}
    ${kpi('🕶️ Índice UV',fmt(st(E.uv),0),'🔥 risco de incêndio '+fmt(st(E.fire),0)+' / 5')}
  </div>`;
}
function qb(a,cls,em,t,s){return `<button class="qb ${cls}" data-a="quick" data-q="${a}"><div class="ico ${cls==='alert'?'red':cls}">${em}</div><div><b>${t}</b><small>${esc(s)}</small></div></button>`;}

/* ════════ Clima e tempo ════════ */
function fcStrip(n){
  const f=D.fc&&D.fc.daily; if(!f||!f.length) return '';
  return `<div class="fc" style="margin-top:18px">${f.slice(0,n).map(d=>{const dt=new Date(d.datetime);
    return `<div class="d"><small>${dt.toDateString()===new Date().toDateString()?'Hoje':dt.toLocaleDateString('pt-PT',{weekday:'short'})}</small><div class="em">${WX[d.condition==='clear-night'?'sunny':d.condition]||'🌤️'}</div>
    <b>${fmt(d.temperature,0)}°</b> <small>${d.templow!=null?fmt(d.templow,0)+'°':''}</small>${d.precipitation_probability!=null?`<div><small>💧 ${fmt(d.precipitation_probability,0)}%</small></div>`:''}</div>`;}).join('')}</div>`;
}
function pClima(){
  const w=E.weather, a=(S(w)||{}).a||{};
  const hr=D.fc&&D.fc.hourly||[];
  return hd('Clima e tempo','Ar condicionado, água quente e a previsão do IPMA para a Maia')+
  `<div class="grid k">
    ${TH.map(r=>kpi(r.em+' '+r.n,fmt(st(r.t))+'<small> °C</small>','💧 '+fmt(st(r.h),0)+'% humidade')).join('')}
    ${kpi((WX[st(w)]||'🌤️')+' Lá fora',fmt(a.temperature)+'<small> °C</small>',(WX_PT[st(w)]||'')+' · 💧 '+fmt(a.humidity,0)+'%')}
    ${kpi('💨 Vento',fmt(a.wind_speed,0)+'<small> '+(a.wind_speed_unit||'km/h')+'</small>',a.wind_bearing==null?'':isNaN(+a.wind_bearing)?'de '+esc(a.wind_bearing):'de '+rumo(a.wind_bearing))}
    ${kpi('🌡️ Pressão',fmt(a.pressure,0)+'<small> '+(a.pressure_unit||'hPa')+'</small>','')}
    ${kpi('🕶️ Índice UV',fmt(st(E.uv),0),uvTxt(num(E.uv)))}
    ${kpi('🔥 Risco de incêndio',fmt(st(E.fire),0)+'<small> / 5</small>',(['','Reduzido','Moderado','Elevado','Muito elevado','Máximo'][num(E.fire,0)]||''))}
  </div>
  <div class="grid g2" style="margin-top:16px">
    ${cClimate(E.ac,'Ar condicionado da sala','❄️',[[E.acTurbo,'⚡ Turbo'],[E.acFan,'🌀 Ventilação extra'],[E.acLight,'💡 Luz do painel']])}
    ${cClimate(E.hp,'Bomba de calor (água quente)','♨️')}
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>🌡️ Temperatura – últimas 24 h</h3>${chartHTML('t')}</div>
    <div class="card"><h3>💧 Humidade – últimas 24 h</h3>${chartHTML('h')}</div>
  </div>
  <div class="card" style="margin-top:16px"><h3>📅 Previsão IPMA · próximos dias<span class="r muted">${D.fc&&D.fc.t?'atualizada '+agoT(D.fc.t):''}</span></h3>
    ${fcStrip(10)||'<div class="empty">A pedir a previsão ao Home Assistant…</div>'}
    ${hr.length?`<div class="st" style="margin:16px 0 8px">Próximas horas</div><div class="hr">${hr.slice(0,24).map(h=>{const d=new Date(h.datetime);
      return `<div class="h"><div class="muted">${String(d.getHours()).padStart(2,'0')}h</div><div class="em">${WX[h.condition]||'🌤️'}</div><b>${fmt(h.temperature,0)}°</b>${h.precipitation_probability!=null?`<div class="muted">${fmt(h.precipitation_probability,0)}%</div>`:''}</div>`;}).join('')}</div>`:''}
  </div>`;
}
const rumo=b=>['norte','nordeste','este','sudeste','sul','sudoeste','oeste','noroeste'][Math.round(((+b%360)+360)%360/45)%8];
const uvTxt=u=>u==null?'':u<3?'Baixo':u<6?'Moderado':u<8?'Alto':u<11?'Muito alto':'Extremo';

/* ── gráficos (SVG, uma escala por gráfico) ── */
const serOf=u=>[...TH.map(r=>({id:r.k,n:r.n,c:r.c,u})),{id:'out',n:'Lá fora',c:'#2b7de9',u}];
const SER={t:serOf('°C'),h:serOf('%')};
function chartHTML(k){
  const H=D.hist&&D.hist.series; if(!H) return '<div class="empty">A carregar o histórico…</div>';
  const ser=SER[k].map(s=>({...s,pts:H[k][s.id]||[]})).filter(s=>s.pts.length);
  if(!ser.length) return '<div class="empty">Sem histórico para mostrar.</div>';
  const W=560,Hh=190,L=34,R=10,T=10,B=24, t1=Date.now(), t0=t1-864e5;
  let lo=Infinity,hi=-Infinity; ser.forEach(s=>s.pts.forEach(p=>{lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);}));
  const pad=Math.max(1,(hi-lo)*.12); lo=Math.floor(lo-pad); hi=Math.ceil(hi+pad);
  const X=t=>L+(t-t0)/(t1-t0)*(W-L-R), Y=v=>T+(1-(v-lo)/(hi-lo))*(Hh-T-B);
  const step=Math.max(1,Math.ceil((hi-lo)/4)); let grid='';
  for(let v=Math.ceil(lo/step)*step; v<=hi; v+=step) grid+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6eaf0"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end" fill="#7a8496" font-size="11">${v}</text>`;
  for(let h=0;h<=24;h+=6){const t=t0+h*36e5, d=new Date(t); grid+=`<text x="${X(t)}" y="${Hh-6}" text-anchor="middle" fill="#7a8496" font-size="11">${h===24?'agora':String(d.getHours()).padStart(2,'0')+'h'}</text>`;}
  const paths=ser.map(s=>{const pts=s.pts.filter(p=>p[0]>=t0); if(s.pts.length&&(!pts.length||pts[0][0]>t0)){const prev=s.pts.filter(p=>p[0]<t0).pop(); if(prev) pts.unshift([t0,prev[1]]);}
    pts.push([t1,pts.length?pts[pts.length-1][1]:null]); return `<path d="${pts.filter(p=>p[1]!=null).map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;}).join('');
  CH[k]={ser,X,Y,t0,t1,W,L,R};
  return `<div class="lg">${ser.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')}</div>
  <div class="chart" data-ch="${k}"><svg viewBox="0 0 ${W} ${Hh}">${grid}${paths}<line class="xh" x1="0" x2="0" y1="${T}" y2="${Hh-B}" stroke="#7a8496" stroke-dasharray="3 3" visibility="hidden"/>${ser.map((s,i)=>`<circle class="dt${i}" r="4.5" fill="${s.c}" stroke="#ffffff" stroke-width="2" visibility="hidden"/>`).join('')}</svg><div class="tip"></div></div>`;
}
const CH={};
function valAt(pts,t){let v=null; for(const p of pts){ if(p[0]>t) break; v=p[1]; } return v;}
document.addEventListener('mousemove',e=>{
  const c=e.target.closest&&e.target.closest('.chart'); document.querySelectorAll('.chart').forEach(o=>{ if(o!==c){ const tp=o.querySelector('.tip'); tp.style.display='none'; o.querySelectorAll('.xh,circle').forEach(n=>n.setAttribute('visibility','hidden')); } });
  if(!c) return; const k=c.dataset.ch, m=CH[k]; if(!m) return; const svg=c.querySelector('svg'), r=svg.getBoundingClientRect();
  const sx=(e.clientX-r.left)*m.W/r.width; if(sx<m.L||sx>m.W-m.R) return;
  const t=m.t0+(sx-m.L)/(m.W-m.L-m.R)*(m.t1-m.t0);
  svg.querySelector('.xh').setAttribute('x1',sx); svg.querySelector('.xh').setAttribute('x2',sx); svg.querySelector('.xh').setAttribute('visibility','visible');
  let rows=''; m.ser.forEach((s,i)=>{const v=valAt(s.pts,t), dt=svg.querySelector('.dt'+i); if(v==null){dt.setAttribute('visibility','hidden');return;}
    dt.setAttribute('cx',sx); dt.setAttribute('cy',m.Y(v)); dt.setAttribute('visibility','visible'); rows+=`<div><i style="background:${s.c}"></i>${s.n}: <b>${fmt(v)} ${s.u}</b></div>`;});
  const tp=c.querySelector('.tip'); tp.innerHTML=`<div class="muted" style="margin-bottom:3px">${hm(new Date(t))}</div>${rows}`; tp.style.display='block';
  tp.style.left=(sx*r.width/m.W)+'px'; tp.style.top=(e.clientY-r.top-12)+'px';
});

/* ════════ Estores ════════ */
function pEstores(){
  return hd('Estores','100% = totalmente aberto',`<button class="b sm" data-a="allc" data-s="open_cover">▲ Abrir todos</button><button class="b sm" data-a="allpos" data-v="50">↕ Todos a meio</button><button class="b sm" data-a="allc" data-s="close_cover">▼ Fechar todos</button><button class="b sm" data-a="allc" data-s="stop_cover">■ Parar</button>`)+
  `<div class="grid g2">${cCover(E.blindEsc,'Estore do escritório',1)}${cCover(E.blindQto,'Estores do quarto',1)}${cCover(E.blackout,'Blackout da sala',1)}</div>`;
}

/* ════════ TV e música ════════ */
function pSala(){
  const s=st(E.tv), on=!['off','standby'].includes(s)&&!na(s);
  const k=(b,em,t,cls='')=>`<button class="b ${cls}" data-a="tv" data-k="${b}"><span>${em}</span>${t}</button>`;
  return hd('TV e música','Comando da TV Hisense (infravermelhos) e as Alexas da casa')+
  `<div class="grid g2">
   <div class="card"><div class="row"><div class="ico ${on?'on':''}">📺</div><div class="grow"><div class="ti">TV Hisense da sala</div><div class="st">${tr(s)}${at(E.tv,'source')?' · '+esc(at(E.tv,'source')):''}${at(E.tv,'media_title')?' · '+esc(at(E.tv,'media_title')):''}</div></div>
     ${k('ligar','⏻','Ligar / desligar','red')}</div>
     <div class="remote">${k('home','🏠','Home')}${k('menu','☰','Menu')}${k('voltar','↩','Voltar')}${k('sair','✖','Sair')}</div>
     <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;width:240px;margin:14px auto">
       <span></span>${k('cima','▲','')}<span></span>${k('esquerda','◀','')}${k('ok','●','OK','pri')}${k('direita','▶','')}<span></span>${k('baixo','▼','')}<span></span></div>
     <div class="remote">${k('vol_menos','🔉','Vol −')}${k('vol_mais','🔊','Vol +')}${k('canal_menos','⏬','Canal −')}${k('canal_mais','⏫','Canal +')}
       ${k('mute','🔇','Mute')}${k('fonte','📥','Fonte')}${k('guia','📖','Guia')}${k('tv_direto','📡','TV direto')}
       ${k('netflix','🎬','Netflix')}${k('youtube','▶️','YouTube')}${k('prime_video','📦','Prime')}${k('disney_plus','✨','Disney+')}
       ${k('recuar','⏪','')}${k('play_pausa','⏯','')}${k('avancar','⏩','')}${k('stop','⏹','')}</div>
     <details style="margin-top:12px"><summary class="muted" style="cursor:pointer">Números e mais botões</summary>
       <div class="remote">${[1,2,3,4,5,6,7,8,9,0].map(n=>k('num_'+n,n,'')).join('')}${k('lista_canais','📋','Canais')}${k('info','ℹ️','Info')}
       ${k('vermelho','🔴','')}${k('verde','🟢','')}${k('amarelo','🟡','')}${k('azul','🔵','')}${k('legendas','💬','Legendas')}${k('idioma','🌐','Idioma')}${k('apps','📱','Apps')}${k('pesquisa','🔍','Pesquisa')}
       ${k('modo_imagem','🖼️','Imagem')}${k('modo_som','🎚️','Som')}${k('sleep','💤','Sleep')}${k('gravar','⏺','Gravar')}</div></details>
   </div>
   <div>
     <div class="card"><h3>📢 Anunciar em todas as Alexas</h3><div class="todo"><div class="add"><input class="inp" id="ann" placeholder="Ex.: O jantar está pronto!" data-enter="announce"><button class="b sm pri" data-a="announce">Anunciar</button></div></div>
       <div class="btns" style="margin-top:0">${['O jantar está pronto!','Vou sair, até já!','Hora de deitar 😴'].map(t=>`<button class="b sm" data-a="announce" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
     <div style="margin-top:16px">${cSwitch(E.natal,'Luzes de Natal','🎄',(st(E.natal)==='on'?'Ligadas':'Desligadas')+' · horário automático '+(st(E.natalAuto)==='on'?'ativo (17:15 → 00:30)':'desligado'))}</div>
   </div>
  </div>
  ${sec('Alexas')}
  <div class="grid">${cMedia(E.echoDot,'Echo Dot (sala)','🔊')}${cMedia(E.echoShow,'Echo Show (escritório)','🖥️')}${cMedia(E.echoSpot,'Echo Spot (quarto)','⏰')}${cMedia(E.casaToda,'Todas as Alexas','🏠')}</div>
  ${sec('Alarmes e temporizadores')}
  <div class="grid">${[['echo_dot','Echo Dot'],['escritorio_echo_show','Echo Show'],['echo_spot','Echo Spot']].map(([k,n])=>{
    const row=(id,em,l)=>{const v=st('sensor.'+k+'_'+id); const d=new Date(v); return `<div class="it"><span>${em}</span><div class="grow">${l}</div><span class="muted">${na(v)||isNaN(d)?'—':d.toLocaleString('pt-PT',{weekday:'short',hour:'2-digit',minute:'2-digit'})}</span></div>`;};
    return `<div class="card"><h3>${n}</h3><div class="list">${row('proximo_alarme','⏰','Próximo alarme')}${row('proximo_temporizador','⏲️','Temporizador')}${row('proximo_lembrete','📝','Lembrete')}</div></div>`;}).join('')}</div>`;
}

/* ════════ Eletrodomésticos ════════ */
function pEletro(){
  const ws=st(E.wash), run=washing(), left=num(E.washLeft), tot=num(E.washTotal);
  const dsel=at(E.dishSel,'options')||[];
  return hd('Eletrodomésticos','Máquinas da roupa e da loiça, tomada da lavandaria e água quente')+
  `<div class="grid g2">
    <div class="card"><div class="row"><div class="ico ${run?'blue':String(ws).toLowerCase()==='end'?'green':''}">👕</div><div class="grow"><div class="ti">Máquina da roupa</div>
      <div class="st">${esc(tr(ws))}${run&&left?' · faltam '+minTxt(left):''} · ${ago(E.wash)}</div></div></div>
      ${run&&left!=null&&tot?`<div class="bar"><i style="width:${Math.max(3,Math.round(100*(1-left/tot)))}%"></i></div>`:''}
      <div class="grid k" style="margin-top:14px;grid-template-columns:repeat(4,1fr)">${[['Hoje',E.washKwh],['Ontem',E.washKwhY],['Este mês',E.washKwhM],['Mês passado',E.washKwhPM]].map(([l,id])=>`<div><div class="st">${l}</div><b>${kwh(id)}</b></div>`).join('')}</div>
      <div class="st" style="margin-top:12px">${!na(st(E.washCycles))?'🔁 '+st(E.washCycles)+' lavagens no total':''}</div></div>
    <div class="card"><div class="row"><div class="ico ${dishRun()?'blue':''}">🍽️</div><div class="grow"><div class="ti">Máquina da loiça</div>
      <div class="st">${esc(tr(st(E.dish)))}${dishRun()?' · '+fmt(num(E.dishProg,0),0)+'%'+dishEndTxt():''} · porta ${/open|abert/i.test(st(E.dishDoor))?'aberta':'fechada'}</div></div>
      ${dishRun()?`<button class="b sm red" data-a="press" data-e="${E.dishStop}">⏹ Parar</button>`:''}</div>
      ${dishRun()?`<div class="bar"><i style="width:${num(E.dishProg,0)}%"></i></div>`:''}
      ${dsel.length?`<div class="row" style="margin-top:14px"><span class="muted">Programa</span><select class="sel grow" data-a="select" data-e="${E.dishSel}">${dsel.map(o=>`<option value="${esc(o)}" ${o===st(E.dishSel)?'selected':''}>${esc(prog(o))}</option>`).join('')}</select></div>`:''}
      ${E.dishOpts.filter(([e])=>S(e)).map(([e,l])=>`<div class="opt"><div class="grow">${l}</div>${tog(st(e)==='on','toggle',`data-e="${e}"`)}</div>`).join('')}
      <div class="st" style="margin-top:6px">Para arrancar, carrega no botão de início remoto na própria máquina.</div></div>
  </div>
  <div class="grid g2" style="margin-top:16px">${cSwitch(E.natal,'Tomada da lavandaria (luzes de Natal)','🔌')}${cHpPlug()}</div>
  <div class="grid g2" style="margin-top:16px">${cClimate(E.hp,'Bomba de calor (água quente)','♨️')}</div>`;
}
/* tomada com medição da bomba de calor: desligá-la corta a corrente à bomba, por isso pede confirmação */
function cHpPlug(){
  if(!S(E.hpPlug)&&!S(E.hpW)) return '';
  const s=st(E.hpPlug), on=s==='on', w=num(E.hpW);
  return `<div class="card"><div class="row"><div class="ico ${on&&w>20?'warm':on?'on':''}">🔌</div><div class="grow"><div class="ti">Tomada da bomba de calor</div>
    <div class="st">${na(s)?'Indisponível':on?'Ligada':'Desligada — a bomba de calor está sem corrente'} · ${ago(E.hpPlug)}</div></div>
    ${tog(on,'hpplug',`data-e="${E.hpPlug}"`)}</div>
    <div class="grid k" style="margin-top:14px;grid-template-columns:repeat(3,1fr)">
      <div><div class="st">Agora</div><b>${w!=null?wTxt(w):'--'}</b></div>
      <div><div class="st">Hoje</div><b>${kwhTxt(hpToday())}</b></div>
      <div><div class="st">Total medido</div><b>${kwhTxt(kwhNum(E.hpKwh))}</b></div></div>
    <div class="st" style="margin-top:10px">${!na(st(E.hpV))?'Tensão '+fmt(num(E.hpV),0)+' V · ':''}<a href="#" data-go="energia">ver consumos ›</a></div></div>`;
}

/* ════════ Porta e sensores ════════ */
function pSeguranca(){
  const o=st(E.door)==='on', lg=D.log&&D.log.items||[];
  const opens=lg.filter(x=>x.state==='on');
  const bats=[[E.doorBat,'Sensor da porta','🚪'],...TH.map(r=>[r.b,'Sensor TH – '+r.n,'🌡️']),[E.remoteBat,'Comando IR da sala','📡'],...E.people.map(p=>['sensor.'+p.k+'_battery_level','iPhone de '+p.n,'📱'])];
  return hd('Porta e sensores','Porta de entrada, movimento e baterias')+
  `<div class="grid g2">
    <div class="card"><div class="row"><div class="ico ${o?'red':'green'}" style="width:64px;height:64px;font-size:30px">${o?'🚪':'🔒'}</div>
      <div class="grow"><div class="ti" style="font-size:20px">Porta de entrada ${o?'aberta':'fechada'}</div><div class="st">desde ${S(E.door)&&S(E.door).lc?hm(new Date(S(E.door).lc)):'--'} · ${ago(E.door)}</div></div>
      <div style="text-align:right"><div class="big">${D.log?opens.length:'--'}</div><div class="st">aberturas hoje</div></div></div>
      ${['automation.notificacao_porta','automation.porta_aberta_ha_demasiado_tempo'].filter(S).map(a=>`<div class="opt"><div class="grow">${esc(name(a))}<div class="st">${at(a,'last_triggered')?'última vez '+agoT(new Date(at(a,'last_triggered'))):'nunca disparou'}</div></div>${tog(st(a)==='on','toggle',`data-e="${a}"`)}</div>`).join('')}
    </div>
    <div class="card"><h3>🕑 Hoje na porta <span class="r"><button class="b sm" data-a="reload" data-k="log">↻</button></span></h3>
      <div class="list" style="max-height:300px;overflow-y:auto">${!D.log?'<div class="empty">A carregar…</div>':lg.length?lg.slice().reverse().map(x=>`<div class="it"><span>${x.state==='on'?'🔓':'🔒'}</span><div class="grow">${x.state==='on'?'Aberta':'Fechada'}</div><span class="muted">${hm(new Date(x.when*1000))}</span></div>`).join(''):'<div class="empty">A porta ainda não abriu hoje.</div>'}</div></div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><div class="row"><div class="ico ${st(E.motionQto)==='on'?'on':''}">👣</div><div class="grow"><div class="ti">Movimento no quarto (Echo Spot)</div><div class="st">${st(E.motionQto)==='on'?'Detetado agora':'Sem movimento · '+ago(E.motionQto)}</div></div></div></div>
    <div class="card"><h3>🔋 Baterias</h3><div class="list">${bats.map(([id,n,em])=>{const b=num(id); const c=b==null?'#a0a8b6':b<15?'#d93a3f':b<35?'#e8710a':'#1f9d55';
      return `<div class="it"><span>${em}</span><div class="grow">${n}<div class="bar" style="margin-top:6px"><i style="width:${b??0}%;background:${c}"></i></div></div><b style="width:48px;text-align:right">${b==null?'--':b+'%'}</b></div>`;}).join('')}</div></div>
  </div>`;
}

/* ════════ Família ════════ */
function pFamilia(){
  return hd('Família','Onde estão, bateria e atividade de hoje')+`<div class="grid g2">${E.people.map(p=>{
    const pic=at(p.p,'entity_picture'), home=st(p.p)==='home', b=num('sensor.'+p.k+'_battery_level'), bs=st('sensor.'+p.k+'_battery_state');
    const c=b==null?'#a0a8b6':b<20?'#d93a3f':b<40?'#e8710a':'#1f9d55', loc=st('sensor.'+p.k+'_geocoded_location');
    const v=(id,u='')=>{const x=st('sensor.'+p.k+'_'+id); return na(x)?'--':esc(x)+u;};
    return `<div class="card ppl"><div class="row">${pic?`<img src="${esc(pic.startsWith('/')?INFO.ha_url+pic:pic)}" onerror="this.outerHTML='<div class=\\'ico\\'>🙂</div>'">`:'<div class="ico">🙂</div>'}
      <div class="grow"><div class="ti" style="font-size:18px">${p.n}</div><div class="st">${home?'🏠 Em casa':'📍 '+esc(tr(st(p.p)))} · ${ago(p.p)}</div></div>
      <div style="text-align:right"><div class="big" style="font-size:26px;color:${c}">${b==null?'--':b+'%'}</div><div class="st">${/charg/i.test(bs)&&!/not/i.test(bs)?'⚡ a carregar':'bateria'}</div></div></div>
      <div class="bar"><i style="width:${b??0}%;background:${c}"></i></div>
      ${!na(loc)?`<div class="st" style="margin-top:12px">📍 ${esc(String(loc).split('\n').slice(0,2).join(', '))}</div>`:''}
      <div class="grid k" style="margin-top:14px;grid-template-columns:repeat(3,1fr)"><div><div class="st">👟 Passos</div><b>${v('steps')}</b></div><div><div class="st">📏 Distância</div><b>${v('distance',' m')}</b></div><div><div class="st">📶 Wi-Fi</div><b>${/not connected/i.test(st('sensor.'+p.k+'_ssid'))?'—':v('ssid')}</b></div></div></div>`;}).join('')}</div>`;
}

/* ════════ Listas ════════ */
function pListas(){
  return hd('Listas','Compras e tarefas (as mesmas da Alexa e do Home Assistant)')+`<div class="grid g2">${E.todos.filter(([id])=>S(id)).map(([id,n,em])=>{
    const L=D['todo:'+id]; const items=L&&L.items||[]; const open=items.filter(i=>i.status!=='completed'), done=items.filter(i=>i.status==='completed');
    return `<div class="card todo"><h3>${em} ${n}<span class="r">${done.length?`<button class="b sm" data-a="todoclear" data-e="${id}">Limpar feitos (${done.length})</button>`:''}</span></h3>
      <div class="add"><input class="inp" id="add-${id}" placeholder="Acrescentar…" data-enter="todoadd" data-e="${id}"><button class="b sm pri" data-a="todoadd" data-e="${id}">+</button></div>
      <div class="list">${!L?'<div class="empty">A carregar…</div>':!items.length?'<div class="empty">Lista vazia 🎉</div>':
        [...open,...done].map(i=>`<div class="it ${i.status==='completed'?'done':''}"><button class="chk ${i.status==='completed'?'on':''}" data-a="todochk" data-e="${id}" data-u="${esc(i.uid)}" data-s="${i.status}">${i.status==='completed'?'✓':''}</button><div class="grow"><div class="ti">${esc(i.summary)}</div>${i.description?`<div class="st">${esc(i.description)}</div>`:''}</div><button class="b sm" data-a="tododel" data-e="${id}" data-u="${esc(i.uid)}" title="Apagar">🗑</button></div>`).join('')}</div></div>`;}).join('')}</div>`;
}

/* ════════ Automações ════════ */
function pAutomacoes(){
  const a=ids('automation').sort((x,y)=>name(x).localeCompare(name(y)));
  return hd('Automações','Liga, desliga ou corre já cada automação',`<button class="b sm" data-a="openha" data-p="/config/automation/dashboard">✏️ Editar no Home Assistant</button>`)+
  `<div class="card"><div class="list">${a.map(id=>{const lt=at(id,'last_triggered');
    return `<div class="it"><div class="ico ${st(id)==='on'?'blue':''}">${/natal/i.test(id)?'🎄':/porta/i.test(id)?'🚪':/roupa/i.test(id)?'👕':/loi/i.test(id)?'🍽️':/meteo/i.test(id)?'🌦️':'⚙️'}</div>
      <div class="grow"><div class="ti">${esc(name(id))}</div><div class="st">${st(id)==='on'?'Ativa':'Desligada'} · ${lt?'última vez '+agoT(new Date(lt))+' ('+new Date(lt).toLocaleString('pt-PT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+')':'nunca correu'}</div></div>
      <button class="b sm" data-a="trigger" data-e="${id}">▶ Correr agora</button>${tog(st(id)==='on','toggle',`data-e="${id}"`)}</div>`;}).join('')||'<div class="empty">Sem automações.</div>'}</div></div>`;
}

/* ════════ Todos os dispositivos ════════ */
const DOM={light:'💡 Luzes',switch:'🔌 Interruptores',climate:'🌡️ Clima',cover:'🪟 Estores',media_player:'🔊 Multimédia',binary_sensor:'🚦 Sensores binários',sensor:'📊 Sensores',
  select:'🎚️ Seleções',number:'🔢 Números',button:'🔘 Botões',script:'📜 Scripts',automation:'⚙️ Automações',person:'👤 Pessoas',weather:'🌦️ Tempo',update:'⬆️ Atualizações',todo:'📝 Listas'};
let devQ='';
function pDispositivos(){
  const q=devQ.toLowerCase(), groups={};
  for(const id of Object.keys(ST)){ const d=id.split('.')[0]; if(!DOM[d]) continue; const n=name(id);
    if(q&&!(n.toLowerCase().includes(q)||id.includes(q))) continue; (groups[d]=groups[d]||[]).push(id); }
  const order=Object.keys(DOM).filter(d=>groups[d]);
  return hd('Todos os dispositivos',Object.keys(ST).length+' entidades no Home Assistant',`<input class="inp search" id="devq" placeholder="🔍 Procurar…" value="${esc(devQ)}" data-live="devq">`)+
  (order.map(d=>`${sec(DOM[d]+' · '+groups[d].length)}<div class="grid" style="gap:8px">${groups[d].sort((x,y)=>name(x).localeCompare(name(y))).map(devRow).join('')}</div>`).join('')||'<div class="empty">Nada encontrado.</div>');
}
function devRow(id){
  const d=id.split('.')[0], s=st(id), u=at(id,'unit_of_measurement'); let ctl='';
  if(['switch','light','automation','input_boolean','fan'].includes(d)) ctl=tog(s==='on','toggle',`data-e="${id}"`);
  else if(d==='button') ctl=`<button class="b sm" data-a="press" data-e="${id}">Carregar</button>`;
  else if(d==='script') ctl=`<button class="b sm" data-a="svc" data-s="script.turn_on" data-e="${id}">▶</button>`;
  else if(d==='cover') ctl=`<button class="b sm" data-a="svc" data-s="cover.open_cover" data-e="${id}">▲</button><button class="b sm" data-a="svc" data-s="cover.close_cover" data-e="${id}">▼</button>`;
  let v=na(s)?tr(s):d==='sensor'&&!isNaN(parseFloat(s))&&isFinite(s)?fmt(s,String(s).includes('.')?1:0)+(u?' '+u:''):tr(s);
  if(d==='sensor'&&at(id,'device_class')==='timestamp'&&!na(s)){const dt=new Date(s); if(!isNaN(dt)) v=dt.toLocaleString('pt-PT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}
  return `<div class="dev"><div class="n"><div>${esc(name(id))}</div><small>${id}</small></div>${ctl?'':`<div class="v">${esc(String(v).slice(0,40))}</div>`}${ctl}</div>`;
}

/* ════════ Definições ════════ */
let CONN=null;
function pDefinicoes(){
  const o=INFO.opts||{}, up=updates();
  return hd('Definições',`Gestor da Casa ${INFO.version||''}${INFO.version_date?` (${INFO.version_date})`:''} · Home Assistant ${INFO.ha_version||''}`)+
  `<div class="grid g2">
    ${INFO.web?`<div class="card"><h3>🔗 Ligação ao Home Assistant</h3>
      <div class="st" style="line-height:1.6">Endereço: <b>${esc(INFO.ha_url||'')}</b><br>Entraste com a tua conta do Home Assistant; a sessão fica guardada só neste aparelho.</div>
      <div class="btns"><button class="b" data-a="weburl">Mudar endereço</button><button class="b red" data-a="weblogout">Terminar sessão</button></div></div>`:
    `<div class="card"><h3>🔗 Ligação ao Home Assistant</h3>
      <label class="fld"><span>Endereço em casa</span><input class="inp" id="c_local" value="${esc(CONN?CONN.url_local:'')}" placeholder="http://homeassistant.local"></label>
      <label class="fld"><span>Endereço fora de casa (opcional, ex. Tailscale ou Nabu Casa)</span><input class="inp" id="c_remote" value="${esc(CONN?CONN.url_remote:'')}" placeholder="https://…"></label>
      <label class="fld"><span>Token de acesso ${CONN&&CONN.has_token?'(já guardado – deixa vazio para manter)':''}</span><input class="inp" id="c_token" type="password" autocomplete="off" placeholder="${CONN&&CONN.has_token?'••••••••':'cola aqui o token'}"></label>
      <div class="st" style="line-height:1.5">Para criar um token: no Home Assistant, clica no teu nome (canto inferior esquerdo) → <b>Segurança</b> → <b>Tokens de acesso de longa duração</b> → Criar token. Fica guardado cifrado só neste PC.</div>
      <div class="btns"><button class="b" data-a="conntest">Testar</button><button class="b pri" data-a="connsave">Guardar e ligar</button></div><div class="msg" id="c_msg"></div></div>`}
    <div>
      ${INFO.web?`<div class="card"><h3>📱 Aplicação</h3><div class="st" style="line-height:1.6">Para a teres como aplicação: no Safari, <b>Partilhar → Adicionar ao ecrã principal</b>.</div>
        <div class="btns"><button class="b" data-a="openha" data-p="">🌐 Abrir o Home Assistant</button></div></div>`:
      `<div class="card"><h3>🪟 Aplicação</h3>
        <div class="opt"><div class="grow">Avisos do Windows<div class="st">Porta aberta, máquinas que terminam e avisos do IPMA</div></div>${tog(o.notify,'opt',`data-k="notify"`)}</div>
        <div class="opt"><div class="grow">Arrancar com o Windows<div class="st">Abre escondida, junto ao relógio</div></div>${tog(o.autostart,'opt',`data-k="autostart"`)}</div>
        <div class="opt"><div class="grow">Fechar para junto do relógio<div class="st">O ✕ esconde a janela em vez de sair (os avisos continuam)</div></div>${tog(o.tray,'opt',`data-k="tray"`)}</div>
        <div class="btns"><button class="b" data-a="openha" data-p="">🌐 Abrir o Home Assistant</button>${INFO.bar_exe?'<button class="b" data-a="openbar">📌 Abrir a Barra da Casa</button>':''}</div></div>`}
      <div class="card" style="margin-top:16px"><h3>⬆️ Atualizações <span class="r">${up.length?`<span class="pill gold">${up.length} disponíve${up.length>1?'is':'l'}</span>`:'<span class="pill ok">tudo em dia</span>'}</span></h3>
        <div class="list">${up.map(id=>`<div class="it"><div class="grow"><div class="ti" style="font-size:14px">${esc(at(id,'title')||name(id))}</div><div class="st">${esc(at(id,'installed_version')||'')} → <b>${esc(at(id,'latest_version')||'')}</b></div></div><button class="b sm" data-a="openha" data-p="/config/updates">Ver</button></div>`).join('')||'<div class="empty" style="padding:6px">Sem atualizações pendentes.</div>'}</div>
        ${!na(st(E.backup))?`<div class="st" style="margin-top:10px">💾 Última cópia de segurança: ${new Date(st(E.backup)).toLocaleString('pt-PT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</div>`:''}</div>
    </div>
  </div>`;
}

/* ════════ Energia ════════
   Medido: bomba de calor (tomada SONOFF) e máquina da roupa. Para os outros aparelhos conta-se o tempo ligado
   (histórico do HA) × uma potência estimada que se pode acertar na própria página. */
const EN_DEV=[
  {id:E.natal,n:'Luzes de Natal',em:'🎄',w:30,on:s=>s==='on'},
  {id:E.ac,n:'Ar condicionado da sala',em:'❄️',w:800,on:s=>s!=='off'&&!na(s)},
  {id:E.tv,n:'TV da sala',em:'📺',w:90,on:s=>!['off','standby'].includes(s)&&!na(s)},
  {id:E.dish,n:'Máquina da loiça',em:'🍽️',w:1100,on:s=>String(s).toLowerCase()==='run'},
];
const EN_DEF={price:0.17};
const EN_COL={hp:'#e8710a',wash:'#2b7de9'};
const enCfg=k=>{const c=INFO.energy||{}; return c[k]!=null?c[k]:(k==='price'?EN_DEF.price:(EN_DEV.find(d=>d.id===k)||{}).w);};
const eur=v=>v==null||isNaN(v)?'--':v.toLocaleString('pt-PT',{style:'currency',currency:'EUR',minimumFractionDigits:2});
const kwhNum=id=>{const v=num(id); if(v==null) return null; return (at(id,'unit_of_measurement')||'kWh')==='Wh'?v/1000:v;};
const kwhTxt=v=>v==null?'--':v<1?fmt(v*1000,0)+' Wh':fmt(v,2)+' kWh';
const wTxt=w=>w==null?'--':w>=1000?fmt(w/1000,2)+' kW':fmt(w,0)+' W';
const narrow=()=>window.innerWidth<700;
function dayStart(off){const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-off); return d.getTime();}
function monthStart(){const d=new Date(); d.setHours(0,0,0,0); d.setDate(1); return d.getTime();}
/* bomba de calor: o contador da tomada só sobe; hoje = valor atual − valor no fim de ontem */
function hpToday(){ const cur=kwhNum(E.hpKwh), en=D.en||{}; if(cur==null) return null; if(!en.hpLoaded) return null; return Math.max(0,cur-(en.hpDay0??0)); }
function hpMonth(){ const cur=kwhNum(E.hpKwh), en=D.en||{}; if(cur==null||!en.hpLoaded) return null; return Math.max(0,cur-(en.hpMonth0??0)); }
const rowT=x=>typeof x.start==='number'?x.start:Date.parse(x.start);
async function loadEnergy(force){ if(!force&&fresh('en',5*60e3)||STATUS!=='ligado') return; D.en=D.en||{}; D.en.t=Date.now();
  const ids=[E.washKwh]; if(S(E.hpKwh)) ids.push(E.hpKwh);
  const r=await wsq({type:'recorder/statistics_during_period',start_time:new Date(Math.min(dayStart(30),monthStart()-864e5)).toISOString(),period:'day',statistic_ids:ids,types:['max','change','state'],units:{energy:'kWh'}});
  if(r.ok){ const res=r.result||{};
    D.en.wash=(res[E.washKwh]||[]).map(x=>{const v=x.max!=null?x.max:x.change!=null?x.change:x.state; return [rowT(x),v];});
    if(S(E.hpKwh)){ const rows=res[E.hpKwh]||[];
      D.en.hp=rows.map(x=>[rowT(x),x.change]);
      const before=t=>{const p=rows.filter(x=>rowT(x)<t); return p.length?p[p.length-1].state:null;};   // valor no fim do último dia antes de t
      D.en.hpDay0=before(dayStart(0)); D.en.hpMonth0=before(monthStart()); D.en.hpLoaded=true; } }
  else D.en.washErr=r.error;
  const ent=EN_DEV.map(d=>d.id); if(S(E.hpW)) ent.push(E.hpW);
  const h=await wsq({type:'history/history_during_period',start_time:new Date(dayStart(6)).toISOString(),entity_ids:ent,minimal_response:true,no_attributes:true,significant_changes_only:false});
  if(h.ok){ D.en.on={}; const t0=dayStart(6), now=Date.now();
    for(const d of EN_DEV){ const arr=(h.result[d.id]||[]).map(x=>[1000*(x.lu||x.lc||0),x.s]).filter(p=>p[0]); const days=Array(7).fill(0);
      arr.forEach((p,i)=>{ if(!d.on(p[1])) return; let a=Math.max(p[0],t0); const b=i+1<arr.length?arr[i+1][0]:now;
        while(a<b){ const di=Math.floor((a-t0)/864e5), end=Math.min(b,t0+(di+1)*864e5); if(di>=0&&di<7) days[di]+=(end-a)/36e5; a=end; } });
      D.en.on[d.id]=days; }
    D.en.pow=(h.result[E.hpW]||[]).map(x=>[1000*(x.lu||x.lc||0),parseFloat(x.s)]).filter(p=>!isNaN(p[1])); }
  sched(); }
function pEnergia(){
  const price=enCfg('price'), en=D.en||{}, hasHp=!!S(E.hpW);
  const today=kwhNum(E.washKwh), month=kwhNum(E.washKwhM), pm=kwhNum(E.washKwhPM);
  const w=num(E.hpW), hpT=hpToday(), hpM=hpMonth();
  const on=en.on||{};
  const est=EN_DEV.map(d=>{const days=on[d.id]; const hrs=days?days.reduce((a,b)=>a+b,0):null; const w=enCfg(d.id); return {...d,days,hrs,today:days?days[6]:null,w,kwh:hrs==null?null:hrs*w/1000};});
  const estWeek=est.reduce((a,d)=>a+(d.kwh||0),0);
  const mTot=(month||0)+(hpM||0);
  return hd('Energia',hasHp?'Medido: bomba de calor (tomada) e máquina da roupa. Os outros aparelhos são estimados pelo tempo que estiveram ligados.':'Consumo da máquina da roupa (medido) e estimativa dos outros aparelhos pelo tempo que estiveram ligados',
    `<button class="b sm" data-a="reload" data-k="en">↻ Atualizar</button><button class="b sm" data-a="openha" data-p="/energy">Painel de energia do HA</button>`)+
  `<div class="grid k">
    ${hasHp?kpi('♨️ Bomba de calor · agora',st(E.hpPlug)==='off'?'Desligada':wTxt(w),st(E.hpPlug)==='off'?'a tomada está desligada':esc(tr(st(E.hp)))+(at(E.hp,'current_temperature')!=null?' · água a '+fmt(at(E.hp,'current_temperature'),0)+'°':'')):''}
    ${hasHp?kpi('♨️ Bomba de calor · hoje',kwhTxt(hpT),eur(hpT*price)):''}
    ${kpi('👕 Máquina da roupa · hoje',kwhTxt(today),eur(today*price))}
    ${kpi('📅 Medido este mês',kwhTxt(mTot),eur(mTot*price)+(hasHp?' · bomba '+kwhTxt(hpM)+' · roupa '+kwhTxt(month):(pm!=null?' · mês passado '+kwhTxt(pm):'')))}
    ${kpi('📊 Estimativa 7 dias (outros)',en.on?kwhTxt(estWeek):'--',en.on?'≈ '+eur(estWeek*price):'a calcular…')}
  </div>
  <div class="card" style="margin-top:16px"><h3>⚡ Consumo medido por dia · 30 dias<span class="r muted en-leg">${hasHp?`<i style="background:${EN_COL.hp}"></i>Bomba de calor `:''}<i style="background:${EN_COL.wash}"></i>Máquina da roupa</span></h3>
    ${barChart([...(hasHp?[{n:'Bomba de calor',c:EN_COL.hp,rows:en.hp,today:hpT}]:[]),{n:'Máquina da roupa',c:EN_COL.wash,rows:en.wash,today}],en.washErr)}</div>
  ${hasHp?`<div class="card" style="margin-top:16px"><h3>♨️ Potência da bomba de calor · últimas 24 h<span class="r muted">agora ${wTxt(w)}</span></h3>${powChart(en.pow)}</div>`:''}
  ${sec('Outros aparelhos · tempo ligado e estimativa (7 dias)')}
  <div class="card"><div class="list">
    <div class="it muted enh"><div class="e-ico"></div><div class="e-dev">Aparelho</div><div class="e-sp">Por dia (7 dias até hoje)</div><div class="e-td">Hoje</div><div class="e-wk">7 dias</div><div class="e-w">Potência</div><div class="e-est">Estimativa</div></div>
    ${est.map(d=>`<div class="it enr"><div class="ico e-ico">${d.em}</div><div class="e-dev"><div class="ti">${d.n}</div><div class="st">${tr(st(d.id))}</div></div>
      <div class="e-sp">${spark(d.days)}</div>
      <div class="e-td"><span class="e-l">Hoje</span>${hrsTxt(d.today)}</div><div class="e-wk"><span class="e-l">7 dias</span><b>${hrsTxt(d.hrs)}</b></div>
      <div class="e-w"><input class="inp wnum" type="number" min="0" step="10" value="${d.w}" id="en-${d.id}" data-en="${d.id}"> W</div>
      <div class="e-est"><b>${kwhTxt(d.kwh)}</b><div class="st">${d.kwh==null?'':eur(d.kwh*price)}</div></div></div>`).join('')}
  </div>
  <div class="row enp"><span class="muted">Preço da eletricidade</span><input class="inp wnum" style="width:90px" type="number" min="0" step="0.005" value="${price}" id="en-price" data-en="price"><span class="muted">€/kWh</span>
    <span class="muted grow enp-n">A potência destes aparelhos é uma estimativa: muda-a para o valor da etiqueta.</span></div></div>
  <div class="card" style="margin-top:16px"><div class="row"><div class="ico blue">💡</div><div class="grow"><div class="ti">Quer medir mais aparelhos?</div>
    <div class="st" style="line-height:1.5">${hasHp?'A bomba de calor e a máquina da roupa já são medidas. ':''}O ar condicionado, a TV, a loiça e as luzes ainda são estimados. Mais tomadas com medição — ou um medidor no quadro elétrico (por exemplo Shelly EM) para a casa inteira — mostravam aqui o consumo real.</div></div></div></div>`;
}
const hrsTxt=h=>h==null?'--':h<1/60?'0 min':h<1?Math.round(h*60)+' min':fmt(h,h<10?1:0)+' h';
function spark(days){ if(!days) return '<span class="muted">…</span>'; const mx=Math.max(1,...days);
  return `<svg viewBox="0 0 170 32" width="170" height="32" preserveAspectRatio="none">${days.map((h,i)=>{const bh=Math.max(h>0?2:0,h/mx*28); const x=i*24+2;
    return `<rect x="${x}" y="${30-bh}" width="20" height="${bh}" rx="3" fill="${i===6?'#2b7de9':'#2b7de999'}"><title>${new Date(dayStart(6-i)).toLocaleDateString('pt-PT',{weekday:'short',day:'numeric'})}: ${hrsTxt(h)}</title></rect><rect x="${x}" y="30" width="20" height="1" fill="#dfe4ec"/>`;}).join('')}</svg>`;}
/* barras empilhadas por dia: series=[{n,c,rows:[[t,kWh]],today}] */
function barChart(series,err){
  if(err) return `<div class="empty">Não consegui ler as estatísticas: ${esc(err)}</div>`;
  if(series.every(s=>!s.rows)) return '<div class="empty">A carregar…</div>';
  const N=narrow(), W=N?420:900,H=N?230:200,L=N?40:44,B=N?28:24,T=10, fs=N?15:11, lab=N?7:5;
  const days=[]; for(let i=29;i>=0;i--){ const t=dayStart(i);
    days.push([t,series.map(s=>{ if(i===0&&s.today!=null) return s.today; const r=(s.rows||[]).find(p=>Math.abs(p[0]-t)<6*36e5); return r&&r[1]>0?r[1]:0; })]); }
  if(days.every(d=>d[1].every(v=>!v))) return '<div class="empty">Sem consumos registados nos últimos 30 dias.</div>';
  const mx=Math.max(...days.map(d=>d[1].reduce((a,b)=>a+b,0)))*1.15||1, bw=(W-L)/30;
  const Y=v=>T+(1-v/mx)*(H-T-B); let g='';
  const step=mx>8?Math.ceil(mx/4):mx>2?1:mx>0.4?0.25:0.1;
  for(let v=0; v<=mx; v+=step) g+=`<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6eaf0"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end" fill="#7a8496" font-size="${fs}">${fmt(v,step<1?2:0)}</text>`;
  const bars=days.map(([t,vs],i)=>{const x=L+i*bw+1, d=new Date(t), lb=d.toLocaleDateString('pt-PT',{weekday:'short',day:'numeric',month:'short'}), tot=vs.reduce((a,b)=>a+b,0);
    const tip=`${lb}${i===29?' (até agora)':''}: <b>${tot?kwhTxt(tot):'sem consumo'}</b>${tot?' · '+eur(tot*enCfg('price')):''}`+series.map((s,k)=>vs[k]?`<br><i style="background:${s.c}"></i>${s.n} ${kwhTxt(vs[k])}`:'').join('');
    let y=H-B, segs='';
    vs.forEach((v,k)=>{ if(!v) return; const h=Math.max(1.5,(H-B)-Y(v)); y-=h; segs+=`<rect x="${x}" y="${y}" width="${bw-2}" height="${h}" fill="${series[k].c}" opacity="${i===29?1:.8}"/>`; });
    return `<g data-tip="${esc(tip)}"><rect x="${x-1}" y="${T}" width="${bw}" height="${H-T-B}" fill="transparent"/>${segs}
      ${(29-i)%lab===0?`<text x="${x+bw/2-1}" y="${H-6}" text-anchor="middle" fill="#7a8496" font-size="${fs}">${i===29?'hoje':d.getDate()+'/'+(d.getMonth()+1)}</text>`:''}</g>`;}).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${g}${bars}<text x="${L-6}" y="${T-1}" text-anchor="end" fill="#7a8496" font-size="${fs-1}">kWh</text></svg></div>`;
}
/* potência da bomba de calor nas últimas 24 h (degraus, como o sensor reporta) */
function powChart(pts){
  if(!pts) return '<div class="empty">A carregar…</div>';
  const now=Date.now(), t0=now-864e5, p=pts.filter(q=>q[0]>=t0), prev=pts.filter(q=>q[0]<t0).pop();
  if(prev) p.unshift([t0,prev[1]]); if(!p.length) return '<div class="empty">Ainda sem leituras da tomada.</div>';
  p.push([now,p[p.length-1][1]]);
  const N=narrow(), W=N?420:900,H=N?190:170,L=N?46:50,B=N?28:24,T=10, fs=N?15:11;
  const mx=Math.max(100,...p.map(q=>q[1]))*1.1, X=t=>L+(t-t0)/864e5*(W-L), Y=v=>T+(1-v/mx)*(H-T-B);
  let d=`M${X(p[0][0])},${Y(p[0][1])}`; for(let i=1;i<p.length;i++) d+=` H${X(p[i][0])} V${Y(p[i][1])}`;
  const step=mx>2000?1000:mx>800?400:mx>300?100:50; let g='';
  for(let v=0; v<=mx; v+=step) g+=`<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6eaf0"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end" fill="#7a8496" font-size="${fs}">${v>=1000?fmt(v/1000,1)+'k':v}</text>`;
  for(let k=0;k<=24;k+=N?6:3){ const t=t0+k*36e5; g+=`<text x="${X(t)}" y="${H-6}" text-anchor="${k===0?'start':k===24?'end':'middle'}" fill="#7a8496" font-size="${fs}">${k===24?'agora':hm(new Date(t))}</text>`; }
  // energia nestas 24 h, pela área do gráfico
  let wh=0; for(let i=0;i<p.length-1;i++) wh+=p[i][1]*(p[i+1][0]-p[i][0])/36e5;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${g}<path d="${d} V${Y(0)} H${X(p[0][0])} Z" fill="${EN_COL.hp}22"/><path d="${d}" fill="none" stroke="${EN_COL.hp}" stroke-width="${N?2.5:2}"/><text x="${L-6}" y="${T-1}" text-anchor="end" fill="#7a8496" font-size="${fs-1}">W</text></svg></div>
    <div class="st" style="margin-top:6px">Nas últimas 24 h: ${kwhTxt(wh/1000)} · ${eur(wh/1000*enCfg('price'))} · pico de ${wTxt(Math.max(...p.map(q=>q[1])))}</div>`;
}
/* dica flutuante para elementos com data-tip */
document.addEventListener('mouseover',e=>{ const t=e.target.closest&&e.target.closest('[data-tip]'); let g=document.getElementById('gtip');
  if(!t){ if(g) g.style.display='none'; return; } if(!g){ g=document.createElement('div'); g.id='gtip'; document.body.appendChild(g); }
  g.innerHTML=t.dataset.tip; g.style.display='block'; const r=t.getBoundingClientRect(); g.style.left=(r.left+r.width/2)+'px'; g.style.top=(r.top-8)+'px'; });
document.addEventListener('change',e=>{ const t=e.target; if(!t.dataset||t.dataset.en==null) return; const v=parseFloat(t.value); if(isNaN(v)||v<0) return;
  INFO.energy=Object.assign({},INFO.energy||{},{[t.dataset.en]:v}); api()&&api().set_energy(INFO.energy); lastHTML=''; sched(); });

const RENDER={energia:pEnergia,inicio:pInicio,clima:pClima,estores:pEstores,sala:pSala,eletro:pEletro,seguranca:pSeguranca,familia:pFamilia,listas:pListas,automacoes:pAutomacoes,dispositivos:pDispositivos,definicoes:pDefinicoes};

/* ═════════════ desenhar ═════════════ */
function sched(){ if(rafPending) return; rafPending=true; requestAnimationFrame(()=>{rafPending=false; render();}); }
function render(){
  document.getElementById('nav').innerHTML=navHTML();
  const c=document.getElementById('conn'); c.className=STATUS==='ligado'?'ok':STATUS==='a ligar'?'':'bad';
  c.querySelector('span').textContent=STATUS==='ligado'?'Ligado ao Home Assistant':STATUS==='sem token'?'Falta configurar a ligação':STATUS==='token inválido'?'Token inválido':STATUS==='sem ligação'?'Sem ligação – a tentar…':'A ligar…';
  document.getElementById('hello').textContent=greet()+'!';
  if(PAGE==='casa3d') return;
  if(Date.now()<busyUntil){ setTimeout(sched,300); return; }
  const f=RENDER[PAGE]; if(!f) return;
  let html; try{ html=f(); }catch(e){ html=`<div class="empty">Erro a desenhar esta página: ${esc(e.message)}</div>`; console.error(e); }
  if(html===lastHTML) return; lastHTML=html;
  const pg=document.getElementById('page'), ae=document.activeElement;
  const keep=ae&&ae.id&&pg.contains(ae)&&ae.tagName==='INPUT'?{id:ae.id,v:ae.value,s:ae.selectionStart,e:ae.selectionEnd}:null;
  const det=[...pg.querySelectorAll('details')].map(d=>d.open);
  const oldBl={}; pg.querySelectorAll('[data-bl]').forEach(b=>oldBl[b.dataset.bl]=b.dataset.p);
  const sc=pg.scrollTop; pg.innerHTML=html; pg.scrollTop=sc;
  pg.querySelectorAll('[data-bl]').forEach(b=>{ const o=oldBl[b.dataset.bl]; if(o==null||o===b.dataset.p) return;   // anima do sítio onde estava
    const n=+b.dataset.p; b.style.transition='none'; setBlind(b,+o); void b.offsetHeight; b.style.transition=''; setBlind(b,n); });
  pg.querySelectorAll('details').forEach((d,i)=>{ if(det[i]) d.open=true; });
  if(keep){ const n=document.getElementById(keep.id); if(n){ n.value=keep.v; n.focus(); try{n.setSelectionRange(keep.s,keep.e);}catch(e){} } }
}

/* ═════════════ dados pedidos ao HA ═════════════ */
const fresh=(k,ms)=>D[k]&&D[k].t&&Date.now()-D[k].t<ms;
async function loadFc(){ if(fresh('fc',15*60e3)||STATUS!=='ligado') return; D.fc=D.fc||{}; D.fc.t=Date.now();
  for(const type of ['daily','hourly']){ const r=await wsq({type:'call_service',domain:'weather',service:'get_forecasts',service_data:{type},target:{entity_id:E.weather},return_response:true});
    if(r.ok){ const resp=r.result&&r.result.response&&r.result.response[E.weather]; D.fc[type]=resp?resp.forecast:[]; } }
  sched(); }
async function loadHist(){ if(fresh('hist',5*60e3)||STATUS!=='ligado') return; D.hist=D.hist||{}; D.hist.t=Date.now();
  const start=new Date(Date.now()-864e5-36e5).toISOString();
  const r1=await wsq({type:'history/history_during_period',start_time:start,entity_ids:TH.flatMap(r=>[r.t,r.h]),minimal_response:true,no_attributes:true,significant_changes_only:false});
  const r2=await wsq({type:'history/history_during_period',start_time:start,entity_ids:[E.weather],minimal_response:false,no_attributes:false,significant_changes_only:false});
  const pts=(arr,get)=>(arr||[]).map(x=>[1000*(x.lu||x.lc||0),get(x)]).filter(p=>p[0]&&p[1]!=null&&!isNaN(p[1]));
  const H={t:{},h:{}};
  if(r1.ok){ for(const r of TH){ H.t[r.k]=pts(r1.result[r.t],x=>parseFloat(x.s)); H.h[r.k]=pts(r1.result[r.h],x=>parseFloat(x.s)); } }
  if(r2.ok){ let la={}; const w=(r2.result[E.weather]||[]).map(x=>{ if(x.a) la=x.a; return {lu:x.lu||x.lc,a:la}; });
    H.t.out=pts(w,x=>x.a.temperature!=null?+x.a.temperature:null); H.h.out=pts(w,x=>x.a.humidity!=null?+x.a.humidity:null); }
  D.hist.series=H;
  sched(); }
async function loadLog(force){ if(!force&&fresh('log',60e3)||STATUS!=='ligado') return; D.log=D.log||{}; D.log.t=Date.now();
  const d=new Date(); d.setHours(0,0,0,0);
  const r=await wsq({type:'logbook/get_events',start_time:d.toISOString(),entity_ids:[E.door]});
  if(r.ok) D.log.items=(r.result||[]).filter(x=>x.state==='on'||x.state==='off'); sched(); }
async function loadTodo(id,force){ const k='todo:'+id; if(!force&&fresh(k,60e3)||STATUS!=='ligado') return; D[k]=D[k]||{}; D[k].t=Date.now();
  const r=await wsq({type:'todo/item/list',entity_id:id}); if(r.ok) D[k].items=r.result.items||[]; sched(); }
function load(p){
  if(p==='inicio'||p==='clima') loadFc();
  if(p==='clima') loadHist();
  if(p==='seguranca') loadLog();
  if(p==='energia'||p==='inicio'||p==='eletro') loadEnergy();
  if(p==='listas') E.todos.forEach(([id])=>S(id)&&loadTodo(id));
  if(p==='definicoes'&&!CONN) api()&&api().conn_load().then(c=>{CONN=c; lastHTML=''; sched();});
}
setInterval(()=>load(PAGE),30e3);

/* ═════════════ ações ═════════════ */
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]'); if(g){ go(g.dataset.go); return; }
  const b=e.target.closest('[data-a]'); if(!b||b.tagName==='INPUT'||b.tagName==='SELECT') return;
  const a=b.dataset.a, id=b.dataset.e;
  switch(a){
    case 'toggle': call('homeassistant','toggle',{entity_id:id}); break;
    case 'hpplug': if(st(id)!=='on'||confirm('Desligar a tomada corta a corrente à bomba de calor (fica sem água quente). Desligar?')) call('homeassistant','toggle',{entity_id:id}); break;
    case 'media': { if(b.dataset.s) call('media_player',b.dataset.s,{entity_id:id}); else alexaSay(id,b.dataset.c); break; }
    case 'mute': call('media_player','volume_mute',{entity_id:id,is_volume_muted:!at(id,'is_volume_muted')}); break;
    case 'ask': { const inp=document.getElementById('ask-'+id); const c=inp&&inp.value.trim(); if(!c) return; alexaSay(id,c); inp.value=''; break; }
    case 'svc': { const [d,s]=b.dataset.s.split('.'); call(d,s,{entity_id:id}); break; }
    case 'press': call('button','press',{entity_id:id}); toast('Feito'); break;
    case 'climtog': call('climate',st(id)==='off'?'turn_on':'turn_off',{entity_id:id}); break;
    case 'climmode': call('climate','set_hvac_mode',{entity_id:id,hvac_mode:b.dataset.m}); break;
    case 'climfan': call('climate','set_fan_mode',{entity_id:id,fan_mode:b.dataset.m}); break;
    case 'climswing': call('climate','set_swing_mode',{entity_id:id,swing_mode:b.dataset.m}); break;
    case 'climpreset': call('climate','set_preset_mode',{entity_id:id,preset_mode:b.dataset.m}); break;
    case 'climt': { const cur=parseFloat(at(id,'temperature'))||20, t=Math.round((cur+parseFloat(b.dataset.d))*10)/10;
      const mn=at(id,'min_temp')??5, mx=at(id,'max_temp')??70, v=Math.min(mx,Math.max(mn,t));
      ST[id]={...ST[id],a:{...ST[id].a,temperature:v}}; render(); clearTimeout(b.constructor['_t'+id]);
      b.constructor['_t'+id]=setTimeout(()=>call('climate','set_temperature',{entity_id:id,temperature:at(id,'temperature')}),600); break; }
    case 'winpos': { const r=b.getBoundingClientRect(), fy=1-(e.clientY-r.top)/r.height, v=Math.max(0,Math.min(100,Math.round((SOLID.has(id)?fy*100:BL_GAP+fy*(100-BL_GAP))/5)*5));
      const bl=b.querySelector('[data-bl]'); if(bl) setBlind(bl,v); busyUntil=Date.now()+1500;
      call('cover','set_cover_position',{entity_id:id,position:v}); toast('Estore → '+v+'%'); break; }
    case 'pos': call('cover','set_cover_position',{entity_id:id,position:+b.dataset.v}); break;
    case 'allc': call('cover',b.dataset.s,{entity_id:BLINDS}); break;
    case 'allpos': call('cover','set_cover_position',{entity_id:BLINDS,position:+b.dataset.v}); break;
    case 'tv': call('script','tv_hisense',{botao:b.dataset.k}); break;
    case 'announce': { const inp=document.getElementById('ann'); const msg=b.dataset.t||(inp&&inp.value.trim()); if(!msg) return;
      call('notify','send_message',{entity_id:annTarget(),message:msg}); if(inp&&!b.dataset.t) inp.value=''; toast('📢 A anunciar: '+msg); break; }
    case 'quick': quick(b.dataset.q); break;
    case 'trigger': call('automation','trigger',{entity_id:id}); toast('▶ '+name(id)); break;
    case 'openha': api()&&api().open_ha(b.dataset.p||''); break;
    case 'openbar': api()&&api().open_bar(); break;
    case 'weblogout': if(confirm('Terminar a sessão neste aparelho?')) api().logout(); break;
    case 'weburl': api().change_url(); break;
    case 'reload': if(b.dataset.k==='log') loadLog(true); if(b.dataset.k==='en') loadEnergy(true); break;
    case 'opt': { const k=b.dataset.k, v=!(INFO.opts||{})[k]; api()&&api().set_opt(k,v).then(()=>{INFO.opts[k]=v; lastHTML=''; sched();}); break; }
    case 'todoadd': todoAdd(id); break;
    case 'todochk': call('todo','update_item',{entity_id:id,item:b.dataset.u,status:b.dataset.s==='completed'?'needs_action':'completed'}); setTimeout(()=>loadTodo(id,true),500); break;
    case 'tododel': call('todo','remove_item',{entity_id:id,item:b.dataset.u}); setTimeout(()=>loadTodo(id,true),500); break;
    case 'todoclear': call('todo','remove_completed_items',{entity_id:id}); setTimeout(()=>loadTodo(id,true),600); break;
    case 'conntest': case 'connsave': connAct(a==='connsave'); break;
  }
});
function quick(q){
  if(q==='ac') call('climate',st(E.ac)==='off'?'turn_on':'turn_off',{entity_id:E.ac});
  if(q==='natal') call('switch','toggle',{entity_id:E.natal});
  if(q==='blinds') call('cover',BLINDS.map(coverPos).every(p=>p>0)?'close_cover':'open_cover',{entity_id:BLINDS});
  if(q==='tv') call('script','tv_hisense',{botao:'ligar'});
  if(q==='hp') go('clima');
  if(q==='door') go('seguranca');
}
function todoAdd(id){ const inp=document.getElementById('add-'+id); const v=inp&&inp.value.trim(); if(!v) return;
  call('todo','add_item',{entity_id:id,item:v}); inp.value=''; setTimeout(()=>loadTodo(id,true),500); }
async function connAct(save){
  const g=i=>document.getElementById(i).value, m=document.getElementById('c_msg');
  m.className='msg'; m.textContent=save?'A testar e a guardar…':'A testar…';
  const r=save?await api().conn_save(g('c_local'),g('c_remote'),g('c_token')):await api().conn_test(g('c_local')||g('c_remote'),g('c_token'));
  m.className='msg '+(r.ok?'ok':'bad'); m.textContent=(r.ok?'✅ ':'❌ ')+r.msg;
  if(r.ok&&save){ document.getElementById('c_token').value=''; CONN=null; busyUntil=Date.now()+2500; setTimeout(()=>{ api().conn_load().then(c=>{CONN=c;}); },300); }
}
document.addEventListener('keydown',e=>{ if(e.key!=='Enter') return; const t=e.target; if(!t.dataset||!t.dataset.enter) return;
  if(t.dataset.enter==='todoadd') todoAdd(t.dataset.e); if(t.dataset.enter==='ask') document.querySelector(`[data-a="ask"][data-e="${t.dataset.e}"]`).click(); if(t.dataset.enter==='announce') document.querySelector('[data-a="announce"]:not([data-t])').click(); });
document.addEventListener('input',e=>{ const t=e.target;
  if(t.dataset.live==='devq'){ devQ=t.value; render(); return; }
  if(t.type==='range'){ busyUntil=Date.now()+1500; t.style.setProperty('--p',t.value+'%');
    if(t.dataset.a==='cover'){ const bl=document.querySelector(`[data-bl="${t.dataset.e}"]`); if(bl) setBlind(bl,+t.value); } } });
document.addEventListener('change',e=>{ const t=e.target, a=t.dataset.a;
  if(a==='cover'){ call('cover','set_cover_position',{entity_id:t.dataset.e,position:+t.value}); toast('Estore → '+t.value+'%'); busyUntil=Date.now()+1200; }
  if(a==='vol'){ call('media_player','volume_set',{entity_id:t.dataset.e,volume_level:+t.value/100}); busyUntil=Date.now()+1200; }
  if(a==='select'){ call('select','select_option',{entity_id:t.dataset.e,option:t.value}); } });

/* ═════════════ arranque ═════════════ */
function start(){
  api().ready().then(r=>{ INFO=r; ST=r.states||{}; STATUS=r.status;
    const lg=document.querySelector('#logo b'); if(lg&&r.version) lg.title=`Versão ${r.version}`;
    const cn=document.getElementById('conn'); if(cn&&r.version&&!document.getElementById('ver')) cn.insertAdjacentHTML('afterend',`<div id="ver">versão ${r.version}</div>`);
    INFO.ha_url=r.ha_url||'';
    go(r.has_token?(r.page||'inicio'):'definicoes'); });
}
if(window.pywebview&&window.pywebview.api) start(); else window.addEventListener('pywebviewready',start);
setInterval(sched,60e3); // atualiza "há x min"
