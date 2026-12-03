'use strict';
const PREVIEW=Boolean(window.__INSUMOS_PREVIEW__);
const SEED=window.__INSUMOS_PREVIEW__ || null;
const state={page:'dashboard',source:'historico',month:null,data:null,user:null,csrf:'',
  search:'',kind:'all',pageNumber:1,analysisProduct:'all',users:[],audit:[],system:null,
  drafts:[],offline:false,lastSync:null,modal:null,draft:null,saving:false,savePromise:null,
  dirty:false,revision:0,saveTimer:null,conflict:false,localError:false,filterTimer:null};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=(n,d=0)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:d}).format(Number(n)||0);
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0);
const shortMoney=n=>n>=1000?'R$ '+number(n/1000,1)+' mil':'R$ '+number(n,0);
const dateLabel=d=>d?new Date(d.slice(0,10)+'T12:00:00').toLocaleDateString('pt-BR'):'\u2014';
const monthLabel=m=>new Date(m+'-02T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const initials=n=>n.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=crypto.getRandomValues(new Uint8Array(1))[0]%16;return (c==='x'?r:(r&3|8)).toString(16)});
const roleLabels={admin:'Administrador',operator:'Operador',viewer:'Visualiza\u00e7\u00e3o'};
const kinds={entrada:'Entrada',saida:'Sa\u00edda',reuso_entrada:'Entrada de reuso',reuso_saida:'Sa\u00edda de reuso',inventario:'Invent\u00e1rio',estorno:'Estorno'};
const nav=[
 ['dashboard','grid','Vis\u00e3o geral'],['charts','chart','Gr\u00e1ficos e an\u00e1lises'],
 ['movements','arrows','Movimenta\u00e7\u00f5es']];
// P\u00e1ginas secund\u00e1rias continuam dispon\u00edveis internamente para n\u00e3o retirar recursos nem afetar o banco.
const secondaryTitles={reports:'Relat\u00f3rios',import:'Base da planilha',team:'Equipe e acessos'};
const paths={
 box:'<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 chart:'<path d="M4 3v17h17M8 15v-4M13 15V6M18 15V9"/>',
 arrows:'<path d="M3 7h17m-5-5 5 5-5 5M21 17H4m5-5-5 5 5 5"/>',
 recycle:'<path d="m7 7 3-5 4 6M6 3l1 4 4-1M17 8l4 7-7 1m6-5 1 4 2-3M13 20H5l2-7M9 23l4-3-3-3"/>',
 file:'<path d="M14 2H5v20h14V7l-5-5ZM14 2v6h5M8 12h8M8 16h6"/>',
 layers:'<path d="m12 2 10 6-10 6L2 8l10-6ZM2 12l10 6 10-6M2 16l10 6 10-6"/>',
 users:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 3a4 4 0 0 1 0 8M18 14a5 5 0 0 1 4 5v2"/>',
 settings:'<path d="m10 2-.7 3-2 .9-2.8-.8-2 3.5 2 2.2v2.4l-2 2.2 2 3.5 2.8-.8 2 .9.7 3h4l.7-3 2-.9 2.8.8 2-3.5-2-2.2v-2.4l2-2.2-2-3.5-2.8.8-2-.9-.7-3Z"/><circle cx="12" cy="12" r="3"/>',
 home:'<path d="m3 10 9-8 9 8v11h-7v-7h-4v7H3Z"/>',
 chevron:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 2v6M17 2v6"/>',
 leaf:'<path d="M20 3C7 1 1 8 5 16s19 7 15-13ZM5 21 17 8M8 13l-1-4M12 15l4 1"/>',
 trend:'<path d="m3 17 6-6 4 4 8-10M15 5h6v6"/>',
 wallet:'<rect x="2" y="5" width="20" height="16" rx="3"/><path d="M18 5V2L3 6M22 10h-7v6h7M17 13h1"/>',
 shield:'<path d="m12 2 9 4v6c0 5-6 9-9 10-3-1-9-5-9-10V6l9-4Z"/><path d="m8 12 3 3 6-6"/>',
 check:'<path d="m5 12 4 4L19 6"/>',cloud:'<path d="M6 18a5 5 0 1 1 1-10 6 6 0 0 1 12 0 5 5 0 0 1-1 10H6Z"/><path d="m9 12 2 2 4-4"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
 alert:'<path d="m12 3 10 18H2L12 3ZM12 9v5M12 17h.01"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',logout:'<path d="M9 3H3v18h6M8 12h13m-5-5 5 5-5 5"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',refresh:'<path d="M20 8a8 8 0 0 0-14-3L3 8M3 3v5h5M4 16a8 8 0 0 0 14 3l3-3M16 16h5v5"/>',
 edit:'<path d="m16 3 5 5L9 20l-6 1 1-6L16 3ZM13 6l5 5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
 database:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 4 18 4 18 0V5M3 12c0 4 18 4 18 0"/>',
 lock:'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 15v3"/>',
 print:'<path d="M6 9V2h12v7M6 18H2V9h20v9h-4M6 14h12v8H6ZM18 11h.01"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>'
};
function icon(name,cls=''){return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.box}</svg>`}
function toast(message,error=false){$('#toast-root').innerHTML=`<div class="toast ${error?'error':''}" role="status">${icon(error?'alert':'check')}<span>${esc(message)}</span></div>`;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast-root').innerHTML='',6500)}
async function api(url,{method='GET',body,timeout=18000}={}){
  if(PREVIEW){
    if(method!=='GET') throw new Error('Esta \u00e9 uma pr\u00e9via. Os dados s\u00f3 s\u00e3o gravados no sistema instalado com banco de dados.');
    if(url.startsWith('/api/state')){
      const qs=new URLSearchParams(url.split('?')[1]);const source=qs.get('source')||'historico';const month=qs.get('month')||SEED.default_month;
      return {products:SEED.products.map(p=>({...p,stock:0,reuse_stock:0,minimum:null,initialized:false,version:1})),
        movements:source==='historico'?SEED.history.filter(m=>m.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date)):[],
        source,month,history_months:[...new Set(SEED.history.map(m=>m.date.slice(0,7)))].sort().reverse(),
        live_months:[today().slice(0,7)],report:SEED.report,default_month:SEED.default_month,database:'Pr\u00e9via sem banco',server_time:null};
    }
    if(url==='/api/users') return [{id:'preview',name:'Administrador',email:'admin@exemplo.com',role:'admin',active:true}];
    if(url==='/api/audit'||url==='/api/drafts')return [];
    if(url==='/api/system')return {database:'Pr\u00e9via',secure_cookie:false,origin:'N\u00e3o publicado',backup:null,live_records:0,history_records:SEED.history.length};
    throw new Error('Dispon\u00edvel somente no sistema instalado.');
  }
  const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),timeout);
  try{
    const response=await fetch(url,{method,credentials:'same-origin',signal:ctrl.signal,
      headers:{'Content-Type':'application/json',...(state.csrf?{'X-CSRF-Token':state.csrf}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    const result=await response.json().catch(()=>({detail:'Resposta inv\u00e1lida do servidor.'}));
    if(!response.ok){const error=new Error(Array.isArray(result.detail)?'Confira os campos: '+result.detail.map(e=>`${e.loc.at(-1)} (${e.msg})`).join('; '):result.detail||'N\u00e3o foi poss\u00edvel concluir.');error.status=response.status;throw error}
    return result;
  }catch(e){if(e.name==='AbortError')throw new Error('Sem confirma\u00e7\u00e3o do servidor. Seu rascunho permanece pendente; tente novamente.');throw e}finally{clearTimeout(timer)}
}
function product(id){return state.data?.products.find(p=>p.id===id)}
function activeRows(){return(state.data?.movements||[]).filter(m=>!m.reversed&&!m.reversal_of&&m.kind!=='estorno')}
function outRows(){return activeRows().filter(m=>m.kind==='saida'||m.kind==='reuso_saida')}
function estimatedCost(rows){return rows.reduce((s,m)=>s+m.quantity*m.price,0)}
function summaries(rows=activeRows()){
 return state.data.products.map(p=>{const r=rows.filter(m=>m.product_id===p.id);return{...p,incoming:r.filter(m=>m.kind==='entrada').reduce((a,m)=>a+m.quantity,0),
  outgoing:r.filter(m=>m.kind==='saida').reduce((a,m)=>a+m.quantity,0),reused:r.filter(m=>m.kind==='reuso_saida').reduce((a,m)=>a+m.quantity,0),
  cost:estimatedCost(r.filter(m=>m.kind==='saida')),rows:r.length}}).filter(p=>p.rows).sort((a,b)=>b.cost-a.cost)
}
function reuseMetrics(){
  const rows=outRows().filter(m=>{const p=product(m.product_id);return p&&p.category==='Caixas'&&p.unit==='un.'});
  const reused=rows.filter(m=>m.kind==='reuso_saida').reduce((s,m)=>s+m.quantity,0);
  const all=rows.reduce((s,m)=>s+m.quantity,0);
  return{reused,all,rate:all?reused/all*100:null,avoided:estimatedCost(outRows().filter(m=>m.kind==='reuso_saida'))};
}
function material(p){return `<div class="material-cell"><span class="material-icon">${icon(p.category==='Caixas'?'box':'layers')}</span><div><strong>${esc(p.name)}</strong><small>${esc(p.id)} \u00b7 ${esc(p.unit)}</small></div></div>`}
function kindBadge(kind){return `<span class="badge ${kind==='saida'?'amber':kind==='entrada'?'green':kind.startsWith('reuso')?'blue':''}">${esc(kinds[kind]||kind)}</span>`}
function empty(title,text,action='',small=false){return `<div class="empty ${small?'small':''}">${icon('box')}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`}
function button(label,action,ic='',extra=''){return `<button type="button" class="btn ${extra}" data-action="${action}">${ic?icon(ic):''}${esc(label)}</button>`}
function sourceControls(){return `<div class="filterbar"><div class="segment" aria-label="Origem dos dados"><button data-source="historico" class="${state.source==='historico'?'active':''}">Hist\u00f3rico da planilha</button><button data-source="operacao" class="${state.source==='operacao'?'active':''}">Opera\u00e7\u00e3o atual</button></div><label class="period-control">${icon('calendar')}<input type="month" id="month-filter" value="${state.month}" aria-label="M\u00eas do relat\u00f3rio"><span class="period-text">${esc(monthLabel(state.month))}</span></label></div>`}
function pageHeading(title,subtitle,actions=''){return `<div class="page-heading"><div><p class="eyebrow">Controle de insumos e reuso</p><h1>${title}</h1><p class="subtitle">${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`}
function statsCard(title,value,foot,ic='box',currency=false){return `<article class="stat-card"><div class="stat-top"><span class="stat-title">${title}</span><span class="stat-icon">${icon(ic)}</span></div><div class="stat-value mono ${currency?'currency':''}">${value}</div><div class="stat-bottom">${icon('info')}<span>${foot}</span></div></article>`}
function lineChart(rows=activeRows()){
 const [year,month]=state.month.split('-').map(Number);const days=new Date(year,month,0).getDate();
 const incoming=Array(days).fill(0),outgoing=Array(days).fill(0);
 rows.forEach(m=>{const i=Number(m.date.slice(8,10))-1;if(i<0||i>=days)return;if(m.kind==='entrada')incoming[i]+=m.quantity*m.price;if(m.kind==='saida')outgoing[i]+=m.quantity*m.price});
 const maxRaw=Math.max(...incoming,...outgoing,1);const max=Math.ceil(maxRaw/(maxRaw>2000?1000:100))*(maxRaw>2000?1000:100);
 const W=620,H=220,L=56,R=15,T=22,B=31,pw=W-L-R,ph=H-T-B;
 const points=a=>a.map((v,i)=>`${L+i*pw/(days-1)},${T+ph-v/max*ph}`).join(' ');
 const ticks=Array.from({length:5},(_,i)=>{const v=max*(4-i)/4,y=T+i*ph/4;return `<line x1="${L}" y1="${y}" x2="${W-R}" y2="${y}" class="chart-grid"/><text x="${L-10}" y="${y+3}" text-anchor="end" class="chart-label">${v>=1000?number(v/1000,1)+' mil':number(v)}</text>`}).join('');
 const xt=[1,5,10,15,20,25,days].map(d=>`<text x="${L+(d-1)*pw/(days-1)}" y="${H-9}" text-anchor="middle" class="chart-label">${String(d).padStart(2,'0')}</text>`).join('');
 const outDots=outgoing.map((v,i)=>v?`<circle class="tip-target" data-tip-title="Saídas · ${String(i+1).padStart(2,'0')}/${String(month).padStart(2,'0')}" data-tip-body="${money(v)} em valor estimado" data-tip-footer="Passe o mouse ou clique" cx="${L+i*pw/(days-1)}" cy="${T+ph-v/max*ph}" r="5" fill="#98c9ad" stroke="#23333c" stroke-width="1.5"></circle>`:'').join('');
 const inDots=incoming.map((v,i)=>v?`<circle class="tip-target" data-tip-title="Entradas · ${String(i+1).padStart(2,'0')}/${String(month).padStart(2,'0')}" data-tip-body="${money(v)} em valor estimado" data-tip-footer="Passe o mouse ou clique" cx="${L+i*pw/(days-1)}" cy="${T+ph-v/max*ph}" r="4" fill="#86aebe" stroke="#23333c" stroke-width="1.2"></circle>`:'').join('');
 return `<svg class="line-chart interactive-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas e saídas por dia, valorizadas pelo preço de referência."><defs><linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#83bba9" stop-opacity=".18"/><stop offset="100%" stop-color="#83bba9" stop-opacity="0"/></linearGradient></defs>${ticks}${xt}<text x="10" y="12" class="chart-label">R$</text><polygon points="${L},${T+ph} ${points(outgoing)} ${W-R},${T+ph}" fill="url(#areaGradient)"/><polyline points="${points(incoming)}" fill="none" stroke="#86aebe" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/><polyline points="${points(outgoing)}" fill="none" stroke="#98c9ad" stroke-width="2.2" stroke-linejoin="round"/>${inDots}${outDots}</svg>`
}
function movementBalanceCard(rows=activeRows()){
 const list=state.data.products.map(p=>{
  const entries=rows.filter(m=>m.product_id===p.id&&m.kind==='entrada').reduce((sum,m)=>sum+Number(m.quantity||0),0);
  const exits=rows.filter(m=>m.product_id===p.id&&m.kind==='saida').reduce((sum,m)=>sum+Number(m.quantity||0),0);
  return {name:p.name,unit:p.unit||'un.',entries,exits};
 }).filter(p=>p.entries||p.exits).sort((a,b)=>Math.max(b.entries,b.exits)-Math.max(a.entries,a.exits)).slice(0,6);
 const max=Math.max(1,...list.flatMap(p=>[p.entries,p.exits]));
 const columns=list.map(p=>`<div class="material-column-group"><div class="material-column-pair"><div class="material-column tip-target" tabindex="0" role="img" aria-label="${esc(p.name)}: entradas ${number(p.entries,3)} ${esc(p.unit)}" data-tip-title="${esc(p.name)} · Entradas" data-tip-body="${number(p.entries,3)} ${esc(p.unit)}" style="height:${p.entries?Math.max(2,p.entries/max*100):0}%"></div><div class="material-column out tip-target" tabindex="0" role="img" aria-label="${esc(p.name)}: saídas ${number(p.exits,3)} ${esc(p.unit)}" data-tip-title="${esc(p.name)} · Saídas" data-tip-body="${number(p.exits,3)} ${esc(p.unit)}" style="height:${p.exits?Math.max(2,p.exits/max*100):0}%"></div></div><span class="material-column-name" title="${esc(p.name)}">${esc(p.name)}</span></div>`).join('');
 return `<section class="card"><div class="card-head"><div><h2>Entradas e saídas por material</h2><p>Gráfico de colunas · quantidades por material</p></div><div class="chart-legend"><span><i class="legend-dot soft"></i>Entradas</span><span><i class="legend-dot"></i>Saídas</span></div></div><div class="card-body">${list.length?`<div class="material-columns" role="group" aria-label="Gráfico de colunas comparando entradas e saídas por material">${columns}</div><p class="chart-unit-note">Compare as quantidades de cada material individualmente; as unidades podem ser diferentes.</p>`:empty('Sem movimentações no período','Registre entradas e saídas para acompanhar os materiais.','',true)}</div></section>`;
}
function trendCard(rows=activeRows()){return `<section class="card"><div class="card-head"><div><h2>Evolu\u00e7\u00e3o das movimenta\u00e7\u00f5es</h2><p>Valores de refer\u00eancia dos registros di\u00e1rios</p></div><div class="chart-legend"><span><i class="legend-dot"></i>Sa\u00eddas</span><span><i class="legend-dot soft"></i>Entradas</span></div></div><div class="line-chart-wrap">${lineChart(rows)}</div><div class="chart-foot">${icon('info')}Estimativa pela quantidade \u00d7 pre\u00e7o de refer\u00eancia. N\u00e3o representa gasto efetivo.</div></section>`}
function donutCard(){
 const list=summaries().filter(p=>p.cost>0);const total=list.reduce((s,p)=>s+p.cost,0);const top=list.slice(0,3).map(p=>({name:p.name,cost:p.cost}));if(list.length>3)top.push({name:'Outros materiais',cost:list.slice(3).reduce((s,p)=>s+p.cost,0)});
 const colors=['#89bca9','#739ba8','#607886','#445763'];let pos=0;const gradient=top.map((p,i)=>{const start=pos;pos+=p.cost/total*100;return `${colors[i]} ${start}% ${pos}%`}).join(',');
 return `<section class="card"><div class="card-head"><div><h2>Composi\u00e7\u00e3o do consumo</h2><p>Participa\u00e7\u00e3o no valor estimado das sa\u00eddas</p></div>${icon('chart')}</div><div class="donut-section"><div class="donut" style="${total?'background:conic-gradient('+gradient+')':''}" role="img" aria-label="Participa\u00e7\u00e3o por material no consumo estimado"><div class="donut-center"><small>materiais</small><strong>${list.length?number(list.length):'\u2014'}</strong></div></div></div><div class="donut-legend">${top.length?top.map((p,i)=>`<div class="donut-legend-row"><span><i class="legend-dot" style="background:${colors[i]}"></i>${esc(p.name)}</span><strong>${number(p.cost/total*100)}%</strong></div>`).join(''):'<span class="muted">Sem sa\u00eddas no per\u00edodo.</span>'}</div></section>`
}
// Prioridades sempre consultam o estoque da operação atual, não o histórico mensal.
function stockAttentionCard(){
 const products=state.data?.products||[];
 const pending=products.filter(p=>!p.initialized);
 const below=products.filter(p=>p.initialized&&p.minimum!==null&&p.minimum!==undefined&&p.stock<p.minimum)
  .sort((a,b)=>((a.stock/Math.max(a.minimum,1))-(b.stock/Math.max(b.minimum,1))));
 const configured=products.filter(p=>p.initialized&&p.minimum!==null&&p.minimum!==undefined);
 let mode,title,lead,items,tag,caption;
 if(below.length){
  mode='warning';title=number(below.length);tag='Abaixo do mínimo';
  lead=below.length===1?'material precisa de reposição':'materiais precisam de reposição';
  items=below.slice(0,3).map(p=>`<div class="priority-item"><span class="priority-mark priority-alert">${icon('alert')}</span><div><strong>${esc(p.name)}</strong><small>Saldo ${number(p.stock,3)} ${esc(p.unit)} · mínimo ${number(p.minimum,3)} ${esc(p.unit)}</small></div></div>`).join('');
  caption=pending.length?`${number(pending.length)} materiais ainda aguardam contagem inicial.`:'Os alertas consideram somente limites configurados.';
 }else if(pending.length){
  mode='pending';title=number(pending.length);tag='Conferência pendente';
  lead=pending.length===1?'material aguarda contagem inicial':'materiais aguardam contagem inicial';
  items=pending.slice(0,3).map(p=>`<div class="priority-item"><span class="priority-mark">${icon('box')}</span><div><strong>${esc(p.name)}</strong><small>Saldo inicial ainda não confirmado</small></div></div>`).join('');
  caption='O histórico da planilha não define o saldo atual.';
 }else if(!configured.length){
  mode='pending';title=number(products.length);tag='Limites não definidos';
  lead='materiais sem estoque mínimo configurado';
  items='<div class="priority-empty">Defina o estoque mínimo de cada material para receber alertas de reposição.</div>';
  caption='Os limites são individuais e usam a unidade de cada material.';
 }else{
  mode='ok';title='0';tag='Estoque acompanhado';
  lead='materiais abaixo do estoque mínimo';
  items=`<div class="priority-ok">${icon('check')}<span>Nenhum alerta entre os ${number(configured.length)} materiais com limite definido.</span></div>`;
  caption=configured.length<products.length?`${number(products.length-configured.length)} materiais ainda sem limite definido.`:'Os indicadores acompanham o estoque atual.';
 }
 return `<aside class="priority-card ${mode}" aria-label="Situação do estoque atual">
 <div class="priority-head"><span class="priority-eyebrow">${icon('alert')} Prioridades do estoque</span><span class="priority-status">${tag}</span></div>
 <div class="priority-summary"><strong class="priority-number mono">${title}</strong><p>${lead}</p></div>
 <div class="priority-list">${items}</div>
 <p class="priority-caption">${caption}</p>
 <button type="button" class="priority-link" data-nav="stock">Consultar estoque ${icon('arrow')}</button>
 </aside>`;
}
function dashboard(){
 const rows=activeRows(),out=rows.filter(m=>m.kind==='saida'),cost=estimatedCost(out),reuse=reuseMetrics();const materials=summaries();
 const count=materials.length;const alerts=state.data.products.filter(p=>p.initialized&&p.minimum!==null&&p.stock<p.minimum).length;
 return pageHeading('Vis\u00e3o geral','Um olhar completo para seus materiais. Menos desperd\u00edcio, mais controle.',button('Exportar','export-csv','download')+button('Novo lan\u00e7amento','new-movement','plus','primary'))+
 ``+
 sourceControls()+`<div class="stats-grid">${statsCard('Consumo estimado',money(cost),'Sa\u00eddas de materiais novos \u00b7 refer\u00eancia','wallet',true)}${statsCard('Materiais movimentados',number(count),'Tipos de insumo no per\u00edodo','box')}${statsCard('Sa\u00eddas registradas',number(out.length),'Lan\u00e7amentos, n\u00e3o soma de unidades','arrows')}${statsCard('Taxa de reuso de caixas',state.source==='historico'||reuse.rate===null?'\u2014':number(reuse.rate,1)+'%',state.source==='historico'?'Reuso n\u00e3o identificado na base':'Caixas reutilizadas / total de caixas','recycle')}</div>`+
 `<div class="charts-grid">${trendCard()}${donutCard()}</div><div class="bottom-grid"><section class="card"><div class="card-head"><div><h2>Materiais em movimento</h2><p>Entradas e sa\u00eddas por unidade de controle</p></div><button class="btn text" data-nav="movements">Ver todos ${icon('arrow')}</button></div><div class="table-wrap section-space"><table><thead><tr><th>Material</th><th class="right">Entradas</th><th class="right">Sa\u00eddas</th><th class="right">Consumo est.</th></tr></thead><tbody>${materials.slice(0,5).map(p=>`<tr><td>${material(p)}</td><td class="right mono">${number(p.incoming,3)}</td><td class="right mono">${number(p.outgoing,3)}</td><td class="right mono">${money(p.cost)}</td></tr>`).join('')}</tbody></table>${!materials.length?empty('Sem movimenta\u00e7\u00f5es neste per\u00edodo','Selecione outro m\u00eas ou registre a opera\u00e7\u00e3o atual.','',true):''}</div><div class="table-footer"><span>${count} materiais \u00b7 ${esc(monthLabel(state.month))}</span><span>Unidades n\u00e3o s\u00e3o somadas entre materiais</span></div></section>${stockAttentionCard()}</div>`;
}
function weeklyBarCard(rows){
 const [year,month]=state.month.split('-').map(Number);
 const days=new Date(year,month,0).getDate();
 const weeks=Array.from({length:Math.ceil(days/7)},(_,i)=>({start:i*7+1,end:Math.min(days,(i+1)*7),entrada:0,saida:0,entries:0,exits:0}));
 rows.forEach(m=>{const day=Number(String(m.date).slice(8,10));if(day<1||day>days)return;const w=weeks[Math.floor((day-1)/7)];const value=Number(m.quantity||0)*Number(m.price||0);if(m.kind==='entrada'){w.entrada+=value;w.entries++}if(m.kind==='saida'){w.saida+=value;w.exits++}});
 const W=760,H=265,L=68,R=22,T=25,B=44,pw=W-L-R,ph=H-T-B;
 const maxRaw=Math.max(1,...weeks.flatMap(w=>[w.entrada,w.saida]));const step=Math.pow(10,Math.floor(Math.log10(maxRaw)));const max=Math.ceil(maxRaw/step)*step;
 const x=i=>L+(weeks.length===1?pw/2:i*pw/(weeks.length-1));const y=v=>T+ph-v/max*ph;
 const grid=Array.from({length:5},(_,i)=>{const value=max*(4-i)/4;const yy=T+i*ph/4;return `<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" class="chart-grid"/><text x="${L-10}" y="${yy+4}" text-anchor="end" class="chart-label">${value>=1000?number(value/1000,1)+' mil':number(value)}</text>`}).join('');
 const labels=weeks.map((w,i)=>`<text x="${x(i)}" y="${H-14}" text-anchor="middle" class="chart-label">${w.start}–${w.end}</text>`).join('');
 const plot=(key,color)=>{const pts=weeks.map((w,i)=>`${x(i)},${y(w[key])}`).join(' ');const dots=weeks.map((w,i)=>`<circle class="tip-target" tabindex="0" role="img" aria-label="${key==='entrada'?'Entradas':'Saídas'} dias ${w.start} a ${w.end}: ${money(w[key])}" data-tip-title="${key==='entrada'?'Entradas':'Saídas'} · dias ${w.start} a ${w.end}" data-tip-body="${money(w[key])}" data-tip-footer="${key==='entrada'?w.entries:w.exits} movimentações" cx="${x(i)}" cy="${y(w[key])}" r="6" fill="${color}" stroke="#20313a" stroke-width="2"/>`).join('');return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>${dots}`};
 const svg=`<svg class="weekly-line-svg interactive-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="Gráfico de linhas com entradas e saídas por semana"><text x="12" y="16" class="chart-label">R$</text>${grid}${labels}${plot('entrada','#86aebe')}${plot('saida','#98c9ad')}</svg>`;
 return `<section class="card"><div class="card-head"><div><h2>Entradas e saídas por semana</h2><p>Gráfico de linhas · valores estimados em R$ · toque nos pontos para detalhes</p></div><div class="chart-legend"><span><i class="legend-dot soft"></i>Entradas</span><span><i class="legend-dot"></i>Saídas</span></div></div><div class="weekly-line-wrap">${svg}</div><div class="chart-foot">${icon('info')}Valores estimados por quantidade × preço de referência; não representam gasto efetivo.</div></section>`;
}
function consumptionBarCard(rows){
 const list=summaries(rows).filter(p=>p.cost>0).sort((a,b)=>b.cost-a.cost);
 const max=Math.max(1,...list.map(p=>p.cost));
 return `<section class="card"><div class="card-head"><div><h2>Consumo por material</h2><p>Ranking de saídas por valor estimado</p></div></div><div class="card-body"><div class="bar-list interactive-chart">${list.map((p,i)=>`<div><div class="bar-label"><span>${i+1}. ${esc(p.name)}</span><strong>${money(p.cost)}</strong></div><div class="bar-track tip-target" tabindex="0" role="img" aria-label="${esc(p.name)}: ${money(p.cost)}" data-tip-title="${esc(p.name)}" data-tip-body="${money(p.cost)} em consumo estimado" data-tip-footer="${p.rows} movimentações no período"><div class="bar-fill" style="width:${p.cost/max*100}%"></div></div></div>`).join('')||empty('Nenhum consumo registrado','Não há saídas para esta seleção.','',true)}</div></div></section>`;
}
const SEPTEMBER_SHEET={materials:[{"id":"c2","name":"CAIXA Nº 1 *25"},{"id":"c6","name":"CAIXA N° 1B *25"},{"id":"c10","name":"CAIXA Nº02 *25"},{"id":"c14","name":"CAIXA Nº02 REFORÇADA *15"},{"id":"c18","name":"CAIXA Nº03 *25"},{"id":"c22","name":"PLASTICO BOLHA"},{"id":"c26","name":"B. DE STRETCH"},{"id":"c30","name":"FITA CCR *72"},{"id":"c34","name":"MAQ. DE BOLHAS"}],days:[{"date":"2026-09-01","values":[[825.0,200.0],[2720.0,200.0],[200.0,100.0],[1080.0,60.0],[600.0,100.0],[5.0,0],[0,0],[1900.0,0],[20.0,0]]},{"date":"2026-09-02","values":[[0,200.0],[0,0],[0,100.0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,1.0]]},{"date":"2026-09-03","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-04","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-05","values":[[0,225.0],[0,200.0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,1.0]]},{"date":"2026-09-06","values":[[0,200.0],[0,250.0],[0,0],[0,60.0],[0,100.0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-07","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-08","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-09","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-10","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-11","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-12","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-13","values":[[1864.0,225.0],[1800.0,225.0],[1875.0,225.0],[0,0],[1477.0,50.0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-14","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-15","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-16","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-17","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-18","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-19","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-20","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-21","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-22","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[3.0,0]]},{"date":"2026-09-23","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-24","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-25","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-26","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-27","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-28","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},{"date":"2026-09-29","values":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]}]};
function septFmt(n){return Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2})}
function septDataset(){const index=Number(state.analysisProduct?.replace('c',''));const selected=SEPTEMBER_SHEET.materials.findIndex(m=>m.id===state.analysisProduct);return SEPTEMBER_SHEET.days.map(d=>({date:d.date,day:d.date.slice(8),entrada:selected>=0?d.values[selected][0]:d.values.reduce((n,v)=>n+v[0],0),saida:selected>=0?d.values[selected][1]:d.values.reduce((n,v)=>n+v[1],0)}))}
function septLineChart(data){
 const W=950,H=265,L=58,R=22,T=24,B=38,ph=H-T-B,pw=W-L-R,max=Math.max(1,...data.map(d=>d.saida));
 const x=i=>L+i*pw/Math.max(1,data.length-1),y=v=>T+ph-v/max*ph;
 const grid=[0,.25,.5,.75,1].map(f=>{const yy=y(max*f);return `<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" class="chart-grid"/><text x="${L-8}" y="${yy+4}" text-anchor="end" class="chart-label">${septFmt(max*f)}</text>`}).join('');
 const labels=data.map((d,i)=>`<text x="${x(i)}" y="${H-13}" text-anchor="middle" class="chart-label">${d.day}</text>`).join('');
 const points=data.map((d,i)=>`${x(i)},${y(d.saida)}`).join(' ');
 const dots=data.map((d,i)=>`<circle class="tip-target" tabindex="0" role="img" aria-label="${d.day}/09/2026: ${septFmt(d.saida)} saídas" data-tip-title="Saídas · ${d.day}/09/2026" data-tip-body="${septFmt(d.saida)} itens" cx="${x(i)}" cy="${y(d.saida)}" r="4.5" fill="#98c9ad" stroke="#20313a" stroke-width="1.5"/>`).join('');
 return `<div class="sept-scroll"><svg class="sept-line interactive-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="Saídas por dia em setembro de 2026">${grid}${labels}<polyline points="${points}" fill="none" stroke="#98c9ad" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg></div>`;
}
function septColumnChart(data){const max=Math.max(1,...data.map(d=>d.entrada));return `<div class="sept-scroll"><div class="sept-columns" role="group" aria-label="Entradas por dia">${data.map(d=>`<div class="sept-col-group"><div class="sept-col-area"><div class="sept-col tip-target" tabindex="0" role="img" aria-label="${d.day}/09: ${septFmt(d.entrada)} entradas" data-tip-title="Entradas · ${d.day}/09/2026" data-tip-body="${septFmt(d.entrada)} itens" style="height:${d.entrada?Math.max(1.5,d.entrada/max*100):0}%"></div></div><span>${d.day}</span></div>`).join('')}</div></div>`}
function septBarChart(data){const max=Math.max(1,...data.map(d=>d.saida));return `<div class="sept-bars">${data.map(d=>`<div class="sept-bar-row"><span>${d.day}/09</span><div class="sept-bar-track tip-target" tabindex="0" role="img" aria-label="${d.day}/09: ${septFmt(d.saida)} utilizados" data-tip-title="Utilizados · ${d.day}/09/2026" data-tip-body="${septFmt(d.saida)} itens"><div class="sept-bar-fill" style="width:${d.saida?Math.max(1,d.saida/max*100):0}%"></div></div><strong>${septFmt(d.saida)}</strong></div>`).join('')}</div>`}
function chartsPage(){
 const data=septDataset();const totalIn=data.reduce((n,d)=>n+d.entrada,0),totalOut=data.reduce((n,d)=>n+d.saida,0);
 const options=SEPTEMBER_SHEET.materials.map(m=>`<option value="${esc(m.id)}" ${state.analysisProduct===m.id?'selected':''}>${esc(m.name)}</option>`).join('');
 return pageHeading('Gráficos e análises','Quantidades diárias da aba OUTUBRO 102026 · datas originais de setembro de 2026.')+
 `<div class="toolbar sept-toolbar"><span class="muted">Material</span><select id="analysis-product" class="select-input"><option value="all">Todos os materiais (quantidades somadas)</option>${options}</select><span class="muted">01 a 29/09/2026 · somente esta aba</span></div>`+
 `<div class="sept-summary"><div><span>Entradas registradas</span><strong>${septFmt(totalIn)}</strong></div><div><span>Saídas / quantidade utilizada</span><strong>${septFmt(totalOut)}</strong></div><div><span>Dias na planilha</span><strong>${data.length}</strong></div></div>`+
 `<section class="card sept-chart"><div class="card-head"><div><h2>Entradas por dia</h2><p>Gráfico de colunas · quantidade de itens recebidos em cada dia</p></div></div>${septColumnChart(data)}</section>`+
 `<section class="card sept-chart"><div class="card-head"><div><h2>Quantidade utilizada por dia</h2><p>Gráfico de barras horizontais · uso registrado como SAÍDA na planilha</p></div></div>${septBarChart(data)}</section>`+
 `<section class="card sept-chart"><div class="card-head"><div><h2>Saídas por dia</h2><p>Gráfico de linhas · quantidade de itens que saíram em cada dia</p></div></div>${septLineChart(data)}</section>`+
 `<p class="sept-note">Fonte: somente a aba OUTUBRO 102026 do arquivo enviado. Datas preservadas em setembro de 2026. Campos vazios de ENTRADA e SAÍDA são exibidos como zero. Não foram usados SALDO, preços ou médias de gastos. Materiais podem ter unidades diferentes; selecione um material para comparação individual.</p>`;
}

function filteredMovements(){const q=state.search.toLocaleLowerCase('pt-BR');return(state.data.movements||[]).filter(m=>(state.kind==='all'||m.kind===state.kind)&&(!q||[product(m.product_id)?.name,m.sector,m.responsible,m.notes,m.id].join(' ').toLocaleLowerCase('pt-BR').includes(q)))}
function movementRows(rows){return rows.map(m=>`<tr><td class="mono nowrap">${dateLabel(m.date)}</td><td>${material(product(m.product_id)||{name:m.product_id,id:m.product_id,unit:'',category:''})}</td><td>${kindBadge(m.kind)}${m.reversed?'<span class="badge red">Estornado</span>':''}</td><td class="right mono">${number(m.quantity,3)}</td><td>${esc(m.sector||'\u2014')}</td><td>${esc(m.responsible||'\u2014')}</td><td><button class="icon-btn" data-detail="${esc(m.id)}" aria-label="Ver detalhes">${icon('chevron')}</button></td></tr>`).join('')}
function movementTable(){const list=filteredMovements(),size=15,pages=Math.max(1,Math.ceil(list.length/size));state.pageNumber=Math.min(state.pageNumber,pages);const from=(state.pageNumber-1)*size;
 return `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Material</th><th>Tipo</th><th class="right">Quantidade</th><th>Setor</th><th>Respons\u00e1vel</th><th></th></tr></thead><tbody>${movementRows(list.slice(from,from+size))}</tbody></table>${!list.length?empty('Nenhum lan\u00e7amento encontrado','Altere os filtros ou registre uma nova movimenta\u00e7\u00e3o.'):''}</div><div class="table-footer"><span>${list.length?from+1:0}\u2013${Math.min(from+size,list.length)} de ${list.length} registros</span><div class="pagination"><button class="btn small" data-page="${state.pageNumber-1}" ${state.pageNumber<=1?'disabled':''}>Anterior</button><span>${state.pageNumber} / ${pages}</span><button class="btn small" data-page="${state.pageNumber+1}" ${state.pageNumber>=pages?'disabled':''}>Pr\u00f3xima</button></div></div>`
}
function movementsPage(){return pageHeading('Movimenta\u00e7\u00f5es','Seu hist\u00f3rico de entradas, sa\u00eddas e contagens, com origem e respons\u00e1vel.',button('Rascunhos compartilhados','drafts','file')+button('Novo lan\u00e7amento','new-movement','plus','primary'))+sourceControls()+
 (state.source==='historico'?`<div class="alert info">${icon('info')}<span>Estes registros vieram da planilha. Eles servem para consulta e <strong>n\u00e3o alteram o estoque atual</strong>. Dados com datas divergentes ficaram fora da importa\u00e7\u00e3o.</span></div>`:'')+
 `<section class="card"><div class="table-toolbar"><div class="toolbar"><label class="search-input">${icon('search')}<input id="movement-search" placeholder="Buscar material, setor ou respons\u00e1vel" value="${esc(state.search)}"></label><div class="action-row"><select class="select-input" id="kind-filter"><option value="all">Todos os tipos</option>${Object.entries(kinds).map(([k,v])=>`<option value="${k}" ${state.kind===k?'selected':''}>${v}</option>`).join('')}</select>${button('CSV','export-csv','download')}</div></div></div><div id="movement-table">${movementTable()}</div></section>`}
function stockPage(){
 const ps=state.data.products;const ready=ps.filter(p=>p.initialized).length;const below=ps.filter(p=>p.initialized&&p.minimum!==null&&p.stock<p.minimum).length;
 return pageHeading('Estoque de insumos','Saldos da opera\u00e7\u00e3o atual, independentes do hist\u00f3rico da planilha.',state.user.role==='admin'?button('Cadastrar material','new-product','plus','primary'):'')+
 `<div class="stats-grid">${statsCard('Materiais cadastrados',number(ps.length),'Cat\u00e1logo compartilhado','box')}${statsCard('Contagens confirmadas',number(ready),'Materiais com saldo inicial conferido','check')}${statsCard('Abaixo do m\u00ednimo',number(below),'Somente limites definidos por voc\u00ea','alert')}${statsCard('Aguardando confer\u00eancia',number(ps.length-ready),'Sem saldo atual inferido da planilha','clock')}</div>`+
 (ready<ps.length?`<div class="alert">${icon('alert')}<span><strong>Comece pela contagem inicial.</strong> Confirme unidade, estoque novo e estoque de reuso de cada material. O saldo da planilha n\u00e3o foi usado como invent\u00e1rio atual.</span></div>`:'')+
 `<section class="card"><div class="card-head"><div><h2>Seus materiais</h2><p>Saldo atualizado a cada movimenta\u00e7\u00e3o confirmada</p></div><span class="badge green">Opera\u00e7\u00e3o atual</span></div><div class="table-wrap section-space"><table><thead><tr><th>Material</th><th class="right">Novos</th><th class="right">Reuso</th><th class="right">M\u00ednimo</th><th>Status</th><th>A\u00e7\u00f5es</th></tr></thead><tbody>${ps.map(p=>`<tr><td>${material(p)}${!p.unit_verified?'<small class="muted">Unidade a confirmar</small>':''}</td><td class="right mono"><span class="stock-number ${p.minimum!==null&&p.stock<p.minimum?'warning':''}">${p.initialized?number(p.stock,3):'\u2014'}</span></td><td class="right mono">${p.initialized?number(p.reuse_stock,3):'\u2014'}</td><td class="right mono">${p.minimum!==null?number(p.minimum,3):'N\u00e3o definido'}</td><td>${!p.initialized?'<span class="badge amber">A conferir</span>':p.minimum!==null&&p.stock<p.minimum?'<span class="badge red">Repor estoque</span>':'<span class="badge green">Conferido</span>'}</td><td><div class="action-row">${state.user.role==='admin'?`<button class="btn small" data-count="${esc(p.id)}">${icon('check')}Contagem</button><button class="icon-btn" data-edit-product="${esc(p.id)}" aria-label="Editar cadastro de ${esc(p.name)}">${icon('edit')}</button>`:'<span class="muted">Consulta</span>'}</div></td></tr>`).join('')}</tbody></table></div></section>`;
}
function reusePage(){
 const metrics=reuseMetrics(),history=state.source==='historico';
 return pageHeading('Reuso e reaproveitamento','D\u00ea visibilidade ao que ganha um novo ciclo.',button('Registrar reuso','new-reuse','recycle','primary'))+sourceControls()+
 `<div class="stats-grid">${statsCard('Caixas reaproveitadas',history?'\u2014':number(metrics.reused,3),'Sa\u00eddas de reuso \u00b7 unidade: caixas','recycle')}${statsCard('Taxa de reuso',history||metrics.rate===null?'\u2014':number(metrics.rate,1)+'%','Reuso / (sa\u00eddas novas + reuso) de caixas','leaf')}${statsCard('Compra evitada estimada',history?'\u2014':money(metrics.avoided),'Valor bruto de refer\u00eancia, n\u00e3o economia l\u00edquida','wallet',true)}${statsCard('Materiais com saldo de reuso',number(state.data.products.filter(p=>p.initialized&&p.reuse_stock>0).length),'Saldo da opera\u00e7\u00e3o atual','box')}</div>`+
 (history?`<div class="alert info">${icon('info')}<span><strong>N\u00e3o h\u00e1 reuso identificado nas abas importadas.</strong> O t\u00edtulo da planilha, por si s\u00f3, n\u00e3o permite classificar entradas ou sa\u00eddas como reaproveitamento. Os indicadores n\u00e3o foram inventados.</span></div>`:'')+
 `<div class="grid-two"><section class="card"><div class="card-head"><div><h2>Saldo de reaproveitados</h2><p>Estoque atual separado dos materiais novos</p></div></div><div class="card-body">${state.data.products.filter(p=>p.initialized).map(p=>`<div class="metric-line"><span>${esc(p.name)}</span><strong>${number(p.reuse_stock,3)} ${esc(p.unit)}</strong></div>`).join('')||empty('Seu pr\u00f3ximo ciclo come\u00e7a aqui','Fa\u00e7a a contagem inicial e registre uma entrada de reuso para acompanhar o saldo.',`<button class="btn light" data-nav="stock">Conferir estoque ${icon('arrow')}</button>`,true)}</div></section><section class="insight-card"><div class="insight-label">${icon('leaf')}Como funciona</div><h2>Reaproveitar sem contar duas vezes.</h2><p><strong>Entrada de reuso:</strong> material recuperado que volta a ficar dispon\u00edvel.<br><strong>Sa\u00edda de reuso:</strong> consumo de um material recuperado. Essa sa\u00edda reduz apenas o saldo de reuso.<br><br>A compra evitada estimada n\u00e3o desconta custos de coleta, limpeza ou recupera\u00e7\u00e3o.</p></section></div>`;
}
function reportsPage(){
 const rows=summaries();return pageHeading('Relat\u00f3rios','Consulte, filtre e leve os dados da sua opera\u00e7\u00e3o com voc\u00ea.',button('Imprimir','print','print')+button('Exportar CSV','export-csv','download','primary'))+sourceControls()+
 `<section class="card"><div class="card-head"><div><h2>Resumo mensal por material</h2><p>${esc(monthLabel(state.month))} \u00b7 ${state.source==='historico'?'Hist\u00f3rico importado':'Opera\u00e7\u00e3o atual'}</p></div><span class="badge">${activeRows().length} registros v\u00e1lidos</span></div><div class="table-wrap section-space"><table><thead><tr><th>Material</th><th class="right">Entradas novas</th><th class="right">Sa\u00eddas novas</th><th class="right">Sa\u00eddas de reuso</th><th class="right">Consumo estimado</th></tr></thead><tbody>${rows.map(p=>`<tr><td>${material(p)}</td><td class="right mono">${number(p.incoming,3)}</td><td class="right mono">${number(p.outgoing,3)}</td><td class="right mono">${state.source==='historico'?'N\u00e3o identificado':number(p.reused,3)}</td><td class="right mono">${money(p.cost)}</td></tr>`).join('')}</tbody></table>${!rows.length?empty('Sem dados para o relat\u00f3rio','Escolha outro m\u00eas ou fa\u00e7a seus primeiros lan\u00e7amentos.'):''}</div><div class="table-footer"><span>Quantidades permanecem na unidade de cada material.</span><strong>Total estimado: ${money(rows.reduce((s,p)=>s+p.cost,0))}</strong></div></section>`+
 `<div class="grid-two section-space"><section class="card"><div class="card-head"><div><h2>Como ler os indicadores</h2><p>Transpar\u00eancia na forma de calcular</p></div></div><div class="card-body detail-text"><p><strong>Consumo estimado:</strong> quantidade das sa\u00eddas de material novo multiplicada pelo pre\u00e7o de refer\u00eancia de cada registro.</p><p><strong>Taxa de reuso:</strong> sa\u00eddas de caixas reaproveitadas divididas pelo total de sa\u00eddas de caixas novas e reaproveitadas, na mesma unidade.</p><p><strong>Estoque:</strong> contagem inicial, mais entradas, menos sa\u00eddas e ajustes posteriores. Invent\u00e1rios substituem o saldo f\u00edsico mediante registro audit\u00e1vel.</p></div></section><section class="card"><div class="card-head"><div><h2>Exporta\u00e7\u00e3o e rastreabilidade</h2><p>Dados com origem e contexto</p></div></div><div class="card-body detail-text"><p>O CSV inclui data, material, unidade, tipo, quantidade, pre\u00e7o, setor, respons\u00e1vel e origem. Na tela Movimenta\u00e7\u00f5es, a exporta\u00e7\u00e3o respeita a busca e o filtro de tipo.</p><p>Pre\u00e7os do hist\u00f3rico vieram da aba \u201cM\u00e9dia e gastos\u201d e n\u00e3o t\u00eam data de vig\u00eancia. S\u00e3o estimativas, n\u00e3o valores cont\u00e1beis.</p>${button('Exportar registros','export-csv','download')}</div></section></div>`;
}
function importPage(){
 const r=state.data.report;return pageHeading('Base da planilha','O que foi aproveitado, o que ficou de fora e por qu\u00ea.',button('Exportar auditoria','export-import','download'))+
 `<div class="stats-grid">${statsCard('Registros importados',number(r.imported_records),'Entradas e sa\u00eddas mensais de 2026','layers')}${statsCard('Materiais mapeados',number(SEED?.products.length||9),'Cat\u00e1logo inicial da planilha','box')}${statsCard('Registros exclu\u00eddos',number(r.excluded_records),'N\u00e3o entram nos indicadores','alert')}${statsCard('Abas no arquivo',number(r.sheets_total),'10 abas mensais mapeadas','file')}</div>`+
 `<div class="alert">${icon('alert')}<span><strong>Revis\u00e3o necess\u00e1ria.</strong> A aba OUTUBRO 102026 cont\u00e9m datas de setembro. Maio tamb\u00e9m possui linhas com m\u00eas divergente. N\u00e3o alteramos datas automaticamente; esses registros foram exclu\u00eddos dos indicadores.</span></div>`+
 `<section class="card"><div class="card-head"><div><h2>${esc(r.filename)}</h2><p>Hist\u00f3rico preservado separadamente do estoque atual</p></div><span class="badge green">Importa\u00e7\u00e3o inicial</span></div><div class="table-wrap section-space"><table><thead><tr><th>Aba</th><th class="right">Importados</th><th class="right">Exclu\u00eddos</th><th>\u00daltima movimenta\u00e7\u00e3o</th><th>Status</th></tr></thead><tbody>${r.mapped_sheets.map(s=>`<tr><td>${esc(s.sheet)}</td><td class="right mono">${s.accepted}</td><td class="right mono">${s.excluded}</td><td>${dateLabel(s.last_movement)}</td><td><span class="badge ${s.status==='revisar'?'amber':'green'}">${s.status==='revisar'?'Revisar datas':'Importado'}</span></td></tr>`).join('')}</tbody></table></div></section>`+
 `<div class="grid-two section-space"><section class="card"><div class="card-head"><div><h2>Crit\u00e9rios da importa\u00e7\u00e3o</h2><p>Sem ajustes ou convers\u00f5es ocultas</p></div></div><div class="card-body detail-text">${r.notes.map(n=>`<p>${esc(n)}</p>`).join('')}<p><strong>Abas antigas:</strong> ${r.not_imported_sheets.length} abas n\u00e3o foram migradas. O arquivo original deve ser mantido como acervo.</p></div></section><section class="card"><div class="card-head"><div><h2>Ocorr\u00eancias para confer\u00eancia</h2><p>${r.issue_count} c\u00e9lulas de data ou quantidade sinalizadas</p></div></div><div class="card-body"><div class="detail-text">${r.issues.slice(0,7).map(i=>`<p><strong>${esc(i.sheet)} \u00b7 ${esc(i.cell)}</strong><br>${esc(i.value)} \u2014 ${esc(i.message)}</p>`).join('')}</div>${button('Ver auditoria completa','export-import','download')}</div></section></div>`;
}
function teamPage(){
 if(state.user.role!=='admin')return pageHeading('Equipe e acessos','Seu perfil atual: '+roleLabels[state.user.role])+empty('\u00c1rea do administrador','Somente administradores podem gerenciar os acessos da equipe.');
 return pageHeading('Equipe e acessos','Cada pessoa com seu login. Todos trabalham na mesma base.',button('Adicionar pessoa','new-user','plus','primary'))+
 `<div class="alert info">${icon('lock')}<span>O sistema n\u00e3o possui cadastro p\u00fablico. <strong>Administrador</strong> gerencia tudo; <strong>Operador</strong> registra movimenta\u00e7\u00f5es; <strong>Visualiza\u00e7\u00e3o</strong> apenas consulta e exporta relat\u00f3rios.</span></div><section class="card"><div class="table-wrap"><table><thead><tr><th>Pessoa</th><th>E-mail</th><th>Perfil</th><th>Status</th><th>A\u00e7\u00f5es</th></tr></thead><tbody>${state.users.map(u=>`<tr><td><div class="material-cell"><span class="team-avatar">${esc(initials(u.name))}</span><strong>${esc(u.name)}</strong></div></td><td>${esc(u.email)}</td><td>${roleLabels[u.role]}</td><td><span class="badge ${u.active?'green':'red'}">${u.active?'Ativo':'Desativado'}</span></td><td>${u.id===state.user.id?'<span class="muted">Seu acesso</span>':`<div class="action-row"><button class="btn small" data-access="${esc(u.id)}">Gerenciar</button><button class="icon-btn" data-reset-password="${esc(u.id)}" aria-label="Redefinir senha">${icon('lock')}</button></div>`}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function settingsPage(){
 const sys=state.system||{};const backup=sys.backup;
 return pageHeading('Configura\u00e7\u00f5es','Seguran\u00e7a, conex\u00e3o e rastreabilidade do seu sistema.',button('Alterar minha senha','my-password','lock')+(state.user.role==='admin'?button('Gerenciar usu\u00e1rios','open-team','users'):'')+(PREVIEW?'':button('Sair da conta','logout','logout')))+
 `<div class="grid-two"><section class="card"><div class="card-head"><div><h2>Persist\u00eancia e conex\u00e3o</h2><p>O banco, e n\u00e3o o navegador, \u00e9 a fonte dos dados</p></div></div><div class="card-body"><div class="system-box"><h3>${icon('database')}${PREVIEW?'Pr\u00e9via sem banco de dados':esc(state.data.database)}</h3><p>${PREVIEW?'Este arquivo demonstra a interface com dados da planilha. N\u00e3o grava nem sincroniza informa\u00e7\u00f5es entre computadores.':'Os dados confirmados ficam no servidor. Todas as pessoas autorizadas acessam a mesma base, com atualiza\u00e7\u00e3o autom\u00e1tica da tela a cada 10 segundos.'}</p></div><div class="system-box"><h3>${icon('cloud')}Salvamento de rascunhos</h3><p>No sistema instalado, o formul\u00e1rio envia automaticamente o rascunho ap\u00f3s uma pausa de 800 ms. Uma c\u00f3pia local tempor\u00e1ria ajuda a recuperar altera\u00e7\u00f5es ainda n\u00e3o enviadas. \u201cConfirmar movimenta\u00e7\u00e3o\u201d valida e altera o estoque.</p></div><div class="system-box"><h3>${icon('shield')}Acesso protegido</h3><p>Login individual, permiss\u00f5es por perfil e sess\u00e3o de 12 horas. Em produ\u00e7\u00e3o, use HTTPS e cookies seguros. Senhas n\u00e3o s\u00e3o salvas em texto puro.</p></div></div></section><section class="card"><div class="card-head"><div><h2>Backup e exporta\u00e7\u00e3o</h2><p>Confirme as c\u00f3pias, n\u00e3o apenas a configura\u00e7\u00e3o</p></div></div><div class="card-body"><div class="system-box"><h3>${icon('clock')}${backup?'\u00daltimo backup informado':'Nenhum backup confirmado'}</h3><p>${backup?`Conclu\u00eddo em ${esc(new Date(backup.last_success).toLocaleString('pt-BR'))}. Arquivo: ${esc(backup.file)}.`:'O projeto inclui rotina di\u00e1ria de backup PostgreSQL. Ela s\u00f3 come\u00e7a ap\u00f3s a instala\u00e7\u00e3o e precisa ser monitorada.'}</p></div><div class="alert">${icon('alert')}<span>Mantenha uma c\u00f3pia fora do servidor e teste a restaura\u00e7\u00e3o. Backup di\u00e1rio sozinho pode perder at\u00e9 24 horas de altera\u00e7\u00f5es numa falha total; para reduzir esse risco, configure recupera\u00e7\u00e3o cont\u00ednua no provedor.</span></div><p class="detail-text">A exporta\u00e7\u00e3o JSON inclui os dados operacionais e a auditoria. N\u00e3o substitui o backup completo do banco e n\u00e3o inclui senhas nem sess\u00f5es.</p><div class="section-space">${state.user.role==='admin'?button('Exportar dados operacionais','export-json','download')+button('Exportar auditoria da planilha','export-import','download'):''}</div></div></section></div>`+
 (state.user.role==='admin'?`<section class="card section-space"><div class="card-head"><div><h2>Trilha de auditoria</h2><p>\u00daltimas 200 a\u00e7\u00f5es registradas no servidor</p></div>${button('Atualizar','refresh','refresh','small')}</div><div class="card-body">${state.audit.length?state.audit.map(a=>`<div class="audit-row"><span class="audit-marker"></span><div><h3>${esc(a.action)}</h3><p>${esc(a.user)}${a.entity_id?' \u00b7 '+esc(a.entity_id):''}</p></div><time>${esc(new Date(a.created_at).toLocaleString('pt-BR'))}</time></div>`).join(''):empty('Sem a\u00e7\u00f5es para exibir',PREVIEW?'O hist\u00f3rico de a\u00e7\u00f5es estar\u00e1 dispon\u00edvel no sistema instalado.':'Novas a\u00e7\u00f5es aparecer\u00e3o aqui.','',true)}</div></section>`:'');
}
const pageRenderers={dashboard,charts:chartsPage,movements:movementsPage,stock:stockPage,reuse:reusePage,reports:reportsPage,import:importPage,team:teamPage,settings:settingsPage};
function connectionMarkup(){if(PREVIEW)return '';return `<p><span class="status-dot ${state.offline?'offline':''}"></span>${state.offline?'Conex\u00e3o interrompida':'Conectado ao banco'}</p><small>${state.offline?'Exibindo os \u00faltimos dados recebidos':'Atualizado '+new Date(state.lastSync).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</small>`}
function render(){
 if(!state.user||!state.data)return;
 const pageTitle=nav.find(n=>n[0]===state.page)?.[2]||secondaryTitles[state.page]||'Vis\u00e3o geral';
 $('#app').innerHTML=`<div class="${PREVIEW?'is-preview':'is-live'}"><aside class="sidebar"><div class="brand"><span class="brand-symbol">${icon('box')}</span><div><div class="brand-title">RIOCLARENSE</div><div class="brand-sub">Controle & reuso</div></div></div><p class="nav-label">Acompanhamento</p><nav class="nav-group" aria-label="Navega\u00e7\u00e3o principal">${nav.map(([key,ic,label])=>`<button class="nav-item ${state.page===key?'active':''}" data-nav="${key}" ${state.page===key?'aria-current="page"':''}>${icon(ic)}${label}</button>`).join('')}</nav><div class="sidebar-bottom">${PREVIEW?'':'<div class="connection-card" id="connection-status">'+connectionMarkup()+'</div>'}</div></aside><main class="main"><header class="topbar"><div class="breadcrumb"><button class="icon-btn mobile-menu" data-action="menu" aria-label="Abrir menu">${icon('menu')}</button>${icon('home')}<span>Minha opera\u00e7\u00e3o</span>${icon('chevron')}<span id="breadcrumb-page">${pageTitle}</span></div></header><div class="content"><div id="page-content">${pageRenderers[state.page]()}</div><footer class="footer"><span><strong>RIOCLARENSE</strong> \u00a9 2026 \u00b7 Controle com prop\u00f3sito</span><span>${PREVIEW?'Dados de demonstração':'Dados centralizados \u00b7 hor\u00e1rio de S\u00e3o Paulo'}</span></footer></div></main></div>`;
}
function refreshContent(){if($('#page-content'))$('#page-content').innerHTML=pageRenderers[state.page]();if($('#connection-status'))$('#connection-status').innerHTML=connectionMarkup()}
async function loadState(quiet=false){
 try{
  const data=await api('/api/state?source='+state.source+(state.month?'&month='+state.month:''));
  state.data=data;state.month=data.month;state.offline=false;state.lastSync=new Date();
  if(!quiet)render();else if(!state.modal&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))refreshContent();
  if($('#connection-status'))$('#connection-status').innerHTML=connectionMarkup();
 }catch(e){state.offline=true;if($('#connection-status'))$('#connection-status').innerHTML=connectionMarkup();if(!quiet)toast(e.message,true);if(e.status===401&&!state.dirty&&!state.modal)toast('Acesso temporariamente indisponível.',true);}
}
async function navigate(page){
 state.page=page;state.search='';state.kind='all';state.pageNumber=1;
 if(page==='team'&&state.user.role==='admin')try{state.users=await api('/api/users')}catch(e){toast(e.message,true)}
 if(page==='settings'&&state.user.role==='admin')try{[state.audit,state.system]=await Promise.all([api('/api/audit'),api('/api/system')])}catch(e){toast(e.message,true)}
 render();window.scrollTo({top:0,behavior:'instant'});
}
function showModal(title,subtitle,body,footer='',wide=false){
 state.previousFocus=document.activeElement;
 $('#modal-root').innerHTML=`<div class="modal-overlay"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><h2 id="modal-title">${title}</h2><p>${subtitle}</p></div><button class="icon-btn" data-action="close-modal" aria-label="Fechar">${icon('close')}</button></header><div class="modal-body"><div id="form-error" class="form-error hidden" role="alert"></div>${body}</div>${footer?`<footer class="modal-footer">${footer}</footer>`:''}</section></div>`;
 setTimeout(()=>$('#modal-root input, #modal-root select, #modal-root textarea, #modal-root button')?.focus(),20);
}
function formError(message){const el=$('#form-error');if(el){el.textContent=message;el.classList.remove('hidden');el.scrollIntoView({block:'nearest'})}else toast(message,true)}
function closeModal(force=false){
 if(state.committing&&!force)return;
 if(state.modal==='movement'&&state.dirty){persistPending();flushDraft().catch(()=>{});}
 $('#modal-root').innerHTML='';state.modal=null;state.previousFocus?.focus?.();
}
function inputField(label,name,value='',type='text',full=false,extra='',hint=''){return `<div class="field ${full?'full':''}"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}>${hint?`<small>${hint}</small>`:''}</div>`}
function selectField(label,name,options,value='',full=false){return `<div class="field ${full?'full':''}"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}">${options.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`}
function downloadFile(name,text,type='application/json'){const blob=new Blob([text],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function csvCell(v){let s=String(v??'');if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function exportCSV(){
 const rows=state.page==='movements'?filteredMovements():state.page==='charts'&&state.analysisProduct!=='all'?state.data.movements.filter(m=>m.product_id===state.analysisProduct):state.data.movements;
 const data=[['ID','Data','Material','Unidade','Tipo','Quantidade','Preco de referencia','Valor de referencia','Setor','Responsavel','Origem','Aba','Celula','Situacao','Observacoes'],...rows.map(m=>[m.id,m.date,product(m.product_id)?.name,product(m.product_id)?.unit,kinds[m.kind],String(m.quantity).replace('.',','),String(m.price).replace('.',','),String(Math.round(m.quantity*m.price*100)/100).replace('.',','),m.sector,m.responsible,m.source,m.sheet,m.cell,m.reversed?'Estornado':m.reversal_of?'Estorno':'Ativo',m.notes||''])];
 downloadFile(`insumos-${state.source}-${state.month}.csv`,'\ufeff'+data.map(r=>r.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8');
}
function movementDetails(id){
 const m=state.data.movements.find(m=>m.id===id);if(!m)return;state.modal='detail';
 showModal('Detalhes do lan\u00e7amento','Rastreabilidade sem apagar o hist\u00f3rico.',`<div class="detail-text"><div class="metric-line"><span>Material</span><strong>${esc(product(m.product_id)?.name)}</strong></div><div class="metric-line"><span>Data e tipo</span><strong>${dateLabel(m.date)} \u00b7 ${kinds[m.kind]}</strong></div><div class="metric-line"><span>Quantidade</span><strong>${number(m.quantity,3)} ${esc(product(m.product_id)?.unit)}</strong></div><div class="metric-line"><span>Respons\u00e1vel</span><strong>${esc(m.responsible)}</strong></div><div class="metric-line"><span>Setor</span><strong>${esc(m.sector||'\u2014')}</strong></div><div class="metric-line"><span>Origem</span><strong>${m.source==='historico'?esc(m.sheet+'!'+m.cell):'Sistema'}</strong></div><p class="section-space"><strong>Observa\u00e7\u00f5es</strong><br>${esc(m.notes||'Sem observa\u00e7\u00f5es.')}</p><p class="issue-cell">${esc(m.id)}</p></div>${m.source==='operacao'&&!m.reversed&&!m.reversal_of&&m.kind!=='inventario'&&state.user.role==='admin'?`<div class="alert">${icon('info')}<span>Corre\u00e7\u00f5es s\u00e3o feitas por estorno e novo lan\u00e7amento. O registro original continua vis\u00edvel.</span></div><div class="field"><label for="reverse-reason">Motivo do estorno</label><textarea id="reverse-reason" maxlength="1000" placeholder="Explique a corre\u00e7\u00e3o (m\u00ednimo de 5 caracteres)"></textarea></div>`:''}`,`<span class="save-status">${m.reversed?'Registro estornado':m.source==='historico'?'Registro hist\u00f3rico somente leitura':'Registro confirmado'}</span><div class="action-row">${button('Fechar','close-modal')}${m.source==='operacao'&&!m.reversed&&!m.reversal_of&&m.kind!=='inventario'&&state.user.role==='admin'?`<button class="btn danger" data-reverse="${esc(m.id)}">Estornar registro</button>`:''}</div>`);
}
function outboxKey(){return 'insumos:pending:'+state.user?.id}
function readPending(){try{const items={};const prefix=outboxKey()+':';for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key&&key.startsWith(prefix)){try{const d=JSON.parse(localStorage.getItem(key));if(d?.id)items[d.id]=d}catch{}}}return items}catch{return{}}}
function writePending(items){try{for(const [id,d] of Object.entries(items))localStorage.setItem(outboxKey()+':'+id,JSON.stringify(d));state.localError=false;return true}catch{state.localError=true;return false}}
function persistPending(){
 if(PREVIEW||!state.draft)return;
 writePending({[state.draft.id]:{...state.draft,fields:{...state.draft.fields},pending:true,conflict:state.conflict,saved_locally:new Date().toISOString()}});
}
function clearPending(id){if(PREVIEW)return;try{localStorage.removeItem(outboxKey()+':'+id);state.localError=false}catch{state.localError=true}}
function updateSaveStatus(message='',error=false){
 const el=$('#save-status');if(!el)return;
 let text=message;
 if(!text)text=PREVIEW?'Pr\u00e9via \u2014 altera\u00e7\u00f5es n\u00e3o s\u00e3o gravadas':state.localError&&state.dirty?'C\u00f3pia local indispon\u00edvel. N\u00e3o feche a p\u00e1gina.':state.conflict?'Conflito: sua vers\u00e3o local foi preservada.':state.saving?'Salvando rascunho no banco...':state.dirty?'Altera\u00e7\u00f5es pendentes de envio':state.draft?.version?'Rascunho salvo no banco':'Preencha para salvar automaticamente';
 if(state.localError&&state.dirty&&message)text='C\u00f3pia local indispon\u00edvel. N\u00e3o feche a p\u00e1gina. '+message;
 el.className='save-status '+(error||state.conflict||(state.localError&&state.dirty)?'error':'');el.innerHTML=icon(error||state.conflict?'alert':state.saving?'refresh':'cloud')+'<span>'+esc(text)+'</span>';
 if($('#draft-copy'))$('#draft-copy').classList.toggle('hidden',!state.conflict);
}
async function flushDraft(){
 if(PREVIEW||!state.draft||!state.dirty)return;
 if(state.conflict)throw new Error('Conflito com outro acesso. Exporte o rascunho ou crie uma c\u00f3pia antes de continuar.');
 if(state.saving){await state.savePromise;if(state.dirty)return flushDraft();return}
 const target=state.draft;const revision=state.revision;const payload={version:target.version,fields:{...target.fields}};
 state.saving=true;updateSaveStatus();
 state.savePromise=(async()=>{
  try{
   const saved=await api('/api/drafts/'+target.id,{method:'PUT',body:payload});
   if(state.draft?.id===target.id){state.draft.version=saved.version;state.draft.updated_at=saved.updated_at;
    if(state.revision===revision){state.dirty=false;clearPending(target.id)}else persistPending();
   }else {const pending=readPending();if(pending[target.id]){pending[target.id].version=saved.version;writePending({[target.id]:pending[target.id]})}}
   state.offline=false;
  }catch(e){
   if(state.draft?.id===target.id){if(e.status===409)state.conflict=true;persistPending();updateSaveStatus(e.message,true)}
   if(!e.status)state.offline=true;throw e;
  }finally{state.saving=false;updateSaveStatus();if($('#connection-status'))$('#connection-status').innerHTML=connectionMarkup()}
 })();
 await state.savePromise;
 if(state.dirty&&!state.conflict&&state.draft?.id===target.id)return flushDraft();
}
async function retryOutbox(){
 if(PREVIEW||!state.user||state.committing)return;
 if(state.dirty&&!state.conflict){try{await flushDraft()}catch{}return}
 const pending=readPending();
 for(const [id,d]of Object.entries(pending)){
  if(id===state.draft?.id||d.conflict)continue;
  try{await api('/api/drafts/'+id,{method:'PUT',body:{version:d.version,fields:d.fields}});clearPending(id)}
  catch(e){if(e.status===409){const items=readPending();if(items[id]){items[id].conflict=true;writePending({[id]:items[id]})}}break}
 }
}
function queueDraft(){
 if(!state.draft)return;const form=$('#movement-form');if(!form)return;
 state.draft.fields=Object.fromEntries(new FormData(form).entries());state.dirty=true;state.revision++;
 persistPending();clearTimeout(state.saveTimer);updateSaveStatus();
 state.saveTimer=setTimeout(()=>flushDraft().catch(e=>updateSaveStatus(e.message,true)),800);
 const kind=state.draft.fields.kind;
 if($('#reuse-count-field'))$('#reuse-count-field').classList.toggle('hidden',kind!=='inventario');
 if($('#quantity-label'))$('#quantity-label').textContent=kind==='inventario'?'Quantidade f\u00edsica de novos':'Quantidade';
}
async function openMovement(fields={},existing=null){
 if(state.user.role==='viewer'){toast('Seu perfil permite apenas consulta.',true);return}
 if(state.dirty&&state.draft){persistPending();try{await flushDraft()}catch{}}
 state.draft=existing?{...existing,fields:{...existing.fields}}:{id:uuid(),version:0,fields:{date:today(),kind:'saida',product_id:'',quantity:'',reuse_quantity:'',sector:'',responsible:state.user.name,notes:'',...fields}};
 state.dirty=Boolean(existing?.pending);state.conflict=Boolean(existing?.conflict);state.revision=0;state.modal='movement';
 const f=state.draft.fields;
 const opts=Object.entries(kinds).filter(([k])=>k!=='estorno'&&(k!=='inventario'||state.user.role==='admin'));
 showModal(f.kind==='inventario'?'Confer\u00eancia de estoque':'Novo lan\u00e7amento','O rascunho salva automaticamente. A confirma\u00e7\u00e3o altera o estoque.',
 `${PREVIEW?`<div class="alert">${icon('info')}<span>Esta \u00e9 uma pr\u00e9via de navega\u00e7\u00e3o. O formul\u00e1rio n\u00e3o grava dados aqui.</span></div>`:''}<form id="movement-form" class="form-grid">${inputField('Data','date',f.date,'date',false,'required max="'+today()+'"')}${selectField('Tipo de movimenta\u00e7\u00e3o','kind',opts,f.kind)}${selectField('Material','product_id',[['','Selecione um material'],...state.data.products.map(p=>[p.id,p.name+' \u00b7 '+p.unit])],f.product_id,true)}<div class="field"><label id="quantity-label" for="f-quantity">${f.kind==='inventario'?'Quantidade f\u00edsica de novos':'Quantidade'}</label><input id="f-quantity" name="quantity" type="number" min="0" max="999999999" step="0.001" value="${esc(f.quantity)}" required><small>Na unidade de controle do material, sem multiplicar pelo fardo.</small></div><div class="field ${f.kind!=='inventario'?'hidden':''}" id="reuse-count-field"><label for="f-reuse_quantity">Quantidade f\u00edsica de reuso</label><input id="f-reuse_quantity" name="reuse_quantity" type="number" min="0" max="999999999" step="0.001" value="${esc(f.reuse_quantity||0)}"></div>${inputField('Setor de destino','sector',f.sector,'text',false,'maxlength="100" placeholder="Ex.: Confer\u00eancia, Expedi\u00e7\u00e3o"')}${inputField('Respons\u00e1vel / solicitante','responsible',f.responsible,'text',true,'maxlength="100"')}<div class="field full"><label for="f-notes">Observa\u00e7\u00f5es / motivo da contagem</label><textarea id="f-notes" name="notes" maxlength="2000" placeholder="Informe o motivo, documento ou uma observa\u00e7\u00e3o...">${esc(f.notes)}</textarea></div></form><div class="helper-card">${icon('shield')} Nenhum saldo muda antes da confirma\u00e7\u00e3o. Sem conex\u00e3o, o rascunho fica pendente; o site n\u00e3o declara que salvou sem receber a resposta do banco.</div>`,
 `<span id="save-status" class="save-status"></span><div class="action-row"><button class="btn small hidden" id="draft-copy" data-action="copy-draft">Criar c\u00f3pia</button><button class="icon-btn" data-action="export-draft" aria-label="Exportar rascunho">${icon('download')}</button>${button('Fechar','close-modal')}<button class="btn primary" data-action="commit" id="commit-button" ${PREVIEW?'disabled':''}>${icon('check')}Confirmar movimenta\u00e7\u00e3o</button></div>`);
 updateSaveStatus();if(state.dirty&&!state.conflict)flushDraft().catch(()=>{});
}
async function confirmMovement(){
 if(PREVIEW)return;if(state.committing)return;
 if(!$('#movement-form')?.reportValidity())return;
 state.committing=true;const button=$('#commit-button');button.disabled=true;
 // Freeze the fields during confirmation so the committed version is exactly the reviewed one.
 $('#movement-form').querySelectorAll('input,select,textarea').forEach(el=>el.disabled=true);
 try{
  if(!state.draft.version&&!state.dirty){state.dirty=true;persistPending()}
  await flushDraft();
  const draft=state.draft;
  await api('/api/drafts/'+draft.id+'/commit',{method:'POST',body:{version:draft.version}});
  clearPending(draft.id);state.dirty=false;state.source='operacao';state.month=draft.fields.date.slice(0,7);state.draft=null;
  closeModal(true);await loadState();toast('Movimenta\u00e7\u00e3o confirmada e salva no banco.');
 }catch(e){formError(e.message);updateSaveStatus(e.message,true)}
 finally{state.committing=false;if($('#commit-button'))$('#commit-button').disabled=false;$('#movement-form')?.querySelectorAll('input,select,textarea').forEach(el=>el.disabled=false)}
}
async function showDrafts(){
 try{state.drafts=await api('/api/drafts')}catch(e){toast(e.message,true)}
 const pending=readPending();const merged=new Map(state.drafts.map(d=>[d.id,d]));Object.values(pending).forEach(d=>merged.set(d.id,d));
 state.draftList=[...merged.values()].sort((a,b)=>(b.saved_locally||b.updated_at||'').localeCompare(a.saved_locally||a.updated_at||''));state.modal='drafts';
 showModal('Meus rascunhos','Rascunhos no banco são compartilhados entre os visitantes. Evite informações pessoais.',`<div class="draft-list">${state.draftList.map(d=>`<div class="draft-item"><div><strong>${esc(product(d.fields.product_id)?.name||'Material n\u00e3o selecionado')}</strong><small>${dateLabel(d.fields.date)} \u00b7 ${esc(kinds[d.fields.kind]||'Sem tipo')} \u00b7 ${d.pending?'N\u00e3o enviado':'Salvo no banco'}${d.conflict?' \u00b7 Conflito':''}</small></div><button class="btn small" data-open-draft="${esc(d.id)}">Continuar</button></div>`).join('')||empty('Nenhum rascunho pendente','Seus formul\u00e1rios salvos automaticamente aparecer\u00e3o aqui.','',true)}</div>`,button('Fechar','close-modal'));
}
function openProduct(id=null){
 if(state.user.role!=='admin'){toast('Somente administradores editam o cat\u00e1logo.',true);return}
 const p=id?product(id):{name:'',unit:'un.',category:'Caixas',price:0,minimum:null,unit_verified:false};state.modal='product';state.editProductId=id;
 showModal(id?'Cadastro do material':'Cadastrar material','Confirme a unidade antes da primeira contagem.',`<form id="product-form" class="form-grid">${inputField('Nome do material','name',p.name,'text',true,'required minlength="2" maxlength="100"')}${inputField('Categoria','category',p.category,'text',false,'required minlength="2" maxlength="60"')}${inputField('Unidade de controle','unit',p.unit,'text',false,'required maxlength="24"',p.initialized?'A unidade n\u00e3o pode mudar ap\u00f3s a contagem.':'Ex.: un., rolo, kg. Para caixas contadas em unidades, use un.')}${inputField('Pre\u00e7o de refer\u00eancia (R$)','price',p.price,'number',false,'required min="0" max="999999999" step="0.0001"')}${inputField('Estoque m\u00ednimo de novos','minimum',p.minimum??'','number',false,'min="0" max="999999999" step="0.001"','Deixe vazio para n\u00e3o definir alerta.')}<div class="field checkbox full"><input type="checkbox" id="f-unit_verified" name="unit_verified" ${p.unit_verified?'checked':''}><label for="f-unit_verified">Conferi a unidade usada no cadastro e no estoque f\u00edsico.</label></div></form><div class="helper-card">Pre\u00e7os alterados s\u00e3o usados somente nos pr\u00f3ximos lan\u00e7amentos. O pre\u00e7o de refer\u00eancia dos registros anteriores \u00e9 preservado.</div>`,
 `<span class="save-status">${icon('info')}Cadastro salvo mediante confirma\u00e7\u00e3o</span><div class="action-row">${button('Cancelar','close-modal')}${button('Salvar cadastro','save-product','check','primary')}</div>`);
}
async function saveProduct(){const form=$('#product-form');if(!form.reportValidity())return;const values=Object.fromEntries(new FormData(form));
 const p=state.editProductId?product(state.editProductId):null;
 const body={name:values.name.trim(),category:values.category.trim(),unit:values.unit.trim(),price:Number(values.price),minimum:values.minimum===''?null:Number(values.minimum),unit_verified:form.elements.unit_verified.checked,...(p?{version:p.version}:{})};
 try{await api('/api/products'+(p?'/'+p.id:''),{method:p?'PUT':'POST',body});closeModal();await loadState();toast('Cadastro salvo no banco.')}catch(e){formError(e.message)}
}
function openUser(){state.modal='user';showModal('Adicionar pessoa','O login permite acessar a mesma base em outro computador.',`<form id="user-form" class="form-grid">${inputField('Nome','name','','text',true,'required minlength="2" maxlength="100"')}${inputField('E-mail','email','','email',true,'required maxlength="254" autocomplete="off"')}${selectField('Perfil de acesso','role',Object.entries(roleLabels),'viewer',true)}${inputField('Senha inicial','password','','password',true,'required minlength="12" maxlength="128" autocomplete="new-password"','Use pelo menos 12 caracteres. A pessoa poder\u00e1 alterar a senha em Configura\u00e7\u00f5es.')}</form><div class="helper-card">O sistema n\u00e3o envia e-mail de convite. Entregue o endere\u00e7o do site e a senha inicial por um canal seguro.</div>`,button('Cancelar','close-modal')+button('Criar acesso','save-user','plus','primary'))}
async function saveUser(){const form=$('#user-form');if(!form.reportValidity())return;try{await api('/api/users',{method:'POST',body:Object.fromEntries(new FormData(form))});closeModal();await navigate('team');toast('Pessoa adicionada \u00e0 equipe.')}catch(e){formError(e.message)}}
function openAccess(id){const user=state.users.find(u=>u.id===id);state.modal='access';state.accessId=id;showModal('Gerenciar acesso',esc(user.name),`<form id="access-form" class="form-grid">${selectField('Perfil','role',Object.entries(roleLabels),user.role,true)}${selectField('Status','active',[['true','Ativo'],['false','Desativado']],String(user.active),true)}</form><div class="helper-card">A altera\u00e7\u00e3o encerra as sess\u00f5es atuais desta pessoa. Seus lan\u00e7amentos e rascunhos n\u00e3o s\u00e3o apagados.</div>`,button('Cancelar','close-modal')+button('Salvar acesso','save-access','check','primary'))}
async function saveAccess(){const values=Object.fromEntries(new FormData($('#access-form')));try{await api('/api/users/'+state.accessId+'/access',{method:'PUT',body:{role:values.role,active:values.active==='true'}});closeModal();await navigate('team');toast('Permiss\u00f5es atualizadas.')}catch(e){formError(e.message)}}
function openPassword(userId=null){state.modal='password';state.resetUserId=userId;showModal(userId?'Redefinir senha':'Alterar minha senha','As sess\u00f5es da conta ser\u00e3o encerradas ap\u00f3s a altera\u00e7\u00e3o.',`<form id="password-form" class="form-grid">${!userId?inputField('Senha atual','current','','password',true,'required maxlength="128" autocomplete="current-password"'):''}${inputField('Nova senha','password','','password',true,'required minlength="12" maxlength="128" autocomplete="new-password"')}${inputField('Repita a nova senha','confirm','','password',true,'required minlength="12" maxlength="128" autocomplete="new-password"')}</form>`,button('Cancelar','close-modal')+button('Alterar senha','save-password','lock','primary'))}
async function savePassword(){const form=$('#password-form');if(!form.reportValidity())return;const values=Object.fromEntries(new FormData(form));if(values.password!==values.confirm){formError('As senhas n\u00e3o coincidem.');return}
 try{const id=state.resetUserId;await api(id?'/api/users/'+id+'/password':'/api/password',{method:'POST',body:id?{password:values.password}:{current:values.current,password:values.password}});closeModal();if(!id){state.user=null;state.csrf='';showLogin('Senha alterada. Entre com sua nova senha.')}else toast('Senha redefinida e sess\u00f5es encerradas.')}catch(e){formError(e.message)}}
function alerts(){state.modal='alerts';const pending=Object.keys(readPending()).length,notReady=state.data.products.filter(p=>!p.initialized).length,below=state.data.products.filter(p=>p.initialized&&p.minimum!==null&&p.stock<p.minimum).length;
 showModal('Pend\u00eancias e alertas','O que merece sua aten\u00e7\u00e3o.',`<div class="system-box"><h3>${icon('alert')}${notReady} materiais aguardam contagem</h3><p>O hist\u00f3rico importado n\u00e3o estabelece o saldo atual. Fa\u00e7a a confer\u00eancia no menu Estoque.</p></div><div class="system-box"><h3>${icon('box')}${below} materiais abaixo do m\u00ednimo</h3><p>Alertas consideram somente materiais com contagem e m\u00ednimo definidos.</p></div><div class="system-box"><h3>${icon('layers')}${state.data.report.excluded_records} registros da planilha exclu\u00eddos</h3><p>A auditoria das datas divergentes pode ser exportada em Configura\u00e7\u00f5es.</p></div><div class="system-box"><h3>${icon('cloud')}${pending} rascunhos locais pendentes</h3><p>N\u00e3o foram confirmados no banco. Reabra em Meus rascunhos para revisar o envio.</p></div>`,button('Fechar','close-modal'))}
function showLogin(message=''){
 state.user=null;state.csrf='';
 $('#modal-root').innerHTML='';state.modal=null;
 $('#app').innerHTML=`<main class="login-page"><section class="login-panel"><div class="brand"><span class="brand-symbol">${icon('box')}</span><div class="brand-title">RIOCLARENSE</div></div><div><p class="eyebrow">CONTROLE & REUSO</p><h1>Menos desperd\u00edcio.<br>Mais <em>controle.</em></h1><p>Seu estoque, seus lan\u00e7amentos e sua equipe conectados em uma mesma base.</p><div class="login-graphic">${[40,70,55,105,88,120].map(h=>`<div class="login-bar" style="height:${h}px"></div>`).join('')}</div></div><small style="color:#a9c7bb">Cada insumo conta. Cada reuso tamb\u00e9m.</small></section><section class="login-form-container"><form class="login-form" id="login-form"><p class="eyebrow">BEM-VINDO AO SEU CONTROLE</p><h2>Vamos come\u00e7ar?</h2><p class="subtitle">Entre com seu acesso para acompanhar a opera\u00e7\u00e3o.</p><div class="form-error ${message?'':'hidden'} section-space" id="login-error">${esc(message)}</div>${inputField('Seu e-mail','email','','email',false,'required autocomplete="username" maxlength="254" placeholder="voce@empresa.com"')}${inputField('Senha','password','','password',false,'required autocomplete="current-password" maxlength="128" placeholder="Sua senha"')}<button class="btn primary" type="submit" id="login-button">Entrar no sistema ${icon('arrow')}</button><p class="login-note">Acesso restrito \u00e0 equipe cadastrada.<br>Para receber ou recuperar seu acesso, procure o administrador.</p></form></section></main>`;
}
async function doLogin(form){
 const button=$('#login-button');button.disabled=true;button.textContent='Entrando...';
 try{
  const result=await api('/api/login',{method:'POST',body:Object.fromEntries(new FormData(form))});state.user=result.user;state.csrf=result.csrf;state.month=null;state.page='dashboard';state.draft=null;state.dirty=false;state.conflict=false;
  await loadState();const count=Object.keys(readPending()).length;if(count)toast(`${count} rascunho(s) local(is) pendente(s). Consulte Meus rascunhos.`);retryOutbox();
 }catch(e){const el=$('#login-error');if(el){el.textContent=e.message;el.classList.remove('hidden')}}finally{if($('#login-button')){$('#login-button').disabled=false;$('#login-button').innerHTML='Entrar no sistema '+icon('arrow')}}
}
function showAccountMenu(){
 if(PREVIEW)return;
 const admin=state.user.role==='admin';
 const choices=button('Alterar minha senha','account-password','lock')+
   (admin?button('Gerenciar equipe','account-team','users')+button('Administra\u00e7\u00e3o','account-admin','database'):'')+
   button('Sair da conta','account-logout','logout');
 state.modal='account';showModal('Op\u00e7\u00f5es da conta','Acesso e seguran\u00e7a da sua conta.',`<div class=\"account-actions\">${choices}</div>`,button('Fechar','close-modal'));
}
const actions={
 'account-menu':showAccountMenu,
 'account-password':()=>{closeModal();openPassword()},
 'account-team':async()=>{closeModal();await navigate('team')},
 'account-admin':async()=>{closeModal();await navigate('settings')},
 'account-logout':async()=>{closeModal();await actions.logout()},
 'new-movement':()=>openMovement(), 'new-reuse':()=>openMovement({kind:'reuso_entrada'}),
 'drafts':showDrafts,'commit':confirmMovement,'close-modal':closeModal,'new-product':()=>openProduct(),
 'save-product':saveProduct,'new-user':openUser,'save-user':saveUser,'save-access':saveAccess,
 'my-password':()=>openPassword(),'save-password':savePassword,
 'open-team':()=>navigate('team'),
 'menu':()=>$('.sidebar')?.classList.toggle('open'),'alerts':alerts,
 'export-csv':exportCSV,'print':()=>window.print(),
 'export-import':()=>downloadFile('auditoria-importacao.json',JSON.stringify(state.data.report,null,2)),
 'export-draft':()=>{if(state.draft)downloadFile('rascunho-insumos.json',JSON.stringify(state.draft,null,2))},
 'copy-draft':()=>{if(state.draft)openMovement({}, {...state.draft,id:uuid(),version:0,pending:true,conflict:false})},
 'refresh':async()=>{await loadState();if(state.page==='settings')await navigate('settings')},
 'export-json':async()=>{if(PREVIEW){toast('A exporta\u00e7\u00e3o operacional completa exige o sistema instalado.',true);return}try{const data=await api('/api/export');downloadFile('insumos-operacional-'+today()+'.json',JSON.stringify(data,null,2));toast('Exporta\u00e7\u00e3o operacional gerada.')}catch(e){toast(e.message,true)}},
 'logout':async()=>{if(state.dirty){persistPending();try{await flushDraft()}catch{toast('Rascunho pendente preservado neste navegador.',true)}}try{await api('/api/logout',{method:'POST'})}catch(e){toast(e.message,true);return}state.user=null;state.csrf='';state.draft=null;state.dirty=false;showLogin()}
};
const chartTip={el:null,target:null,pinned:false};
function ensureChartTip(){if(chartTip.el)return chartTip.el;const el=document.createElement('div');el.className='chart-tooltip';document.body.appendChild(el);chartTip.el=el;return el}
function placeChartTip(x,y){const el=ensureChartTip();const pad=16;requestAnimationFrame(()=>{const r=el.getBoundingClientRect();let left=x+pad,top=y+pad;if(left+r.width>window.innerWidth-12)left=x-r.width-pad;if(top+r.height>window.innerHeight-12)top=y-r.height-pad;el.style.left=Math.max(12,left)+'px';el.style.top=Math.max(12,top)+'px'})}
function showChartTip(target,x=0,y=0){const el=ensureChartTip();const title=target.dataset.tipTitle||'';const body=target.dataset.tipBody||'';const footer=target.dataset.tipFooter||'';el.innerHTML=`${title?`<strong>${title}</strong>`:''}${body?`<div>${body}</div>`:''}${footer?`<small>${footer}</small>`:''}`;el.classList.add('visible');chartTip.target=target;placeChartTip(x||target.getBoundingClientRect().left,y||target.getBoundingClientRect().bottom)}
function hideChartTip(force=false){if(chartTip.pinned&&!force)return;const el=ensureChartTip();el.classList.remove('visible');chartTip.target=null;if(force)chartTip.pinned=false}
document.addEventListener('mouseover',e=>{const t=e.target.closest('.tip-target');if(!t||chartTip.pinned)return;showChartTip(t,e.clientX,e.clientY)});
document.addEventListener('mousemove',e=>{if(chartTip.target&&!chartTip.pinned)placeChartTip(e.clientX,e.clientY)});
document.addEventListener('mouseout',e=>{const t=e.target.closest('.tip-target');if(t&&chartTip.target===t&&!chartTip.pinned)hideChartTip(true)});
document.addEventListener('focusin',e=>{const t=e.target.closest('.tip-target');if(t)showChartTip(t,t.getBoundingClientRect().left,t.getBoundingClientRect().bottom)});
document.addEventListener('focusout',e=>{const t=e.target.closest('.tip-target');if(t&&!chartTip.pinned)hideChartTip(true)});
document.addEventListener('click',e=>{const t=e.target.closest('.tip-target');if(t){chartTip.pinned=chartTip.target===t?!chartTip.pinned:true;if(!chartTip.pinned&&chartTip.target===t){hideChartTip(true);return}showChartTip(t,e.clientX,e.clientY);return}if(chartTip.pinned)hideChartTip(true)});
document.addEventListener('click',async e=>{
 const button=e.target.closest('button');if(!button||button.disabled)return;
 try{
  if(button.dataset.nav){if(state.modal)closeModal();await navigate(button.dataset.nav);return}
  if(button.dataset.action){const action=actions[button.dataset.action];if(action)await action();return}
  if(button.dataset.source){state.source=button.dataset.source;state.month=state.source==='historico'?state.data.default_month:today().slice(0,7);state.pageNumber=1;await loadState();return}
  if(button.dataset.page){state.pageNumber=Number(button.dataset.page);$('#movement-table').innerHTML=movementTable();return}
  if(button.dataset.detail){movementDetails(button.dataset.detail);return}
  if(button.dataset.editProduct){openProduct(button.dataset.editProduct);return}
  if(button.dataset.count){const p=product(button.dataset.count);if(!p.unit_verified){openProduct(p.id);formError('Confirme a unidade do material e salve o cadastro antes da contagem.');return}await openMovement({kind:'inventario',product_id:p.id,quantity:p.initialized?p.stock:'',reuse_quantity:p.initialized?p.reuse_stock:0});return}
  if(button.dataset.openDraft){const d=state.draftList.find(d=>d.id===button.dataset.openDraft);if(d)await openMovement({},d);return}
  if(button.dataset.access){openAccess(button.dataset.access);return}
  if(button.dataset.resetPassword){openPassword(button.dataset.resetPassword);return}
  if(button.dataset.reverse){const reason=$('#reverse-reason').value.trim();if(reason.length<5){formError('Explique o motivo do estorno com pelo menos 5 caracteres.');return}button.disabled=true;try{await api('/api/movements/'+button.dataset.reverse+'/reverse',{method:'POST',body:{reason}});closeModal();await loadState();toast('Estorno registrado. O original foi preservado.')}catch(e){button.disabled=false;formError(e.message)}return}
 }catch(e){toast(e.message,true)}
});
document.addEventListener('input',e=>{
 if(e.target.closest('#movement-form')){queueDraft();return}
 if(e.target.id==='movement-search'){state.search=e.target.value;state.pageNumber=1;clearTimeout(state.filterTimer);state.filterTimer=setTimeout(()=>{if($('#movement-table'))$('#movement-table').innerHTML=movementTable()},130)}
});
document.addEventListener('change',async e=>{
 if(e.target.id==='month-filter'){if(!e.target.value)return;state.month=e.target.value;state.pageNumber=1;await loadState()}
 if(e.target.id==='kind-filter'){state.kind=e.target.value;state.pageNumber=1;$('#movement-table').innerHTML=movementTable()}
 if(e.target.id==='analysis-product'){state.analysisProduct=e.target.value;refreshContent()}
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='login-form')doLogin(e.target)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&state.modal&&!state.committing)closeModal();
 if(e.key==='Tab'&&state.modal){const focusables=[...document.querySelectorAll('#modal-root button:not(:disabled),#modal-root input:not(:disabled),#modal-root select:not(:disabled),#modal-root textarea:not(:disabled)')].filter(el=>el.offsetParent!==null);const first=focusables[0],last=focusables.at(-1);if(e.shiftKey&&document.activeElement===first){last?.focus();e.preventDefault()}else if(!e.shiftKey&&document.activeElement===last){first?.focus();e.preventDefault()}}
});
window.addEventListener('beforeunload',e=>{if(!PREVIEW&&(state.dirty||state.saving||state.committing)){persistPending();e.preventDefault();e.returnValue=''}});
window.addEventListener('online',()=>{retryOutbox();if(state.user)loadState(true)});
window.addEventListener('offline',()=>{state.offline=true;if($('#connection-status'))$('#connection-status').innerHTML=connectionMarkup()});
setInterval(()=>{if(state.user&&!state.committing&&!PREVIEW)loadState(true)},10000);
setInterval(()=>retryOutbox(),5000);
(async function start(){
 if(PREVIEW){state.user={id:'preview',name:'Administrador',role:'admin',email:'admin@exemplo.com'};await loadState();return}
 try{const auth=await api('/api/me');state.user=auth.user;state.csrf=auth.csrf;await loadState();if(Object.keys(readPending()).length)toast('Voc\u00ea tem rascunhos pendentes. Acesse Meus rascunhos.');retryOutbox()}
 catch(e){$('#app').innerHTML='<main class="boot"><h2>Não foi possível conectar ao servidor.</h2><p>Confira a implantação e atualize a página.</p></main>';toast(e.message,true)}
})();
