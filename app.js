'use strict';
/* PortOS OS v13.10.0 — Monthly Financial Command Centre. */
const APP_VERSION='OS v13.10.0';
const K={endpoint:'pt13_endpoint',token:'pt13_token',cache:'pt13_cache',pin:'pt13_pin_hash',salt:'pt13_pin_salt',mask:'pt13_values_masked',unlocked:'pt13_unlocked_until',away:'pt13_away_at',theme:'pt13_theme',menu:'pt13_menu_closed'};
const SESSION_MS=5*60*1000, AWAY_MS=60*1000;
function uiIcon(name){
  const base='viewBox="0 0 24 24" aria-hidden="true" class="ui-svg" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  const icons={
    dashboard:`<svg ${base}><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg>`,
    monthly:`<svg ${base}><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="M8 14h3M8 17h6"/></svg>`,
    portfolio:`<svg ${base}><path d="M5 8V6.5A2.5 2.5 0 0 1 7.5 4H17"/><rect x="4" y="8" width="16" height="11" rx="2"/><path d="M15 13h5"/></svg>`,
    settings:`<svg ${base}><path d="M4 7h5M15 7h5M4 17h9M17 17h3"/><circle cx="12" cy="7" r="3"/><circle cx="14" cy="17" r="3"/></svg>`,
    eye:`<svg ${base}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>`,
    eyeOff:`<svg ${base}><path d="M3 3l18 18"/><path d="M10.6 6.2A11.2 11.2 0 0 1 12 6c6.5 0 10 6 10 6a17.2 17.2 0 0 1-3.1 3.6"/><path d="M6.2 6.9C3.5 8.8 2 12 2 12s3.5 6 10 6c1 0 1.9-.1 2.7-.4"/><path d="M10.3 10.3a2.6 2.6 0 0 0 3.4 3.4"/></svg>`,
    sync:`<svg ${base}><path d="M20 11a8 8 0 0 0-14.9-4L3 10"/><path d="M3 4v6h6"/><path d="M4 13a8 8 0 0 0 14.9 4L21 14"/><path d="M21 20v-6h-6"/></svg>`,
    lock:`<svg ${base}><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>`,
    chevronLeft:`<svg ${base}><path d="m15 18-6-6 6-6"/></svg>`,
    chevronRight:`<svg ${base}><path d="m9 18 6-6-6-6"/></svg>`,
    chevronDown:`<svg ${base}><path d="m6 9 6 6 6-6"/></svg>`,
    plus:`<svg ${base}><path d="M12 5v14M5 12h14"/></svg>`,
    check:`<svg ${base}><path d="m5 12 4 4L19 6"/></svg>`,
    alert:`<svg ${base}><path d="M12 4 2.5 20h19L12 4Z"/><path d="M12 9v5M12 17h.01"/></svg>`,
    menu:`<svg ${base}><path d="M4 6h16M4 12h16M4 18h16"/></svg>`,
    income:`<svg ${base}><path d="M12 3v15m-5-5 5 5 5-5"/><path d="M4 21h16"/></svg>`,
    expense:`<svg ${base}><path d="M12 21V6m-5 5 5-5 5 5"/><path d="M4 3h16"/></svg>`,
    investment:`<svg ${base}><path d="m4 17 5-5 4 3 7-8"/><path d="M15 7h5v5"/></svg>`,
    reallocation:`<svg ${base}><path d="M4 8h16m-5-5 5 5-5 5M20 16H4m5-5-5 5 5 5"/></svg>`,
    transfer:`<svg ${base}><path d="M4 8h16m-5-5 5 5-5 5M20 16H4m5-5-5 5 5 5"/></svg>`,
    splitBill:`<svg ${base}><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 4v16m-5-9h3m4 2h3"/></svg>`,
    receivable:`<svg ${base}><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 6V4h8v2M8 13h8"/></svg>`
  };
  return icons[name]||'';
}
const S={data:null,page:'home',month:'',masked:localStorage.getItem(K.mask)==='1',txnExpanded:false,txnPage:0,sort:'date',filters:{type:'',account:'',category:'',costCentre:'',needsNote:false,query:''},charts:{},busy:false,syncing:false,theme:localStorage.getItem(K.theme)||'system',updateMessage:'Ready to check for updates.',updateAvailable:false,updateBusy:false,report:null,portfolioBasis:'recorded',planScenario:'base'};
let portosInstallPrompt=null, portosWaitingWorker=null, portosRegistration=null, portosReloading=false;
const $=id=>document.getElementById(id), q=(s,e=document)=>e.querySelector(s), qa=(s,e=document)=>Array.from(e.querySelectorAll(s));
const esc=v=>String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
const key=v=>String(v??'').trim().toLowerCase(), n=v=>Number(String(v??'').replace(/,/g,''))||0;
const pad2=v=>String(v).padStart(2,'0');
function localDateParts(value=new Date()){
  if(value instanceof Date)return{year:value.getFullYear(),month:value.getMonth()+1,day:value.getDate()};
  const raw=String(value||'');
  const match=raw.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if(match)return{year:Number(match[1]),month:Number(match[2]),day:Number(match[3]||1)};
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return{year:new Date().getFullYear(),month:new Date().getMonth()+1,day:new Date().getDate()};
  return{year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()}
}
const localDateString=(value=new Date())=>{const d=localDateParts(value);return `${d.year}-${pad2(d.month)}-${pad2(d.day)}`};
const localMonthString=(value=new Date())=>{const d=localDateParts(value);return `${d.year}-${pad2(d.month)}`};
const yyyyMm=d=>localMonthString(d), today=()=>localDateString(new Date()), thisMonth=()=>localMonthString(new Date());
const monthCompare=(a,b)=>String(a||'').localeCompare(String(b||''));
function selectedMonthStatus(month){if(!month||month==='OPENING')return 'baseline';const current=thisMonth();if(monthCompare(month,current)<0)return 'past';if(monthCompare(month,current)>0)return 'future';return 'current'}
const isPastMonth=month=>selectedMonthStatus(month)==='past', isCurrentMonth=month=>selectedMonthStatus(month)==='current', isFutureMonth=month=>selectedMonthStatus(month)==='future';
const BUDGET_FRAMEWORK_START='2026-10';
const GUARANTEED_THP=17440701;
const COST_CENTRE_ORDER=[['core','Core'],['home_base','Home'],['spouse_base','Spouse'],['vehicle','Vehicle'],['intercity','Intercity'],['shared','Shared'],['discretionary','Discretionary'],['committed_investment','Committed investment'],['work','Work']];
const COST_CENTRE_LABELS=Object.fromEntries(COST_CENTRE_ORDER);
const budgetComparisonAvailable=month=>monthCompare(month,BUDGET_FRAMEWORK_START)>=0;
const budgetBoundaryNote=()=>`Budget structure changed in October 2026. Plan comparison is available from ${BUDGET_FRAMEWORK_START} onward.`;
const monthLabel=m=>m==='OPENING'?'Starting baseline':new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB',{month:'short',year:'numeric'});
const MINUS='−';const money=v=>{if(S.masked)return 'Rp ••••••';const x=Math.round(n(v));return `${x<0?MINUS:''}Rp ${Math.abs(x).toLocaleString('en-US')}`};
const compactUnit=(v,unit)=>{if(S.masked)return 'Rp ••••••';const x=n(v);if(x===0)return 'Rp 0';const div=unit==='K'?1e3:unit==='M'?1e6:1e9;return `${x<0?MINUS:''}Rp ${(Math.abs(x)/div).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}${unit}`};const compact=v=>{if(S.masked)return 'Rp ••••••';const x=n(v);if(x===0)return 'Rp 0';const a=Math.abs(x);const unit=a>=999.995e6?'B':a>=999.995e3?'M':'K';return compactUnit(x,unit)};
const compactAxis=v=>S.masked?'••':compact(v).replace(/^Rp\s*/,'');
const pct=v=>S.masked?'••••••':`${n(v)>=0?'+':''}${n(v).toFixed(2)}%`;
const mult=v=>S.masked?'••••••':`${n(v).toFixed(1)}×`;
const bool=v=>v===true||key(v)==='true'||key(v)==='yes'||String(v)==='1';
function resolvedTheme(){return S.theme==='system'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):S.theme}
// The page may have its own tokens: the monthly report keeps its original colors, on screen and in print.
function cssToken(name){return getComputedStyle($('page')||document.documentElement).getPropertyValue(name).trim()}
function applyTheme(){const t=resolvedTheme();document.documentElement.dataset.theme=t;const meta=q('meta[name="theme-color"]');if(meta)meta.content=cssToken('--bg')||(t==='dark'?'#070f18':'#eef2f6');if(window.Chart){Chart.defaults.font.family=cssToken('--font')||'sans-serif';Chart.defaults.color=cssToken('--ink-3');Chart.defaults.borderColor=cssToken('--line');Chart.defaults.font.size=11}}
function setTheme(theme){S.theme=['system','light','dark'].includes(theme)?theme:'system';localStorage.setItem(K.theme,S.theme);applyTheme();if(S.data&&isUnlocked())renderApp()}

function toast(msg){$('toastHost').innerHTML=`<div class="toast">${esc(msg)}</div>`;setTimeout(()=>{$('toastHost').innerHTML='';},2800)}

function isInstalledApp(){return (window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true}
function refreshUpdateStatusCard(){
  const status=$('appUpdateStatus'),installStatus=$('installStatus'),installBtn=$('installAppBtn'),checkBtn=$('checkUpdateBtn'),applyBtn=$('applyUpdateBtn');
  if(status){status.textContent=S.updateMessage;status.className=`update-status${S.updateAvailable?' available':''}${S.updateBusy?' checking':''}`}
  if(installStatus)installStatus.textContent=isInstalledApp()?'Installed':(portosInstallPrompt?'Available':'Browser controlled');
  if(installBtn){installBtn.disabled=isInstalledApp();installBtn.textContent=isInstalledApp()?'Installed':'Install app'}
  if(checkBtn){checkBtn.disabled=S.updateBusy;checkBtn.textContent=S.updateBusy?'Checking…':'Check for updates'}
  if(applyBtn)applyBtn.classList.toggle('hidden',!S.updateAvailable);
}
function setUpdateStatus(message,{available=S.updateAvailable,busy=false}={}){
  S.updateMessage=message;S.updateAvailable=available;S.updateBusy=busy;refreshUpdateStatusCard()
}
function announcePortosUpdate(worker){
  portosWaitingWorker=worker;setUpdateStatus('New PortOS version available. Tap Update now.',{available:true,busy:false});toast('New PortOS version available.')
}
async function registerPortosServiceWorker(){
  if(!('serviceWorker' in navigator)){setUpdateStatus('Update checking is not supported in this browser.',{available:false});return null}
  try{
    portosRegistration=await navigator.serviceWorker.register('./service-worker.js?v=13.0.6.3',{updateViaCache:'none'});
    if(portosRegistration.waiting&&navigator.serviceWorker.controller)announcePortosUpdate(portosRegistration.waiting);
    portosRegistration.addEventListener('updatefound',()=>{
      const candidate=portosRegistration.installing;if(!candidate)return;
      candidate.addEventListener('statechange',()=>{
        if(candidate.state==='installed'&&navigator.serviceWorker.controller)announcePortosUpdate(candidate)
      })
    });
    return portosRegistration
  }catch(error){setUpdateStatus('Update checking is unavailable. Check your connection.',{available:false});return null}
}
async function checkForAppUpdate(){
  setUpdateStatus('Checking for updates…',{available:false,busy:true});
  try{
    const registration=portosRegistration||await registerPortosServiceWorker();
    if(!registration)throw new Error('Service worker unavailable');
    await registration.update();
    await new Promise(resolve=>setTimeout(resolve,450));
    if(registration.waiting&&navigator.serviceWorker.controller)announcePortosUpdate(registration.waiting);
    else if(!S.updateAvailable)setUpdateStatus('PortOS is up to date.',{available:false,busy:false});
  }catch(error){setUpdateStatus('Unable to check updates. Check your connection.',{available:false,busy:false})}
  finally{S.updateBusy=false;refreshUpdateStatusCard()}
}
function applyPortosUpdate(){
  const worker=portosWaitingWorker||portosRegistration?.waiting;
  if(!worker){toast('No downloaded update is ready. Tap Check for updates first.');return}
  setUpdateStatus('Applying update and reloading…',{available:true,busy:true});
  worker.postMessage({type:'SKIP_WAITING'})
}
async function promptInstallPortos(){
  if(isInstalledApp()){toast('PortOS is already installed.');return}
  if(!portosInstallPrompt){const guide=$('installGuide');if(guide){guide.classList.remove('hidden');guide.scrollIntoView({block:'nearest',behavior:'smooth'})}else toast('Use the browser menu to add PortOS to your home screen.');return}
  portosInstallPrompt.prompt();
  const result=await portosInstallPrompt.userChoice;
  portosInstallPrompt=null;
  if(result.outcome==='accepted')toast('PortOS installation accepted.');
  refreshUpdateStatusCard()
}
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();portosInstallPrompt=event;
  if(S.page==='settings')refreshUpdateStatusCard()
});
window.addEventListener('appinstalled',()=>{
  portosInstallPrompt=null;toast('PortOS installed.');refreshUpdateStatusCard()
});
if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(portosReloading)return;portosReloading=true;window.location.reload()
  })
}

function apiUrl(){return localStorage.getItem(K.endpoint)||''} function token(){return localStorage.getItem(K.token)||''}
function hasValidSyncTime(value){const t=Date.parse(String(value||''));return Number.isFinite(t)}
function syncTimeLabel(value){return hasValidSyncTime(value)?new Date(value).toLocaleString():'Never synced'}
function privateDatasetProblem(d){
  if(!d||typeof d!=='object')return 'Backend did not return a private portfolio dataset.';
  if(d.privateData===false)return 'Backend returned public health-check data, not private portfolio data. Check endpoint and token.';
  if(!Array.isArray(d.transactions))return 'Private sync payload is missing transactions.';
  if(!Array.isArray(d.monthlyPlan))return 'Private sync payload is missing monthly plan data.';
  if(!d.config||typeof d.config!=='object')return 'Private sync payload is missing configuration.';
  if(!Array.isArray(d.config.accounts))return 'Private sync payload is missing account configuration.';
  if(!Array.isArray(d.config.categories))return 'Private sync payload is missing category configuration.';
  if(!Array.isArray(d.config.instruments))return 'Private sync payload is missing instrument configuration.';
  const contentCount=d.transactions.length+d.monthlyPlan.length+d.config.accounts.length+d.config.categories.length+d.config.instruments.length;
  if(contentCount<=0)return 'Private sync payload is empty.';
  return ''
}
function ensurePrivateDataset(d,context='sync'){
  const problem=privateDatasetProblem(d);
  if(problem)throw new Error(`${problem} Previous local data was not overwritten.`);
  if(!hasValidSyncTime(d.lastSync))d.lastSync=new Date().toISOString();
  d.privateData=true;
  return d
}
function saveCache(d){const safe=ensurePrivateDataset(d);S.data=safe;localStorage.setItem(K.cache,JSON.stringify(safe))}
function getCache(){try{const cached=JSON.parse(localStorage.getItem(K.cache)||'null');return ensurePrivateDataset(cached,'cache')}catch{localStorage.removeItem(K.cache);return null}}
async function hash(value){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('')}
async function setPin(pin){let salt=crypto.getRandomValues(new Uint32Array(3)).join('-');localStorage.setItem(K.salt,salt);localStorage.setItem(K.pin,await hash(`${salt}:${pin}`));unlock()}
async function verifyPin(pin){return localStorage.getItem(K.pin)===(await hash(`${localStorage.getItem(K.salt)||''}:${pin}`))}
function unlock(){sessionStorage.setItem(K.unlocked,String(Date.now()+SESSION_MS));sessionStorage.removeItem(K.away)}
function isUnlocked(){return Number(sessionStorage.getItem(K.unlocked)||0)>Date.now()}
function touchSession(){if(isUnlocked())unlock()}
function lock(){sessionStorage.removeItem(K.unlocked);renderLock()}
function clearLocal(){Object.values(K).forEach(k=>{localStorage.removeItem(k);sessionStorage.removeItem(k)});S.data=null;resetCardView();S.page='home';S.month='';destroyCharts();$('app').classList.add('hidden');$('lockHost').innerHTML='';renderPublic()}
function backendHtmlErrorMessage(){return 'Backend returned HTML instead of JSON. Check Apps Script deployment URL, access, and token. Local data was not overwritten.'}
async function parseBackendResponse(res){const raw=await res.text();let out;try{out=JSON.parse(raw)}catch{const snippet=raw.trim().slice(0,140).replace(/\s+/g,' ');if(snippet.startsWith('<'))throw new Error(backendHtmlErrorMessage());throw new Error(`Backend returned invalid JSON. ${snippet||'No response body.'}`)}if(!res.ok)throw new Error(out.error||`Backend request failed (${res.status}).`);if(!out.ok)throw new Error(out.error||'Backend request failed.');return out}
function payloadRequest(action,payload={}){return {action,token:token(),client_request_id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,...payload}}
async function post(action,payload={}){if(!apiUrl()||!token())throw new Error('Connection settings are missing.');const request=payloadRequest(action,payload);const body=new URLSearchParams({payload:JSON.stringify(request)});try{const res=await fetch(apiUrl(),{method:'POST',cache:'no-store',body});return await parseBackendResponse(res)}catch(err){if(action==='getAll'&&String(err&&err.message||'').includes('Backend returned HTML')){const sep=apiUrl().includes('?')?'&':'?';const fallbackUrl=`${apiUrl()}${sep}payload=${encodeURIComponent(JSON.stringify(request))}&_=${Date.now()}`;const res=await fetch(fallbackUrl,{method:'GET',cache:'no-store'});return await parseBackendResponse(res)}throw err}}
function updateSyncIndicator(active){S.syncing=!!active;qa('[data-sync-control]').forEach(btn=>{btn.disabled=!!active;btn.classList.toggle('syncing',!!active);btn.setAttribute('aria-busy',active?'true':'false')})}
async function syncData(show=true,reportError=true){if(S.busy)return false;try{S.busy=true;updateSyncIndicator(true);const d=await post('getAll');saveCache(d);if(!S.month)S.month=currentAnalysisMonth();renderApp();updateSyncIndicator(true);if(show)toast('Private data synced.');return true}catch(e){if(reportError)toast(e.message);return false}finally{S.busy=false;updateSyncIndicator(false)}}

function setFormBusy(form,busy,message='',isError=false){if(!form)return;let status=q('.submit-status',form);if(!status){status=document.createElement('div');status.className='submit-status';const actions=q('.modal-actions',form);actions?form.insertBefore(status,actions):form.appendChild(status)}status.textContent=message;status.classList.toggle('error',!!isError);qa('button,input,select,textarea',form).forEach(el=>{if(busy){if(el.dataset.wasDisabled===undefined)el.dataset.wasDisabled=el.disabled?'1':'';el.disabled=true}else if(el.dataset.wasDisabled!==undefined){el.disabled=el.dataset.wasDisabled==='1';delete el.dataset.wasDisabled}});const submit=q('button[type="submit"]',form)||qa('button',form).find(b=>b.type==='submit');if(submit){if(!submit.dataset.label)submit.dataset.label=submit.textContent;submit.textContent=busy?'Saving…':submit.dataset.label}}
async function submitAndRefresh(form,action,payload,successMessage){setFormBusy(form,true,'Saving to Google Sheets…');let written=false;try{await post(action,payload);written=true;setFormBusy(form,true,'Saved. Refreshing app data…');const synced=await syncData(false,false);closeModal();if(synced){toast(typeof successMessage==='function'?successMessage():successMessage);return true}toast('Saved to Google Sheets, but app refresh failed — tap Sync.');return false}catch(err){setFormBusy(form,false,err.message,true);toast(written?'Saved to Google Sheets, but app refresh failed — tap Sync.':err.message);return false}}
async function actionAndRefresh(button,action,payload,busyLabel,successMessage){const label=button?.textContent;if(button){button.disabled=true;button.textContent=busyLabel}let written=false;try{await post(action,payload);written=true;const synced=await syncData(false,false);if(synced){toast(successMessage);return true}toast('Saved to Google Sheets, but app refresh failed — tap Sync.');return false}catch(err){toast(written?'Saved to Google Sheets, but app refresh failed — tap Sync.':err.message);return false}finally{if(button){button.disabled=false;button.textContent=label}}}
function backgroundSync(notify=false){if(isUnlocked()&&navigator.onLine&&apiUrl()&&token())return syncData(notify,notify);return Promise.resolve(false)}
function maps(){const d=S.data||{};return{accounts:Object.fromEntries((d.config?.accounts||[]).map(x=>[key(x.account_id),x])),instruments:Object.fromEntries((d.config?.instruments||[]).map(x=>[key(x.instrument_id),x])),categories:Object.fromEntries((d.config?.categories||[]).map(x=>[key(x.category_id),x]))}}
function currentAnalysisMonth(){const closed=closedMonths();return thisMonth()>=(closed.at(-1)||'')?thisMonth():(closed.at(-1)||thisMonth())}
function closedMonths(){return [...new Set((S.data?.portfolioSnapshots||[]).filter(r=>r.reporting_month&&r.reporting_month!=='OPENING').map(r=>r.reporting_month))].sort()}
function allMonths(){const a=[...new Set([...(S.data?.monthlyPlan||[]).map(r=>r.reporting_month),...closedMonths(),thisMonth()].filter(Boolean))].sort();return a}
function setMonth(delta){const arr=allMonths(),i=Math.max(0,arr.indexOf(S.month));S.month=arr[Math.max(0,Math.min(arr.length-1,i+delta))]||S.month;renderTopbar();renderPage()}
function settings(){return S.data?.settings||{}}
function rawRowsAt(month){return (S.data?.portfolioSnapshots||[]).filter(r=>r.reporting_month===month)}
function valuationTypeForInstrument(inst){const method=key(inst?.valuation_method);return method==='manual_gold_gross_with_financing'?'gross_buyback_value':method.includes('market_value')?'market_value':''}
function preferConfirmedValuationRows(rows,month){
  if(month==='OPENING')return rows;
  const mm=maps();
  return rows.map(r=>{
    const inst=mm.instruments[key(r.instrument_id)];
    const type=valuationTypeForInstrument(inst);
    if(!inst||!type)return r;
    const confirmed=latestValuationRecord((S.data?.assetValuations||[]).filter(v=>key(v.instrument_id)===key(inst.instrument_id)&&v.reporting_month===month&&key(v.value_type)===type&&key(v.status)==='confirmed'));
    if(!confirmed)return r;
    return {...r,amount:n(confirmed.amount),value_basis:key(inst.valuation_method)==='manual_gold_gross_with_financing'?'confirmed_buyback_value':'confirmed_valuation',status:'confirmed_statement'};
  });
}
function rowsAt(month){let base=preferConfirmedValuationRows(rawRowsAt(month).filter(r=>key(r.instrument_id)!=='__receivables__'),month);if(month!=='OPENING'){const recTotal=outstandingReceivables(month).reduce((s,r)=>s+n(r.outstanding),0);if(recTotal>0)base.push({instrument_id:'__receivables__',amount:recTotal,value_basis:'outstanding_receivable',status:'calculated'});}return base}
function snapshotTotal(month){return rowsAt(month).reduce((s,r)=>s+n(r.amount),0)}
function latestClosed(){return closedMonths().at(-1)||'OPENING'}
function beforeMonth(month){const months=['OPENING',...closedMonths()].filter(m=>m==='OPENING'||m<month);return months.at(-1)||'OPENING'}
function rawPlanRows(month,section){return (S.data?.monthlyPlan||[]).filter(r=>r.reporting_month===month&&(!section||key(r.section)===section)&&bool(r.active)!==false)}
function currentPlanScenario(){return S.planScenario==='guaranteed_only'?'guaranteed_only':'base'}
function rawVariableCompFor(month){return rawPlanRows(month,'income').filter(r=>key(r.plan_classification)==='variable').reduce((s,r)=>s+n(r.planned_amount),0)}
function computedTier2For(month){const variable=currentPlanScenario()==='guaranteed_only'?0:rawVariableCompFor(month);return Math.round(variable*0.7/100000)*100000}
function planRows(month,section){const scenario=currentPlanScenario();return rawPlanRows(month,section).map(r=>{if(key(r.section)==='income'&&key(r.plan_classification)==='variable'&&scenario==='guaranteed_only')return {...r,planned_amount:0};if(key(r.section)==='investments'&&key(r.category_id)==='tier_2')return {...r,planned_amount:computedTier2For(month)};return r})}
function planSum(month,section){return planRows(month,section).reduce((s,r)=>s+n(r.planned_amount),0)}
const PORTFOLIO_INVESTMENT_ENVELOPES=new Set(['tier_1','tier_2']);
function isPortfolioInvestmentEnvelope(categoryId){return PORTFOLIO_INVESTMENT_ENVELOPES.has(key(categoryId))}
function instrumentPlanContribution(month,instrumentId){const keys=planKeysForInstrument(instrumentId);return planRows(month,'investments').filter(p=>!isPortfolioInvestmentEnvelope(p.category_id)&&key(p.category_id)!=='gold_instalment'&&keys.includes(key(p.category_id))).reduce((s,p)=>s+n(p.planned_amount),0)}
function planOnlyContributionFor(month,instrumentId){return instrumentPlanContribution(month,instrumentId)}
function baselineAnchorMonth(){const configured=String(settings().forecast_anchor_month||'').trim();if(configured&&rowsAt(configured).length)return configured;const confirmed=closedMonths().filter(m=>rawRowsAt(m).some(r=>key(r.status)==='confirmed_closed'||key(r.status)==='historical_migrated'||String(r.value_basis||'').includes('confirmed')));return confirmed.at(-1)||latestClosed();}
function baselineForecastValue(month){const anchor=baselineAnchorMonth();if(month<=anchor)return snapshotTotal(month);let total=snapshotTotal(anchor);periodsAfterTo(anchor,month).forEach(m=>{total+=planCashIncome(m)-plannedExpenseBaseline(m)+plannedValuationReturnFor(m)});return total;}
function transactions(month=S.month){return [...(S.data?.transactions||[]).filter(t=>t.reporting_month===month),...cashShortfallRows(month)]}
// The household budget has two groups, Home and Spouse, with the same few items in each. Entries dated before the start keep the earlier categories.
const HOUSEHOLD_START='2027-01';
const HOUSEHOLD_ITEMS=['home_meals','home_groceries','home_phone','home_subscriptions','home_other','spouse_meals','spouse_groceries','spouse_phone','spouse_kids','spouse_other'];
const HOUSEHOLD_EARLIER=['home_fixed','home_recurring','spouse_fixed','spouse_recurring','spouse_visit','spouse_rent'];
function householdItemsReady(){const cats=maps().categories;return HOUSEHOLD_ITEMS.some(id=>bool(cats[id]?.active)&&bool(cats[id]?.allow_transaction_entry))}
// Whether an entry with this date can use the category. Without the new rows in the Sheet, nothing changes.
function categoryOpenOn(c,date=today()){
  const id=key(c?.category_id),started=String(date||today()).slice(0,7)>=HOUSEHOLD_START;
  if(HOUSEHOLD_ITEMS.includes(id))return started;
  return !(started&&HOUSEHOLD_EARLIER.includes(id)&&householdItemsReady());
}
// "Meals, Home" when another active expense category has the same name, otherwise the plain name.
function displayCat(id){const c=maps().categories[key(id)],configured=c?.display_name;if(configured)return key(c.transaction_type)==='expense'&&Object.values(maps().categories).some(x=>x!==c&&bool(x.active)&&key(x.transaction_type)==='expense'&&key(x.display_name)===key(configured))?`${configured}, ${costCentreLabel(costCentreIdForCategory(id))}`:configured;return id?String(id).replace(/[_-]+/g,' ').replace(/^\s*[a-z]/,c=>c.toUpperCase()):'—'}
// The name on its own, for places that already show the group beside it.
function categoryShortName(id){return maps().categories[key(id)]?.display_name||displayCat(id)}
function categorySortValue(c){return n(c.display_order||c.sort_order)||999999}
function categoryMatchesType(c,type){const t=key(type),ct=key(c.transaction_type);return ct===t||(['expense','split_bill','card_refund'].includes(t)&&ct==='expense')||(t==='income'&&ct==='income')}
function costCentreIdForCategory(categoryId){const c=maps().categories[key(categoryId)];return key(c?.cost_centre)||'unassigned'}
function costCentreLabel(id){const k=key(id);return COST_CENTRE_LABELS[k]||String(id||'Unassigned').replace(/_/g,' ').replace(/\b\w/g,m=>m.toUpperCase())}
function categoryDisplayName(c){return c?.display_name||c?.label||c?.category_id||'—'}
function activeExpenseCategories(date){return Object.values(maps().categories).filter(c=>categoryOpenOn(c,date)&&bool(c.active)&&bool(c.allow_transaction_entry)&&categoryMatchesType(c,'expense')).sort((a,b)=>categorySortValue(a)-categorySortValue(b)||categoryDisplayName(a).localeCompare(categoryDisplayName(b)))}
function defaultCategoryForType(type,date){
  const t=key(type);if(!['expense','split_bill'].includes(t))return '';
  const active=activeExpenseCategories(date);if(!active.length)return '';
  const tx=[...(S.data?.transactions||[])].filter(x=>['expense','split_bill'].includes(key(x.transaction_type))&&key(x.category_id)&&maps().categories[key(x.category_id)]).sort((a,b)=>String(b.created_timestamp||b.transaction_date).localeCompare(String(a.created_timestamp||a.transaction_date)));
  const last=tx.find(x=>key(maps().categories[key(x.category_id)]?.cost_centre));
  const lastCentre=key(maps().categories[key(last?.category_id)]?.cost_centre)||key(active[0]?.cost_centre);
  const pool=active.filter(c=>key(c.cost_centre)===lastCentre);if(!pool.length)return key(active[0].category_id);
  const usage={};tx.forEach(x=>{const id=key(x.category_id),c=maps().categories[id];if(c&&bool(c.active)&&key(c.cost_centre)===lastCentre)usage[id]=(usage[id]||0)+1});
  return key(pool.sort((a,b)=>(usage[key(b.category_id)]||0)-(usage[key(a.category_id)]||0)||categorySortValue(a)-categorySortValue(b))[0].category_id);
}
function categoryOptionsHtml(cats,selectedId,type){
  const selected=key(selectedId)||defaultCategoryForType(type);
  const expenseLike=['expense','split_bill'].includes(key(type));
  if(!expenseLike)return cats.map(c=>`<option value="${esc(c.category_id)}" ${selected===key(c.category_id)?'selected':''}>${esc(categoryDisplayName(c))}</option>`).join('');
  const groups={};cats.forEach(c=>{const centre=costCentreIdForCategory(c.category_id);groups[centre]=groups[centre]||[];groups[centre].push(c)});
  let html='';
  const known=new Set(COST_CENTRE_ORDER.map(x=>x[0]));
  COST_CENTRE_ORDER.forEach(([id,label])=>{const arr=(groups[id]||[]).filter(c=>bool(c.active));if(arr.length)html+=`<optgroup label="${esc(label)}">${arr.map(c=>`<option value="${esc(c.category_id)}" ${selected===key(c.category_id)?'selected':''}>${esc(displayCat(c.category_id))}</option>`).join('')}</optgroup>`});
  Object.keys(groups).filter(id=>!known.has(id)&&id!=='unassigned').sort().forEach(id=>{const arr=groups[id].filter(c=>bool(c.active));if(arr.length)html+=`<optgroup label="${esc(costCentreLabel(id))}">${arr.map(c=>`<option value="${esc(c.category_id)}" ${selected===key(c.category_id)?'selected':''}>${esc(categoryDisplayName(c))}</option>`).join('')}</optgroup>`});
  const closedSelected=cats.find(c=>key(c.category_id)===selected&&bool(c.active)&&!bool(c.allow_transaction_entry)&&costCentreIdForCategory(c.category_id)==='unassigned');
  if(closedSelected)html=`<optgroup label="Existing category"><option value="${esc(closedSelected.category_id)}" selected>${esc(categoryDisplayName(closedSelected))}</option></optgroup>`+html;
  const inactiveSelected=cats.find(c=>key(c.category_id)===selected&&!bool(c.active));
  if(inactiveSelected)html=`<optgroup label="Retired existing category"><option value="${esc(inactiveSelected.category_id)}" selected>${esc(categoryDisplayName(inactiveSelected))} (retired)</option></optgroup>`+html;
  return html;
}
function selectableCategoriesForType(type,t={}){
  const existingId=key(t.category_id),editing=!!t.transaction_id;
  const all=Object.values(maps().categories).filter(c=>bool(c.allow_transaction_entry)&&categoryMatchesType(c,type));
  const active=all.filter(c=>bool(c.active)&&categoryOpenOn(c,t.transaction_date)).sort((a,b)=>categorySortValue(a)-categorySortValue(b)||String(a.display_name||'').localeCompare(String(b.display_name||'')));
  // An entry keeps its category while it is edited, also when that category is closed for new entries.
  const existing=editing&&existingId?Object.values(maps().categories).find(c=>key(c.category_id)===existingId&&categoryMatchesType(c,type)):null;
  if(existing&&bool(existing.active)&&!active.includes(existing))return [existing,...active];
  if(existing&&!bool(existing.active)&&!active.some(c=>key(c.category_id)===existingId)){
    const legacy=Object.assign({},existing,{display_name:`${existing.display_name||existing.category_id} (retired)`});
    return [legacy,...active];
  }
  return active;
}
function displayInst(id){return maps().instruments[key(id)]?.display_name||id||'—'}
function displayAcc(id){return maps().accounts[key(id)]?.display_name||id||'—'}
function actualByType(month,type){return transactions(month).filter(t=>key(t.transaction_type)===type).reduce((s,t)=>s+n(t.amount),0)}
const SPEND_KINDS=[
  ['food_out','Food & drinks out'],
  ['groceries_toiletries','Groceries & toiletries'],
  ['transport','Transport'],
  ['utilities_telco','Utilities & telco'],
  ['services','Services, fees & gifts'],
  ['entertainment','Entertainment & leisure'],
  ['fuel','Fuel'],
  ['vehicle_parts','Vehicle parts & servicing'],
  ['clothing','Clothing & footwear'],
  ['health_pharmacy','Health & pharmacy'],
  ['fixed_commitment','Fixed commitments'],
  ['untracked','Untracked']
];
const SPEND_KIND_LABELS=Object.fromEntries(SPEND_KINDS);

const SPEND_KIND_NOTE_RULES=[
  ['untracked',['top up ovo','top up gopay','gopay','ovo','living cost','cash','lupa','hutang']],
  ['fuel',['bensin','pertalite','pertamax','solar']],
  ['vehicle_parts',['jok mobil','head unit','kaca film','dashcam','rubber damper','wiper',
    'aksesoris mobil','card holder','pajak mobil','servis mobil','cuci mobil']],
  ['transport',['hiace','grab','gojek','taxi','whoosh','blue bird','travel ','sleeper bus',
    'ongkir','indah cargo','ferry','wrapping bagasi','transport','bandara','odong',
    'bandung purwakarta']],
  ['utilities_telco',['listrik','telkomsel','indihome','orbit','pulsa','paket data','gas 12',
    'pascabayar','halo','uang sampah','maxstream','pompa air','lampu kontrakan','selang']],
  ['health_pharmacy',['obat','halodoc','soft lens','apotek','klinik','sukses sehat','vitamin',
    'dokter']],
  ['clothing',['baju','sepatu','sendal','tas','kaos','celana','jaket','uniqlo']],
  ['groceries_toiletries',['alfamart','indomart','indomaret','pim mart','fami mart','belanja',
    'fruits','buah','mihun','teri ','ikan','duren','household','panci','mall','alat mandi',
    'deodoran','parfum','sunblock','sabun','shampoo']],
  ['food_out',['makan','jajan','kopi','coffee','pujasera','gofood','mixue','mcd','kfc','jco',
    'starbucks','sate','sarapan','ayam','dim sum','roti','popcorn','teh botol','chococheese',
    'croissant','asinan','eating out','king fc','minum','burger','marugame','sederhana',
    'geprek','seafood','rujak','asb','pak haji','pjs','basecamp','maroon','marbun','zhafira',
    'yah ron','cake','bday']],
  ['services',['laundry','pijat','pangkas','potong rambut','potong rumput','restring',
    'sms banking','admin sms','notif sms','materai','passport','visa ','hadiah','kado',
    'uang duka','jamuan','bunga','maulid','zakat','sedekah','alat tulis','kabel','tumblr']],
  ['entertainment',['berenang','swimming','playtopia','fotobox','game master','tiket',
    'hitting partner','uang bola','face paint','liburan','hi and low','imago','dago','boneka',
    'mainan','sepeda','toys','raden saleh']]
];

const SPEND_KIND_CATEGORY_FALLBACK={
  kpr:'fixed_commitment', spouse_rent:'fixed_commitment', spouse_fixed:'fixed_commitment',
  mamah:'fixed_commitment', gold_instalment:'fixed_commitment',
  loan_repayment:'fixed_commitment', home_meals:'food_out', spouse_meals:'food_out',
  home_groceries:'groceries_toiletries', spouse_groceries:'groceries_toiletries',
  home_phone:'utilities_telco', spouse_phone:'utilities_telco',
  credit_card:'untracked', cash_withdrawal:'untracked', cash_unaccounted:'untracked',
  vehicle_upgrade:'vehicle_parts', vehicle_routine:'vehicle_parts', vehicle_fuel:'fuel',
  intercity_travel:'transport', zakat:'services', home_fixed:'services'
};

function spendKindFor(t){
  const note=key(t.note);
  if(note){
    for(const [kind,words] of SPEND_KIND_NOTE_RULES)
      for(const w of words) if(note.includes(w)) return kind;
  }
  return SPEND_KIND_CATEGORY_FALLBACK[key(t.category_id)]||'';
}
function spendKindLabel(id){return SPEND_KIND_LABELS[key(id)]||'Unclassified'}
function personalExpense(t){if(key(t.transaction_type)==='expense')return n(t.amount);if(key(t.transaction_type)==='split_bill')return n(t.my_share);if(key(t.transaction_type)==='card_refund')return -n(t.amount);return 0}
function transactionCategory(t){return maps().categories[key(t?.category_id)]||{}}
function isCommittedInvestmentExpense(t){return personalExpense(t)!==0&&key(transactionCategory(t).cost_centre)==='committed_investment'}
function consumptionExpense(t){const amount=personalExpense(t),cat=transactionCategory(t);return amount!==0&&bool(cat.include_in_spending_composition)&&key(cat.cost_centre)!=='committed_investment'?amount:0}
function committedInvestmentActual(month){return transactions(month).filter(isCommittedInvestmentExpense).reduce((s,t)=>s+personalExpense(t),0)}
function committedInvestmentForInstrument(month,instrumentId){return key(instrumentId)==='bsi_gold'?transactions(month).filter(t=>isCommittedInvestmentExpense(t)&&key(t.category_id)==='gold_instalment').reduce((s,t)=>s+personalExpense(t),0):0}
function actualInvestmentTotal(month){return actualByType(month,'investment')+committedInvestmentActual(month)}
function reallocationDeltaForInstrument(t,instrumentId){if(key(t?.transaction_type)!=='reallocation')return 0;const id=key(instrumentId);return (key(t.to_instrument_id)===id?n(t.amount):0)-(key(t.from_instrument_id)===id?n(t.amount):0)}
function actualReallocationDelta(month,instrumentId){return transactions(month).filter(t=>key(t.transaction_type)==='reallocation').reduce((s,t)=>s+reallocationDeltaForInstrument(t,instrumentId),0)}
function actualReallocationRows(month,instrumentId){const id=key(instrumentId);return transactions(month).filter(t=>key(t.transaction_type)==='reallocation'&&(key(t.from_instrument_id)===id||key(t.to_instrument_id)===id))}
function effectiveReallocationFor(month,instrumentId){const rows=actualReallocationRows(month,instrumentId);return rows.length?rows.reduce((s,t)=>s+reallocationDeltaForInstrument(t,instrumentId),0):plannedReallocationFor(month,instrumentId)}
function reallocationDeltaBetween(fromExclusive,toInclusive,instrumentId){return (S.data?.transactions||[]).filter(t=>key(t.transaction_type)==='reallocation'&&periodSortKey(t.reporting_month)>periodSortKey(fromExclusive)&&periodSortKey(t.reporting_month)<=periodSortKey(toInclusive)).reduce((s,t)=>s+reallocationDeltaForInstrument(t,instrumentId),0)}
function isValuationIncomeCategory(categoryId){const c=maps().categories[key(categoryId)];return bool(c?.include_in_investment_earnings)&&!bool(c?.allow_transaction_entry)}
function actualCashIncome(month){return transactions(month).filter(t=>key(t.transaction_type)==='income'&&!isValuationIncomeCategory(t.category_id)).reduce((s,t)=>s+n(t.amount),0)}
// One cash account's own spending and income, by the same rules as the totals. An old card payment is left out and named
// instead, because it paid for purchases made on the card. Missing wallet cash is spending of the wallet.
function accountFlows(month,account){
  const rows=transactions(month).filter(t=>key(t.account_id)===key(account)),sum=(list,value)=>list.reduce((s,t)=>s+value(t),0),cardPayment=t=>key(t.category_id)==='credit_card';
  const spending=rows.filter(t=>consumptionExpense(t)!==0),own=spending.filter(t=>!cardPayment(t));
  return{spent:sum(own,consumptionExpense),missing:sum(own.filter(isPostedCashGap),consumptionExpense),cardPayments:sum(spending.filter(cardPayment),consumptionExpense),shared:own.some(t=>key(t.transaction_type)==='split_bill'),income:sum(rows.filter(t=>key(t.transaction_type)==='income'&&!isValuationIncomeCategory(t.category_id)),t=>n(t.amount))};
}
function planCashIncome(month){return planRows(month,'income').filter(p=>!isValuationIncomeCategory(p.category_id)).reduce((s,p)=>s+n(p.planned_amount),0)}
// Earlier versions recorded a cash shortfall as an expense right after a check that already included it.
function isPostedCashGap(t){return !!t.from_balance_check||(key(t.category_id)==='cash_unaccounted'&&String(t.note||'').startsWith('Wallet reconciliation '))}
function flowForAccount(t,account){if(isPostedCashGap(t))return 0;const type=key(t.transaction_type);if(type==='transfer'||type==='reallocation')return key(t.to_account_id)===account?n(t.amount):key(t.from_account_id)===account?-n(t.amount):0;if(key(t.account_id)!==account)return 0;if(type==='income'||type==='receivable_settlement')return n(t.amount);if(type==='expense'||type==='investment'||type==='receivable_out')return -n(t.amount);if(type==='split_bill')return -n(t.amount);return 0}
function splitBillReimbursementFlowForAccount(t,account,afterMonth,asOfMonth){
  if(key(t.transaction_type)!=='split_bill'||key(t.reimbursement_status)!=='reimbursed')return 0;
  const receivedMonth=String(t.reimbursement_date||t.reporting_month||'').slice(0,7);
  if(!receivedMonth||receivedMonth<=afterMonth||receivedMonth>asOfMonth)return 0;
  const receivedAccount=key(t.reimbursement_account_id||t.account_id);
  if(receivedAccount!==account)return 0;
  return n(t.reimbursement_amount)||n(t.reimbursable_amount);
}
// A balance checked before its month is over covers activity up to and including that day only.
// Checked on the last day or later (the usual month-end routine), it covers the whole month.
function anchorCutoff(anchor){const observed=String(anchor?.balance_observed_date||'').slice(0,10);return observed&&observed.slice(0,7)===anchor.reporting_month?observed:''}
function hasCheckedAmount(b){const v=String(b?.actual_balance??'').replace(/,/g,'').trim();return v!==''&&Number.isFinite(Number(v))}
function balancesForMonth(month,ignoreCheckMonth=''){const accounts=Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash));const balRows=S.data?.accountBalances||[];const tx=S.data?.transactions||[];const out={};accounts.forEach(a=>{const id=key(a.account_id);const anchors=balRows.filter(b=>key(b.account_id)===id&&b.reporting_month<=month&&b.reporting_month!==ignoreCheckMonth&&hasCheckedAmount(b)).sort((x,y)=>String(x.reporting_month).localeCompare(y.reporting_month));const anchor=anchors.at(-1);let total=anchor?n(anchor.actual_balance):0;const after=anchor?.reporting_month||'',cutoff=anchorCutoff(anchor);tx.filter(t=>(t.reporting_month>after||(cutoff&&t.reporting_month===after&&String(t.transaction_date||'').slice(0,10)>cutoff))&&t.reporting_month<=month).forEach(t=>total+=flowForAccount(t,id));tx.forEach(t=>{total+=splitBillReimbursementFlowForAccount(t,id,after,month);const received=String(t.reimbursement_date||'').slice(0,10);if(cutoff&&received.slice(0,7)===after&&received>cutoff)total+=splitBillReimbursementFlowForAccount(t,id,'',after)});out[id]={amount:total,anchor:anchor?.reporting_month||'',confirmed:anchor?.reporting_month===month};});return out}
function walletBalanceForMonth(month){const fallback=balancesForMonth(month).wallet||{amount:0,anchor:'',confirmed:false};const anchors=(S.data?.accountBalances||[]).filter(b=>key(b.account_id)==='wallet'&&b.reporting_month===month&&hasCheckedAmount(b)).map((b,i)=>({b,i})).sort((x,y)=>`${String(x.b.balance_observed_date||'')}|${String(x.i).padStart(6,'0')}`.localeCompare(`${String(y.b.balance_observed_date||'')}|${String(y.i).padStart(6,'0')}`));const anchor=anchors.at(-1)?.b;if(!anchor)return fallback;const observed=String(anchor.balance_observed_date||'').slice(0,10);if(!observed)return fallback;let amount=n(anchor.actual_balance);const tx=S.data?.transactions||[];tx.filter(t=>t.reporting_month===month&&String(t.transaction_date||'').slice(0,10)>observed).forEach(t=>amount+=flowForAccount(t,'wallet'));tx.forEach(t=>{if(key(t.transaction_type)!=='split_bill'||key(t.reimbursement_status)!=='reimbursed')return;const receivedDate=String(t.reimbursement_date||'').slice(0,10);if(!receivedDate||receivedDate<=observed||receivedDate.slice(0,7)!==month)return;if(key(t.reimbursement_account_id||t.account_id)!=='wallet')return;amount+=n(t.reimbursement_amount)||n(t.reimbursable_amount)});return{amount,anchor:month,confirmed:true,observedDate:observed}}
function monthlyLiquidBalances(month){const liquid=balancesForMonth(month);if(Object.prototype.hasOwnProperty.call(liquid,'wallet'))liquid.wallet=walletBalanceForMonth(month);return liquid}
// Checked balance minus the balance calculated from the previous check, for each account checked in this month.
// Belongs to the month being checked, whatever day it was entered. No earlier check means nothing to compare with.
function unaccountedFor(month){
  const actual=monthlyLiquidBalances(month),expected=balancesForMonth(month,month),out={};
  Object.keys(actual).forEach(id=>{if(actual[id].confirmed&&expected[id].anchor)out[id]=Math.round(actual[id].amount-expected[id].amount)});
  return out;
}
function unaccountedText(gap){return gap?`Unaccounted ${gap>0?'+':'−'}Rp\u00a0${S.masked?'••••••':Math.abs(gap).toLocaleString('id-ID')}`:'No difference'}
// Cash missing from the wallet was spent, so from this month on it counts as an expense of the month being checked.
// It is worked out from the check each time and never saved. Shortfalls posted by earlier versions are expenses already
// and are taken off. A bank account is left out: a difference there can be a transfer that was not recorded.
const CASH_SHORTFALL_START='2026-12';
// A check dated before its month says nothing about that month, so it is left out.
function shortfallCheck(month){return month<CASH_SHORTFALL_START?undefined:(S.data?.accountBalances||[]).filter(b=>b.reporting_month===month&&key(b.account_id)==='wallet'&&hasCheckedAmount(b)&&!(b.balance_observed_date&&String(b.balance_observed_date).slice(0,7)<month)).at(-1)}
function cashShortfall(month){
  if(!shortfallCheck(month))return 0;
  const missing=-(unaccountedFor(month).wallet||0);if(missing<=0)return 0;
  const since=balancesForMonth(month,month).wallet.anchor;
  const posted=(S.data?.transactions||[]).filter(t=>isPostedCashGap(t)&&t.reporting_month>since&&t.reporting_month<=month).reduce((s,t)=>s+n(t.amount),0);
  return Math.max(0,Math.round(missing-posted));
}
function cashShortfallRows(month){
  const amount=cashShortfall(month);if(!amount)return [];
  const observed=String(shortfallCheck(month).balance_observed_date||'').slice(0,10);
  const day=observed.slice(0,7)===month?observed:`${month}-${String(new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate()).padStart(2,'0')}`;
  return [{transaction_id:`balance-check-${month}`,from_balance_check:true,transaction_type:'expense',category_id:'cash_unaccounted',account_id:'wallet',amount,transaction_date:day,reporting_month:month,created_timestamp:observed||day,note:'Cash shortfall'}];
}
function shortfallCounts(id,month,gap){return key(id)==='wallet'&&gap<0&&!!shortfallCheck(month)}
function outstandingReceivables(asOfMonth){return (S.data?.receivables||[]).map(r=>{const createdMonth=String(r.origination_date||'').slice(0,7);const outTx=(S.data?.transactions||[]).filter(t=>t.receivable_id===r.receivable_id&&key(t.transaction_type)==='receivable_out'&&t.reporting_month<=asOfMonth);if(!outTx.length&&createdMonth&&createdMonth>asOfMonth)return null;const outs=outTx.reduce((s,t)=>s+n(t.amount),0)||(createdMonth&&createdMonth<=asOfMonth?n(r.original_amount):0);if(!outs)return null;const paid=(S.data?.transactions||[]).filter(t=>t.receivable_id===r.receivable_id&&key(t.transaction_type)==='receivable_settlement'&&t.reporting_month<=asOfMonth).reduce((s,t)=>s+n(t.amount),0);const amount=Math.max(0,outs-paid);return{...r,outstanding:amount,status:amount===0?'Settled':amount<outs?'Partially Paid':'Open'}}).filter(r=>r&&r.outstanding>0)}
function valuationSortKey(v,index){return `${String(v.statement_received_date||v.value_observed_date||'0000-00-00')}|${String(v.valuation_id||'')}|${String(index).padStart(6,'0')}`}
function latestValuationRecord(rows){return rows.map((v,i)=>({v,i})).sort((a,b)=>valuationSortKey(a.v,a.i).localeCompare(valuationSortKey(b.v,b.i))).at(-1)?.v}
function activeValuation(instrumentId,month,valueType){const rows=(S.data?.assetValuations||[]).filter(v=>key(v.instrument_id)===key(instrumentId)&&v.reporting_month===month&&key(v.value_type)===key(valueType));const confirmed=latestValuationRecord(rows.filter(v=>key(v.status)==='confirmed'));if(confirmed)return confirmed;const provisional=latestValuationRecord(rows.filter(v=>key(v.status)==='provisional'));return provisional||latestValuationRecord(rows)}
function planKeysForInstrument(instrumentId){const target=key(instrumentId),mapped=key(maps().instruments[target]?.plan_category_id||target);return [...new Set([target,mapped].filter(Boolean))]}
function plannedContributionFor(month,instrumentId){const target=key(instrumentId),actual=transactions(month).filter(t=>key(t.transaction_type)==='investment'&&key(t.instrument_id)===target).reduce((s,t)=>s+n(t.amount),0);if(actual>0)return actual;return instrumentPlanContribution(month,target)}
function plannedReallocationFor(month,instrumentId){const keys=planKeysForInstrument(instrumentId);return planRows(month,'reallocation').filter(p=>keys.includes(key(p.category_id))).reduce((s,p)=>s+n(p.planned_amount),0)}
function plannedValuationReturnFor(month){return planRows(month,'income').filter(p=>{const c=maps().categories[key(p.category_id)];return bool(c?.include_in_investment_earnings)&&!bool(c?.allow_transaction_entry)}).reduce((s,p)=>s+n(p.planned_amount),0)}
function activeValuationOnOrBefore(instrumentId,month,valueType){const periods=[...new Set((S.data?.assetValuations||[]).filter(v=>key(v.instrument_id)===key(instrumentId)&&key(v.value_type)===key(valueType)&&(v.reporting_month==='OPENING'||v.reporting_month<=month)).map(v=>v.reporting_month))].sort();const p=periods.at(-1);return p?activeValuation(instrumentId,p,valueType):null}
// Reconciliation prices are intentionally isolated from forecast and month-close valuations.
const RECONCILIATION_VALUE_TYPE='reconciliation_value';
function tracksReconciliationValue(instrumentId){return bool(maps().instruments[key(instrumentId)]?.track_reconciliation_value)}
function reconciliationValueFor(instrumentId,month){
  if(!tracksReconciliationValue(instrumentId))return null;
  const v=activeValuationOnOrBefore(instrumentId,month,RECONCILIATION_VALUE_TYPE);
  if(!v)return null;
  return {amount:n(v.amount),observed:String(v.value_observed_date||'').slice(0,10),month:v.reporting_month,stale:v.reporting_month!==month};
}
function periodsAfterTo(start,end){return allMonths().filter(m=>m!=='OPENING'&&m>start&&m<=end).sort()}
function estimateHoldingRows(month){
  const hasSnapshot=rawRowsAt(month).length>0;
  const source=hasSnapshot?rowsAt(month):rowsAt(beforeMonth(month)).filter(r=>key(r.instrument_id)!=='__receivables__').map(r=>({...r}));
  if(hasSnapshot)return source;
  const mm=maps(),activityMonths=periodsAfterTo(beforeMonth(month),month);
  const existingIds=new Set(source.map(r=>key(r.instrument_id)));
  Object.values(mm.instruments).filter(i=>bool(i.active)&&bool(i.include_in_total_portfolio)).forEach(i=>{
    const id=key(i.instrument_id);
    const hasActivity=activityMonths.some(m=>plannedContributionFor(m,id)!==0||effectiveReallocationFor(m,id)!==0);
    if(hasActivity&&!existingIds.has(id)){source.push({instrument_id:id,amount:0,value_basis:'activity_opening_zero'});existingIds.add(id)}
  });
  const liquid=monthlyLiquidBalances(month),recTotal=outstandingReceivables(month).reduce((s,r)=>s+r.outstanding,0),result=[];
  Object.values(mm.accounts).filter(a=>bool(a.include_in_liquid_cash)).forEach(a=>{
    const id=key(a.account_id);
    if(!existingIds.has(id)&&Math.abs(n(liquid[id]?.amount))>0.000001){source.push({instrument_id:id,amount:0,value_basis:'cash_opening_zero'});existingIds.add(id)}
  });
  source.forEach(r=>{
    let amount=n(r.amount),basis=r.value_basis||'carried_forward';
    const acc=mm.accounts[key(r.instrument_id)],inst=mm.instruments[key(r.instrument_id)];
    if(acc&&bool(acc.include_in_liquid_cash)&&liquid[key(r.instrument_id)]){amount=liquid[key(r.instrument_id)].amount;basis='calculated_cash';}
    if(inst){
      const method=key(inst.valuation_method),type=method==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';
      const exact=activeValuation(inst.instrument_id,month,type);
      if(exact){amount=n(exact.amount);basis=key(exact.status)==='confirmed'?'confirmed_valuation':'provisional_valuation';}
      else if(method==='transaction_balance'){activityMonths.forEach(m=>{amount+=plannedContributionFor(m,inst.instrument_id)+effectiveReallocationFor(m,inst.instrument_id)});basis='activity_estimate';}
      else if(method==='fixed_principal_with_payout'){activityMonths.forEach(m=>{amount+=effectiveReallocationFor(m,inst.instrument_id)});basis='principal_plus_reallocation';}
      else if(method==='manual_market_value_confirmable'){
        const latest=activeValuationOnOrBefore(inst.instrument_id,month,type);
        if(latest){amount=n(latest.amount);const from=latest.reporting_month==='OPENING'?'':latest.reporting_month;periodsAfterTo(from,month).forEach(m=>{amount+=plannedContributionFor(m,inst.instrument_id)+effectiveReallocationFor(m,inst.instrument_id)+plannedValuationReturnFor(m)});basis='valuation_plus_activity';}
        else {amount+=plannedContributionFor(month,inst.instrument_id)+effectiveReallocationFor(month,inst.instrument_id)+plannedValuationReturnFor(month);basis='planned_valuation_estimate';}
      }
      else if(method==='manual_market_value'){activityMonths.forEach(m=>{amount+=effectiveReallocationFor(m,inst.instrument_id)});basis='latest_value_plus_reallocation';}
    }
    result.push({...r,amount,value_basis:basis});
  });
  if(recTotal>0)result.push({instrument_id:'__receivables__',amount:recTotal,value_basis:'outstanding_receivable',status:'calculated'});
  return result;
}

function totalForMonth(month){return estimateHoldingRows(month).reduce((s,r)=>s+n(r.amount),0)}
function planIncomeUpdated(month){const planned=planRows(month,'income').filter(p=>!isValuationIncomeCategory(p.category_id)),tx=transactions(month).filter(t=>key(t.transaction_type)==='income'&&!isValuationIncomeCategory(t.category_id));let total=0;planned.forEach(p=>{const actual=tx.filter(t=>key(t.category_id)===key(p.category_id)).reduce((s,t)=>s+n(t.amount),0);total+=actual>0?actual:n(p.planned_amount)});tx.filter(t=>!planned.some(p=>key(p.category_id)===key(t.category_id))).forEach(t=>total+=n(t.amount));return total}
function plannedSinkingDraws(month){return planRows(month,'sinking').filter(p=>key(p.plan_classification)==='draw'&&n(p.planned_amount)<0).reduce((s,p)=>s+Math.abs(n(p.planned_amount)),0)}
function plannedExpenseBaseline(month){return planSum(month,'expenses')+plannedSinkingDraws(month)}
function planExpenseUpdated(month){const actual=transactions(month).reduce((s,t)=>s+consumptionExpense(t),0);return Math.max(plannedExpenseBaseline(month),actual)}
function investmentForecast(month){const planned=planRows(month,'investments').reduce((s,p)=>s+n(p.planned_amount),0),actual=actualInvestmentTotal(month);return Math.max(planned,actual)}
function monthlyForecast(month){const income=planIncomeUpdated(month),expense=planExpenseUpdated(month),invest=investmentForecast(month),valuationReturn=plannedValuationReturnFor(month);const actualIncome=actualCashIncome(month),actualExpense=transactions(month).reduce((s,t)=>s+consumptionExpense(t),0),actualInvest=actualInvestmentTotal(month);return{income,expense,invest,valuationReturn,net:income-expense-invest,actualIncome,actualExpense,actualInvest,actualNet:actualIncome-actualExpense-actualInvest}}
function planAmount(month,section,categoryId,classification=''){return planRows(month,section).filter(p=>key(p.category_id)===key(categoryId)&&(!classification||key(p.plan_classification)===key(classification))).reduce((s,p)=>s+n(p.planned_amount),0)}
function thpForMonth(month){return planAmount(month,'income','salary')||GUARANTEED_THP}
function expenseRows(month){return transactions(month).filter(t=>personalExpense(t)!==0)}
function sinkingFundData(month){
  const rows=planRows(month,'sinking'),funds={};
  rows.forEach(r=>{const id=key(r.category_id);funds[id]=funds[id]||{id,label:displayCat(id),opening:0,setaside:0,draw:0,closing:0,nextDraw:null};const cls=key(r.plan_classification),amt=n(r.planned_amount);if(cls.includes('opening'))funds[id].opening=amt;else if(cls.includes('setaside'))funds[id].setaside=amt;else if(cls.includes('draw'))funds[id].draw=amt;else if(cls.includes('closing'))funds[id].closing=amt});
  Object.values(funds).forEach(f=>{f.nextDraw=nextSinkingDraw(f.id,month)});
  return{funds:Object.values(funds).sort((a,b)=>categorySortValue(maps().categories[key(a.id)])-categorySortValue(maps().categories[key(b.id)])),setasideTotal:Object.values(funds).reduce((s,f)=>s+f.setaside,0),drawTotal:Object.values(funds).reduce((s,f)=>s+f.draw,0),closingTotal:Object.values(funds).reduce((s,f)=>s+f.closing,0)}
}
function nextSinkingDraw(categoryId,afterMonth){const rows=(S.data?.monthlyPlan||[]).filter(r=>key(r.section)==='sinking'&&key(r.category_id)===key(categoryId)&&key(r.plan_classification).includes('draw')&&n(r.planned_amount)<0&&r.reporting_month>=afterMonth).sort((a,b)=>String(a.reporting_month).localeCompare(String(b.reporting_month)));const r=rows[0];return r?{month:r.reporting_month,amount:Math.abs(n(r.planned_amount)),notes:r.notes||''}:null}
function budgetFrameworkData(month){
  const centres={},byCategory={},ensure=id=>{id=key(id)||'unassigned';centres[id]=centres[id]||{id,label:costCentreLabel(id),consumption:0,cashOutflow:0,plan:0,cashPlan:0,categories:{}};return centres[id]};
  let consumption=0,cashOutflow=0;
  expenseRows(month).forEach(t=>{const id=key(t.category_id),cat=maps().categories[id]||{},cc=key(cat.cost_centre)||'unassigned',amt=personalExpense(t),isConsumption=bool(cat.include_in_spending_composition);cashOutflow+=amt;if(isConsumption)consumption+=amt;const c=ensure(cc);c.cashOutflow+=amt;if(isConsumption)c.consumption+=amt;c.categories[id]=c.categories[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,consumption:isConsumption};c.categories[id].cashOutflow+=amt;if(isConsumption)c.categories[id].actual+=amt;byCategory[id]=byCategory[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,costCentre:cc,consumption:isConsumption};byCategory[id].cashOutflow+=amt;if(isConsumption)byCategory[id].actual+=amt});
  const comparison=budgetComparisonAvailable(month);
  let consumptionPlan=0;
  planRows(month,'expenses').forEach(p=>{const id=key(p.category_id),cat=maps().categories[id]||{},cc=key(cat.cost_centre)||'unassigned',amt=n(p.planned_amount);consumptionPlan+=amt;const c=ensure(cc);c.plan+=amt;c.cashPlan+=amt;c.categories[id]=c.categories[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,consumption:true};c.categories[id].plan+=amt;byCategory[id]=byCategory[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,costCentre:cc,consumption:true};byCategory[id].plan+=amt});
  const goldPlan=planAmount(month,'investments','gold_instalment');if(goldPlan){const c=ensure('committed_investment');c.cashPlan+=goldPlan;c.categories.gold_instalment=c.categories.gold_instalment||{id:'gold_instalment',label:displayCat('gold_instalment'),actual:0,cashOutflow:0,plan:0,consumption:false};c.categories.gold_instalment.cashPlan=goldPlan}
  const thp=thpForMonth(month),sinking=sinkingFundData(month),incomePlan=planCashIncome(month),incomeActual=actualCashIncome(month);
  const investmentRows=planRows(month,'investments'),investmentPlan=investmentRows.reduce((s,p)=>s+n(p.planned_amount),0),investablePlan=investmentRows.filter(p=>key(p.category_id)!=='gold_instalment').reduce((s,p)=>s+n(p.planned_amount),0),investmentActual=actualInvestmentTotal(month),investableActual=actualByType(month,'investment');
  const cashOutflowPlan=consumptionPlan+goldPlan,totalSurplusPlan=incomePlan-(cashOutflowPlan+sinking.setasideTotal),postInvestmentSurplusPlan=totalSurplusPlan-investablePlan,totalSurplusActual=incomeActual-(cashOutflow+sinking.setasideTotal),postInvestmentSurplusActual=totalSurplusActual-investableActual;
  const centreOrderIndex=id=>{const i=COST_CENTRE_ORDER.findIndex(x=>x[0]===id);return i<0?999:i};const centreList=Object.values(centres).filter(c=>c.consumption||c.cashOutflow||c.plan||c.cashPlan).sort((a,b)=>centreOrderIndex(a.id)-centreOrderIndex(b.id));
  return{month,comparison,centres,centreList,byCategory,consumption,cashOutflow,consumptionPlan,goldPlan,cashOutflowPlan,thp,cashOutflowVariance:cashOutflow-thp,incomePlan,incomeActual,investmentPlan,investablePlan,investmentActual,investableActual,sinking,totalSurplusPlan,totalSurplusActual,postInvestmentSurplusPlan,postInvestmentSurplusActual}
}
function flagBadge(over){return `<span class="plan-flag ${over?'neg':'muted'}">${over?'over plan':'within plan'}</span>`}
function planDeltaText(actual,plan){const diff=n(actual)-n(plan);if(Math.abs(diff)<1)return 'on plan';return diff>0?`${compact(diff)} over`:`${compact(Math.abs(diff))} under`}
function reportPlanDeltaText(actual,plan){const diff=n(actual)-n(plan);if(Math.abs(diff)<1)return 'on plan';return diff>0?`${reportMoney(diff)} over`:`${reportMoney(Math.abs(diff))} under`}
// The percentage sits immediately after the amount it is measured against, so each
// line names its own denominator. Surplus is measured against THP: its plan can be
// negative, and a ratio over a negative denominator means nothing.
function budgetPct(value,base,basis){
  const v=n(value),b=n(base);
  if(!Number.isFinite(v)||!Number.isFinite(b)||b<=0)return '';
  if(S.masked)return basis?`•••• of ${basis}`:'••••';
  const p=v/b*100;
  return `${p<0?MINUS:''}${Math.abs(p).toFixed(1)}%${basis?' of '+basis:''}`;
}
// Joins only the parts that have something to say, so an absent plan leaves no stray separator.
function subParts(...parts){return parts.filter(Boolean).join(' · ')}
function budgetKpiHtml(data){const showPlan=data.comparison,over=data.cashOutflow>data.thp;const sinkPct=budgetPct(data.sinking.setasideTotal,data.thp,'THP'),surplusPct=budgetPct(data.postInvestmentSurplusActual,data.thp,'THP');return `<div class="grid grid-4 mobile-kpi-grid">${metric('Consumption',compact(data.consumption),showPlan?subParts(`Plan ${compact(data.consumptionPlan)}`,budgetPct(data.consumption,data.consumptionPlan,''),planDeltaText(data.consumption,data.consumptionPlan)):'Actual consumption only','neg')}${metric('Total Cash Outflow',compact(data.cashOutflow),subParts(`THP ${compact(data.thp)}`,budgetPct(data.cashOutflow,data.thp,''),over?'<strong class="neg">OVER</strong>':'<strong class="pos">OK</strong>'),over?'neg':'')}${metric('Sinking Set-Aside',compact(data.sinking.setasideTotal),subParts(sinkPct,'envelope allocation, not consumption'),'blue')}${metric('Post-Investment Surplus',compact(data.postInvestmentSurplusActual),subParts('Actual basis',surplusPct,showPlan?`Plan ${compact(data.postInvestmentSurplusPlan)}`:'includes sinking set-aside'),data.postInvestmentSurplusActual>=0?'pos':'neg')}</div>`}
function envelopeWatchHtml(data){const ids=['cash_withdrawal','credit_card'];const cards=ids.map(id=>{const plan=planAmount(data.month,'expenses',id),actual=data.byCategory[id]?.cashOutflow||0,over=data.comparison&&plan>0&&actual>plan,used=plan?actual/plan*100:0;return `<div class="card envelope-watch"><div class="card-head"><div><h3>${esc(displayCat(id))}</h3><p>${data.comparison?`Envelope ${compact(plan)}`:'Envelope available from Oct 2026'}</p></div>${data.comparison?flagBadge(over):'<span class="basis calculated">Actual</span>'}</div><div class="row"><div class="row-label">Actual cash outflow</div><div class="row-val ${over?'neg':''}">${compact(actual)}</div></div>${data.comparison?`<div class="bar-track"><div class="bar-fill ${over?'bad':'ok'}" style="width:${Math.min(100,used)}%"></div></div><div class="row-sub">${S.masked?'••••':used.toFixed(1)+'%'} used</div>`:''}</div>`}).join('');return `<div class="grid grid-2">${cards}</div>`}
function costCentreBreakdownHtml(data){const showPlan=data.comparison;return `<div class="cost-centre-grid">${data.centreList.map(c=>{const over=showPlan&&c.plan>0&&c.consumption>c.plan,variance=c.plan-c.consumption;const cats=Object.values(c.categories).filter(x=>x.actual||x.cashOutflow||x.plan||x.cashPlan).sort((a,b)=>(b.cashOutflow||b.actual+b.plan)-(a.cashOutflow||a.actual+a.plan));return `<details class="cost-centre-card card" open><summary><span>${esc(c.label)}</span><strong>${compact(c.consumption||c.cashOutflow)}</strong></summary><div class="cost-centre-bar"><span style="width:${Math.min(100,Math.max(0,c.plan?n(c.consumption)/n(c.plan)*100:100))}%;background:${over?'var(--neg)':'var(--accent)'}"></span></div><div class="row-sub">Consumption ${compact(c.consumption)} · Cash outflow ${compact(c.cashOutflow)}${showPlan?` · Plan ${compact(c.plan)}`:''} ${over?'<span class="neg">OVER</span>':''}</div>${cats.map(x=>`<div class="row"><div class="row-label">${esc(x.label)}<div class="row-sub">${x.consumption?'Consumption':'Cash outflow / non-consumption'}</div></div><div class="row-val">${compact(x.cashOutflow||x.actual)}${showPlan&&x.plan?`<div class="row-sub ${x.actual>x.plan?'neg':'pos'}">${x.actual>x.plan?compact(x.actual-x.plan)+' over':compact(x.plan-x.actual)+' left'}</div>`:''}</div></div>`).join('')}</details>`}).join('')||'<div class="card empty">No cost-centre spending recorded.</div>'}</div>`}
function sinkingFundPanelHtml(month){const s=sinkingFundData(month);if(!s.funds.length)return '';return `<div class="sinking-grid">${s.funds.map(f=>`<div class="card sinking-card"><div class="card-head"><div><h3>${esc(f.label)}</h3><p>Set-aside is not consumption; only draws are spending.</p></div></div><div class="grid grid-2"><div class="mini-stat"><div class="label">Balance</div><div class="value">${compact(f.closing)}</div></div><div class="mini-stat"><div class="label">This month set-aside</div><div class="value">${compact(f.setaside)}</div></div></div><div class="row"><div class="row-label">This month draw</div><div class="row-val ${f.draw<0?'neg':''}">${f.draw?compact(Math.abs(f.draw)):'—'}</div></div><div class="row"><div class="row-label">Next expected draw</div><div class="row-val">${f.nextDraw?`${monthLabel(f.nextDraw.month)}<div class="row-sub">${compact(f.nextDraw.amount)}</div>`:'—'}</div></div></div>`).join('')}</div>`}
function forecastSeries(){const months=(S.data?.monthlyPlan||[]).map(r=>r.reporting_month).filter(Boolean);const start=latestClosed(),fMonths=[...new Set(months.filter(m=>m>start))].sort();let base=snapshotTotal(start),updated=base;const baseline=[],current=[];fMonths.forEach(m=>{const regularIncome=planCashIncome(m),regularExpense=plannedExpenseBaseline(m),valuationReturn=plannedValuationReturnFor(m);base+=regularIncome-regularExpense+valuationReturn;const f=monthlyForecast(m);updated+=f.income-f.expense+f.valuationReturn;baseline.push({month:m,value:base});current.push({month:m,value:updated});});return{start,baseline,current}}
function groupLabelFor(id){if(id==='__receivables__')return 'Receivables';const m=maps(),a=m.accounts[key(id)],i=m.instruments[key(id)];const raw=key(i?.asset_group||a?.account_type||'other');if(raw==='gold'||raw==='market')return 'Market / Valuation Assets';if(raw==='cash')return 'Liquid Cash';return String(i?.asset_group||a?.account_type||'Other').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}
function forecastValue(month,series='current'){const f=forecastSeries();if(month<=f.start)return snapshotTotal(month);const row=f[series].find(x=>x.month===month);return row?row.value:totalForMonth(month)}
function displayTotalForMonth(month){return month>latestClosed()?forecastValue(month,'current'):snapshotTotal(month)}
function projectedHoldingRows(month){const rows=estimateHoldingRows(month).map(r=>({...r}));if(month<=latestClosed())return rows;const delta=forecastValue(month,'current')-rows.reduce((s,r)=>s+n(r.amount),0);if(Math.abs(delta)>0.5){const cash=rows.find(r=>{const a=maps().accounts[key(r.instrument_id)];return a&&bool(a.include_in_liquid_cash)&&bool(a.include_in_quick_sum)})||rows.find(r=>{const a=maps().accounts[key(r.instrument_id)];return a&&bool(a.include_in_liquid_cash)});if(cash){cash.amount=n(cash.amount)+delta;cash.value_basis='updated_forecast_cash_adjustment'}else rows.push({instrument_id:'__forecast_adjustment__',amount:delta,value_basis:'updated_forecast_cash_adjustment'});}return rows}
function actualQuickSumScopeIds(){
  const m=maps();
  const explicit=new Set(['bni_saving','bni_life_goals','bni_deposito','bni_sbn','sbn_existing','sr025','bni_rd','bni_reksa_dana']);
  Object.values(m.accounts).forEach(a=>{
    const id=key(a.account_id),name=key(a.display_name);
    if(explicit.has(id)||(name.includes('bni')&&!name.includes('bsi')))explicit.add(id);
  });
  Object.values(m.instruments).forEach(i=>{
    const id=key(i.instrument_id),name=key(i.display_name);
    if(explicit.has(id)||name.includes('bni')||name.includes('sbn existing')||name.includes('sr025'))explicit.add(id);
  });
  return [...explicit];
}
function periodSortKey(month){return month==='OPENING'?'0000-00':String(month||'')}
function quickSumValuationOnOrBefore(instrumentId,month,valueType){
  const periods=[...new Set((S.data?.assetValuations||[])
    .filter(v=>key(v.instrument_id)===key(instrumentId)&&key(v.value_type)===key(valueType)&&(v.reporting_month==='OPENING'||v.reporting_month<=month))
    .map(v=>v.reporting_month))]
    .sort((a,b)=>periodSortKey(a).localeCompare(periodSortKey(b)));
  const p=periods.at(-1);
  return p?activeValuation(instrumentId,p,valueType):null;
}
function actualQuickSumRows(month){
  const m=maps();
  const snapMonths=closedMonths().filter(x=>x<=month);
  const anchor=snapMonths.at(-1)||'OPENING';
  const baseRows=rowsAt(anchor).filter(r=>key(r.instrument_id)!=='__receivables__');
  const baseBy=Object.fromEntries(baseRows.map(r=>[key(r.instrument_id),r]));
  const liquid=monthlyLiquidBalances(month);
  return actualQuickSumScopeIds().map(id=>{
    const acc=m.accounts[id],inst=m.instruments[id],base=baseBy[id];
    if(!acc&&!inst&&!base)return null;
    let amount=n(base?.amount),basis=base?.value_basis||'latest_snapshot_basis',anchorMonth=anchor;
    if(acc){
      if(bool(acc.include_in_liquid_cash)&&liquid[id]){amount=n(liquid[id].amount);basis='calculated_cash';anchorMonth=liquid[id].anchor||anchor;}
      return {instrument_id:id,amount,value_basis:basis,anchor_month:anchorMonth};
    }
    if(inst){
      const method=key(inst.valuation_method),type=method==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';
      const val=quickSumValuationOnOrBefore(inst.instrument_id,month,type);
      let from=anchor;
      if(val){
        amount=n(val.amount);
        basis=key(val.status)==='confirmed'?'confirmed_valuation':'provisional_valuation';
        from=val.reporting_month==='OPENING'?'OPENING':val.reporting_month;
      }
      const actualContribution=(S.data?.transactions||[]).filter(t=>{
        const rm=String(t.reporting_month||'');
        return key(t.transaction_type)==='investment'&&key(t.instrument_id)===id&&periodSortKey(rm)>periodSortKey(from)&&periodSortKey(rm)<=periodSortKey(month);
      }).reduce((sum,t)=>sum+n(t.amount),0);
      const actualReallocation=reallocationDeltaBetween(from,month,id),actualAfter=actualContribution+actualReallocation;
      if(actualAfter){amount+=actualAfter;basis=basis==='latest_snapshot_basis'?'actual_activity_from_snapshot':`${basis}_plus_actual_activity`;}
      return {instrument_id:id,amount,value_basis:basis,anchor_month:from};
    }
    return null;
  }).filter(r=>r&&Math.abs(n(r.amount))>0.000001);
}
function actualQuickSumTotal(month){return actualQuickSumRows(month).reduce((s,r)=>s+n(r.amount),0)}

function actualDashboardAllocationRows(month){
  const m=maps();
  const snapMonths=closedMonths().filter(x=>x<=month);
  const anchor=snapMonths.at(-1)||'OPENING';
  const baseRows=rowsAt(anchor).filter(r=>key(r.instrument_id)!=='__receivables__');
  const baseBy=Object.fromEntries(baseRows.map(r=>[key(r.instrument_id),r]));
  const ids=new Set(baseRows.map(r=>key(r.instrument_id)));
  Object.values(m.accounts).forEach(a=>{if(bool(a.include_in_liquid_cash))ids.add(key(a.account_id));});
  Object.values(m.instruments).forEach(i=>{if(bool(i.include_in_total_portfolio))ids.add(key(i.instrument_id));});
  const liquid=monthlyLiquidBalances(month);
  const rows=[...ids].map(id=>{
    const acc=m.accounts[id],inst=m.instruments[id],base=baseBy[id];
    if(!acc&&!inst&&!base)return null;
    let amount=n(base?.amount),basis=base?.value_basis||'latest_snapshot_basis',from=anchor;
    if(acc){
      if(bool(acc.include_in_liquid_cash)&&liquid[id]){amount=n(liquid[id].amount);basis='calculated_cash';from=liquid[id].anchor||anchor;}
      return {instrument_id:id,amount,value_basis:basis,anchor_month:from};
    }
    if(inst){
      const method=key(inst.valuation_method),type=method==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';
      if(['manual_market_value_confirmable','manual_market_value','manual_gold_gross_with_financing'].includes(method)){
        const val=quickSumValuationOnOrBefore(inst.instrument_id,month,type);
        if(val){
          amount=n(val.amount);
          basis=key(val.status)==='confirmed'?'confirmed_valuation':'provisional_valuation';
          from=val.reporting_month==='OPENING'?'OPENING':val.reporting_month;
        }
      }
      const actualContribution=(S.data?.transactions||[]).filter(t=>{
        const rm=String(t.reporting_month||'');
        return key(t.transaction_type)==='investment'&&key(t.instrument_id)===id&&periodSortKey(rm)>periodSortKey(from)&&periodSortKey(rm)<=periodSortKey(month);
      }).reduce((sum,t)=>sum+n(t.amount),0);
      const actualReallocation=reallocationDeltaBetween(from,month,id),actualAfter=actualContribution+actualReallocation;
      if(actualAfter){amount+=actualAfter;basis=basis==='latest_snapshot_basis'?'actual_activity_from_snapshot':`${basis}_plus_actual_activity`;}
      return {instrument_id:id,amount,value_basis:basis,anchor_month:from};
    }
    return null;
  }).filter(r=>r&&Math.abs(n(r.amount))>0.000001);
  const recTotal=outstandingReceivables(month).reduce((s,r)=>s+n(r.outstanding),0);
  if(recTotal>0)rows.push({instrument_id:'__receivables__',amount:recTotal,value_basis:'outstanding_receivable',status:'calculated'});
  return rows;
}

function quickSumDetailRows(month){
  const rows=actualQuickSumRows(month).map(r=>({
    id:key(r.instrument_id),
    label:maps().accounts[key(r.instrument_id)]?.display_name||maps().instruments[key(r.instrument_id)]?.display_name||r.instrument_id,
    amount:n(r.amount),
    basis:r.value_basis||''
  }));
  const scope=actualQuickSumScopeIds();
  scope.forEach(id=>{
    if(rows.some(r=>r.id===id))return;
    const label=maps().accounts[id]?.display_name||maps().instruments[id]?.display_name;
    if(label)rows.push({id,label,amount:0,basis:'not_held_or_zero'});
  });
  const preferred=['bni_saving','bni_lifegoals','bni_life_goals','bni_deposito','bni_sbn','sbn_existing','sr025','bni_rd','bni_reksa_dana'];
  const rank=id=>{const idx=preferred.indexOf(id);return idx>=0?idx:99};
  return rows.filter(r=>['bni_saving','bni_lifegoals','bni_life_goals','bni_deposito','bni_sbn','sbn_existing','sr025','bni_rd','bni_reksa_dana'].includes(r.id)||Math.abs(r.amount)>0.000001)
    .sort((a,b)=>rank(a.id)-rank(b.id)||String(a.label).localeCompare(String(b.label)));
}
function renderQuickSumDetail(month,total){
  const rows=quickSumDetailRows(month);
  const rowHtml=rows.map(r=>{
    const share=S.masked?'••':(total?n(r.amount)/total*100:0).toFixed(1)+'%';
    return `<div class="row quick-sum-row"><div class="row-label">${esc(r.label)}</div><div class="row-val">${money(r.amount)}<div class="row-sub">${share}</div></div></div>`;
  }).join('');
  return `<details class="quick-sum-detail"><summary><span>Show calculation</span></summary><div class="quick-sum-list">${rowHtml}<div class="row quick-sum-row total"><div class="row-label">Total</div><div class="row-val">${money(total)}<div class="row-sub">${S.masked?'••':'100.0%'}</div></div></div></div></details>`;
}

function allocationForRows(rows){const out={};rows.forEach(r=>{const g=groupLabelFor(r.instrument_id);out[g]=(out[g]||0)+n(r.amount)});return out}
function actualNetFlow(month){const f=monthlyForecast(month);return f.actualNet}
function ytdStartValue(year){const jan=`${year}-01`;const previous=[...closedMonths()].filter(m=>m<jan).at(-1);return previous?snapshotTotal(previous):snapshotTotal('OPENING')}
function monthlyGroupTotals(month){const out={};estimateHoldingRows(month).forEach(r=>{const g=groupLabelFor(r.instrument_id);out[g]=(out[g]||0)+n(r.amount)});return out}

function investmentEarningsYtd(year){const vals=S.data?.assetValuations||[], trans=S.data?.transactions||[];let total=trans.filter(t=>String(t.reporting_month).startsWith(year)&&key(t.transaction_type)==='income'&&bool(maps().categories[key(t.category_id)]?.include_in_investment_earnings)).reduce((s,t)=>s+n(t.amount),0);Object.values(maps().instruments).filter(i=>key(i.valuation_method)==='manual_market_value_confirmable').forEach(i=>{const months=[...new Set(vals.filter(v=>key(v.instrument_id)===key(i.instrument_id)&&String(v.reporting_month).startsWith(year)&&key(v.value_type)==='market_value').map(v=>v.reporting_month))].sort();months.forEach(m=>{const end=activeValuation(i.instrument_id,m,'market_value');const prevM=m===`${year}-01`?'OPENING':months[months.indexOf(m)-1];const prev=prevM==='OPENING'?activeValuation(i.instrument_id,'OPENING','market_value'):activeValuation(i.instrument_id,prevM,'market_value');if(end&&prev){const contrib=trans.filter(t=>t.reporting_month===m&&key(t.transaction_type)==='investment'&&key(t.instrument_id)===key(i.instrument_id)).reduce((s,t)=>s+n(t.amount),0),realloc=actualReallocationDelta(m,i.instrument_id);total+=n(end.amount)-n(prev.amount)-contrib-realloc;}})});return total}
function canConfirmMonth(month){const required=Object.values(maps().instruments).filter(i=>bool(i.required_for_month_close));return readyToClose(month)&&required.every(i=>{const method=key(i.valuation_method);if(method==='manual_market_value_confirmable')return !!activeValuation(i.instrument_id,month,'market_value')&&key(activeValuation(i.instrument_id,month,'market_value').status)==='confirmed';if(method==='manual_gold_gross_with_financing')return !!activeValuation(i.instrument_id,month,'outstanding_financing')&&key(activeValuation(i.instrument_id,month,'outstanding_financing').status)==='confirmed';return true})}
function readyToClose(month){const liquid=Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash));const balances=S.data?.accountBalances||[];const balanceOk=liquid.every(a=>balances.some(b=>b.reporting_month===month&&key(b.account_id)===key(a.account_id)&&n(b.actual_balance)>=0));const required=Object.values(maps().instruments).filter(i=>bool(i.required_for_month_close));const valueOk=required.every(i=>{const t=key(i.valuation_method)==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';return !!activeValuation(i.instrument_id,month,t)});return balanceOk&&valueOk}
function renderPublic(){destroyCharts();$('publicShell').innerHTML=`<div class="public-screen"><div class="public-card"><div class="brand-panel"><h1>Port<span class="brand-accent">OS</span></h1><p>Connect your authorised private data source to load your portfolio dashboard.</p></div><form class="setup-form" id="connectForm"><div class="field"><label>Apps Script Web App URL</label><input name="endpoint" required autocomplete="off" placeholder="Paste your v13 Apps Script deployment URL"></div><div class="field"><label>Secret Token</label><input name="token" required type="password" placeholder="Stored only on this authorised device"></div><div class="field"><label>Create Local PIN (4–6 digits)</label><input name="pin" required type="password" pattern="[0-9]{4,6}" inputmode="numeric"></div><div class="field"><label>Confirm PIN</label><input name="pin2" required type="password" pattern="[0-9]{4,6}" inputmode="numeric"></div><button class="btn btn-primary wide" type="submit">Connect Securely</button><p class="hint">No personal accounts, categories, balances or assumptions are stored in this public application source.</p></form></div></div>`;$('app').classList.add('hidden');q('#connectForm').onsubmit=connectFirstUse}
async function connectFirstUse(e){e.preventDefault();const f=new FormData(e.target),endpoint=String(f.get('endpoint')).trim(),tok=String(f.get('token')).trim(),pin=String(f.get('pin')).trim();if(pin!==String(f.get('pin2')).trim())return toast('PIN confirmation does not match.');if(!/^\d{4,6}$/.test(pin))return toast('Use a 4–6 digit PIN.');localStorage.setItem(K.endpoint,endpoint);localStorage.setItem(K.token,tok);try{const d=await post('getAll');saveCache(d);await setPin(pin);S.month=currentAnalysisMonth();renderApp();toast('Device connected and locally protected.')}catch(err){localStorage.removeItem(K.endpoint);localStorage.removeItem(K.token);toast(err.message)}}
function renderLock(){destroyCharts();$('app').classList.add('hidden');$('publicShell').innerHTML='';$('lockHost').innerHTML=`<div class="lock-screen"><div class="lock-card"><div class="brand-panel"><h1>Port<span class="brand-accent">OS</span></h1><p>Private data on this device is locked</p></div><form class="lock-form" id="unlockForm"><div class="field"><label>Enter PIN</label><input name="pin" class="pin-input" maxlength="6" inputmode="numeric" type="password" required autofocus></div><button class="btn btn-primary wide">Unlock</button><div class="form-actions"><button type="button" class="btn btn-ghost" id="forgetDevice">Disconnect device</button></div></form></div></div>`;q('#unlockForm').onsubmit=async e=>{e.preventDefault();const pin=new FormData(e.target).get('pin');if(await verifyPin(String(pin))){unlock();S.data=getCache();if(!S.data){await syncData(false);S.data=getCache()}S.month=S.month||currentAnalysisMonth();renderApp();backgroundSync(true)}else toast('Incorrect PIN.')};q('#forgetDevice').onclick=()=>confirmClearLocal()}
function navigateToPage(page){resetCardView();S.report=null;showPage(page)}
function renderApp(){applyTheme();if(!S.data){renderPublic();return}if(!isUnlocked()){renderLock();return}$('publicShell').innerHTML='';$('lockHost').innerHTML='';$('app').classList.remove('hidden');renderNav();renderTopbar();renderPage();$('fab').classList.toggle('hidden',!!S.report);$('fab').innerHTML=uiIcon('plus');$('fab').onclick=()=>openTransactionMenu()}
function renderNav(){
  const button=(id,icon,label,active)=>`<button class="nav-btn ${active?'active':''}" data-page="${id}" ${active?'aria-current="page"':''}>${icon?`<span class="nav-icon">${uiIcon(icon)}</span>`:''}<span>${label}</span></button>`;
  const tab=currentTab(),shown=S.report?'report':S.cardView&&S.cardView.type!=='cash'?'cards':S.page;
  $('mobileNav').innerHTML=HOME_TABS.map(([id,icon,label])=>button(id,icon,label,tab===id)).join('');
  $('sidebar').innerHTML=sideMenuHtml((id,label)=>button(id,'',label,shown===id),shown);bindSideMenu();
  qa('[data-page]').forEach(b=>b.onclick=()=>b.dataset.page==='report'?openReportFromMenu():navigateToPage(b.dataset.page));
}
function renderTopbar(){const title=S.report?'Monthly Report':cardViewTitle()||pageTitle(S.page),steps=(S.cardStack||[]).length,back=!S.report&&(steps||!HOME_TABS.some(t=>t[0]===S.page))?`<button type="button" class="icon-btn topbar-back ${steps?'':'topbar-back-menu'}" id="backBtn" title="Back" aria-label="Back">${uiIcon('chevronLeft')}</button>`:'',hasMonth=!S.report&&(!S.cardView||S.cardView.type==='cash')&&MONTH_PAGES.includes(S.page),monthTools=hasMonth?`<div class="topbar-month">${monthNavigator()}</div>`:'';$('topbar').innerHTML=`<div class="topbar-context">${back}<div class="mobile-page-label" title="${esc(title)}" aria-label="${esc(title)}">${esc(title)}</div><div class="topbar-title"><h1>${esc(title)}</h1><p>${S.report?`${monthLabel(S.report.month)} · Read-only preview`:(S.data?.lastSync?`Synced ${syncTimeLabel(S.data.lastSync)}`:'Private data loaded')}</p></div>${monthTools}</div><div class="header-actions">${S.report?'':`<button class="btn btn-primary desktop-record" id="desktopRecord">${uiIcon('plus')} Record activity</button>`}<button class="icon-btn" title="${S.masked?'Show':'Hide'} values" aria-label="${S.masked?'Show':'Hide'} values" id="maskBtn">${uiIcon(S.masked?'eyeOff':'eye')}</button><button class="icon-btn sync-control ${S.syncing?'syncing':''}" title="Sync" aria-label="Sync" id="syncBtn" data-sync-control aria-busy="${S.syncing?'true':'false'}"><span class="sync-glyph">${uiIcon('sync')}</span></button><button class="icon-btn" title="Lock" aria-label="Lock" id="lockBtn">${uiIcon('lock')}</button></div>`;if($('backBtn'))$('backBtn').onclick=goBack;if($('desktopRecord'))$('desktopRecord').onclick=openTransactionMenu;if($('maskBtn'))$('maskBtn').onclick=()=>{S.masked=!S.masked;localStorage.setItem(K.mask,S.masked?'1':'0');renderApp()};if($('syncBtn')){$('syncBtn').onclick=()=>syncData(true);$('syncBtn').disabled=S.syncing}if($('lockBtn'))$('lockBtn').onclick=lock}
function planScenarioControlHtml(){const scenario=currentPlanScenario();return `<div class="plan-scenario-block"><div class="plan-scenario-label">Projection scenario</div><div class="plan-scenario-toggle segmented glass" role="group" aria-label="Projection scenario"><button class="small-btn ${scenario==='base'?'primary':''}" data-plan-scenario="base">Base plan</button><button class="small-btn ${scenario==='guaranteed_only'?'primary':''}" data-plan-scenario="guaranteed_only">Guaranteed income only</button></div><div class="plan-scenario-help">Base includes all planned income streams. Guaranteed only excludes variable compensation from projections.</div></div>`}
function scenarioBannerHtml(){return currentPlanScenario()==='base'?'':`<div class="scenario-banner"><span><strong>Scenario: guaranteed income only</strong> — variable compensation excluded from all projections.</span><button class="small-btn" id="resetPlanScenario">Reset to base plan</button></div>`}
function setPlanScenario(value){S.planScenario=value==='guaranteed_only'?'guaranteed_only':'base';renderPage()}
function bindPlanScenarioControl(){qa('[data-plan-scenario]').forEach(b=>b.onclick=()=>setPlanScenario(b.dataset.planScenario))}
function applyScenarioBanner(){if(S.cardView||!['home','dashboard','monthly','portfolio','deploy'].includes(S.page))return;const html=scenarioBannerHtml();if(!html)return;$('page').insertAdjacentHTML('afterbegin',html);if($('resetPlanScenario'))$('resetPlanScenario').onclick=()=>setPlanScenario('base')}
function renderPage(){
  destroyCharts();
  const look=`page ${S.report?'report-open':'look'} page-${S.cardView?'card':S.page}`;
  if($('page').className!==look){$('page').className=look;applyTheme()}
  if(S.report){renderMonthlyReport();return}
  if(S.cardView){renderCardView();if(S.cardView&&wideScreen.matches)deskCardView();return}
  ((wideScreen.matches&&deskPages()[S.page])||{home:renderHome,transactions:renderTransactions,all:renderAll,budgets:renderBudgets,cash:renderCash,investments:renderInvestments,dashboard:renderDashboard,portfolio:renderPortfolio,monthly:renderMonthly,settings:renderSettings,owed:renderOwed,deploy:renderDeploy,analysis:renderAnalysis}[S.page]||renderHome)();
  applyScenarioBanner();
}
function metric(label,value,sub,cls=''){return `<div class="card metric"><div class="metric-label">${esc(label)}</div><div class="metric-value ${cls}">${value}</div><div class="metric-sub">${sub||''}</div></div>`}
function dashboardAlertHtml(month){const alerts=[...dashboardAlerts(month),...dashboardInstitutionSummaryData(month).alerts];return alerts.length?`<div class="dashboard-alerts">${alerts.map(a=>`<div class="alert ${a.level}">${uiIcon('alert')}<span>${esc(a.text)}</span></div>`).join('')}</div>`:''}
function privateNumberSetting(name){const raw=settings()?.[name];if(raw===undefined||raw===null||String(raw).trim()==='')return null;const value=Number(String(raw).replace(/,/g,''));return Number.isFinite(value)?value:null}
function plannedSinkingReserveFor(month){const current=sinkingFundData(month);if(current.funds.length)return current.closingTotal;const next=allMonths().filter(m=>m>month).sort()[0];if(!next)return 0;return planRows(next,'sinking').filter(r=>key(r.plan_classification).includes('opening')).reduce((sum,r)=>sum+Math.max(0,n(r.planned_amount)),0)}
function availableToDeployData(month){const liquid=balancesForMonth(month),bniId=key(accountIdByName('BNI Saving'))||'bni_saving',bni=liquid[bniId]||{amount:0,anchor:'',confirmed:false},reserve=privateNumberSetting('emergency_reserve_target'),sinking=plannedSinkingReserveFor(month);return{bniId,bni,reserve,sinking,available:reserve===null?null:bni.amount-reserve-sinking,basis:'Planned basis'}}
function availableToDeployHtml(month){const d=availableToDeployData(month),configured=d.reserve!==null,value=configured?compact(d.available):'—';return `<div class="card available-deploy-card"><div class="card-head"><div><p>BNI Saving after protected reserves</p></div><span class="badge ${configured?'prov':'warn'}">${configured?esc(d.basis):'Setup required'}</span></div><div class="available-deploy-value ${configured&&d.available<0?'neg':''}">${value}</div><div class="available-deploy-rows"><div class="row"><div class="row-label">BNI Saving<div class="row-sub">${d.bni.confirmed?'Reconciled for selected month':`Calculated from ${d.bni.anchor?monthLabel(d.bni.anchor):'available history'}`}</div></div><div class="row-val">${compact(d.bni.amount)}</div></div><div class="row"><div class="row-label">Emergency reserve target</div><div class="row-val">${configured?compact(d.reserve):'Not configured'}</div></div><div class="row"><div class="row-label">Sinking reserve<div class="row-sub">Planned closing / next opening balance</div></div><div class="row-val">${compact(d.sinking)}</div></div></div>${configured?'':`<div class="available-deploy-warning">Add an emergency reserve target in the Settings sheet to use this figure for deployment decisions.</div>`}</div>`}
function dashboardInstitutionName(raw){const v=key(raw);if(v==='bni')return 'BNI';if(v==='bpjs')return 'BPJS';if(v==='bri')return 'BRI';if(v==='bsi')return 'BSI';if(v==='mandiri')return 'Mandiri';return String(raw||'').trim()}
function dashboardHoldingLabel(id){return maps().accounts[key(id)]?.display_name||maps().instruments[key(id)]?.display_name||id||'Unknown holding'}
function dashboardObservedDateLabel(value){if(!value)return '';const raw=String(value),iso=raw.match(/^\d{4}-\d{2}-\d{2}/)?.[0],d=new Date(iso?`${iso}T00:00:00`:value);return Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
function dashboardCashBalanceBasis(accountId,month,live){if(!live?.anchor)return 'calculated · no balance anchor';if(live.anchor!==month)return `calculated from ${monthLabel(live.anchor)}`;const row=(S.data?.accountBalances||[]).filter(b=>key(b.account_id)===key(accountId)&&b.reporting_month===live.anchor).at(-1),observed=dashboardObservedDateLabel(row?.balance_observed_date);return `reconciled ${observed||monthLabel(live.anchor)}`}
function dashboardRecordedInvestmentRows(closed,month){
  if(!closed)return [];
  const mm=maps(),base=new Map();
  rowsAt(closed).forEach(r=>{const id=key(r.instrument_id);if(mm.accounts[id])return;base.set(id,n(r.amount))});
  const tx=(S.data?.transactions||[]).filter(t=>t.reporting_month>closed&&t.reporting_month<=month),recorded=new Set();
  tx.filter(t=>key(t.transaction_type)==='investment'&&key(t.instrument_id)).forEach(t=>{const id=key(t.instrument_id);base.set(id,(base.get(id)||0)+n(t.amount));recorded.add(id)});
  tx.filter(t=>key(t.transaction_type)==='reallocation').forEach(t=>{const from=key(t.from_instrument_id),to=key(t.to_instrument_id),amount=n(t.amount);if(from){base.set(from,(base.get(from)||0)-amount);recorded.add(from)}if(to){base.set(to,(base.get(to)||0)+amount);recorded.add(to)}});
  return [...new Set([...base.keys(),...recorded])].map(id=>({instrument_id:id,amount:base.get(id)||0,recorded:recorded.has(id)}));
}
function dashboardInstitutionSummaryData(month){
  const preferred=['BNI','BPJS','BRI','BSI','Mandiri','Cash'],groups=Object.fromEntries(preferred.map(name=>[name,{name,cashSubtotal:0,investmentSubtotal:0,subtotal:0,holdings:[]}])) ,alerts=[],liquid=monthlyLiquidBalances(month),accounts=Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash));
  let principalTotal=0;
  accounts.forEach(a=>{const name=dashboardInstitutionName(a.institution),g=groups[name],id=key(a.account_id),live=liquid[id]||{amount:0,anchor:'',confirmed:false};if(!g){alerts.push({level:'warn',text:`Dashboard institution summary cannot map cash account ${a.display_name||a.account_id} to BNI, BPJS, BRI, BSI, Mandiri or Cash.`});return}const amount=n(live.amount);g.cashSubtotal+=amount;principalTotal+=amount;g.holdings.push({id,label:a.display_name||a.account_id,amount,kind:'cash',basis:dashboardCashBalanceBasis(id,month,live)})});
  const closed=closedMonths().at(-1)||'';
  if(closed){dashboardRecordedInvestmentRows(closed,month).forEach(r=>{
    const id=key(r.instrument_id),inst=maps().instruments[id],amount=n(r.amount);
    if(!inst){if(id==='__receivables__')return;if(Math.abs(amount)>0.000001)alerts.push({level:'warn',text:`${dashboardHoldingLabel(id)} (${compact(amount)}) has no institution mapping and is excluded from the Dashboard institution total.`});return}
    const name=dashboardInstitutionName(inst.institution),g=groups[name];
    if(!g){if(Math.abs(amount)>0.000001)alerts.push({level:'warn',text:`Dashboard institution summary cannot map ${inst.display_name||inst.instrument_id} to BNI, BPJS, BRI, BSI, Mandiri or Cash.`});return}
    if(Math.abs(amount)<=0.000001&&!r.recorded)return;
    const rec=reconciliationValueFor(id,month),shown=rec?rec.amount:amount;
    g.investmentSubtotal+=shown;principalTotal+=amount;
    g.holdings.push({id,label:inst.display_name||inst.instrument_id,amount:shown,principal:amount,reconciled:!!rec,stale:rec?.stale||false,observed:rec?.observed||'',marketMonth:rec?.month||'',kind:'investment',basis:r.recorded?`${monthLabel(closed)} + recorded`:`as of ${monthLabel(closed)}`});
  })}
  Object.values(groups).forEach(g=>{g.subtotal=g.cashSubtotal+g.investmentSubtotal;g.holdings.sort((a,b)=>b.amount-a.amount||String(a.label).localeCompare(String(b.label)));g.basis=g.cashSubtotal&&g.investmentSubtotal?`Cash live · Investments recorded from ${monthLabel(closed)}`:g.cashSubtotal?'Cash live':g.investmentSubtotal?`Investments recorded from ${monthLabel(closed)}`:closed?'No current holding':'No closed snapshot'});
  const ordered=preferred.map(name=>groups[name]).sort((a,b)=>b.subtotal-a.subtotal||preferred.indexOf(a.name)-preferred.indexOf(b.name)),total=ordered.reduce((sum,g)=>sum+g.subtotal,0),headerBasis=closed?'Cash live · Investments at market where available':'Cash live · Investments: No closed snapshot';
  return{groups:ordered,total,principalTotal,unrealised:total-principalTotal,closed,headerBasis,alerts};
}
function dashboardHoldingBasis(h){
  const changed=h.kind==='investment'&&h.reconciled&&Math.abs(n(h.amount)-n(h.principal))>0.000001;
  return changed||h.stale?`market value ${esc(dashboardObservedDateLabel(h.observed)||monthLabel(h.marketMonth))}${h.stale?' (stale)':''} · principal ${compact(h.principal)}`:esc(h.basis);
}
function dashboardPortfolioSummaryHtml(month){
  const data=dashboardInstitutionSummaryData(month),active=data.groups.filter(g=>Math.abs(n(g.subtotal))>0.000001||g.holdings.length>0),shares=active.filter(g=>n(g.subtotal)>0),grand=shares.reduce((t,g)=>t+n(g.subtotal),0),opacities=['.92','.62','.38','.24','.16','.10'];
  const shareBar=shares.length?`<div class="share-bar" role="img" aria-label="Institution allocation">${shares.map((g,i)=>`<span style="width:${grand?Math.max(0,n(g.subtotal)/grand*100):0}%;background:rgba(255,255,255,${opacities[i%opacities.length]})" title="${esc(g.name)}"></span>`).join('')}</div>`:'';
  // The list below the bar names each part, with the same color.
  const share=g=>`<i class="share-key" aria-hidden="true" style="${shares.includes(g)?`background:rgba(255,255,255,${opacities[shares.indexOf(g)%opacities.length]})`:'visibility:hidden'}"></i>`;
  const delta=Math.abs(data.unrealised)>0.000001?`<div class="hero-principal-line"><span>Principal basis ${compactUnit(data.principalTotal,'M')}</span><span class="${data.unrealised<0?'neg':'pos'}">unrealised ${S.masked?'Rp ••••••':`${data.unrealised<0?'−':'+'}${compact(Math.abs(data.unrealised))}`}</span></div>`:'';
  const holdings=active.map(g=>`<details class="dashboard-institution-row"><summary><span class="dashboard-institution-summary-copy"><span class="dashboard-institution-name">${share(g)}${esc(g.name)}</span><small>${esc(g.basis)}</small></span><strong>${compact(g.subtotal)}</strong></summary><div class="dashboard-institution-holdings">${g.holdings.length?g.holdings.map(h=>{
    const marketBasis=dashboardHoldingBasis(h);
    const action=h.kind==='investment'&&tracksReconciliationValue(h.id)?`<div class="dashboard-market-action"><button type="button" class="small-btn" data-market-value="${esc(h.id)}" data-market-month="${esc(month)}">Update market value</button></div>`:'';
    return `<div class="dashboard-holding-row"><span><span class="dashboard-holding-name">${esc(h.label)}</span><small>${marketBasis}</small></span><strong>${compact(h.amount)}</strong>${action}</div>`;
  }).join(''):`<div class="dashboard-holding-empty">${data.closed?'No current holding':'No closed snapshot'}</div>`}</div></details>`).join('');
  return `<div class="dashboard-portfolio"><div class="hero dashboard-portfolio-summary"><div class="metric-label">Total portfolio value</div><div class="dashboard-portfolio-value hero-value">${compact(data.total)}</div><div class="hero-sub"><span class="basis calculated">Cash live</span><span class="basis ${data.closed?'confirmed':'estimate'}">${data.closed?'Investments at market where available':'Investments awaiting snapshot'}</span></div>${delta}${shareBar}</div><div class="card institution-details"><div class="card-head"><div><h3>By institution</h3><p>Expand to see holdings</p></div></div><div class="dashboard-institution-list">${holdings}</div></div></div>`;
}
function dashboardCashPositionHtml(month){const liquid=monthlyLiquidBalances(month),ids=Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash)).sort((a,b)=>n(a.display_order)-n(b.display_order)||String(a.display_name).localeCompare(String(b.display_name))).map(a=>key(a.account_id));return `<div class="cash-position-grid">${ids.map(id=>{const v=liquid[id]||{amount:0,anchor:'',confirmed:false},basis=dashboardCashBalanceBasis(id,month,v);return `<div class="card cash-balance-card"><div class="cash-balance-label">${esc(displayAcc(id))}</div><div class="metric-value">${compact(v.amount)}</div><div class="cash-balance-status"><span class="basis ${v.confirmed?'confirmed':'calculated'}">${esc(basis.charAt(0).toUpperCase()+basis.slice(1))}</span></div></div>`}).join('')}</div>`}
function dashboardCashOutflowHtml(data){const over=data.cashOutflow>data.thp,used=data.thp?data.cashOutflow/data.thp*100:0;return `<div class="card month-so-far-card"><div class="card-head"><div><p>Actual cash outflow against THP</p></div>${flagBadge(over)}</div><div class="month-so-far-main"><div><div class="metric-label">Cash outflow</div><div class="metric-value ${over?'neg':''}">${compact(data.cashOutflow)}</div></div><div class="month-so-far-thp"><span>THP</span><strong>${compact(data.thp)}</strong></div></div><div class="bar-track"><div class="bar-fill ${over?'bad':'ok'}" style="width:${Math.min(100,used)}%"></div></div><div class="metric-sub">${S.masked?'••••':used.toFixed(1)+'%'} of THP used</div></div>`}
function dashboardRecentTransactionsHtml(month){const list=[...transactions(month)].sort((a,b)=>String(b.transaction_date).localeCompare(String(a.transaction_date))||String(b.created_timestamp).localeCompare(String(a.created_timestamp))).slice(0,10);let last='';const rows=list.map(t=>{const group=String(t.transaction_date||''),head=group!==last?`<div class="txn-date-group">${esc((()=>{if(!group)return 'Transaction date unavailable';const d=new Date(`${group}T00:00:00`);const label=Number.isNaN(d.getTime())?group:d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});return `Transaction · ${label}`})())}</div>`:'';last=group;return head+txHtml(t)}).join('');return `<div class="card txn-feed-card dashboard-txn-feed"><div class="dashboard-feed-head"><strong>Latest ${Math.min(10,list.length)}${list.length?' transactions':''}</strong><span>${esc(monthLabel(month))}</span></div><div class="txn-feed-list">${rows||'<div class="empty">No transactions recorded this month.</div>'}</div></div>`}
function renderDashboard(){
  const dashMonth=currentAnalysisMonth(),closed=latestClosed(),closedBadge=latestSnapshotBadge(closed),budget=budgetFrameworkData(dashMonth),summary=dashboardInstitutionSummaryData(dashMonth),year=String(dashMonth).slice(0,4)||String(new Date().getFullYear()),ytdBase=ytdStartValue(year),updatedYtd=summary.principalTotal-ytdBase,updatedYtdPct=ytdBase?updatedYtd/ytdBase*100:0,earned=investmentEarningsYtd(year),alerts=dashboardAlertHtml(dashMonth);
  $('page').innerHTML=`<div class="page-header page-context"><div><p>Daily position · ${monthLabel(dashMonth)}</p></div><span class="basis ${closedBadge.cls==='ok'?'confirmed':closedBadge.cls==='warn'?'estimate':'calculated'}">${esc(closedBadge.text)}</span></div><div class="dashboard-daily">${dashboardPortfolioSummaryHtml(dashMonth)}<div class="dashboard-ytd-grid">${metric('Growth this year',compact(updatedYtd),`<strong class="${updatedYtd>=0?'pos':'neg'}">${pct(updatedYtdPct)}</strong> · Recorded to date`,updatedYtd>=0?'pos':'neg')}${metric('Investment earnings',compact(earned),'Actual / valuation-derived',earned>=0?'pos':'neg')}</div><div class="section-title dashboard-cash-title">Cash position <span>Balance checking</span></div>${dashboardCashPositionHtml(dashMonth)}${cardsDashboardHtml(dashMonth)}<div class="section-title dashboard-deploy-title">Available to deploy</div>${availableToDeployHtml(dashMonth)}<div class="section-title">This month so far <span>Cash outflow vs THP</span></div>${dashboardCashOutflowHtml(budget)}<div class="dashboard-envelope-wrap">${envelopeWatchHtml(budget)}</div>${alerts?`<div class="section-title dashboard-alert-title">Alerts <span>Items needing attention</span></div>${alerts}`:''}</div>`;qa('[data-market-value]').forEach(b=>b.onclick=()=>openMarketReconciliation(b.dataset.marketValue,b.dataset.marketMonth));bindCardOpen()
}
function bindDashboardRecent(){qa('[data-edit]').forEach(b=>b.onclick=()=>openEditTransaction(b.dataset.edit));qa('[data-delete]').forEach(b=>b.onclick=()=>deleteTransaction(b.dataset.delete,b));qa('[data-reimburse]').forEach(b=>b.onclick=()=>openReimbursement(b.dataset.reimburse))}


function monthHasEnded(month){return isPastMonth(month)}
function snapshotStatus(month){const states=rawRowsAt(month).map(r=>key(r.status));return states.includes('confirmed_closed')?'confirmed_closed':states.includes('provisional_closed')?'provisional_closed':''}
function snapshotBasisLabel(month){if(!month||month==='OPENING')return 'Opening baseline';const status=snapshotStatus(month);if(status==='confirmed_closed')return `${monthLabel(month)} actual`;if(status==='provisional_closed')return `${monthLabel(month)} provisional`;if(rawRowsAt(month).length)return `${monthLabel(month)} snapshot`;if(month>latestClosed())return `${monthLabel(month)} updated forecast`;return `${monthLabel(month)} snapshot`}
function monthValueBasisLabel(month){if(!month||month==='OPENING')return 'Opening baseline';if(rawRowsAt(month).length)return snapshotBasisLabel(month);const status=selectedMonthStatus(month);if(status==='future')return `${monthLabel(month)} forecast plan`;if(status==='current')return `${monthLabel(month)} updated forecast`;return month>latestClosed()?`${monthLabel(month)} updated forecast`:`${monthLabel(month)} snapshot`}
function latestSnapshotBadge(month){const status=snapshotStatus(month);if(status==='confirmed_closed')return {text:'Closed Actual',cls:'ok'};if(status==='provisional_closed')return {text:'Provisional Snapshot',cls:'warn'};return {text:'Current estimate',cls:'prov'}}
function snapshotReadinessItems(month){
  const items=[{label:'Month has ended',ok:monthHasEnded(month)}];
  Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash)).forEach(a=>{
    const ok=(S.data?.accountBalances||[]).some(b=>b.reporting_month===month&&key(b.account_id)===key(a.account_id)&&String(b.actual_balance??'')!=='');
    items.push({label:`${a.display_name} ending balance entered`,ok});
  });
  Object.values(maps().instruments).filter(i=>bool(i.required_for_month_close)).forEach(i=>{
    const gold=key(i.valuation_method)==='manual_gold_gross_with_financing';
    const type=gold?'gross_buyback_value':'market_value';
    items.push({label:gold?`${i.display_name} gross buyback value entered`:`${i.display_name} month-end value entered`,ok:!!activeValuation(i.instrument_id,month,type)});
  });
  return items;
}
function snapshotConfirmationItems(month){
  const items=[];
  Object.values(maps().instruments).filter(i=>bool(i.required_for_month_close)).forEach(i=>{
    const method=key(i.valuation_method);
    if(method==='manual_market_value_confirmable'){
      const val=activeValuation(i.instrument_id,month,'market_value');
      items.push({label:`${i.display_name} statement value confirmed`,ok:!!val&&key(val.status)==='confirmed'});
    }
    if(method==='manual_gold_gross_with_financing'){
      const val=activeValuation(i.instrument_id,month,'outstanding_financing');
      items.push({label:`${i.display_name} financing statement recorded`,ok:!!val&&key(val.status)==='confirmed'});
    }
  });
  return items;
}
function snapshotReadinessHtml(month){
  const status=snapshotStatus(month), provisional=snapshotReadinessItems(month), confirmation=snapshotConfirmationItems(month);
  const ready=monthHasEnded(month)&&readyToClose(month), confirmReady=ready&&canConfirmMonth(month);
  const pending=provisional.filter(x=>!x.ok).length;
  const title=status==='confirmed_closed'?`${monthLabel(month)} · confirmed`:status==='provisional_closed'?`${monthLabel(month)} · provisional`:monthLabel(month);
  const text=status==='confirmed_closed'?'Month-end snapshot has been fully confirmed.':status==='provisional_closed'?'Portfolio position is saved provisionally. Complete statement confirmations below.':!monthHasEnded(month)?'Available after the selected month has ended.':ready?'Ready for provisional close. Review the inputs before saving.':`${pending} required item${pending===1?'':'s'} remaining before provisional close.`;
  const requiredList=provisional.map(x=>`<div class="snapshot-check ${x.ok?'done':'pending'}"><span class="check ${x.ok?'done':''}">${x.ok?uiIcon('check'):''}</span><span>${esc(x.label)}</span></div>`).join('');
  const confirmList=(status==='provisional_closed'||status==='confirmed_closed')&&confirmation.length?`<div class="snapshot-subtitle">Confirmation checklist</div>${confirmation.map(x=>`<div class="snapshot-check ${x.ok?'done':'pending'}"><span class="check ${x.ok?'done':''}">${x.ok?uiIcon('check'):''}</span><span>${esc(x.label)}</span></div>`).join('')}`:'';
  const buttonLabel=confirmReady?'Save confirmed snapshot':'Save provisional snapshot';
  const buttonDisabled=status==='confirmed_closed'||(!confirmReady&&!ready);
  return `<div class="snapshot-readiness"><div class="snapshot-title">${esc(title)}</div><div class="snapshot-text">${esc(text)}</div><div class="snapshot-subtitle">Required for provisional close</div>${requiredList}${confirmList}<div class="inline-actions snapshot-actions"><button class="small-btn primary" id="snapshotBtn" ${buttonDisabled?'disabled':''}>${esc(status==='confirmed_closed'?'Confirmed snapshot saved':buttonLabel)}</button></div></div>`;
}

function dashboardAlerts(month=S.month){const out=[];const req=Object.values(maps().instruments).filter(i=>bool(i.required_for_month_close));if(isCurrentMonth(month)&&!readyToClose(month))out.push({level:'warn',text:`${monthLabel(month)} is still in progress. Required month-end updates are pending.`});req.filter(i=>key(i.valuation_method)==='manual_market_value_confirmable'&&activeValuation(i.instrument_id,month,'market_value')&&key(activeValuation(i.instrument_id,month,'market_value').status)!=='confirmed').forEach(i=>out.push({level:'warn',text:`${i.display_name} valuation is provisional and awaiting statement confirmation.`}));return out}

function portfolioRecordedRows(month){
  const mm=maps(),closed=closedMonths().filter(m=>m<=month).at(-1)||'',liquid=monthlyLiquidBalances(month),rows=[];
  const allowedInstitutions=new Set(['BNI','BPJS','BRI','BSI','Mandiri','Cash']);
  Object.values(mm.accounts).filter(a=>bool(a.include_in_liquid_cash)).forEach(a=>{
    if(!allowedInstitutions.has(dashboardInstitutionName(a.institution)))return;
    const id=key(a.account_id),live=liquid[id]||{amount:0,anchor:'',confirmed:false};
    rows.push({instrument_id:id,amount:n(live.amount),value_basis:'recorded_live_cash',anchor_month:live.anchor||'',recorded_basis:dashboardCashBalanceBasis(id,month,live),recorded_cash:true});
  });
  if(!closed){const recTotal=outstandingReceivables(month).reduce((sum,r)=>sum+n(r.outstanding),0);if(recTotal>0)rows.push({instrument_id:'__receivables__',amount:recTotal,value_basis:'outstanding_receivable',recorded_basis:'Recorded outstanding receivable'});return rows;}
  dashboardRecordedInvestmentRows(closed,month).forEach(r=>{
    const id=key(r.instrument_id),inst=mm.instruments[id];
    if(!inst||!bool(inst.include_in_total_portfolio)||!allowedInstitutions.has(dashboardInstitutionName(inst.institution)))return;
    if(Math.abs(n(r.amount))<=0.000001&&!r.recorded)return;
    const method=key(inst.valuation_method),valueType=method==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';
    const valuationBased=['manual_market_value_confirmable','manual_market_value','manual_gold_gross_with_financing'].includes(method);
    const currentVal=valuationBased?activeValuation(inst.instrument_id,month,valueType):null;
    rows.push({instrument_id:id,amount:n(r.amount),value_basis:'recorded_investment',anchor_month:closed,recorded_activity:!!r.recorded,recorded_basis:r.recorded?`${monthLabel(closed)} + recorded`:`as of ${monthLabel(closed)}`,valuation_stale:valuationBased&&!currentVal});
  });
  const recTotal=outstandingReceivables(month).reduce((sum,r)=>sum+n(r.outstanding),0);
  if(recTotal>0)rows.push({instrument_id:'__receivables__',amount:recTotal,value_basis:'outstanding_receivable',recorded_basis:'Recorded outstanding receivable'});
  return rows;
}
function portfolioSummaryRows(month,basis){return basis==='projected'?projectedHoldingRows(month):portfolioRecordedRows(month)}
function portfolioSummaryBasisCopy(month,basis){if(basis==='projected')return{title:'Projected month-end',detail:'Existing month-end projection including forecast assumptions and applicable plan activity.'};const closed=closedMonths().filter(m=>m<=month).at(-1)||'';return{title:'Recorded',detail:closed?`Live cash · investments as of ${monthLabel(closed)} plus recorded activity`:'Live cash · investments unavailable until a closed snapshot exists'}}
function portfolioRowsForSelectedMonth(month){const status=selectedMonthStatus(month);return status==='current'||status==='future'?projectedHoldingRows(month):estimateHoldingRows(month)}
function baselineHoldingRows(month){
  const anchor=baselineAnchorMonth();
  let rows=(month<=anchor?rowsAt(month):rowsAt(anchor)).filter(r=>key(r.instrument_id)!=='__receivables__').map(r=>({...r,amount:n(r.amount),value_basis:'baseline_plan'}));
  if(month>anchor){
    const mm=maps();
    const periods=periodsAfterTo(anchor,month);
    const existingIds=new Set(rows.map(r=>key(r.instrument_id)));
    Object.values(mm.instruments).filter(i=>bool(i.active)&&bool(i.include_in_total_portfolio)).forEach(inst=>{
      const id=key(inst.instrument_id),receivesPlannedActivity=periods.some(m=>planOnlyContributionFor(m,id)>0||plannedReallocationFor(m,id)>0);
      if(receivesPlannedActivity&&!existingIds.has(id)){rows.push({instrument_id:id,amount:0,value_basis:'baseline_plan_opening_zero'});existingIds.add(id)}
    });
    rows.forEach(r=>{
      const inst=mm.instruments[key(r.instrument_id)];
      if(inst){
        const method=key(inst.valuation_method);
        if(method==='transaction_balance')periods.forEach(m=>{r.amount+=planOnlyContributionFor(m,inst.instrument_id)+plannedReallocationFor(m,inst.instrument_id)});
        else if(method==='fixed_principal_with_payout'||method==='manual_market_value')periods.forEach(m=>{r.amount+=plannedReallocationFor(m,inst.instrument_id)});
        else if(method==='manual_market_value_confirmable')periods.forEach(m=>{r.amount+=planOnlyContributionFor(m,inst.instrument_id)+plannedReallocationFor(m,inst.instrument_id)+plannedValuationReturnFor(m)});
      }
      r.value_basis='baseline_plan';
    });
    const target=baselineForecastValue(month);
    const total=rows.reduce((sum,r)=>sum+n(r.amount),0);
    const delta=target-total;
    if(Math.abs(delta)>0.5){
      const cash=rows.find(r=>{const a=maps().accounts[key(r.instrument_id)];return a&&bool(a.include_in_liquid_cash)&&key(a.account_id)==='bni_saving'})||rows.find(r=>{const a=maps().accounts[key(r.instrument_id)];return a&&bool(a.include_in_liquid_cash)});
      if(cash)cash.amount+=delta;else rows.push({instrument_id:'__forecast_adjustment__',amount:delta,value_basis:'baseline_plan_adjustment'});
    }
  }
  return rows;
}
function rowsTotal(rows){return rows.reduce((sum,r)=>sum+n(r.amount),0)}
function rowsByInstrument(rows){return Object.fromEntries(rows.map(r=>[key(r.instrument_id),r]))}
function portfolioGroupSummaries(currentRows,planRowsList){
  const groups={};
  const ensure=g=>groups[g]||(groups[g]={current:0,plan:0,currentRows:[],planRows:[]});
  currentRows.forEach(r=>{const g=groupLabelFor(r.instrument_id),o=ensure(g);o.current+=n(r.amount);o.currentRows.push(r)});
  planRowsList.forEach(r=>{const g=groupLabelFor(r.instrument_id),o=ensure(g);o.plan+=n(r.amount);o.planRows.push(r)});
  const order=['Liquid Cash','Saving Goal','Fixed Income','Market / Valuation Assets','Retirement','Receivables'];
  return Object.entries(groups).filter(([g,o])=>Math.abs(o.current)>0.5||Math.abs(o.plan)>0.5).sort((a,b)=>(order.indexOf(a[0])<0?99:order.indexOf(a[0]))-(order.indexOf(b[0])<0?99:order.indexOf(b[0]))||b[1].current-a[1].current);
}
function portfolioBasisDescription(month){const status=selectedMonthStatus(month),basis=monthValueBasisLabel(month);if(status==='future')return 'Future forecast plan based on planned contributions, carried-forward values and forecast assumptions.';if(status==='current')return 'Updated Forecast combining recorded activity, latest values and selected-month plan assumptions.';if(snapshotStatus(month)==='provisional_closed')return 'Provisional month-end position pending final statement confirmation.';if(snapshotStatus(month)==='confirmed_closed')return 'Confirmed closed month-end position.';return `${basis}.`}
function planBasisLabel(month){return `${monthLabel(month)} baseline plan`}
function portfolioGroupCard(g,data,planMap,showPlan,basis){
  const variance=data.current-data.plan,pctv=data.plan?variance/data.plan*100:0,ids=[...new Set([...data.currentRows.map(r=>key(r.instrument_id)),...(showPlan?data.planRows.map(r=>key(r.instrument_id)):[])])],detail=ids.map(id=>portfolioHoldingDetail(data.currentRows.find(r=>key(r.instrument_id)===id),showPlan?planMap[id]:null,id,showPlan,basis)).join('');
  const headerRight=showPlan?`<div class="group-summary-right"><strong class="${variance>=0?'pos':'neg'}">${compact(variance)}</strong><span>${data.plan?`${pct(pctv)} vs plan`:'No baseline plan'}</span></div>`:`<div class="group-summary-right portfolio-recorded-subtotal"><strong>${compact(data.current)}</strong><span>${basis==='projected'?'Projected month-end':'Recorded'}</span></div>`;
  const sub=showPlan?`${compact(data.current)} · Plan ${compact(data.plan)}`:(basis==='projected'?'Projected month-end':'Recorded holdings');
  return `<div class="portfolio-holding-group card"><div class="portfolio-group-header"><div class="group-left"><div class="group-title">${esc(g)}</div><div class="group-sub">${esc(sub)}</div></div>${headerRight}</div><div class="portfolio-holding-detail">${detail}</div></div>`
}
function portfolioHoldingDetail(row,planRow,id,showPlan=true,basis='projected'){const source=row||planRow||{instrument_id:id,amount:0,value_basis:'baseline_plan'},plan=planRow?n(planRow.amount):0,current=row?n(row.amount):0,variance=current-plan;return holdingVarianceHtml({...source,amount:current},plan,variance,showPlan,basis)}
function holdingVarianceHtml(r,plan,variance,showPlan=true,basis='projected'){
  if(key(r.instrument_id)==='__receivables__')return `<div class="holding portfolio-variance-holding"><div class="holding-main"><div><div class="holding-name">Receivables</div><div class="holding-status">Outstanding receivables</div></div><div class="amount-right"><strong>${compact(r.amount)}</strong>${showPlan?`<div class="holding-est">Plan ${compact(plan)} · <span class="${variance>=0?'pos':'neg'}">${compact(variance)}</span></div>`:''}</div></div></div>`;
  if(key(r.instrument_id)==='__forecast_adjustment__')return `<div class="holding portfolio-variance-holding"><div class="holding-main"><div><div class="holding-name">Forecast Cash Adjustment</div><div class="holding-status">Projected month-end reconciliation</div></div><div class="amount-right"><strong>${compact(r.amount)}</strong>${showPlan?`<div class="holding-est">Plan ${compact(plan)} · <span class="${variance>=0?'pos':'neg'}">${compact(variance)}</span></div>`:''}</div></div></div>`;
  const inst=maps().instruments[key(r.instrument_id)],acc=maps().accounts[key(r.instrument_id)],name=inst?.display_name||acc?.display_name||r.instrument_id,method=key(inst?.valuation_method);
  let status=basis==='recorded'?(r.recorded_basis||r.value_basis?.replace(/_/g,' ')||'Recorded'):r.value_basis?.replace(/_/g,' ')||'',acts='';
  const stale=basis==='recorded'&&!!r.valuation_stale&&!!inst&&bool(inst.allow_update_value);
  if(inst&&bool(inst.allow_update_value)){if(method==='manual_gold_gross_with_financing')acts=`<button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="gross">Update Buyback Value</button><button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="financing">Update Statement Balance</button>`;else acts=`<button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="value">Update value</button>${bool(inst.allow_statement_confirmation)?`<button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="confirm">Confirm Statement</button>`:''}`;}
  return `<div class="holding portfolio-variance-holding"><div class="holding-main"><div><div class="holding-name">${esc(name)}</div><div class="holding-status">${esc(status)}${stale?' <span class="badge warn portfolio-stale-badge">Update value</span>':''}</div></div><div class="amount-right"><strong>${compact(r.amount)}</strong>${showPlan?`<div class="holding-est">Plan ${compact(plan)} · <span class="${variance>=0?'pos':'neg'}">${compact(variance)}</span></div>`:''}</div></div>${acts?`<div class="inline-actions">${acts}</div>`:''}</div>`
}
function renderPortfolio(){
  const summaryBasis=S.portfolioBasis==='projected'?'projected':'recorded',showPlan=budgetComparisonAvailable(S.month),summaryCopy=portfolioSummaryBasisCopy(S.month,summaryBasis),summaryRows=portfolioSummaryRows(S.month,summaryBasis),planRowsList=showPlan?baselineHoldingRows(S.month):[],planMap=rowsByInstrument(planRowsList),groups=portfolioGroupSummaries(summaryRows,planRowsList);
  const currentRows=portfolioRowsForSelectedMonth(S.month),prev=S.month>latestClosed()?beforePlannedMonth(S.month):beforeMonth(S.month),selectedTotal=rowsTotal(currentRows),baselineTotal=showPlan?rowsTotal(planRowsList):0,variance=showPlan?selectedTotal-baselineTotal:0,variancePct=baselineTotal?variance/baselineTotal*100:0,prevRows=prev?portfolioRowsForSelectedMonth(prev):[],prevTotal=prev?rowsTotal(prevRows):0,mom=selectedTotal-prevTotal,momPct=prevTotal?mom/prevTotal*100:0,selectedBasis=monthValueBasisLabel(S.month),prevBasis=monthValueBasisLabel(prev),f=forecastSeries(),liquidTotal=Object.values(monthlyLiquidBalances(S.month)).reduce((sum,x)=>sum+n(x.amount),0),regularExpense=planSum(S.month,'expenses'),emergencyMultiple=regularExpense?liquidTotal/regularExpense:0;
  const planMetric=showPlan?metric('Variance vs plan',compact(variance),`<strong class="${variance>=0?'pos':'neg'}">${pct(variancePct)}</strong> · vs ${planBasisLabel(S.month)}`,variance>=0?'pos':'neg'):'';
  $('page').innerHTML=`<div class="page-header page-context"><div><p>Selected-month holdings, forecast and month-end readiness</p></div></div>${planScenarioControlHtml()}<div class="basis-card card"><div><div class="basis-title">${esc(monthLabel(S.month))} · ${esc(selectedBasis.replace(monthLabel(S.month),'').replace(/^\s+/,'')||selectedBasis)}</div><div class="basis-text">${esc(portfolioBasisDescription(S.month))}</div></div></div><div class="grid ${showPlan?'grid-4':'grid-3'} mobile-kpi-grid">${metric('Month value',compact(selectedTotal),selectedBasis)}${planMetric}${metric('Change vs previous month',compact(mom),`<strong class="${mom>=0?'pos':'neg'}">${pct(momPct)}</strong> · vs ${prevBasis}`,mom>=0?'pos':'neg')}${metric('Emergency fund',regularExpense?mult(emergencyMultiple):'—','Liquid cash ÷ monthly planned expenses',emergencyMultiple>=6?'pos':'')}</div><div class="section-title">Value forecast <span>Actual · Baseline · Updated</span></div><div class="card portfolio-forecast"><div class="chart-wrap"><canvas id="forecastChart"></canvas></div></div><div class="portfolio-summary-toolbar"><div><div class="portfolio-summary-title">Holdings by type</div><div class="portfolio-summary-basis">${esc(summaryCopy.title)} · ${esc(summaryCopy.detail)}${showPlan?' · Plan comparison active':' · Plan comparison starts Oct 2026'}</div></div><div class="portfolio-basis-toggle segmented glass" role="group" aria-label="Portfolio summary basis"><button class="small-btn ${summaryBasis==='recorded'?'primary':''}" data-portfolio-basis="recorded">Recorded</button><button class="small-btn ${summaryBasis==='projected'?'primary':''}" data-portfolio-basis="projected">Projected</button></div></div><div class="portfolio-group-list">${groups.map(([g,data])=>portfolioGroupCard(g,data,planMap,showPlan,summaryBasis)).join('')}</div><div class="section-title">Month-end snapshot</div><div class="card portfolio-readiness-card">${snapshotReadinessHtml(S.month)}</div>`;
  bindMonthNav();bindPlanScenarioControl();qa('[data-portfolio-basis]').forEach(b=>b.onclick=()=>{S.portfolioBasis=b.dataset.portfolioBasis==='projected'?'projected':'recorded';keepScroll(renderPage)});if(q('#snapshotBtn'))q('#snapshotBtn').onclick=()=>saveSnapshot(S.month);qa('[data-value]').forEach(b=>b.onclick=()=>openValuation(b.dataset.value,b.dataset.action));qa('[data-settle]').forEach(b=>b.onclick=()=>openSettlement(b.dataset.settle));drawForecast(f)
}
function beforePlannedMonth(month){const arr=allMonths().filter(m=>m<month);return arr.at(-1)||latestClosed()}
function holdingHtml(r,nextMonth){if(r.instrument_id==='__receivables__')return `<div class="holding"><div class="holding-main"><div class="holding-name">Receivables</div><div class="holding-value">${compact(r.amount)}</div></div></div>`;if(r.instrument_id==='__forecast_adjustment__')return `<div class="holding"><div class="holding-main"><div><div class="holding-name">Forecast Cash Adjustment</div><div class="holding-status">Updated forecast reconciliation</div></div><div class="holding-value">${compact(r.amount)}</div></div></div>`;const inst=maps().instruments[key(r.instrument_id)],acc=maps().accounts[key(r.instrument_id)],name=inst?.display_name||acc?.display_name||r.instrument_id,method=key(inst?.valuation_method);let status=r.value_basis?.replace(/_/g,' ')||'',acts='';if(inst&&bool(inst.allow_update_value)){if(method==='manual_gold_gross_with_financing')acts=`<button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="gross">Update Buyback Value</button><button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="financing">Update Statement Balance</button>`;else acts=`<button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="value">Update value</button>${bool(inst.allow_statement_confirmation)?`<button class="small-btn" data-value="${esc(inst.instrument_id)}" data-action="confirm">Confirm Statement</button>`:''}`;}const nextRow=nextMonth?projectedHoldingRows(nextMonth).find(x=>key(x.instrument_id)===key(r.instrument_id)):null;return `<div class="holding"><div class="holding-main"><div><div class="holding-name">${esc(name)}</div><div class="holding-status">${esc(status)}</div></div><div><div class="holding-value">${compact(r.amount)}</div>${nextRow?`<div class="holding-est">${monthLabel(nextMonth)} est. ${compact(nextRow.amount)}</div>`:''}</div></div>${acts?`<div class="inline-actions">${acts}</div>`:''}</div>`}
function monthNavigator(){return `<div class="month-switch glass"><button type="button" aria-label="Previous month" id="prevMonth">${uiIcon('chevronLeft')}</button><div class="month-pill">${monthLabel(S.month)}</div><button type="button" aria-label="Next month" id="nextMonth">${uiIcon('chevronRight')}</button></div>`}
function bindMonthNav(){if($('prevMonth'))$('prevMonth').onclick=()=>setMonth(-1);if($('nextMonth'))$('nextMonth').onclick=()=>setMonth(1)}
const REPORT_SECTIONS=[
  ['summary','Executive Summary'],
  ['income','Income Analysis'],
  ['expense','Expense Analysis'],
  ['cash','Cash Movement & Reconciliation'],
  ['investment','Investment contribution & Return'],
  ['growth','Portfolio Growth Reconciliation'],
  ['receivables','Receivables & Split-Bill Reimbursements'],
  ['readiness','Month-End Readiness / Status Information']
];
const REPORT_PRESETS={
  expense:['expense'],
  income_expense:['income','expense'],
  portfolio:['summary','investment','growth'],
  cash_receivables:['cash','receivables']
};
const reportMoney=v=>{const x=Math.round(n(v));return `${x<0?MINUS:''}Rp ${Math.abs(x).toLocaleString('en-US')}`};
const reportSigned=v=>`${n(v)>=0?'+ ':'− '}${reportMoney(Math.abs(n(v)))}`;
const reportPct=v=>`${n(v)>=0?'+':''}${n(v).toFixed(2)}%`;
function reportBasisFor(month){
  const final=monthHasEnded(month)&&snapshotStatus(month)==='confirmed_closed';
  if(final)return{type:'final',title:'Final Monthly Report — Closed Month',portfolioLabel:'Closing Portfolio Value',growthLabel:'Final Portfolio Growth',returnLabel:'Final Investment Return',badge:'ok',explanation:'Required closing inputs have been confirmed and a final month-end snapshot has been completed.'};
  if(monthHasEnded(month))return{type:'provisional',title:'Provisional Month-End Report',portfolioLabel:'Provisional Month-End Portfolio Value',growthLabel:'Provisional Portfolio Growth',returnLabel:'Provisional Investment Return',badge:'warn',explanation:'The month has ended, but one or more closing confirmations or final snapshot requirements remain incomplete.'};
  return{type:'interim',title:'Interim Report — Updated Forecast',portfolioLabel:'Updated Forecast Portfolio Value',growthLabel:'Updated Forecast Portfolio Growth',returnLabel:'Updated Forecast Investment Return',badge:'prov',explanation:'The selected month is in progress. Actual recorded activity is shown alongside Updated Forecast values where applicable.'};
}
function reportEndingValue(month,basis){return basis.type==='final'?snapshotTotal(month):basis.type==='provisional'?(rawRowsAt(month).length?snapshotTotal(month):totalForMonth(month)):displayTotalForMonth(month)}
function reportGeneratedDate(){return new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
function reportMonthIsFuture(month){return isFutureMonth(month)}
function openReportSetup(){
  if(reportMonthIsFuture(S.month))return toast('Monthly reports are available only for the current month and completed months.');
  const checks=REPORT_SECTIONS.map(([id,label])=>`<label class="report-select-check"><input type="checkbox" name="section" value="${id}" checked><span>${esc(label)}</span></label>`).join('');
  modal(`<h2>Monthly report</h2><p class="hint">Reporting month: <strong>${esc(monthLabel(S.month))}</strong>. The report status is assigned automatically. Report preview and PDF display report-basis values even if Hide values is active.</p><div class="report-choice-grid"><button class="btn btn-primary report-choice" id="fullReport">Full Monthly Report<small>All approved sections · complete PDF record</small></button><button class="btn btn-secondary report-choice" id="focusedReport">Focused Report<small>Select only the analysis you need</small></button></div><div id="focusedOptions" class="hidden report-focus-options"><div class="subsection-label">Quick Presets</div><div class="report-preset-grid"><button class="small-btn" data-report-preset="expense">Expense Review</button><button class="small-btn" data-report-preset="income_expense">Income & Expense Review</button><button class="small-btn" data-report-preset="portfolio">Portfolio Performance Review</button><button class="small-btn" data-report-preset="cash_receivables">Cash & Receivables Review</button></div><div class="subsection-label">Custom Selection</div><form id="customReportForm"><div class="report-checkbox-grid">${checks}</div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelReport">Cancel</button><button class="btn btn-primary" type="submit">Preview Selected Sections</button></div></form></div><div class="modal-actions report-base-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button></div>`);
  $('cancelModal').onclick=closeModal;
  $('fullReport').onclick=()=>launchMonthlyReport({type:'full',title:'Full Monthly Report',sections:REPORT_SECTIONS.map(x=>x[0])});
  $('focusedReport').onclick=()=>{$('focusedOptions').classList.remove('hidden');q('.report-base-actions').classList.add('hidden')};
  qa('[data-report-preset]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.reportPreset;launchMonthlyReport({type:'focused',title:btn.textContent.trim(),sections:REPORT_PRESETS[id]})});
  $('cancelReport').onclick=closeModal;
  $('customReportForm').onsubmit=e=>{e.preventDefault();const sections=Array.from(new FormData(e.target).getAll('section'));if(!sections.length)return toast('Select at least one report section.');launchMonthlyReport({type:'focused',title:'Custom Focused Report',sections})};
}
function launchMonthlyReport(config){if(reportMonthIsFuture(S.month)){closeModal();return toast('Monthly reports are available only for the current month and completed months.')}S.report={...config,month:S.month};closeModal();renderNav();renderTopbar();renderPage();$('fab').classList.add('hidden');window.scrollTo({top:0,left:0,behavior:'instant'})}
function closeMonthlyReport(){S.report=null;renderNav();renderTopbar();renderPage();$('fab').classList.remove('hidden');window.scrollTo({top:0,left:0,behavior:'instant'})}
function reportIsValuationIncomeCategory(categoryId){return isValuationIncomeCategory(categoryId)}
function reportIncomeRows(month){
  const plans=planRows(month,'income').filter(p=>!reportIsValuationIncomeCategory(p.category_id)),actualTx=transactions(month).filter(t=>key(t.transaction_type)==='income'&&!reportIsValuationIncomeCategory(t.category_id)),ids=[...new Set([...plans.map(p=>key(p.category_id)),...actualTx.map(t=>key(t.category_id))])];
  return ids.map(id=>{const planned=plans.filter(p=>key(p.category_id)===id).reduce((s,p)=>s+n(p.planned_amount),0),actual=actualTx.filter(t=>key(t.category_id)===id).reduce((s,t)=>s+n(t.amount),0);return{id,label:displayCat(id),planned,actual,variance:actual-planned}}).sort((a,b)=>b.actual-a.actual||b.planned-a.planned);
}
function reportExpenseData(month){
  const comparisonAvailable=budgetComparisonAvailable(month),budget=budgetFrameworkData(month);
  const rows=transactions(month).filter(t=>consumptionExpense(t)!==0),actual={};rows.forEach(t=>actual[key(t.category_id)]=(actual[key(t.category_id)]||0)+consumptionExpense(t));
  const regularPlans=comparisonAvailable?planRows(month,'expenses').filter(p=>bool(maps().categories[key(p.category_id)]?.include_in_budget_analysis)):[];
  const regularIds=[...new Set([...regularPlans.map(p=>key(p.category_id)),...Object.keys(actual).filter(id=>bool(maps().categories[id]?.include_in_budget_analysis))])];
  const regular=regularIds.map(id=>{const budget=comparisonAvailable?regularPlans.filter(p=>key(p.category_id)===id).reduce((s,p)=>s+n(p.planned_amount),0):0,value=actual[id]||0;return{id,label:displayCat(id),budget,actual:value,variance:comparisonAvailable?budget-value:0}}).sort((a,b)=>b.actual-a.actual);
  const incidentalTx=comparisonAvailable?rows.filter(t=>key(t.category_id)==='incidental'):[],incidental=incidentalTx.reduce((s,t)=>s+consumptionExpense(t),0),regularActual=comparisonAvailable?regular.reduce((s,r)=>s+r.actual,0):rows.reduce((s,t)=>s+consumptionExpense(t),0),regularBudget=regular.reduce((s,r)=>s+r.budget,0),total=rows.reduce((s,t)=>s+consumptionExpense(t),0);
  const incidentalItems=incidentalTx.map(t=>({label:String(t.note||'Unspecified incidental item').trim()||'Unspecified incidental item',amount:consumptionExpense(t)})).sort((a,b)=>b.amount-a.amount);
  const notes={},clusterMap={},unclear=[];
  rows.forEach(t=>{const note=String(t.note||'').trim(),amt=consumptionExpense(t);if(!note||/lupa|unknown|tidak tahu|n\/a|^-$|^\?$/.test(key(note)))unclear.push(note||'Blank note');if(note){const k=key(note);notes[k]=notes[k]||{label:note,count:0,amount:0};notes[k].count++;notes[k].amount+=amt;const m=note.match(/^([^–—-]{2,40})\s*[-–—]\s*(.+)$/);if(m){const label=m[1].trim(),ck=key(label);clusterMap[ck]=clusterMap[ck]||{label,count:0,amount:0,items:[]};clusterMap[ck].count++;clusterMap[ck].amount+=amt;clusterMap[ck].items.push({note,amount:amt,category:displayCat(t.category_id)})}}});
  const repeats=Object.values(notes).filter(x=>x.count>1).sort((a,b)=>b.amount-a.amount).slice(0,4);
  const clusters=Object.values(clusterMap).filter(x=>x.count>=2||x.amount>=Math.max(1000000,total*.05)).sort((a,b)=>b.amount-a.amount).slice(0,5);
  const major=rows.map(t=>({category:displayCat(t.category_id),note:String(t.note||'No description').trim()||'No description',amount:personalExpense(t)})).sort((a,b)=>b.amount-a.amount).slice(0,5);
  const transactionsForCategory=id=>rows.filter(t=>key(t.category_id)===key(id));
  const groupedItemsFor=id=>{const grouped={};transactionsForCategory(id).forEach(t=>{const note=String(t.note||'No description').trim()||'No description',k=key(note);grouped[k]=grouped[k]||{label:note,amount:0,count:0};grouped[k].amount+=consumptionExpense(t);grouped[k].count++});return Object.values(grouped).sort((a,b)=>b.amount-a.amount)};
  const categoryByName=name=>regular.find(r=>key(r.id)===key(name)||key(r.label)===key(name));
  const installment=categoryByName('installment'),rizka=categoryByName('rizka'),overBudget=comparisonAvailable?regular.filter(r=>r.actual>r.budget&&r.actual>0):[];
  const drilldowns=[],included=new Set();
  const addDrilldown=(row,mode)=>{if(!comparisonAvailable||!row||included.has(key(row.id)))return;const items=groupedItemsFor(row.id),ccItems=mode==='installment'?items.filter(x=>/(^|\b)(cc|credit card|kartu kredit)(\b|$)/i.test(x.label)):[],relatedIncidental=mode==='rizka'?incidentalItems.filter(x=>key(x.label).includes('rizka')):[];drilldowns.push({...row,mode,items,ccItems,ccTotal:ccItems.reduce((s,x)=>s+x.amount,0),relatedIncidental,relatedIncidentalTotal:relatedIncidental.reduce((s,x)=>s+x.amount,0)});included.add(key(row.id))};
  addDrilldown(installment,'installment');addDrilldown(rizka,'rizka');overBudget.forEach(r=>addDrilldown(r,'over_budget'));
  return{rows,regular,incidental,incidentalItems,regularActual,regularBudget,total,repeats,clusters,major,unclear,overBudget,drilldowns,budgetComparisonAvailable:comparisonAvailable,budget};
}
function reportCashRows(month){
  const previous=beforeMonth(month),openBalances=monthlyLiquidBalances(previous),monthBalances=monthlyLiquidBalances(month),allTx=S.data?.transactions||[],unaccounted=unaccountedFor(month);
  return Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash)).map(a=>{
    const id=key(a.account_id),tx=transactions(month),opening=openBalances[id]?.amount||0;
    const income=tx.filter(t=>key(t.transaction_type)==='income'&&!isValuationIncomeCategory(t.category_id)&&key(t.account_id)===id).reduce((s,t)=>s+n(t.amount),0);
    const expense=tx.filter(t=>!isPostedCashGap(t)&&personalExpense(t)>0&&!isCommittedInvestmentExpense(t)&&key(t.account_id)===id).reduce((s,t)=>s+personalExpense(t),0);
    const investment=tx.filter(t=>(key(t.transaction_type)==='investment'||isCommittedInvestmentExpense(t))&&key(t.account_id)===id).reduce((s,t)=>s+(key(t.transaction_type)==='investment'?n(t.amount):personalExpense(t)),0);
    const transferIn=tx.filter(t=>key(t.transaction_type)==='transfer'&&key(t.to_account_id)===id).reduce((s,t)=>s+n(t.amount),0);
    const transferOut=tx.filter(t=>key(t.transaction_type)==='transfer'&&key(t.from_account_id)===id).reduce((s,t)=>s+n(t.amount),0);
    const reallocationIn=tx.filter(t=>key(t.transaction_type)==='reallocation'&&key(t.to_account_id)===id).reduce((s,t)=>s+n(t.amount),0);
    const reallocationOut=tx.filter(t=>key(t.transaction_type)==='reallocation'&&key(t.from_account_id)===id).reduce((s,t)=>s+n(t.amount),0);
    const receivableOut=tx.filter(t=>key(t.transaction_type)==='receivable_out'&&key(t.account_id)===id).reduce((s,t)=>s+n(t.amount),0);
    const settlementIn=tx.filter(t=>key(t.transaction_type)==='receivable_settlement'&&key(t.account_id)===id).reduce((s,t)=>s+n(t.amount),0);
    const reimbursementIn=allTx.filter(t=>key(t.transaction_type)==='split_bill'&&String(t.reimbursement_date||'').slice(0,7)===month&&key(t.reimbursement_account_id||t.account_id)===id).reduce((s,t)=>s+n(t.reimbursement_amount),0);
    const calculated=opening+income-expense-investment+transferIn-transferOut+reallocationIn-reallocationOut-receivableOut+settlementIn+reimbursementIn;
    const confirmed=(S.data?.accountBalances||[]).find(b=>b.reporting_month===month&&key(b.account_id)===id&&hasCheckedAmount(b));
    const ending=confirmed?n(monthBalances[id]?.amount):calculated,variance=unaccounted[id]||0;
    const status=confirmed?(!(id in unaccounted)?'First check':Math.abs(variance)<=1?'Reconciled':'Unaccounted'):(monthHasEnded(month)?'Pending Confirmation':'Current Position');
    return{id,label:a.display_name,opening,income,expense,investment,transferIn,transferOut,reallocationIn,reallocationOut,receivableOut,settlementIn,reimbursementIn,calculated,ending,variance,status};
  });
}
function reportInstrumentForIncomeCategory(categoryId){
  const id=key(categoryId);if(id.includes('deposit'))return 'bni_deposito';if(id.includes('sbn_existing'))return 'bni_sbn';if(id.includes('sr025'))return 'sr025';if(id.includes('rd'))return 'bni_rd';return '';
}
function reportForecastInvestmentReturn(month){
  const planned=planRows(month,'income').filter(p=>bool(maps().categories[key(p.category_id)]?.include_in_investment_earnings));
  const actual=transactions(month).filter(t=>key(t.transaction_type)==='income'&&bool(maps().categories[key(t.category_id)]?.include_in_investment_earnings));
  const ids=[...new Set([...planned.map(p=>key(p.category_id)),...actual.map(t=>key(t.category_id))])];
  let cashIncome=0,valuation=0;
  ids.forEach(id=>{
    const category=maps().categories[id],plannedAmount=planned.filter(p=>key(p.category_id)===id).reduce((s,p)=>s+n(p.planned_amount),0),actualAmount=actual.filter(t=>key(t.category_id)===id).reduce((s,t)=>s+n(t.amount),0),value=actualAmount>0?actualAmount:plannedAmount;
    if(!bool(category?.allow_transaction_entry))valuation+=value; else cashIncome+=value;
  });
  return{cashIncome,valuation,totalReturn:cashIncome+valuation};
}
function reportInvestmentData(month,basis){
  const prev=beforeMonth(month),openingRows=Object.fromEntries(estimateHoldingRows(prev).map(r=>[key(r.instrument_id),n(r.amount)])),baseEndingRows=Object.fromEntries(estimateHoldingRows(month).map(r=>[key(r.instrument_id),n(r.amount)]));
  const cashTx=transactions(month).filter(t=>key(t.transaction_type)==='income'&&!isValuationIncomeCategory(t.category_id)&&bool(maps().categories[key(t.category_id)]?.include_in_investment_earnings));
  const rows=Object.values(maps().instruments).filter(i=>bool(i.active)&&bool(i.include_in_total_portfolio)).map(i=>{
    const id=key(i.instrument_id),method=key(i.valuation_method),valuationBased=['manual_market_value_confirmable','manual_market_value','manual_gold_gross_with_financing'].includes(method),valueType=method==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';
    const opening=openingRows[id]||0,contribution=transactions(month).filter(t=>key(t.transaction_type)==='investment'&&key(t.instrument_id)===id).reduce((s,t)=>s+n(t.amount),0)+committedInvestmentForInstrument(month,id),reallocation=actualReallocationDelta(month,id);
    const sameMonthValuation=valuationBased?activeValuation(i.instrument_id,month,valueType):null;
    const ending=sameMonthValuation?n(sameMonthValuation.amount):(baseEndingRows[id]||opening);
    const cashIncome=cashTx.filter(t=>key(reportInstrumentForIncomeCategory(t.category_id))===id).reduce((s,t)=>s+n(t.amount),0);
    const valuation=valuationBased?ending-opening-contribution-reallocation:0;
    const result=cashIncome+valuation;
    const basisLabel=method==='manual_gold_gross_with_financing'?'Buyback valuation basis':method.includes('market_value')?'Market valuation basis':method==='fixed_principal_with_payout'?'Cash income / principal basis':'Contribution balance basis';
    return{id,label:i.display_name,opening,contribution,reallocation,cashIncome,valuation,ending,result,basisLabel};
  }).filter(r=>r.opening||r.contribution||r.reallocation||r.cashIncome||r.ending||r.valuation);
  const allocated=rows.reduce((s,r)=>s+r.cashIncome,0),cashIncome=cashTx.reduce((s,t)=>s+n(t.amount),0),unallocated=cashIncome-allocated,valuation=rows.reduce((s,r)=>s+r.valuation,0),contribution=rows.reduce((s,r)=>s+r.contribution,0);
  const availableReturn={cashIncome,valuation,totalReturn:cashIncome+valuation};
  const forecastReturn=reportForecastInvestmentReturn(month);
  const reportReturn=basis.type==='interim'?{cashIncome:forecastReturn.cashIncome,valuation,totalReturn:forecastReturn.cashIncome+valuation}:availableReturn;
  return{rows,cashIncome,unallocated,valuation,contribution,totalReturn:cashIncome+valuation,availableReturn,reportReturn};
}
function reportReceivableData(month){
  const previous=beforeMonth(month),tx=S.data?.transactions||[],rows=[];
  (S.data?.receivables||[]).forEach(r=>{
    const outs=tx.filter(t=>t.receivable_id===r.receivable_id&&key(t.transaction_type)==='receivable_out'),settle=tx.filter(t=>t.receivable_id===r.receivable_id&&key(t.transaction_type)==='receivable_settlement');
    const principal=n(r.original_amount)||outs.reduce((s,t)=>s+n(t.amount),0),opened=String(r.origination_date||outs[0]?.transaction_date||'').slice(0,7);
    const settledBefore=settle.filter(t=>t.reporting_month<=previous).reduce((s,t)=>s+n(t.amount),0),opening=opened&&opened<=previous?Math.max(0,principal-settledBefore):0;
    const newAmount=outs.filter(t=>t.reporting_month===month).reduce((s,t)=>s+n(t.amount),0)||(opened===month?principal:0);
    const received=settle.filter(t=>t.reporting_month===month).reduce((s,t)=>s+n(t.amount),0),closing=Math.max(0,opening+newAmount-received);
    if(opening||newAmount||received||closing)rows.push({label:r.short_reference||'Receivable',type:'Personal Receivable',opening,newAmount,received,closing,status:closing===0?'Settled':received>0?'Partially Settled':opening>0?'Carried Forward':'Open'});
  });
  tx.filter(t=>key(t.transaction_type)==='split_bill').forEach(t=>{
    const opened=t.reporting_month,receivedMonth=String(t.reimbursement_date||'').slice(0,7),principal=n(t.reimbursable_amount),paidBefore=receivedMonth&&receivedMonth<=previous?n(t.reimbursement_amount):0;
    const opening=opened<month?Math.max(0,principal-paidBefore):0,newAmount=opened===month?principal:0,received=receivedMonth===month?n(t.reimbursement_amount):0,closing=Math.max(0,opening+newAmount-received);
    if(opening||newAmount||received||closing)rows.push({label:String(t.note||'Split bill reimbursement').trim()||'Split bill reimbursement',type:'Split bill',opening,newAmount,received,closing,status:closing===0?'Reimbursed':received>0?'Partially Reimbursed':opening>0?'Pending Reimbursement · Carried Forward':'Pending Reimbursement'});
  });
  return{rows,opening:rows.reduce((s,r)=>s+r.opening,0),newAmount:rows.reduce((s,r)=>s+r.newAmount,0),received:rows.reduce((s,r)=>s+r.received,0),closing:rows.reduce((s,r)=>s+r.closing,0),openCount:rows.filter(r=>r.closing>0).length};
}
function monthlyReportData(month){
  const basis=reportBasisFor(month),incomeRows=reportIncomeRows(month),expense=reportExpenseData(month),cash=reportCashRows(month),investment=reportInvestmentData(month,basis),receivables=reportReceivableData(month),forecast=monthlyForecast(month),opening=snapshotTotal(beforeMonth(month)),ending=reportEndingValue(month,basis);
  const actualIncome=incomeRows.reduce((s,r)=>s+r.actual,0),actualInvestment=actualInvestmentTotal(month),actualNet=actualIncome-expense.total-actualInvestment,growth=ending-opening,growthPct=opening?growth/opening*100:0;
  const incomeBridge=basis.type==='interim'?forecast.income:actualIncome,expenseBridge=basis.type==='interim'?forecast.expense:expense.total,bridgeReturn=investment.reportReturn;
  const returnAlreadyInsideIncome=bridgeReturn.cashIncome;
  const nonInvestmentIncome=incomeBridge-returnAlreadyInsideIncome,card=cardReport(month),cardBridge=basis.type==='interim'?0:card.bought-card.paid,explained=opening+nonInvestmentIncome+bridgeReturn.totalReturn-expenseBridge+cardBridge,variance=ending-explained;
  const reconcileStatus=basis.type==='final'?(Math.abs(variance)<=1?'Reconciled':'Variance Detected'):(Math.abs(variance)<=1?'Pending Confirmation':'Pending Confirmation');
  return{month,basis,incomeRows,expense,cash,investment,receivables,forecast,opening,ending,actualIncome,actualInvestment,actualNet,growth,growthPct,nonInvestmentIncome,expenseBridge,bridgeReturn,explained,variance,reconcileStatus,card};
}
function reportKpi(label,value,sub,cls=''){return `<div class="report-kpi"><div class="report-kpi-label">${esc(label)}</div><div class="report-kpi-value ${cls}">${value}</div><div class="report-kpi-sub">${sub||''}</div></div>`}
function reportTable(headers,rows,classes=''){return `<div class="report-table-wrap"><table class="report-table ${classes}"><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`}
function reportSummaryHtml(d){
  const b=d.expense.budget,cashOver=b.cashOutflow>b.thp,consumptionSub=b.comparison?`Plan ${reportMoney(b.consumptionPlan)} · ${reportPlanDeltaText(b.consumption,b.consumptionPlan)}`:'Gold/work travel excluded; sinking excluded',surplusSub=b.comparison?`Actual basis · Plan ${reportMoney(b.postInvestmentSurplusPlan)}`:'Actual basis; negative shown';
  return `<section class="report-section"><h2>Executive Summary</h2><div class="report-kpi-grid">${reportKpi(d.basis.portfolioLabel,reportMoney(d.ending),d.basis.type==='interim'?'Updated Forecast basis':d.basis.type==='final'?'Confirmed closing snapshot':'Available month-end basis')}${reportKpi(d.basis.growthLabel,reportMoney(d.growth),reportPct(d.growthPct),d.growth>=0?'pos':'neg')}${reportKpi('Total Income',reportMoney(d.actualIncome),d.basis.type==='interim'?'Actual recorded to date':'Actual recorded')}${reportKpi('Consumption',reportMoney(b.consumption),consumptionSub,'neg')}${reportKpi('Total cash outflow',reportMoney(b.cashOutflow),`THP ${reportMoney(b.thp)}${cashOver?' · OVER':' · OK'}`,cashOver?'neg':'')}${reportKpi('Net cash flow',reportMoney(d.actualNet),'Income − expenses − contribution',d.actualNet>=0?'pos':'neg')}${reportKpi('Surplus after investing',reportMoney(b.postInvestmentSurplusActual),surplusSub,b.postInvestmentSurplusActual>=0?'pos':'neg')}${reportKpi('Outstanding Receivables',reportMoney(d.receivables.closing),`${d.receivables.openCount} open item(s)`)}</div></section>`;
}
function reportOtherIncomeDrilldown(d){
  const otherRows=d.incomeRows.filter(r=>r.actual>0&&(key(r.id).includes('other')||key(r.label).includes('other income')));
  if(!otherRows.length)return'';
  const otherIds=new Set(otherRows.map(r=>key(r.id))),items={};
  transactions(d.month).filter(t=>key(t.transaction_type)==='income'&&otherIds.has(key(t.category_id))).forEach(t=>{
    const note=String(t.note||'Unspecified other income').trim()||'Unspecified other income',k=key(note);
    items[k]=items[k]||{label:note,amount:0,count:0};items[k].amount+=n(t.amount);items[k].count++;
  });
  const grouped=Object.values(items).sort((a,b)=>b.amount-a.amount),total=grouped.reduce((s,x)=>s+x.amount,0);
  if(!total)return'';
  const rows=grouped.map(x=>`<tr><td>${esc(x.label)}${x.count>1?`<small>${x.count} recorded entries</small>`:''}</td><td class="num">${reportMoney(x.amount)}</td><td class="num">${(x.amount/total*100).toFixed(1)}%</td></tr>`);
  rows.push(`<tr class="total"><td>Total Other Income</td><td class="num">${reportMoney(total)}</td><td class="num">100.0%</td></tr>`);
  const top=grouped.slice(0,2).map(x=>`${x.label} (${reportMoney(x.amount)})`).join(' and ');
  const planned=otherRows.reduce((s,r)=>s+r.planned,0),variance=total-planned;
  const narrative=`Other Income contributed ${reportMoney(total)} during the reporting period${variance!==0?`, creating ${variance>=0?'a positive':'a negative'} variance of ${reportMoney(Math.abs(variance))} versus plan`:''}${top?`. The main driver${grouped.length>1?'s were':' was'} ${top}`:''}. Treat these items as note-based explanations of income variance, not recurring income unless they are expected to repeat.`;
  return `<h3>Other Income Breakdown</h3>${reportTable(['Other Income Detail / Note','Amount','Share'],rows)}<div class="report-insight"><strong>Income Driver Insight</strong><p>${esc(narrative)}</p></div>`;
}

function reportIncomeQualityData(d){
  const recurringCategoryIds=new Set(['salary','deposito_return','sbn_existing_coupon','sr025_coupon','sbr015_coupon']);
  const nonRecurringCategoryIds=new Set(['other_income','sppd','aga_cuti_bakti','aga_thr','insentif_tw','jasop_t1','jasop_t2','shu_meugang']);
  const tx=transactions(d.month).filter(t=>key(t.transaction_type)==='income'&&!reportIsValuationIncomeCategory(t.category_id));
  const buckets={recurring:{label:'Recurring Income',amount:0,items:{}},nonRecurring:{label:'Non-Recurring Income',amount:0,items:{}},unclassified:{label:'Unclassified Income',amount:0,items:{}}};
  tx.forEach(t=>{
    const id=key(t.category_id),note=key(t.note),amount=n(t.amount);
    let bucket='unclassified';
    if(recurringCategoryIds.has(id))bucket='recurring';
    else if(nonRecurringCategoryIds.has(id)||id.includes('other'))bucket='nonRecurring';
    else if(/bonus|shu|meugang|thr|allowance|tunjangan|hadiah|refund|reimburse|cashback|uang makan/.test(note))bucket='nonRecurring';
    const label=bucket==='nonRecurring'&&id==='other_income'&&String(t.note||'').trim()?String(t.note).trim():displayCat(id);
    const k=key(label)||id;
    buckets[bucket].amount+=amount;
    buckets[bucket].items[k]=buckets[bucket].items[k]||{label,amount:0,count:0};
    buckets[bucket].items[k].amount+=amount;buckets[bucket].items[k].count++;
  });
  const total=Object.values(buckets).reduce((s,b)=>s+b.amount,0),regularExpense=d.expense.regularActual||0;
  const recurringCoverage=regularExpense?buckets.recurring.amount/regularExpense*100:0;
  return{...buckets,total,regularExpense,recurringCoverage};
}
function reportIncomeQualityHtml(d){
  const qd=reportIncomeQualityData(d);if(!qd.total)return'';
  const rows=['recurring','nonRecurring','unclassified'].filter(k=>qd[k].amount>0).map(k=>`<tr><td>${esc(qd[k].label)}</td><td class="num">${reportMoney(qd[k].amount)}</td><td class="num">${(qd[k].amount/qd.total*100).toFixed(1)}%</td></tr>`);
  rows.push(`<tr class="total"><td>Total Income</td><td class="num">${reportMoney(qd.total)}</td><td class="num">100.0%</td></tr>`);
  const topNon=Object.values(qd.nonRecurring.items).sort((a,b)=>b.amount-a.amount).slice(0,2).map(x=>`${x.label} (${reportMoney(x.amount)})`).join(' and ');
  const quality=qd.nonRecurring.amount>qd.recurring.amount?'mainly non-recurring':'mainly recurring';
  const narrative=`Income quality is ${quality}: recurring income represents ${(qd.recurring.amount/qd.total*100).toFixed(1)}% of total income, while non-recurring income represents ${(qd.nonRecurring.amount/qd.total*100).toFixed(1)}%. Recurring income covers ${qd.regularExpense?qd.recurringCoverage.toFixed(1)+'% of regular expenses':'regular expense coverage is not available'}${topNon?`. Main non-recurring driver${Object.keys(qd.nonRecurring.items).length>1?'s':' was'}: ${topNon}`:''}. Do not treat non-recurring income as repeatable monthly capacity unless it is expected to recur.`;
  return `<h3>Income Quality Analysis</h3><div class="report-chart-card"><div class="report-chart-wrap"><canvas id="incomeQualityChart"></canvas></div></div>${reportTable(['Income Type','Amount','Share'],rows,'report-quality-table')}<div class="report-insight"><strong>Income Quality Insight</strong><p>${esc(narrative)}</p></div>`;
}
function reportSavingsSurplusData(d){
  const qd=reportIncomeQualityData(d);
  const totalIncome=d.actualIncome||0,totalExpense=d.expense.total||0,regularExpense=d.expense.regularActual||0,investment=d.actualInvestment||0,recurringIncome=qd.recurring.amount||0;
  const grossSurplus=totalIncome-totalExpense,recurringSurplus=recurringIncome-regularExpense,postInvestmentGap=totalIncome-totalExpense-investment;
  const totalSavingsRate=totalIncome?grossSurplus/totalIncome*100:0,recurringSavingsRate=recurringIncome?recurringSurplus/recurringIncome*100:0;
  let status='healthy',statusText='Income covered expenses and investment contribution.';
  if(postInvestmentGap<0){status='tight';statusText='Investment contribution exceeded monthly surplus and used existing cash.';}
  else if(recurringSurplus<0){status='tight';statusText='Recurring income did not fully cover regular expenses.';}
  else if(recurringSavingsRate<10){status='review';statusText='Recurring surplus is positive but thin.';}
  return{totalIncome,totalExpense,regularExpense,investment,recurringIncome,grossSurplus,recurringSurplus,postInvestmentGap,totalSavingsRate,recurringSavingsRate,status,statusText};
}
function reportSavingsSurplusHtml(d){
  const s=reportSavingsSurplusData(d);
  const rows=[
    `<tr><td>Total income</td><td class="num">${reportMoney(s.totalIncome)}</td></tr>`,
    `<tr><td>Total expenses</td><td class="num neg">${reportMoney(s.totalExpense)}</td></tr>`,
    `<tr><td>Investment contribution</td><td class="num">${reportMoney(s.investment)}</td></tr>`,
    `<tr><td>Recurring income</td><td class="num">${reportMoney(s.recurringIncome)}</td></tr>`,
    `<tr><td>Regular expenses</td><td class="num neg">${reportMoney(s.regularExpense)}</td></tr>`
  ];
  const narrative=`Total savings rate measures headline surplus after all expenses. Recurring savings rate excludes one-off income and compares regular income against regular expenses. ${s.statusText}`;
  return `<h3>Savings & Investable Surplus</h3><div class="report-mini-grid">${reportKpi('Total Savings Rate',`${s.totalSavingsRate.toFixed(1)}%`,`${reportMoney(s.grossSurplus)} surplus after expenses`,s.grossSurplus>=0?'pos':'neg')}${reportKpi('Recurring Savings Rate',`${s.recurringSavingsRate.toFixed(1)}%`,`${reportMoney(s.recurringSurplus)} recurring surplus`,s.recurringSurplus>=0?'pos':'neg')}${reportKpi('Gross Investable Surplus',reportMoney(s.grossSurplus),'Total income − total expenses',s.grossSurplus>=0?'pos':'neg')}${reportKpi('Post-Investment Cash Gap',reportMoney(s.postInvestmentGap),'Income − expenses − contribution',s.postInvestmentGap>=0?'pos':'neg')}</div>${reportTable(['Savings bridge item','Amount'],rows,'report-quality-table')}<div class="report-insight"><strong>Savings & Surplus Insight</strong><p>${esc(narrative)}</p></div>`;
}

function reportBonusAllocationHtml(d){
  const qd=reportIncomeQualityData(d),s=reportSavingsSurplusData(d),oneOff=qd.nonRecurring.amount||0;
  if(oneOff<=0)return'';
  const investmentAllocation=Math.min(oneOff,Math.max(0,s.investment));
  const retainedSurplus=Math.min(Math.max(0,oneOff-investmentAllocation),Math.max(0,s.postInvestmentGap));
  const consumedOrOffset=Math.max(0,oneOff-investmentAllocation-retainedSurplus);
  const rows=[
    `<tr><td>Non-recurring income identified</td><td class="num">${reportMoney(oneOff)}</td><td>Bonus, SHU, allowances or other one-off notes</td></tr>`,
    `<tr><td>Capital allocation to investments</td><td class="num">${reportMoney(investmentAllocation)}</td><td>Observed investment contribution during the month</td></tr>`,
    `<tr><td>Retained surplus after investment</td><td class="num">${reportMoney(retainedSurplus)}</td><td>Income left after expenses and investment contribution</td></tr>`,
    `<tr><td>Absorbed by expenses / other cash needs</td><td class="num">${reportMoney(consumedOrOffset)}</td><td>Residual one-off income not covered by the two buckets above</td></tr>`
  ];
  const oneOffDrivers=Object.values(qd.nonRecurring.items).sort((a,b)=>b.amount-a.amount).slice(0,3).map(x=>`${x.label} (${reportMoney(x.amount)})`).join(', ');
  const investmentShare=oneOff?investmentAllocation/oneOff*100:0,retainedShare=oneOff?retainedSurplus/oneOff*100:0;
  const narrative=`Non-recurring income totalled ${reportMoney(oneOff)}${oneOffDrivers?`, mainly from ${oneOffDrivers}`:''}. About ${investmentShare.toFixed(1)}% of one-off income is matched by investment contribution and ${retainedShare.toFixed(1)}% remains as post-investment surplus. Treat the remaining amount as consumed by expenses, commitments, or cash-balance movements unless you intentionally allocate it to reserve or sinking funds.`;
  return `<h3>Bonus Allocation Insight</h3><div class="report-mini-grid">${reportKpi('One-Off Income',reportMoney(oneOff),'Non-recurring income identified','blue')}${reportKpi('To Investments',reportMoney(investmentAllocation),`${investmentShare.toFixed(1)}% of one-off income`,investmentAllocation>0?'pos':'')}${reportKpi('Retained Surplus',reportMoney(retainedSurplus),`${retainedShare.toFixed(1)}% after investment`,retainedSurplus>=0?'pos':'')}${reportKpi('Other Absorption',reportMoney(consumedOrOffset),'Expenses / cash needs',consumedOrOffset>0?'warn':'')}</div>${reportTable(['Allocation view','Amount','Interpretation'],rows,'report-quality-table')}<div class="report-insight"><strong>Bonus Allocation Insight</strong><p>${esc(narrative)}</p></div>`;
}
function reportIncomeHtml(d){
  const rows=d.incomeRows.map(r=>`<tr><td>${esc(r.label)}</td><td class="num">${reportMoney(r.planned)}</td><td class="num">${reportMoney(r.actual)}</td><td class="num ${r.variance>=0?'pos':'neg'}">${reportSigned(r.variance)}</td></tr>`);
  rows.push(`<tr class="total"><td>Total Income</td><td class="num">${reportMoney(d.incomeRows.reduce((s,r)=>s+r.planned,0))}</td><td class="num">${reportMoney(d.actualIncome)}</td><td class="num">${reportSigned(d.actualIncome-d.incomeRows.reduce((s,r)=>s+r.planned,0))}</td></tr>`);
  return `<section class="report-section"><h2>Income Analysis</h2><p class="report-caption">Planned versus actual genuine income. Internal transfers and investment valuation changes are not classified as income.</p>${reportTable(['Income Category','Planned','Actual','Variance'],rows)}${reportIncomeQualityHtml(d)}${reportSavingsSurplusHtml(d)}${reportBonusAllocationHtml(d)}${reportOtherIncomeDrilldown(d)}</section>`;
}
function reportExpenseNarrative(e){
  const dominant=e.incidentalItems[0],variance=e.regularBudget-e.regularActual,cluster=e.clusters?.[0],repeat=e.repeats[0];
  let text=e.budgetComparisonAvailable?`Total personal expenses are ${reportMoney(e.total)}. Regular budget performance is ${variance>=0?`${reportMoney(variance)} below budget`:`${reportMoney(Math.abs(variance))} above budget`}.`:`Total personal expenses are ${reportMoney(e.total)}. ${budgetBoundaryNote()}`;
  if(e.budgetComparisonAvailable&&e.incidental>0)text+=` Incidental spending of ${reportMoney(e.incidental)} is shown separately${dominant?`, led by ${dominant.label} (${reportMoney(dominant.amount)})`:''}.`;
  if(cluster)text+=` Event-style note cluster detected: ${cluster.label} totals ${reportMoney(cluster.amount)} across ${cluster.count} transactions.`;
  else if(repeat)text+=` Repeated note pattern: ${repeat.label} appears ${repeat.count} times, totalling ${reportMoney(repeat.amount)}.`;
  if(e.unclear.length)text+=` ${e.unclear.length} item(s) have blank or unclear descriptions and may reduce analysis quality.`;
  return text;
}
function reportExpenseCompositionHtml(e){
  const total=e.budget.consumption,rows=e.budget.centreList.filter(c=>c.consumption!==0).map(c=>`<tr><td>${esc(c.label)}</td><td class="num">${reportMoney(c.consumption)}</td><td class="num">${total?`${(c.consumption/total*100).toFixed(1)}%`:'—'}</td></tr>`);
  if(rows.length)rows.push(`<tr class="total"><td>Total Consumption</td><td class="num">${reportMoney(total)}</td><td class="num">100.0%</td></tr>`);
  const clusterRows=(e.clusters||[]).map(c=>`<tr><td>${esc(c.label)}<small>${c.count} matching note${c.count>1?'s':''}</small></td><td class="num">${reportMoney(c.amount)}</td><td class="num">${e.total?`${(c.amount/e.total*100).toFixed(1)}%`:'—'}</td></tr>`);
  const clusters=clusterRows.length?`<h3>Detected Expense Drivers</h3>${reportTable(['Driver Cluster','Amount','Share of Expenses'],clusterRows,'report-quality-table')}`:'';
  const top=e.budget.centreList.filter(c=>c.consumption>0).sort((a,b)=>b.consumption-a.consumption)[0];
  const narrative=top?`${top.label} is the largest consumption cost centre at ${reportMoney(top.consumption)}. Category details are shown as drill-down rows under each cost centre.`:'No consumption spending was recorded for this period.';
  return `<h3>Cost Centre Composition</h3>${clusters}<div class="report-chart-card"><div class="report-chart-wrap"><canvas id="expenseCompositionChart"></canvas></div></div>${rows.length?reportTable(['Cost Centre','Consumption','Share'],rows,'report-quality-table'):'<p class="report-caption">No consumption expenses recorded.</p>'}<div class="report-insight"><strong>Cost Centre Insight</strong><p>${esc(narrative)}</p></div>`;
}
function reportCostCentreBreakdownHtml(data){
  const showPlan=data.comparison;
  const rows=data.centreList.map(c=>{const variance=c.plan-c.consumption,over=showPlan&&c.plan>0&&c.consumption>c.plan;return `<tr><td>${esc(c.label)}</td><td class="num">${reportMoney(c.consumption)}</td><td class="num">${reportMoney(c.cashOutflow)}</td>${showPlan?`<td class="num">${reportMoney(c.plan)}</td><td class="num ${over?'neg':'pos'}">${reportSigned(variance)}</td>`:''}</tr>`});
  const totalRow=`<tr class="total"><td>Total</td><td class="num">${reportMoney(data.consumption)}</td><td class="num">${reportMoney(data.cashOutflow)}</td>${showPlan?`<td class="num">${reportMoney(data.consumptionPlan)}</td><td class="num ${data.consumptionPlan-data.consumption>=0?'pos':'neg'}">${reportSigned(data.consumptionPlan-data.consumption)}</td>`:''}</tr>`;
  const tables=reportTable(showPlan?['Cost Centre','Consumption','Cash Outflow','Plan','Variance']:['Cost Centre','Consumption','Cash Outflow'],[...rows,totalRow],'report-quality-table');
  const drill=data.centreList.map(c=>{const cats=Object.values(c.categories).filter(x=>x.actual||x.cashOutflow||x.plan||x.cashPlan).sort((a,b)=>(b.cashOutflow||b.actual+b.plan)-(a.cashOutflow||a.actual+a.plan));const catRows=cats.map(x=>`<tr><td>${esc(x.label)}<small>${x.consumption?'Consumption':'Non-consumption cash outflow'}</small></td><td class="num">${reportMoney(x.cashOutflow||x.actual)}</td>${showPlan?`<td class="num">${reportMoney(x.plan||x.cashPlan||0)}</td>`:''}</tr>`);return `<h4>${esc(c.label)} category drill-down</h4>${catRows.length?reportTable(showPlan?['Category','Actual','Plan']:['Category','Actual'],catRows,'report-quality-table'):'<p class="report-caption">No category rows.</p>'}`}).join('');
  return `<h3>Cost Centre Breakdown</h3>${tables}${drill}`;
}
function reportSinkingPanelHtml(data){const s=data.sinking;if(!s.funds.length)return'';const rows=s.funds.map(f=>`<tr><td>${esc(f.label)}</td><td class="num">${reportMoney(f.closing)}</td><td class="num">${reportMoney(f.setaside)}</td><td class="num ${f.draw<0?'neg':''}">${f.draw?reportMoney(Math.abs(f.draw)):'—'}</td><td>${f.nextDraw?`${esc(monthLabel(f.nextDraw.month))} · ${reportMoney(f.nextDraw.amount)}`:'—'}</td></tr>`);rows.push(`<tr class="total"><td>Total</td><td class="num">${reportMoney(s.closingTotal)}</td><td class="num">${reportMoney(s.setasideTotal)}</td><td class="num ${s.drawTotal<0?'neg':''}">${s.drawTotal?reportMoney(Math.abs(s.drawTotal)):'—'}</td><td>Set-asides are allocations, not consumption</td></tr>`);return `<h3>Sinking Fund Panel</h3>${reportTable(['Fund','Balance','This Month Set-Aside','This Month Draw','Next Expected Draw'],rows,'report-quality-table')}<div class="report-note">A set-aside reduces available cash but is not consumption expense. Only draws are spending.</div>`}
function reportExpenseDrilldownHtml(item){
  const itemRows=item.items.map(x=>`<tr><td>${esc(x.label)}${x.count>1?`<small>${x.count} recorded entries</small>`:''}</td><td class="num">${reportMoney(x.amount)}</td><td class="num">${item.actual?`${(x.amount/item.actual*100).toFixed(1)}%`:'—'}</td></tr>`);
  itemRows.push(`<tr class="total"><td>Total ${esc(item.label)}</td><td class="num">${reportMoney(item.actual)}</td><td class="num">100.0%</td></tr>`);
  const status=item.actual>item.budget?`Over budget by ${reportMoney(item.actual-item.budget)}`:`Below budget by ${reportMoney(item.budget-item.actual)}`;
  const title=item.mode==='installment'?'Installment Analysis':item.mode==='rizka'?'Rizka Analysis':`${item.label} — Over-Budget Analysis`;
  let extra='';
  if(item.mode==='installment')extra=`<div class="report-highlight-card"><strong>Credit Card Expense Subtotal</strong><span>${reportMoney(item.ccTotal)}</span><small>${item.ccItems.length?item.ccItems.map(x=>esc(x.label)).join(' + '):'No credit-card note identified for this month.'}</small></div>`;
  if(item.mode==='rizka'&&item.relatedIncidentalTotal>0)extra=`<div class="report-note">Additional Rizka-related incidental spending recorded separately: <strong>${reportMoney(item.relatedIncidentalTotal)}</strong> (${item.relatedIncidental.map(x=>esc(x.label)).join(', ')}). This amount remains excluded from regular Rizka budget performance.</div>`;
  return `<div class="report-drilldown"><div class="report-drilldown-head"><h4>${esc(title)}</h4><span class="${item.actual>item.budget?'neg':'pos'}">${esc(status)}</span></div>${reportTable(['Detail / Note','Amount','Share'],itemRows)}${extra}</div>`;
}
function reportExpenseHtml(d){
  const e=d.expense,b=e.budget;
  const cashOver=b.cashOutflow>b.thp;
  const cashWithdrawActual=b.byCategory.cash_withdrawal?.cashOutflow||0, cashWithdrawPlan=planAmount(d.month,'expenses','cash_withdrawal');
  const ccActual=b.byCategory.credit_card?.cashOutflow||0, ccPlan=planAmount(d.month,'expenses','credit_card');
  const major=e.major.map(x=>`<li><strong>${esc(x.category)}</strong> — ${esc(x.note)}: ${reportMoney(x.amount)}</li>`).join('');
  const boundary=!e.budgetComparisonAvailable?`<div class="report-note">${esc(budgetBoundaryNote())}</div>`:'';
  const envelopeKpis=e.budgetComparisonAvailable?`${reportKpi('Cash / E-wallet',reportMoney(cashWithdrawActual),`Envelope ${reportMoney(cashWithdrawPlan)} ${cashWithdrawPlan&&cashWithdrawActual>cashWithdrawPlan?'· OVER':''}`,cashWithdrawPlan&&cashWithdrawActual>cashWithdrawPlan?'neg':'')}${reportKpi('Credit Card Settlement',reportMoney(ccActual),`Envelope ${reportMoney(ccPlan)} ${ccPlan&&ccActual>ccPlan?'· OVER':''}`,ccPlan&&ccActual>ccPlan?'neg':'')}`:'';
  return `<section class="report-section"><h2>Expense Analysis</h2>${boundary}<div class="report-mini-grid">${reportKpi('Consumption',reportMoney(b.consumption),b.comparison?`Plan ${reportMoney(b.consumptionPlan)} · ${reportPlanDeltaText(b.consumption,b.consumptionPlan)}`:'Actual consumption','neg')}${reportKpi('Total cash outflow',reportMoney(b.cashOutflow),`THP ${reportMoney(b.thp)} ${cashOver?'· OVER':'· OK'}`,cashOver?'neg':'')}${reportKpi('Sinking set-aside',reportMoney(b.sinking.setasideTotal),'Envelope allocation, not consumption','blue')}${reportKpi('Surplus after investing',reportMoney(b.postInvestmentSurplusActual),b.comparison?`Actual basis · Plan ${reportMoney(b.postInvestmentSurplusPlan)}`:'Actual basis; negative is shown, not suppressed',b.postInvestmentSurplusActual>=0?'pos':'neg')}${envelopeKpis}</div>${reportExpenseCompositionHtml(e)}${reportCostCentreBreakdownHtml(b)}${reportSinkingPanelHtml(b)}<div class="report-insight"><strong>Note-Based Spending Insight</strong><p>${esc(reportExpenseNarrative(e))}</p>${major?`<ul>${major}</ul>`:''}</div></section>`;
}
function reportCardPaymentsHtml(d){
  if(!d.card.available&&!d.card.paid)return '';
  return `<h3>Paid to credit cards</h3>${reportTable(['Outside spending','Amount'],[`<tr class="total"><td>Paid to credit cards</td><td class="num">${reportMoney(d.card.paid)}</td></tr>`,`<tr><td>of which for bills from before the start</td><td class="num">${reportMoney(d.card.paidOld)}</td></tr>`],'report-quality-table')}<p class="report-caption">Payments are transfers. Each purchase already counts as spending on its own date${d.basis.type==='interim'?'. Recorded so far this month':''}.</p>`;
}
function reportCashHtml(d){
  const rows=d.cash.map(r=>`<tr><td>${esc(r.label)}<small>${esc(r.status)}</small></td><td class="num">${reportMoney(r.opening)}</td><td class="num pos">${reportMoney(r.income+r.settlementIn+r.reimbursementIn+r.transferIn+r.reallocationIn)}</td><td class="num neg">${reportMoney(r.expense+r.investment+r.receivableOut+r.transferOut+r.reallocationOut)}</td><td class="num">${reportMoney(r.ending)}</td><td>${esc(r.status)}</td></tr>`);
  const totalOpen=d.cash.reduce((s,r)=>s+r.opening,0),totalEnd=d.cash.reduce((s,r)=>s+r.ending,0);
  rows.push(`<tr class="total"><td>Total Liquid Cash</td><td class="num">${reportMoney(totalOpen)}</td><td class="num">—</td><td class="num">—</td><td class="num">${reportMoney(totalEnd)}</td><td>Internal transfers eliminated</td></tr>`);
  return `<section class="report-section"><h2>Cash Movement & Reconciliation</h2><p class="report-caption">Account-level movements include internal transfers and reallocation cash legs; consolidated interpretation excludes both as income, expense or portfolio growth.</p>${reportTable(['Account','Opening','Inflows','Outflows','Ending','Status'],rows)}${reportCardPaymentsHtml(d)}<div class="report-note">Receivable settlements, split-bill reimbursements and reallocations can move cash but are asset-form movements, not income.</div></section>`;
}
function reportInvestmentHtml(d){
  const rows=d.investment.rows.map(r=>`<tr><td>${esc(r.label)}<small>${esc(r.basisLabel)}</small></td><td class="num">${reportMoney(r.opening)}</td><td class="num">${reportMoney(r.contribution)}</td><td class="num ${r.reallocation>=0?'pos':'neg'}">${r.reallocation?reportSigned(r.reallocation):'—'}</td><td class="num">${reportMoney(r.cashIncome)}</td><td class="num ${r.valuation>=0?'pos':'neg'}">${reportSigned(r.valuation)}</td><td class="num">${reportMoney(r.ending)}</td></tr>`);
  return `<section class="report-section"><h2>Investment contribution & Return</h2><div class="report-mini-grid report-investment-kpis">${reportKpi('Investment contribution',reportMoney(d.investment.contribution),'New-savings contribution only','blue')}${reportKpi(d.basis.type==='interim'?'Updated Forecast Cash Investment Income':'Cash Investment Income',reportMoney(d.bridgeReturn.cashIncome),d.basis.type==='interim'?'Forecast-basis coupon / interest':'Recorded coupon / interest',d.bridgeReturn.cashIncome>=0?'pos':'')}${reportKpi(d.basis.type==='interim'?'Updated Forecast Valuation Gain / Loss':'Valuation Gain / Loss',reportMoney(d.bridgeReturn.valuation),d.basis.type==='interim'?'Reallocation excluded from return':'Reallocation excluded from valuation return',d.bridgeReturn.valuation>=0?'pos':'neg')}${reportKpi(d.basis.returnLabel,reportMoney(d.bridgeReturn.totalReturn),'Contribution and reallocation excluded',d.bridgeReturn.totalReturn>=0?'pos':'neg')}</div>${reportTable(['Instrument','Opening','Contribution','Reallocation','Cash Income','Valuation Gain/Loss','Ending'],rows)}${d.basis.type==='interim'?'<div class="report-note">Interim KPI values and portfolio reconciliation use the Updated Forecast basis. Instrument detail reflects recorded or available instrument values and may remain indicative until month-end confirmation.</div>':''}<div class="report-note">Reallocation is an asset-form movement and is excluded from investment contribution and return. BSI Gold uses the recorded buyback-value basis.</div></section>`;
}
function reportGrowthHtml(d){
  const bridgeIncome=d.nonInvestmentIncome,rows=[
    ['Opening Portfolio Value',d.opening,''],
    [d.basis.type==='interim'?'Forecast Genuine Income (excluding investment return)':'Genuine Income (excluding investment return)',bridgeIncome,'pos'],
    [d.basis.returnLabel,d.bridgeReturn.totalReturn,d.bridgeReturn.totalReturn>=0?'pos':'neg'],
    [d.basis.type==='interim'?'Updated Forecast Personal Expenses':'Personal Expenses',-d.expenseBridge,'neg'],
    ...(d.basis.type!=='interim'&&(d.card.bought||d.card.paid)?[['Bought on credit cards',d.card.bought,d.card.bought>=0?'pos':'neg'],['Paid to credit cards',-d.card.paid,'neg']]:[]),
    [d.basis.portfolioLabel,d.ending,'total'],
    ['Unexplained Variance',d.variance,Math.abs(d.variance)<=1?'pos':'neg']
  ].map(([label,value,cls])=>`<tr class="${cls==='total'?'total':''}"><td>${esc(label)}</td><td class="num ${cls==='pos'?'pos':cls==='neg'?'neg':''}">${label==='Opening Portfolio Value'||label===d.basis.portfolioLabel?reportMoney(value):reportSigned(value)}</td></tr>`);
  return `<section class="report-section"><h2>Portfolio Growth Reconciliation</h2>${reportTable(['Movement','Amount'],rows,'report-bridge')}${d.basis.type!=='interim'&&(d.card.bought||d.card.paid)?'<p class="report-caption">Card purchases are spending on the day they are made, but only a payment lowers your cash. The two credit card lines correct for that.</p>':''}<div class="report-status-line ${d.reconcileStatus==='Variance Detected'?'bad':'warn'}"><strong>${esc(d.reconcileStatus)}</strong><span>${d.basis.type==='final'?'Final report variance must be reviewed if non-zero.':'Values remain subject to reporting-basis confirmation.'}</span></div><p class="report-caption">Internal cash transfers, portfolio reallocations, investment contributions funded from cash, reimbursements and receivable repayments are excluded from growth because they only change asset form.${d.basis.type==='interim'?' Updated Forecast Personal Expenses include the regular spending forecast basis plus actual incidental expenses recorded to date.':''}</p></section>`;
}
function reportReceivablesHtml(d){
  const r=d.receivables,rows=r.rows.map(x=>`<tr><td>${esc(x.label)}<small>${esc(x.type)}</small></td><td class="num">${reportMoney(x.opening)}</td><td class="num">${reportMoney(x.newAmount)}</td><td class="num">${reportMoney(x.received)}</td><td class="num">${reportMoney(x.closing)}</td><td>${esc(x.status)}</td></tr>`);
  rows.push(`<tr class="total"><td>Total Receivables</td><td class="num">${reportMoney(r.opening)}</td><td class="num">${reportMoney(r.newAmount)}</td><td class="num">${reportMoney(r.received)}</td><td class="num">${reportMoney(r.closing)}</td><td>${r.openCount} open item(s)</td></tr>`);
  return `<section class="report-section"><h2>Receivables & Split-Bill Reimbursements</h2>${reportTable(['Item','Opening','New','Received','Closing','Status'],rows)}<p class="report-caption">Receivables remain portfolio assets while outstanding. Settlements and reimbursements are not income; your share of a split bill is reflected in expenses.</p></section>`;
}
function reportReadinessHtml(d){
  const required=snapshotReadinessItems(d.month),confirmation=snapshotConfirmationItems(d.month),items=[...required,...confirmation];
  const rows=items.map(x=>`<div class="report-check ${x.ok?'done':'pending'}"><span class="check ${x.ok?'done':''}">${x.ok?uiIcon('check'):''}</span><span>${esc(x.label)}</span><strong>${x.ok?'Complete':'Pending'}</strong></div>`).join('');
  const variance=d.cash.filter(r=>r.status==='Unaccounted').map(r=>`<div class="alert">${esc(r.label)}: ${unaccountedText(r.variance)}${shortfallCounts(r.id,d.month,r.variance)?', counted as spending':''}.</div>`).join('');
  return `<section class="report-section"><h2>Month-End Readiness / Status Information</h2><div class="report-status-card ${d.basis.badge}"><strong>${esc(d.basis.title)}</strong><p>${esc(d.basis.explanation)}</p></div><div class="report-checklist">${rows}</div>${variance||''}<p class="report-caption">This report is read-only. Complete data-entry and closing activities through the existing PortOS workflows outside this report.</p></section>`;
}
function renderMonthlyReport(){
  const cfg=S.report,d=monthlyReportData(cfg.month),focused=cfg.type==='focused',section=id=>cfg.sections.includes(id);
  const blocks=[section('summary')?reportSummaryHtml(d):'',section('income')?reportIncomeHtml(d):'',section('expense')?reportExpenseHtml(d):'',section('cash')?reportCashHtml(d):'',section('investment')?reportInvestmentHtml(d):'',section('growth')?reportGrowthHtml(d):'',section('receivables')?reportReceivablesHtml(d):'',section('readiness')?reportReadinessHtml(d):''].join('');
  $('page').innerHTML=`<div class="monthly-report"><div class="report-toolbar no-print"><button class="small-btn" id="backToMonthly">${uiIcon('chevronLeft')} Back to Monthly</button><button class="small-btn primary" id="printReport">Print / Save as PDF</button></div><header class="report-header"><div><div class="report-brand">Port<span>OS</span> · Monthly Financial & Portfolio Report</div><h1>${esc(focused?cfg.title:d.basis.title)}</h1><div class="report-meta"><span>Reporting period: <strong>${esc(monthLabel(cfg.month))}</strong></span><span>Basis: <strong>${esc(d.basis.title)}</strong></span><span>Generated: <strong>${esc(reportGeneratedDate())}</strong></span></div></div><span class="badge ${d.basis.badge}">${esc(focused?'Focused Report':d.basis.type==='final'?'Final':'Read-only')}</span></header><div class="report-banner ${d.basis.badge}"><strong>${esc(d.basis.title)}</strong><span>${esc(d.basis.explanation)}</span></div>${focused?'<div class="report-focus-disclaimer">Focused report: presents selected analysis only and is not a complete monthly financial report.</div>':''}${blocks}<footer class="report-footer">PortOS · Private Monthly Financial Report · Report-basis values shown as labelled above</footer></div>`;
  $('backToMonthly').onclick=closeMonthlyReport;$('printReport').onclick=printMonthlyReport;drawReportCharts(d);
}
function refreshReportPrintCharts(){return new Promise(resolve=>{requestAnimationFrame(()=>{qa('.report-chart-wrap canvas').forEach(canvas=>{try{let img=canvas.parentElement.querySelector('.report-print-chart');if(!img){img=document.createElement('img');img.className='report-print-chart';canvas.parentElement.appendChild(img)}img.alt='Report chart';img.src=canvas.toDataURL('image/png')}catch{}});resolve()})})}
async function printMonthlyReport(){await refreshReportPrintCharts();setTimeout(()=>window.print(),60)}
function drawReportCharts(d){
  if(!window.Chart)return;
  const canvas=$('incomeQualityChart');
  if(canvas){
    const qd=reportIncomeQualityData(d),labels=[],values=[];
    [['Recurring Income',qd.recurring.amount],['Non-Recurring Income',qd.nonRecurring.amount],['Unclassified Income',qd.unclassified.amount]].forEach(x=>{if(x[1]>0){labels.push(x[0]);values.push(x[1])}});
    if(values.length)S.charts.incomeQuality=new Chart(canvas,{type:'doughnut',data:{labels,datasets:[{data:values,backgroundColor:[cssToken('--accent'),cssToken('--ink-3'),cssToken('--accent-soft')]}]},options:{responsive:true,maintainAspectRatio:false,animation:false,cutout:'58%',plugins:{legend:{position:'bottom',labels:{boxWidth:12,usePointStyle:true}},tooltip:{callbacks:{label:c=>S.masked?`${c.label}: Rp ••••••`:`${c.label}: ${reportMoney(c.raw)} (${(c.raw/qd.total*100).toFixed(1)}%)`}}}}});
  }
  const expenseCanvas=$('expenseCompositionChart');
  if(expenseCanvas){
    const total=d.expense.budget.consumption,source=d.expense.budget.centreList.filter(c=>c.consumption>0),labels=source.map(c=>c.label),values=source.map(c=>c.consumption);
    if(total>0)S.charts.expenseComposition=new Chart(expenseCanvas,{type:'doughnut',data:{labels,datasets:[{data:values,backgroundColor:[cssToken('--accent'),cssToken('--ink-3'),cssToken('--accent-soft'),'color-mix(in srgb, var(--accent) 60%, var(--surface))','color-mix(in srgb, var(--ink-3) 60%, transparent)','color-mix(in srgb, var(--accent) 35%, var(--surface))','color-mix(in srgb, var(--ink-3) 35%, transparent)','color-mix(in srgb, var(--accent) 20%, var(--surface))']}]},options:{responsive:true,maintainAspectRatio:false,animation:false,cutout:'58%',plugins:{legend:{position:'bottom',labels:{boxWidth:12,usePointStyle:true}},tooltip:{callbacks:{label:c=>S.masked?`${c.label}: Rp ••••••`:`${c.label}: ${reportMoney(c.raw)} (${(c.raw/total*100).toFixed(1)}%)`}}}}});
  }
  refreshReportPrintCharts();
}


function addMonths(month,offset){const [y,m]=month.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+offset,1));return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`}
function spendKindData(month){const prior=[1,2,3].map(i=>addMonths(month,-i)).filter(m=>allMonths().includes(m));const bucket=m=>{const o={};expenseRows(m).forEach(t=>{const k=spendKindFor(t)||'unclassified',a=personalExpense(t);o[k]=(o[k]||0)+a});return o};const now=bucket(month),hist=prior.map(bucket);const ids=[...new Set([...SPEND_KINDS.map(x=>x[0]),...Object.keys(now)])];const rows=ids.map(id=>{const actual=now[id]||0,avg=hist.length?hist.reduce((v,h)=>v+(h[id]||0),0)/hist.length:0;return{id,label:spendKindLabel(id),actual,avg,delta:actual-avg,pct:avg>0?(actual-avg)/avg:null}}).filter(r=>r.actual>0||r.avg>0).sort((a,b)=>b.actual-a.actual);return{rows,total:rows.reduce((v,r)=>v+r.actual,0),priorCount:hist.length,partial:isCurrentMonth(month)}}
function spendKindPanelHtml(month){const d=spendKindData(month);return `<div class="card spend-kind-card"><div class="card-head"><div><h3>Spending by kind</h3><p>What was purchased · compared with recent months</p></div></div><div class="spend-kind-scroll"><table class="spend-kind-table"><thead><tr><th>Kind</th><th>This month</th><th>${d.priorCount===3?'3-mo average':d.priorCount+'-mo average'}</th><th>Delta</th></tr></thead><tbody>${d.rows.map(r=>`<tr><td>${esc(r.label)}</td><td>${compact(r.actual)}</td><td>${compact(Math.round(r.avg))}</td><td class="${r.delta>0?'neg':r.delta<0?'pos':''}">${r.delta>0?'+':''}${compact(Math.round(r.delta))}</td></tr>`).join('')}</tbody></table></div>${d.partial?'<p class="spend-kind-note">Current month is still in progress; comparison is not like-for-like.</p>':''}</div>`}
function sinkingSummaryLineHtml(month){const s=sinkingFundData(month);if(!s.funds.length)return '';const next=s.funds.map(f=>f.nextDraw?{...f.nextDraw,label:f.label}:null).filter(Boolean).sort((a,b)=>String(a.month).localeCompare(String(b.month)))[0];return `<div class="sinking-summary-line"><strong>Sinking funds</strong><span>${compact(s.closingTotal)} reserved</span><span>·</span><span>${next?`next draw: ${esc(next.label)}, ${monthLabel(next.month)}, ${compact(next.amount)}`:'no draw scheduled'}</span></div>`}

const monthlyDetailsState={month:null,open:new Map()};
function mfcSection(id,title,html,opened=false){
  const state=monthlyDetailsState.open.get(id);
  return `<details id="${id}" data-mfc-section class="adaptive-details mfc-details"${(state??opened)?' open':''}><summary>${title}</summary><div class="mfc-detail-body">${html}</div></details>`;
}
function mfcMoney(value){return Number.isFinite(value)?compact(value):'Unavailable'}
function mfcPercent(value){return !Number.isFinite(value)?'Unavailable':S.masked?'••••':`${value.toFixed(1)}%`}
// overTone: the fill class to use past 100%. Overshooting is bad for a spending
// envelope ('bad') and good for a contribution target ('pos'), so the caller says which.
function mfcProgress(percent,label,overTone=''){
  if(S.masked||!Number.isFinite(percent))return '';
  const v=Math.min(100,Math.max(0,percent));
  const tone=percent>100&&overTone?` ${overTone}`:'';
  return `<div class="bar-track mfc-progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v.toFixed(1)}"><div class="bar-fill${tone}" style="width:${v.toFixed(1)}%"></div></div>`;
}
// A value with its percentage beside it, over a bar. The shared shape of every command-centre card.
function mfcMeter(value,percent,label,overTone='',caption=''){
  // The tone is itself a disclosure, so it is dropped when masked: the allowance
  // caption already hides whether the month is over or under.
  const tone=!S.masked&&percent>100&&overTone?` ${overTone}`:'';
  return `<div class="mfc-budget-summary"><div>${caption?`<p class="mfc-basis">${caption}</p>`:''}<div class="mfc-value">${value}</div></div>${Number.isFinite(percent)?`<strong class="mfc-budget-percent${tone}">${mfcPercent(percent)}</strong>`:''}</div>${mfcProgress(percent,label,overTone)}`;
}
function compositionBarsHtml(exp){
  const source=(exp.costCentreList&&exp.costCentreList.length)
    ?exp.costCentreList.map(x=>({label:x.label,amount:x.amount,share:x.share}))
    :exp.list.map(x=>({label:displayCat(x.category),amount:x.amount,share:x.share}));
  if(!source.length)return '<div class="card composition-card"><p>No spending recorded for this month.</p></div>';
  const rows=source.slice().sort((a,b)=>b.amount-a.amount);
  const peak=rows.reduce((m,x)=>Math.max(m,x.amount),0);
  const bar=x=>{
    const head=`<div class="composition-bar-head"><span>${esc(x.label)}</span><strong>${compact(x.amount)}</strong></div>`;
    if(S.masked)return `<div class="composition-bar-row composition-bar-masked">${head}<span class="composition-bar-share">••••</span></div>`;
    const width=peak>0?Math.max(0,x.amount/peak*100):0;
    return `<div class="composition-bar-row">${head}<div class="bar-track composition-bar-track" role="img" aria-label="${esc(x.label)}: ${x.share.toFixed(1)} percent of recorded spending"><div class="bar-fill" style="width:${width.toFixed(1)}%"></div></div><span class="composition-bar-share">${x.share.toFixed(1)}%</span></div>`;
  };
  return `<div class="card composition-card"><p class="mfc-basis">Share of recorded spending · bar length is relative to the largest cost centre</p><div class="composition-bars">${rows.map(bar).join('')}</div></div>`;
}
function mfcTile(label,value){return `<div class="mfc-allowance-tile"><span>${label}</span><strong>${mfcMoney(value)}</strong></div>`}
function mfcLine(label,value){return `<div class="mfc-line"><span>${label}</span><strong>${value}</strong></div>`}
function mfcLink(target,text){return `<button type="button" class="small-btn mfc-link" data-mfc-target="${target}">${text}</button>`}
function mfcCard(id,title,subtitle,body){
  return `<article class="card mfc-card" data-mfc-card="${id}"><h3>${title}</h3><p class="mfc-basis">${subtitle}</p>${body}</article>`;
}
function mfcOverview(month,status,f,budget,rate){
  // One lead card. Cash outflow, investment progress and forecast net were removed in
  // 13.0.8.1: every figure they carried is already in Detailed monthly figures, and the
  // percentages they added moved into the Budget framework subs.
  const future=status==='future',past=status==='past';
  let allowanceBody='';
  if(month<'2026-12')allowanceBody='<p>Available from December 2026</p>';
  else if(!rate.available||!rate.rows.length)allowanceBody='<p>No controllable spending plan</p>';
  else{
    if(future) allowanceBody=mfcLine('Planned controllable budget',mfcMoney(rate.budget));
    else{
      const budgetCaption=S.masked||rate.remain>=0?'Remaining budget':'Amount over budget';
      const spendingPct=Number.isFinite(rate.budget)&&rate.budget>0&&Number.isFinite(rate.spent)?rate.spent/rate.budget*100:null;
      allowanceBody=mfcMeter(mfcMoney(Math.abs(rate.remain)),spendingPct,'Controllable budget used','bad',budgetCaption);
    }
    if(status==='current')allowanceBody+=`<div class="mfc-allowance-tiles">${mfcTile(`Daily allowance · ${rate.days} ${rate.days===1?'day':'days'} left`,rate.daily)}</div>`;
    allowanceBody+=mfcLink('mfc-spending','View spending-rate breakdown');
  }
  const allowance=mfcCard('allowance','Controllable spending allowance',future?'Future month plan':past?'Historical spending':'Current-month spending rate',allowanceBody);
  return `<section id="mfc-centre" aria-labelledby="mfc-heading"><h2 class="section-title" id="mfc-heading">Financial command centre</h2><div class="mfc-grid mfc-grid-lead">${allowance}</div></section>`;
}
function mfcCapture(page,month){
  if(monthlyDetailsState.month!==month){monthlyDetailsState.month=month;monthlyDetailsState.open.clear();return null}
  if(!page.querySelector('#mfc-centre'))return null;
  for(const d of page.querySelectorAll('details[data-mfc-section]'))monthlyDetailsState.open.set(d.id,d.open);
  for(const d of page.querySelectorAll('#mfc-expense details'))if(d.dataset.mfcNested)monthlyDetailsState.open.set(d.dataset.mfcNested,d.open);
  return window.scrollY;
}
function mfcBindMonthly(page,exp,scrollY){
  for(const d of page.querySelectorAll('details[data-mfc-section]'))d.addEventListener('toggle',()=>{
    if(!d.isConnected)return;
    monthlyDetailsState.open.set(d.id,d.open);
  });
  const expense=$('mfc-expense');
  if(expense)Array.from(expense.querySelectorAll('details')).forEach((d,i)=>{
    const id=`expense-${i}`;d.dataset.mfcNested=id;
    if(monthlyDetailsState.open.has(id))d.open=monthlyDetailsState.open.get(id);
  });
  for(const b of page.querySelectorAll('[data-mfc-target]'))b.onclick=()=>{
    const destination=$(b.dataset.mfcTarget);
    if(!destination)return;
    destination.open=true;
    destination.querySelector(':scope > summary')?.focus({preventScroll:true});
    destination.scrollIntoView({block:'start',behavior:'instant'});
  };
  if(scrollY!==null&&window.scrollY!==scrollY)window.scrollTo({left:0,top:scrollY,behavior:'instant'});
}
// Used on Monthly and on Cash accounts.
function cashReconciliationHtml(month){
  const liquid=monthlyLiquidBalances(month),unaccounted=unaccountedFor(month);
  return `<div class="grid grid-2 mobile-kpi-grid">${Object.entries(liquid).map(([id,v])=>`<div class="card balance-card"><div class="card-head"><div><h3>${esc(displayAcc(id))}</h3><p>${v.confirmed?'Confirmed for selected month':`Calculated from ${monthLabel(v.anchor)}`}</p>${id in unaccounted?`<p>${unaccountedText(unaccounted[id])}${shortfallCounts(id,month,unaccounted[id])?', counted as spending':''}</p>`:''}</div></div><div class="metric-value">${compact(v.amount)}</div><div class="inline-actions"><button class="small-btn primary" data-balance="${esc(id)}">Update balance</button></div></div>`).join('')}</div>`;
}
function tidyBudgetLabels(){
  qa('.budget-framework-card .metric-label').forEach(el=>{const labels={'Total Cash Outflow':'Total cash outflow','Sinking Set-Aside':'Sinking set-aside','Post-Investment Surplus':'Surplus after investing'};el.textContent=labels[el.textContent]||el.textContent});
  qa('.budget-framework-card .metric-sub strong').forEach(el=>{if(el.textContent==='OK')el.textContent='within plan';else if(el.textContent==='OVER')el.textContent='over plan'});
}
// The analysis of a month: on Monthly, and on Spending analysis on a narrow screen.
function analysisSectionsHtml(month,exp,rate){
  const tx=transactions(month),sinking=sinkingSummaryLineHtml(month);
  return `${month>='2026-12'?mfcSection('mfc-spending','Daily and weekly spending rate',spendingRateHtml(exp,rate)):''}
  ${mfcSection('mfc-composition','Cost centre composition',compositionBarsHtml(exp))}
  ${mfcSection('mfc-kind','Spending classification',spendKindPanelHtml(month))}
  ${mfcSection('mfc-expense','Expense breakdown',`<div class="card expense-breakdown-card">${expenseBreakdownHtml(exp)}</div>`)}
  ${mfcSection('mfc-income','Income breakdown',`<div class="card">${breakdown(tx.filter(t=>key(t.transaction_type)==='income'),'category_id')}</div>`)}
  ${mfcSection('mfc-investment','Investments, transfers and reallocation',`<div class="card">${investmentTransferHtml(tx)}</div>`)}
  ${sinking?mfcSection('mfc-sinking','Sinking funds',sinking):''}`;
}
function renderMonthly(){
  const page=$('page'),month=S.month,f=monthlyForecast(month),exp=expenseComposition(month),budget=budgetFrameworkData(month),status=selectedMonthStatus(month),futureReport=reportMonthIsFuture(month);
  const scrollY=mfcCapture(page,month),rate=spendingRateData(exp,month);
  const figures=`<h3>Actual and forecast</h3><div class="grid grid-4 mobile-kpi-grid">${metric('Income',compact(f.actualIncome),`Forecast: ${compact(f.income)}`,f.actualIncome>=0?'pos':'')}${metric('Expenses',compact(f.actualExpense),`Forecast: ${compact(f.expense)}`)}${metric('Invested',compact(f.actualInvest),`Forecast: ${compact(f.invest)}`,'blue')}${metric('Net cash flow',compact(f.actualNet),`Forecast: ${compact(f.net)}`,f.actualNet>=0?'pos':'neg')}</div><h3>Budget framework</h3><div class="budget-framework-card">${budgetKpiHtml(budget)}</div>`;
  const reconciliation=cashReconciliationHtml(month);
  const overview=mfcOverview(month,status,f,budget,rate);
  page.innerHTML=`<div class="page-header page-context"><div><p>${isCurrentMonth(month)?'In progress · actual activity plus remaining plan':'Monthly reporting view'}</p>${futureReport?'<p class="report-unavailable-note">Monthly reports are available only for the current month and completed months.</p>':''}</div><button class="small-btn primary" id="generateReport" ${futureReport?'disabled aria-disabled="true"':''}>Monthly report</button></div>
  ${overview}
  <section id="mfc-figures" aria-labelledby="mfc-figures-heading"><h2 class="section-title" id="mfc-figures-heading">Detailed monthly figures</h2>${figures}</section>
  <section id="mfc-cash" aria-labelledby="mfc-cash-heading"><h2 class="section-title" id="mfc-cash-heading">Cash reconciliation</h2>${reconciliation}</section>
  <section id="mfc-transactions" aria-labelledby="mfc-transactions-heading"><h2 class="section-title operational-title" id="mfc-transactions-heading">Recent transactions <span>Review · edit · delete</span></h2>${recentTransactionsHtml()}</section>
  <section class="mfc-analysis" aria-labelledby="mfc-analysis-heading"><h2 class="section-title" id="mfc-analysis-heading">Detailed financial analysis</h2>
  ${analysisSectionsHtml(month,exp,rate)}</section>`;
  tidyBudgetLabels();
  bindMonthNav();$('generateReport').onclick=openReportSetup;qa('[data-balance]').forEach(b=>b.onclick=()=>openBalance(b.dataset.balance));bindRecent();mfcBindMonthly(page,exp,scrollY);
}
function expenseComposition(month){const items={},centres={};transactions(month).forEach(t=>{const amt=personalExpense(t);if(amt!==0){const id=key(t.category_id),cat=maps().categories[id]||{},cc=key(cat.cost_centre)||'unassigned';if(bool(cat.include_in_spending_composition)){items[id]=(items[id]||0)+amt;centres[cc]=(centres[cc]||0)+amt}}});const total=Object.values(items).reduce((a,b)=>a+b,0);let list=Object.entries(items).map(([category,amount])=>({category,amount,share:total?amount/total*100:0})).sort((a,b)=>b.amount-a.amount);let costCentreList=Object.entries(centres).map(([centre,amount])=>({centre,label:costCentreLabel(centre),amount,share:total?amount/total*100:0})).sort((a,b)=>{const ia=COST_CENTRE_ORDER.findIndex(x=>x[0]===a.centre),ib=COST_CENTRE_ORDER.findIndex(x=>x[0]===b.centre);return (ia<0?999:ia)-(ib<0?999:ib)});return{items,total,list,costCentreItems:centres,costCentreList}}
function expenseControlHtml(exp){const data=budgetFrameworkData(S.month);const note=!data.comparison?`<div class="report-note">${esc(budgetBoundaryNote())}</div>`:'',cashOver=data.cashOutflow>data.thp;return `<div class="grid grid-2"><div class="card"><div class="card-head"><div><h3>Total cash outflow</h3><p>Consumption + non-consumption cash out, excluding sinking set-aside</p></div>${data.comparison?flagBadge(cashOver):'<span class="basis calculated">Actual</span>'}</div><div class="row"><div class="row-label">Consumption</div><div class="row-val neg">${compact(data.consumption)}${data.comparison?`<div class="row-sub">Plan ${compact(data.consumptionPlan)} · ${planDeltaText(data.consumption,data.consumptionPlan)}</div>`:''}</div></div><div class="row"><div class="row-label">Total cash outflow</div><div class="row-val ${cashOver?'neg':''}">${compact(data.cashOutflow)}</div></div><div class="row"><div class="row-label">THP threshold</div><div class="row-val">${compact(data.thp)}</div></div><div class="row"><div class="row-label">Post-investment surplus</div><div class="row-val ${data.postInvestmentSurplusActual>=0?'pos':'neg'}">${compact(data.postInvestmentSurplusActual)}${data.comparison?`<div class="row-sub">Plan ${compact(data.postInvestmentSurplusPlan)}</div>`:''}</div></div>${note}<div class="row-sub" style="margin-top:7px">Consumption excludes gold instalment and reimbursable work travel. Total cash outflow includes gold but excludes sinking set-aside.</div></div>${envelopeWatchHtml(data)}</div>`}
function spendingRateData(exp,month){
  const available=budgetComparisonAvailable(month);
  if(!available)return {available:false,rows:[]};
  const controlled=planRows(month,'expenses').filter(r=>bool(maps().categories[key(r.category_id)]?.include_in_spending_rate));
  const rows=controlled.map(r=>{const id=key(r.category_id),plan=n(r.planned_amount),actual=exp.items[id]||0;return {id,rawId:r.category_id,plan,actual,left:plan-actual,used:plan?actual/plan*100:0}});
  const budget=rows.reduce((s,r)=>s+r.plan,0),spent=rows.reduce((s,r)=>s+r.actual,0),remain=budget-spent;
  const now=new Date(),end=new Date(now.getFullYear(),now.getMonth()+1,0),days=Math.max(1,end.getDate()-now.getDate()+1),status=selectedMonthStatus(month);
  const daily=remain/days,weekly=daily*7;
  return {available,rows,budget,spent,remain,days,daily,weekly,current:status==='current',future:status==='future'};
}
function spendingRateHtml(exp,rate=spendingRateData(exp,S.month)){if(!rate.available)return `<div class="card"><div class="card-head"><div><h3>Actual Spending Rate</h3><p>${esc(budgetBoundaryNote())}</p></div></div><div class="grid grid-2"><div class="mini-stat"><div class="label">Recorded consumption</div><div class="value">${compact(exp.total)}</div></div><div class="mini-stat"><div class="label">Plan comparison</div><div class="value">Suppressed</div></div></div></div>`;const {rows,budget,spent,remain,days,daily,weekly,current,future}=rate;const detail=rows.map(({rawId,actual,left,used})=>{return `<div class="controlled-item"><div class="controlled-top"><span>${esc(displayCat(rawId))}</span><span class="${left>=0?'pos':'neg'}">${compact(left)}</span></div><div class="bar-track"><div class="bar-fill ${left<0?'bad':used>85?'warn':'ok'}" style="width:${Math.min(100,used)}%"></div></div><div class="controlled-meta"><span>Spent ${compact(actual)}</span><span>${S.masked?'••••':used.toFixed(1)+'%'}</span></div>${current?`<div class="controlled-meta"><span class="${left>=0?'':'neg'}">${compact(left/days)}/day</span><span class="${left>=0?'':'neg'}">${compact(left/days*7)}/week</span></div>`:''}</div>`}).join('');return `<div class="card"><div class="card-head"><div><h3>${current?'Live Allowance':future?'Planned Spending':'Controllable Spending'}</h3><p>${current?`${days} days remaining`:future?'Future month plan':'Closed / historical view'}</p></div></div><div class="grid grid-2"><div class="mini-stat"><div class="label">${current?'Daily allowance':future?'Planned budget':'Spent'}</div><div class="value ${remain<0?'neg':''}">${current?`${compact(daily)} / day`:future?compact(budget):compact(spent)}</div></div><div class="mini-stat"><div class="label">${current?'Weekly allowance':future?'Recorded so far':'Budget'}</div><div class="value ${remain<0?'neg':''}">${current?`${compact(weekly)} / week`:future?compact(spent):compact(budget)}</div></div></div><div class="controlled-grid">${detail}</div></div>`}
function expenseBreakdownHtml(exp){const data=budgetFrameworkData(S.month),note=!budgetComparisonAvailable(S.month)?`<div class="report-note">${esc(budgetBoundaryNote())}</div>`:'';return `<div class="expense-breakdown-desktop-heading"><strong>Cost Centre Breakdown</strong><span>Consumption by cost centre</span></div>`+note+costCentreBreakdownHtml(data)}
function breakdown(items, field){const agg={};items.forEach(t=>agg[key(t[field])]=(agg[key(t[field])]||0)+n(t.amount));const rows=Object.entries(agg).sort((a,b)=>b[1]-a[1]);return rows.map(([id,v])=>`<div class="row"><div class="row-label">${esc(displayCat(id))}</div><div class="row-val">${compact(v)}</div></div>`).join('')||'<div class="empty">No records.</div>'}
function planActionStatus(planned,actual){if(actual>=Math.abs(planned)&&Math.abs(planned)>0)return '<span class="plan-status done">Completed</span>';if(actual>0)return '<span class="plan-status partial">Partial</span>';return '<span class="plan-status pending">Pending</span>'}
function plannedInvestmentReallocationHtml(month){const investments=planRows(month,'investments').filter(p=>n(p.planned_amount)>0);const realloc=planRows(month,'reallocation').filter(p=>Math.abs(n(p.planned_amount))>0);const actualInvest=transactions(month).filter(t=>key(t.transaction_type)==='investment');if(!investments.length&&!realloc.length)return '<div class="empty">No planned investment or reallocation actions for this month.</div>';const maturity=realloc.some(p=>n(p.planned_amount)<0);let html=maturity?`<div class="plan-alert"><strong>Action Reminder</strong><div>A maturity / reallocation action is planned for ${monthLabel(month)}. Confirm the allocation to designated investment instruments after execution.</div></div>`:'';html+=`<div class="plan-table"><div class="plan-head"><span>Planned Action</span><span>Plan</span><span>Actual</span><span>Status</span></div>`;investments.forEach(p=>{const id=key(p.category_id),done=actualInvest.filter(t=>key(t.instrument_id)===id).reduce((s,t)=>s+n(t.amount),0);html+=`<div class="plan-row"><span>${esc(displayInst(id))}<small>Investment contribution</small></span><span>${compact(p.planned_amount)}</span><span>${compact(done)}</span><span>${planActionStatus(n(p.planned_amount),done)}</span></div>`});realloc.forEach(p=>{const id=key(p.category_id),amt=n(p.planned_amount),signedActual=actualReallocationDelta(month,id),directionalActual=amt<0?Math.max(0,-signedActual):Math.max(0,signedActual);html+=`<div class="plan-row reallocation"><span>${esc(displayInst(id))}<small>${amt<0?'Maturity / reduce holding':'Reallocate into holding'}</small></span><span class="${amt<0?'neg':'pos'}">${compact(Math.abs(amt))}</span><span>${compact(directionalActual)}</span><span>${planActionStatus(Math.abs(amt),directionalActual)}</span></div>`});return html+'</div>'}
function reallocationSideLabel(t,side){const accountId=key(t?.[`${side}_account_id`]),instrumentId=key(t?.[`${side}_instrument_id`]);return accountId?displayAcc(accountId):instrumentId?displayInst(instrumentId):'—'}
function investmentTransferHtml(tx){const items=tx.filter(t=>['investment','transfer','reallocation'].includes(key(t.transaction_type)));const actual=items.map(t=>{const type=key(t.transaction_type),label=type==='investment'?esc(displayInst(t.instrument_id)):type==='transfer'?`${esc(displayAcc(t.from_account_id))} → ${esc(displayAcc(t.to_account_id))}`:`${esc(reallocationSideLabel(t,'from'))} → ${esc(reallocationSideLabel(t,'to'))}`;const sub=type==='reallocation'?'Actual reallocation · zero KPI impact':`Actual ${esc(t.transaction_type)}`;return `<div class="row"><div class="row-label">${label}<div class="row-sub">${sub}</div></div><div class="row-val">${compact(t.amount)}</div></div>`}).join('')||'<div class="empty">No actual investment, transfer or reallocation records.</div>';return `<div class="subsection-label">Planned Investments & Reallocation</div>${plannedInvestmentReallocationHtml(S.month)}<div class="subsection-label actual-activity">Actual Activity Recorded</div>${actual}`}
function recentFilterConfig(type){const t=key(type),cats=Object.values(maps().categories),expenseItems=()=>{const used=new Set(transactions(S.month).map(x=>key(x.category_id)));return cats.filter(c=>bool(c.active)&&bool(c.include_in_expense_filter)&&(categoryOpenOn(c,`${S.month}-01`)||used.has(key(c.category_id)))).map(c=>[c.category_id,displayCat(c.category_id)])},inst=Object.values(maps().instruments).filter(i=>bool(i.active)&&key(i.asset_group)!=='cash');if(t==='income')return{mode:'category',label:'income categories',disabled:false,items:cats.filter(c=>bool(c.active)&&bool(c.allow_transaction_entry)&&key(c.transaction_type)==='income').map(c=>[c.category_id,c.display_name])};if(t==='expense')return{mode:'category',label:'expense categories',disabled:false,items:expenseItems()};if(t==='split_bill'||t==='card_refund')return{mode:'category',label:'expense categories',disabled:false,items:expenseItems()};if(t==='investment')return{mode:'instrument',label:'instruments',disabled:false,items:inst.map(i=>[i.instrument_id,i.display_name])};if(t)return{mode:'none',label:'not applicable',disabled:true,items:[]};return{mode:'none',label:'select type first',disabled:true,items:[]}}
function recentFilterValueIsValid(type,value){if(!value)return true;const cfg=recentFilterConfig(type);return !cfg.disabled&&cfg.items.some(x=>key(x[0])===key(value))}
function recentCostCentreItems(){const active=Object.values(maps().categories).filter(c=>bool(c.active)&&key(c.cost_centre));const ids=[...new Set(active.map(c=>key(c.cost_centre)))];const order=new Map(COST_CENTRE_ORDER.map((x,i)=>[key(x[0]),i]));return ids.sort((a,b)=>(order.get(a)??999)-(order.get(b)??999)||costCentreLabel(a).localeCompare(costCentreLabel(b))).map(id=>[id,costCentreLabel(id)])}
function transactionSearchText(t){const receivable=S.data?.receivables?.find(r=>key(r.receivable_id)===key(t.receivable_id));return [t.transaction_type,t.category_id,displayCat(t.category_id),costCentreLabel(costCentreIdForCategory(t.category_id)),t.instrument_id,displayInst(t.instrument_id),t.from_instrument_id,displayInst(t.from_instrument_id),t.to_instrument_id,displayInst(t.to_instrument_id),t.account_id,displayAcc(t.account_id),t.from_account_id,displayAcc(t.from_account_id),t.to_account_id,displayAcc(t.to_account_id),t.note,t.amount,t.my_share,t.reimbursable_amount,t.reimbursement_status,receivable?.short_reference].map(v=>String(v??'')).join(' ').toLowerCase()}
function recentTransactionsFiltered(){let list=[...transactions(S.month)];const f=S.filters,cfg=recentFilterConfig(f.type);if(f.type)list=list.filter(t=>key(t.transaction_type)===f.type);if(f.category&&!cfg.disabled){if(cfg.mode==='instrument')list=list.filter(t=>key(t.instrument_id)===key(f.category));else if(cfg.mode==='category')list=list.filter(t=>key(t.category_id)===key(f.category))}if(f.account)list=list.filter(t=>key(t.account_id)===f.account||key(t.from_account_id)===f.account||key(t.to_account_id)===f.account);if(f.costCentre)list=list.filter(t=>costCentreIdForCategory(t.category_id)===key(f.costCentre));if(f.needsNote)list=list.filter(t=>!String(t.note||'').trim());if(String(f.query||'').trim()){const terms=key(f.query).split(/\s+/).filter(Boolean);list=list.filter(t=>{const hay=transactionSearchText(t);return terms.every(term=>hay.includes(term))})}list.sort((a,b)=>{if(S.sort==='input')return String(b.created_timestamp).localeCompare(String(a.created_timestamp));const byDate=String(b.transaction_date).localeCompare(String(a.transaction_date));return byDate||String(b.created_timestamp).localeCompare(String(a.created_timestamp))});return list}
function transactionFeedGroupKey(t){return S.sort==='input'?String(t.created_timestamp||'').slice(0,10):String(t.transaction_date||'')}
function transactionFeedGroupLabel(value){if(!value)return S.sort==='input'?'Input date unavailable':'Transaction date unavailable';const d=new Date(`${value}T00:00:00`);const label=Number.isNaN(d.getTime())?value:d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});return `${S.sort==='input'?'Entered':'Transaction'} · ${label}`}
function transactionFeedRowsHtml(list){let last='';return list.map(t=>{const group=transactionFeedGroupKey(t),head=group!==last?`<div class="txn-date-group">${esc(transactionFeedGroupLabel(group))}</div>`:'';last=group;return head+txHtml(t)}).join('')}
// The Transactions page always shows full pages. Monthly starts with the latest three.
function recentTransactionsHtml(full=false,pageSize=10,rowsHtml=transactionFeedRowsHtml){if(!recentFilterValueIsValid(S.filters.type,S.filters.category))S.filters.category='';const expanded=full||S.txnExpanded,list=recentTransactionsFiltered(),compactLimit=3,totalPages=Math.max(1,Math.ceil(list.length/pageSize));S.txnPage=Math.max(0,Math.min(Number(S.txnPage)||0,totalPages-1));const start=S.txnPage*pageSize,end=Math.min(start+pageSize,list.length),show=expanded?list.slice(start,end):list.slice(0,compactLimit);const opts=(arr,val,label)=>`<option value="">All ${label}</option>`+arr.map(x=>`<option value="${esc(key(x[0]))}" ${val===key(x[0])?'selected':''}>${esc(x[1])}</option>`).join('');const types=[['income','Income'],['expense','Expense'],['investment','Investment'],['reallocation','Reallocation or redemption'],['transfer','Transfer'],['split_bill','Split bill'],['receivable_out','Receivable Out'],['receivable_settlement','Receivable Settlement'],...(cardMenuAvailable()?[['card_refund','Card refund']]:[])];const cfg=recentFilterConfig(S.filters.type);const secondary=cfg.disabled?`<select id="txnCategory" disabled><option value="">${esc(cfg.label)}</option></select>`:`<select id="txnCategory">${opts(cfg.items,S.filters.category,cfg.label)}</select>`;const accs=Object.values(maps().accounts).map(a=>[a.account_id,a.display_name]);const centres=recentCostCentreItems();const active=[S.filters.type,S.filters.account,S.filters.category,S.filters.costCentre,S.filters.needsNote,String(S.filters.query||'').trim()].filter(Boolean).length;const countText=!list.length?'0 transactions':expanded?`Showing ${start+1}–${end} of ${list.length}`:(list.length>compactLimit?`Showing latest ${compactLimit} of ${list.length}`:`Showing all ${list.length}`);const footer=!expanded?(list.length>compactLimit?'<div class="pagination txn-feed-footer"><button class="small-btn" id="showMore">Show 10 transactions</button></div>':''):`<div class="pagination txn-feed-footer"><button class="small-btn" id="txnNewer" ${S.txnPage===0?'disabled aria-disabled="true"':''}>Newer</button><span class="txn-page-label">${list.length?`${start+1}–${end} of ${list.length}`:'0 transactions'}</span><button class="small-btn" id="txnOlder" ${end>=list.length?'disabled aria-disabled="true"':''}>Older</button>${full?'':'<button class="small-btn" id="latest3">Show latest 3</button>'}</div>`;return `<div class="card txn-feed-card"><div class="txn-feed-toolbar"><form class="txn-search" id="txnSearchForm"><input id="txnSearch" type="search" value="${esc(S.filters.query||'')}" placeholder="Search note, category, account…" autocomplete="off"><button class="small-btn primary" type="submit">Search</button></form><div class="txn-feed-summary"><strong>${esc(countText)}</strong><span>${esc(monthLabel(S.month))}${active?` · ${active} filter${active===1?'':'s'} active`:''}</span>${active?'<button class="small-btn" type="button" id="clearTxnFilters">Clear filters</button>':''}</div></div><div class="filters txn-filters"><select id="txnSort"><option value="date" ${S.sort==='date'?'selected':''}>Transaction Date</option><option value="input" ${S.sort==='input'?'selected':''}>Input Date</option></select><select id="txnType">${opts(types,S.filters.type,'types')}</select><select id="txnAccount">${opts(accs,S.filters.account,'accounts')}</select><select id="txnCostCentre">${opts(centres,S.filters.costCentre,'cost centres')}</select>${secondary}</div><div class="txn-quick-filters"><button class="txn-quick-filter ${S.filters.needsNote?'active':''}" type="button" id="txnNeedsNote" aria-pressed="${S.filters.needsNote?'true':'false'}">Needs note</button></div><div class="txn-feed-list">${(show.length?rowsHtml(show):'')||'<div class="empty">No matching transactions.</div>'}</div>${footer}</div>`}
function transactionClassificationChip(t){const type=key(t.transaction_type);if(!['expense','split_bill','income','card_refund'].includes(type))return '';const centre=costCentreIdForCategory(t.category_id),cls=`cc-${centre.replace(/[^a-z0-9_-]/g,'-')}`;return `<div class="txn-classification ${cls}">${esc(displayCat(t.category_id))}</div>`}
function transactionTitle(t){const type=key(t.transaction_type),note=String(t.note||'').trim(),noteLed=['expense','split_bill','income','card_refund'].includes(type);return type==='transfer'?`${displayAcc(t.from_account_id)} → ${displayAcc(t.to_account_id)}`:type==='reallocation'?`${reallocationSideLabel(t,'from')} → ${reallocationSideLabel(t,'to')}`:type.startsWith('receivable')?(S.data.receivables.find(r=>r.receivable_id===t.receivable_id)?.short_reference||'Receivable'):(type==='investment'?displayInst(t.instrument_id):(noteLed?(note||displayCat(t.category_id)):displayCat(t.category_id)))}
function txHtml(t){const type=key(t.transaction_type),amount=n(t.amount),note=String(t.note||'').trim();let style='blue',context='';if(type==='income'||type==='card_refund')style='pos';else if(type==='expense'||type==='split_bill')style='neg';else if(type==='investment')context='Investment contribution';else if(type==='reallocation')context='Portfolio reallocation · zero KPI impact';else if(type==='transfer')context=isCardAccount(t.to_account_id)?'Card payment, not spending':'Internal transfer';else if(type==='receivable_out')context='Money lent';else if(type==='receivable_settlement')context='Repayment received';const noteLed=['expense','split_bill','income','card_refund'].includes(type);const title=transactionTitle(t);const classification=transactionClassificationChip(t);let meta;if(type==='split_bill'){const status=key(t.reimbursement_status)==='reimbursed'?'Reimbursed':(t.reimbursement_status||'Pending');const received=key(t.reimbursement_status)==='reimbursed'?`<div>Received to <strong>${esc(displayAcc(t.reimbursement_account_id||t.account_id))}</strong>${t.reimbursement_date?` · ${esc(t.reimbursement_date)}`:''}</div>`:'';meta=`${classification}<div class="txn-meta">${esc(displayAcc(t.account_id))}</div><div class="txn-split-meta"><div>Own share <strong>${money(t.my_share)}</strong></div><div>Reimbursable <strong>${money(t.reimbursable_amount)}</strong></div><div>Status <strong>${esc(status)}</strong></div>${received}</div>`}else{const detail=type==='receivable_out'?'Not counted as expense':type==='receivable_settlement'?'Not counted as income':type==='reallocation'?context:(type==='transfer'?context:`${displayAcc(t.account_id||t.from_account_id)}${type==='card_refund'?' · Refund':''}${key(t.amount_status)==='estimated'?' · Estimated':''}`);meta=`${classification}<div class="txn-meta">${esc(detail)}</div>${!noteLed&&note?`<div class="txn-note">${esc(note)}</div>`:''}`}return `<div class="txn"><div class="txn-top"><div class="txn-body"><div class="txn-type ${style}">${esc(type.replace(/_/g,' '))}</div><div class="txn-title">${esc(title)}</div>${meta}</div><div class="txn-side"><div class="txn-amount ${style}">${money(amount)}</div>${context&&type!=='transfer'&&type!=='reallocation'?`<div class="txn-context">${esc(context)}</div>`:''}${t.from_balance_check?`<div class="txn-context">From the balance check</div><div class="inline-actions txn-actions"><button class="small-btn" data-edit="${esc(t.transaction_id)}">Set category</button></div>`:`<div class="inline-actions txn-actions"><button class="small-btn" data-edit="${esc(t.transaction_id)}">Edit</button><button class="small-btn danger" data-delete="${esc(t.transaction_id)}">Delete</button>${type==='split_bill'&&key(t.reimbursement_status)!=='reimbursed'?`<button class="small-btn primary" data-reimburse="${esc(t.transaction_id)}">Record Reimbursement</button>`:''}</div>`}</div></div></div>`}
function redrawRecent(){renderPage()}
// How much of the list Monthly shows. The Transactions page always shows all of it and leaves this alone.
function expandRecent(on){if(S.page!=='transactions')S.txnExpanded=on}
function bindRecent(){['txnSort','txnType','txnAccount','txnCostCentre','txnCategory'].forEach(id=>{if($(id))$(id).onchange=e=>{if(id==='txnSort')S.sort=e.target.value;else if(id==='txnCostCentre')S.filters.costCentre=e.target.value;else{const name=id.replace('txn','').toLowerCase();S.filters[name]=e.target.value;if(id==='txnType'&&!recentFilterValueIsValid(e.target.value,S.filters.category))S.filters.category=''}expandRecent(false);S.txnPage=0;redrawRecent()}});if($('txnNeedsNote'))$('txnNeedsNote').onclick=()=>{S.filters.needsNote=!S.filters.needsNote;expandRecent(false);S.txnPage=0;redrawRecent()};if($('txnSearchForm'))$('txnSearchForm').onsubmit=e=>{e.preventDefault();S.filters.query=$('txnSearch').value.trim();expandRecent(false);S.txnPage=0;redrawRecent()};if($('clearTxnFilters'))$('clearTxnFilters').onclick=()=>{S.filters={type:'',account:'',category:'',costCentre:'',needsNote:false,query:''};S.sort='date';expandRecent(false);S.txnPage=0;redrawRecent()};if($('showMore'))$('showMore').onclick=()=>{expandRecent(true);S.txnPage=0;redrawRecent()};if($('txnOlder'))$('txnOlder').onclick=()=>{expandRecent(true);S.txnPage+=1;redrawRecent()};if($('txnNewer'))$('txnNewer').onclick=()=>{expandRecent(true);S.txnPage=Math.max(0,S.txnPage-1);redrawRecent()};if($('latest3'))$('latest3').onclick=()=>{expandRecent(false);S.txnPage=0;redrawRecent()};qa('[data-edit]').forEach(b=>b.onclick=()=>openEditTransaction(b.dataset.edit));qa('[data-delete]').forEach(b=>b.onclick=()=>deleteTransaction(b.dataset.delete,b));qa('[data-reimburse]').forEach(b=>b.onclick=()=>openReimbursement(b.dataset.reimburse))}
function renderSettings(){const set=settings();$('page').innerHTML=`<div class="page-header page-context"><div><p>Connection, local protection and app information</p></div></div><div class="settings-grid"><div class="card"><div class="card-head"><div><h3>Connection and sync</h3><p>Private backend connection</p></div><span class="badge ok">Connected</span></div><div class="kv"><span>Last successful sync</span><strong>${esc(syncTimeLabel(S.data?.lastSync))}</strong></div><div class="kv"><span>Endpoint</span><strong>••••${esc(apiUrl().slice(-18))}</strong></div><div class="inline-actions"><button class="small-btn primary sync-action ${S.syncing?'syncing':''}" id="settingsSync" data-sync-control aria-busy="${S.syncing?'true':'false'}"><span class="sync-glyph">${uiIcon('sync')}</span> Sync</button><button class="small-btn" id="editConnection">Edit connection</button></div></div><div class="card"><div class="card-head"><div><h3>Appearance</h3><p>Saved on this device only</p></div></div><div class="field"><label>Theme</label><select id="themeMode"><option value="system" ${S.theme==='system'?'selected':''}>System / device</option><option value="light" ${S.theme==='light'?'selected':''}>Light</option><option value="dark" ${S.theme==='dark'?'selected':''}>Dark</option></select></div><div class="metric-sub">Applies to dashboards, charts, forms, lock and connection screens.</div></div><div class="card"><div class="card-head"><div><h3>Privacy and device</h3><p>Local app protection</p></div></div><div class="kv"><span>App lock PIN</span><strong>Enabled</strong></div><div class="kv"><span>Auto-lock after inactivity</span><strong>5 minutes</strong></div><div class="kv"><span>Lock after away/background</span><strong>&gt; 60 seconds</strong></div><div class="kv"><span>Hide financial values</span><strong>${S.masked?'On':'Off'}</strong></div><div class="inline-actions"><button class="small-btn" id="settingsMask">${S.masked?'Show':'Hide'} values</button><button class="small-btn" id="changePin">Change PIN</button><button class="small-btn" id="settingsLock">Lock now</button></div></div><div class="card"><div class="card-head"><div><h3>Portfolio preferences</h3><p>Loaded from private settings</p></div></div>${[['Forecast horizon',set.forecast_end_period],['Emergency fund basis',set.emergency_fund_basis],['Portfolio growth basis',set.portfolio_growth_basis],['Investment earnings basis',set.investment_earnings_basis],['Gold portfolio basis',set.gold_total_portfolio_basis]].map(x=>`<div class="kv"><span>${esc(x[0])}</span><strong>${esc(String(x[1]||'—').replace(/_/g,' '))}</strong></div>`).join('')}</div><div class="card update-management-card"><div class="card-head"><div><h3>App installation and updates</h3><p>Update PortOS without a manual hard refresh</p></div><span class="badge prov">PWA</span></div><div class="kv"><span>Current version</span><strong>${APP_VERSION}</strong></div><div class="kv"><span>Installation status</span><strong id="installStatus">${isInstalledApp()?'Installed':(portosInstallPrompt?'Available':'Browser controlled')}</strong></div><div class="update-status" id="appUpdateStatus">${esc(S.updateMessage)}</div><div class="inline-actions"><button class="small-btn" id="installAppBtn" ${isInstalledApp()?'disabled':''}>${isInstalledApp()?'Installed':'Install app'}</button><button class="small-btn primary" id="checkUpdateBtn">Check for updates</button><button class="small-btn update-now ${S.updateAvailable?'':'hidden'}" id="applyUpdateBtn">Update now</button></div><div class="metric-sub update-note">After future deployments, use Check for updates instead of Ctrl+Shift+R.</div><div class="install-guidance hidden" id="installGuide" role="status"><span>Install from the browser menu: tap</span><span class="install-menu-symbol" aria-label="Menu">${uiIcon('menu')}</span><span>› Add page to › Home screen</span></div></div><div class="card about-portos"><div class="card-head about-portos-head"><span class="about-portos-mark" aria-hidden="true">P</span><div><h3>About PortOS</h3><p>Personal Finance Operating System</p></div></div><div class="kv"><span>Current app version</span><strong>${APP_VERSION}</strong></div><div class="kv"><span>Data architecture</span><strong>Private authenticated sync</strong></div><div class="attribution">Developed by Osman Saftari — Private Use</div></div><div class="card danger-zone"><div class="card-head"><div><h3>Disconnect this device</h3><p>Clear cached private data and local protection on this device only.</p></div></div><button class="btn btn-danger" id="clearLocal">Clear local portfolio data and disconnect device</button></div></div>`;$('settingsSync').onclick=()=>syncData(true);$('settingsSync').disabled=S.syncing;$('installAppBtn').onclick=promptInstallPortos;$('checkUpdateBtn').onclick=checkForAppUpdate;$('applyUpdateBtn').onclick=applyPortosUpdate;refreshUpdateStatusCard();$('themeMode').onchange=e=>setTheme(e.target.value);$('settingsMask').onclick=()=>{S.masked=!S.masked;localStorage.setItem(K.mask,S.masked?'1':'0');renderApp()};$('settingsLock').onclick=lock;$('clearLocal').onclick=confirmClearLocal;$('editConnection').onclick=openConnectionEdit;$('changePin').onclick=openChangePin}
function modal(html){$('modalHost').innerHTML=`<div class="modal-backdrop" id="backdrop"><div class="modal">${html}</div></div>`;q('#backdrop').onclick=e=>{if(e.target.id==='backdrop')closeModal()}}
function closeModal(){$('modalHost').innerHTML=''}
function openTransactionMenu(){modal(`<h2>Record activity</h2><div class="activity-menu">${[['income','Income'],['expense','Expense'],['investment','Investment contribution'],['reallocation','Reallocation or redemption'],['transfer','Transfer'],['split_bill','Split bill'],['receivable','Receivable'],...(startedCards().length?[['card_purchase','Credit card purchase'],['card_refund','Credit card refund']]:[])].map(a=>`<button class="activity-option" data-act="${a[0]}">${uiIcon(a[0]==='split_bill'?'splitBill':a[0]==='card_purchase'?'expense':a[0]==='card_refund'?'income':a[0])}<span>${a[1]}</span>${uiIcon('chevronRight')}</button>`).join('')}</div><div class="modal-actions"><button class="btn btn-ghost" onclick="document.getElementById('modalHost').innerHTML=''">Cancel</button></div>`);qa('[data-act]').forEach(b=>b.onclick=()=>b.dataset.act==='receivable'?openReceivableChoice():b.dataset.act==='reallocation'?openReallocationForm():b.dataset.act==='card_purchase'?openCardEntry('expense'):b.dataset.act==='card_refund'?openCardEntry('card_refund'):openTransactionForm(b.dataset.act))}
function fieldsFor(type,t={}){const cash=cashAccounts(),ac=['expense','split_bill'].includes(type)?accountsWithCards(t.account_id):cash,paidTo=type==='transfer'?accountsWithCards(t.to_account_id):cash, cats=selectableCategoriesForType(type,t), inst=Object.values(maps().instruments).filter(i=>bool(i.active)&&key(i.asset_group)!=='cash');const option=(arr,id,name,val)=>arr.map(x=>`<option value="${esc(x[id])}" ${key(val)===key(x[id])?'selected':''}>${esc(x[name])}</option>`).join('');const selectedCategory=key(t.category_id)||defaultCategoryForType(type,t.transaction_date),cashNote=selectedCategory==='cash_withdrawal';let html=`<div class="field"><label>Date</label><input name="transaction_date" type="date" value="${esc(t.transaction_date||today())}" required></div><div class="field"><label>Amount</label><input name="amount" type="number" min="1" value="${esc(t.amount||'')}" required></div><div class="field field-span-2"><label id="noteLabel">Note${cashNote?' (required)':''}</label><input name="note" value="${esc(t.note||'')}" placeholder="${cashNote?'What was this for?':''}" ${cashNote?'required':''}></div>`;if(['income','expense','split_bill','investment'].includes(type))html+=`<div class="field"><label>${ac.length>cash.length?'Account':'Cash Account'}</label><select name="account_id" required>${option(ac,'account_id','display_name',t.account_id)}</select></div>`;if(['income','expense','split_bill'].includes(type))html+=`<div class="field"><label>Category</label><select name="category_id" required>${categoryOptionsHtml(cats,selectedCategory,type)}</select></div>`;if(type==='investment')html+=`<div class="field"><label>Instrument</label><select name="instrument_id" required>${option(inst,'instrument_id','display_name',t.instrument_id)}</select></div>`;if(type==='transfer')html+=`<div class="field"><label>From Account</label><select name="from_account_id" required>${option(ac,'account_id','display_name',t.from_account_id)}</select></div><div class="field"><label>To Account</label><select name="to_account_id" required>${option(paidTo,'account_id','display_name',t.to_account_id)}</select></div>`;if(type==='split_bill')html+=`<div class="field"><label>Your Share</label><input name="my_share" type="number" min="1" value="${esc(t.my_share||'')}" required></div>`;return html}
function accountIdByName(displayName){const match=Object.values(maps().accounts).find(a=>key(a.display_name)===key(displayName));return match?.account_id||''}
function defaultTransferDestination(fromAccountId){const from=Object.values(maps().accounts).find(a=>key(a.account_id)===key(fromAccountId));if(key(from?.display_name)==='bsi operational')return accountIdByName('BNI Saving');if(key(from?.display_name)==='bni saving')return accountIdByName('BSI Operational');return ''}
function applyTransferDestinationDefault(form){const suggested=defaultTransferDestination(form.elements.from_account_id?.value);if(suggested&&form.elements.to_account_id&&!isCardAccount(form.elements.to_account_id.value))form.elements.to_account_id.value=suggested}
function reallocationAssetValue(t,side){const account=key(t?.[`${side}_account_id`]),instrument=key(t?.[`${side}_instrument_id`]);return account?`account:${account}`:instrument?`instrument:${instrument}`:''}
function reallocationAssetOptions(selected='',side='from'){const accounts=cashAccounts().filter(a=>bool(a.active)),instruments=Object.values(maps().instruments).filter(i=>key(i.asset_group)!=='cash'&&(side==='from'||bool(i.active)));const option=(kind,id,label)=>`<option value="${kind}:${esc(id)}" ${selected===`${kind}:${key(id)}`?'selected':''}>${esc(label)}</option>`;return `<option value="">Select asset</option><optgroup label="Cash Accounts">${accounts.map(a=>option('account',a.account_id,a.display_name)).join('')}</optgroup><optgroup label="Investment Instruments">${instruments.map(i=>option('instrument',i.instrument_id,i.display_name)).join('')}</optgroup>`}
function parseReallocationAsset(value,side,obj){const raw=String(value||''),idx=raw.indexOf(':');if(idx<1)return;const kind=raw.slice(0,idx),id=key(raw.slice(idx+1));if(kind==='account')obj[`${side}_account_id`]=id;else if(kind==='instrument')obj[`${side}_instrument_id`]=id}
function openReallocationForm(t=null){const from=reallocationAssetValue(t,'from'),to=reallocationAssetValue(t,'to');modal(`<h2>${t?'Edit':'Record'} Reallocation or redemption</h2><p class="hint">Use this only to move existing portfolio principal between an instrument and another instrument or cash account. It does not count as income, expense, or new investment contribution.</p><form id="reallocationForm"><div class="modal-grid cols-2"><div class="field"><label>Date</label><input name="transaction_date" type="date" value="${esc(t?.transaction_date||today())}" required></div><div class="field"><label>Amount</label><input name="amount" type="number" min="1" value="${esc(t?.amount||'')}" required></div><div class="field"><label>From Asset</label><select name="from_asset" required>${reallocationAssetOptions(from,'from')}</select></div><div class="field"><label>To Asset</label><select name="to_asset" required>${reallocationAssetOptions(to,'to')}</select></div><div class="field"><label>Note</label><input name="note" value="${esc(t?.note||'')}" placeholder="e.g. BNI Deposito maturity → SR025T3"></div></div><div class="modal-actions"><button class="btn btn-ghost" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary">Save</button></div></form>`);$('cancelModal').onclick=closeModal;const form=$('reallocationForm');form.onsubmit=async e=>{e.preventDefault();const raw=Object.fromEntries(new FormData(e.target));if(raw.from_asset===raw.to_asset)return toast('From Asset and To Asset must be different.');if(raw.from_asset.startsWith('account:')&&raw.to_asset.startsWith('account:'))return toast('Use Transfer for cash-account to cash-account movements.');const obj={transaction_type:'reallocation',transaction_date:raw.transaction_date,amount:raw.amount,note:raw.note};parseReallocationAsset(raw.from_asset,'from',obj);parseReallocationAsset(raw.to_asset,'to',obj);await submitAndRefresh(e.target,t?'updateTransaction':'addTransaction',t?{transaction_id:t.transaction_id,transaction:obj}:{transaction:obj},'Reallocation saved and synced.')}}
function applyCashWithdrawalNoteRequirement(form){const cat=form?.elements?.category_id,note=form?.elements?.note,label=$('noteLabel');if(!cat||!note)return;const update=()=>{const needed=key(cat.value)==='cash_withdrawal';note.required=needed;note.placeholder=needed?'What was this for?':'';if(label)label.textContent=needed?'Note (required)':'Note';if(needed)note.setAttribute('aria-required','true');else note.removeAttribute('aria-required')};cat.addEventListener('change',update);update()}
// Another date can open other categories. A choice that is no longer offered is cleared, never swapped for another one.
function followCategoryDate(form,options){
  const cat=form.elements.category_id,date=form.elements.transaction_date;
  date.addEventListener('change',()=>{
    // While a year is typed, the field passes through years such as 0002.
    if(!date.value||date.value<'2000')return;const chosen=cat.value,holder=document.createElement('select');holder.innerHTML=options(date.value,chosen);
    const ids=el=>[...el.options].map(o=>o.value).filter(Boolean).join();if(ids(holder)===ids(cat))return;
    cat.innerHTML=(holder.querySelector('option[value=""]')?'':'<option value="">Choose a category</option>')+holder.innerHTML;
    cat.value=[...cat.options].some(o=>o.value===chosen)?chosen:'';cat.dispatchEvent(new Event('change'));
  });
}
function receivableById(id){return outstandingReceivables(S.month).find(r=>key(r.receivable_id)===key(id))}
function openTransactionForm(type,t=null){modal(`<h2>${t?'Edit':'Record'} ${esc(type.replace(/_/g,' '))}</h2>${touchesCardOpening(t)?`<p class="hint">${CARD_OPENING_WARNING}</p>`:''}<form id="activityForm"><div class="modal-grid cols-2">${fieldsFor(type,t||{})}</div><div class="modal-actions"><button class="btn btn-ghost" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary">Save</button></div></form>`);$('cancelModal').onclick=closeModal;const form=$('activityForm');if(type==='transfer'){const from=form.elements.from_account_id;if(!t)applyTransferDestinationDefault(form);from.onchange=()=>applyTransferDestinationDefault(form)}if(['expense','split_bill'].includes(type)){applyCashWithdrawalNoteRequirement(form);followCategoryDate(form,(date,chosen)=>categoryOptionsHtml(selectableCategoriesForType(type,{...(t||{}),transaction_date:date}),chosen,type))}form.onsubmit=async e=>{e.preventDefault();const obj=Object.fromEntries(new FormData(e.target));obj.transaction_type=type;if(type==='split_bill'&&key(t?.reimbursement_status)==='reimbursed')Object.assign(obj,{reimbursement_status:t.reimbursement_status,reimbursement_date:t.reimbursement_date,reimbursement_account_id:t.reimbursement_account_id,reimbursement_amount:t.reimbursement_amount});if(key(obj.category_id)==='cash_withdrawal'&&!String(obj.note||'').trim())return toast('What was this for?');if(type==='transfer'&&key(obj.from_account_id)===key(obj.to_account_id))return toast('Select two different transfer accounts.');await submitAndRefresh(e.target,t?'updateTransaction':'addTransaction',t?{transaction_id:t.transaction_id,transaction:obj}:{transaction:obj},'Activity saved and synced.')}}
// The missing cash becomes a normal expense, dated no later than the check, so the shortfall shrinks by the same amount.
function openShortfall(month){
  const t=cashShortfallRows(month)[0];if(!t)return;
  openTransactionForm('expense');const f=$('activityForm').elements;
  f.transaction_date.value=f.transaction_date.max=t.transaction_date;f.transaction_date.min=`${month}-01`;f.amount.value=f.amount.max=t.amount;f.transaction_date.dispatchEvent(new Event('change'));
  [...f.account_id.options].forEach(o=>{if(key(o.value)!=='wallet')o.remove()});f.account_id.value=f.account_id.options[0]?.value||'';
  $('activityForm').insertAdjacentHTML('afterbegin','<p class="hint">This was missing at the balance check. It moves to the category you choose, and your total spending stays the same.</p>');
}
function openEditTransaction(id){if(String(id).startsWith('balance-check-'))return openShortfall(String(id).slice(14));const t=(S.data.transactions||[]).find(x=>x.transaction_id===id);if(!t)return;if(key(t.transaction_type)==='receivable_settlement')return openSettlement(t.receivable_id,t);if(key(t.transaction_type)==='receivable_out')return toast('Edit receivable details from the Receivables view.');if(key(t.transaction_type)==='reallocation')return openReallocationForm(t);if(cardMenuAvailable()&&CARD_CHARGE_TYPES.includes(key(t.transaction_type))&&isCardAccount(t.account_id))return openCardEntry(key(t.transaction_type),t);if(cardMenuAvailable()&&key(t.transaction_type)==='transfer'&&isCardAccount(t.to_account_id))return openCardPayment(key(t.to_account_id),t);openTransactionForm(key(t.transaction_type),t)}
async function deleteTransaction(id,button){const t=(S.data.transactions||[]).find(x=>x.transaction_id===id);if(!confirm(`Delete this transaction?${touchesCardOpening(t)?`\n\n${CARD_OPENING_WARNING}`:''}`))return;await actionAndRefresh(button,'deleteTransaction',{transaction_id:id},'Deleting…','Transaction deleted and synced.')}
function openReimbursement(id){const tx=S.data.transactions.find(t=>t.transaction_id===id);const outstanding=Math.max(0,n(tx.reimbursable_amount)-n(tx.reimbursement_amount))||n(tx.reimbursable_amount);modal(`<h2>Record Reimbursement</h2><form id="reimburseForm"><div class="field"><label>Amount Received</label><input name="reimbursement_amount" type="number" min="1" value="${esc(outstanding)}" required></div><div class="field"><label>Received Into</label><select name="reimbursement_account_id" required>${isCardAccount(tx.account_id)?'<option value="">Choose an account</option>':''}${cashAccounts().map(a=>`<option value="${esc(a.account_id)}" ${key(a.account_id)===key(tx.account_id)?'selected':''}>${esc(a.display_name)}</option>`).join('')}</select></div><div class="field"><label>Date Received</label><input name="reimbursement_date" type="date" value="${today()}" required></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save</button></div></form>`);$('cancelModal').onclick=closeModal;$('reimburseForm').onsubmit=async e=>{e.preventDefault();await submitAndRefresh(e.target,'recordReimbursement',{transaction_id:id,reimbursement:Object.fromEntries(new FormData(e.target))},'Reimbursement recorded and synced.')} }
function openReceivableChoice(){modal(`<h2>Receivable</h2><div class="grid grid-2"><button class="btn btn-secondary" id="newRec">Lend Money / Receivable Out</button><button class="btn btn-secondary" id="settleRec">Receive Repayment / Settlement</button></div><div class="modal-actions"><button class="btn btn-ghost" id="cancelModal">Cancel</button></div>`);$('cancelModal').onclick=closeModal;$('newRec').onclick=openNewReceivable;$('settleRec').onclick=()=>openSettlement('')}
function openNewReceivable(){const ac=Object.values(maps().accounts).filter(a=>bool(a.allow_receivable_transactions));modal(`<h2>Lend Money / Create Receivable</h2><form id="recForm"><div class="modal-grid cols-2"><div class="field"><label>Short Reference</label><input name="short_reference" required></div><div class="field"><label>Amount</label><input name="original_amount" type="number" min="1" required></div><div class="field"><label>Paid From</label><select name="source_account_id">${ac.map(a=>`<option value="${esc(a.account_id)}">${esc(a.display_name)}</option>`).join('')}</select></div><div class="field"><label>Date Lent</label><input name="origination_date" type="date" value="${today()}" required></div><div class="field"><label>Due Date (optional)</label><input name="due_date" type="date"></div><div class="field"><label>Note</label><input name="notes"></div></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save</button></div></form>`);$('cancelModal').onclick=closeModal;$('recForm').onsubmit=async e=>{e.preventDefault();await submitAndRefresh(e.target,'createReceivable',{receivable:Object.fromEntries(new FormData(e.target))},'Receivable recorded and synced.')} }
function openSettlement(id,editing=null){const recs=outstandingReceivables(S.month);if(!recs.length)return toast('No outstanding receivable is available for settlement.');const ac=Object.values(maps().accounts).filter(a=>bool(a.allow_receivable_transactions));const selectedId=id||recs[0].receivable_id;const selectedRec=receivableById(selectedId)||recs[0];const defaultAmount=editing?.amount||selectedRec.outstanding;const defaultAccount=editing?.account_id||selectedRec.source_account_id;modal(`<h2>Record Receivable Settlement</h2><form id="settleForm"><div class="field"><label>Receivable</label><select name="receivable_id" required>${recs.map(r=>`<option value="${esc(r.receivable_id)}" ${key(r.receivable_id)===key(selectedRec.receivable_id)?'selected':''}>${esc(r.short_reference)} — ${compact(r.outstanding)}</option>`).join('')}</select></div><div class="modal-grid cols-2"><div class="field"><label>Amount Received</label><input name="amount" type="number" min="1" value="${esc(defaultAmount)}" required></div><div class="field"><label>Received Into</label><select name="account_id">${ac.map(a=>`<option value="${esc(a.account_id)}" ${key(defaultAccount)===key(a.account_id)?'selected':''}>${esc(a.display_name)}</option>`).join('')}</select></div><div class="field"><label>Date Received</label><input name="transaction_date" type="date" value="${esc(editing?.transaction_date||today())}" required></div><div class="field"><label>Note</label><input name="note" value="${esc(editing?.note||'')}"></div></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save</button></div></form>`);$('cancelModal').onclick=closeModal;const form=$('settleForm');form.elements.receivable_id.onchange=()=>{const rec=receivableById(form.elements.receivable_id.value);if(rec){form.elements.amount.value=rec.outstanding;form.elements.account_id.value=rec.source_account_id}};form.onsubmit=async e=>{e.preventDefault();const o=Object.fromEntries(new FormData(e.target));o.transaction_type='receivable_settlement';await submitAndRefresh(e.target,editing?'updateTransaction':'addTransaction',editing?{transaction_id:editing.transaction_id,transaction:o}:{transaction:o},'Settlement saved and synced.')} }
function openBalance(accountId){modal(`<h2>Update balance</h2><form id="balanceForm"><div class="field"><label>Account</label><input value="${esc(displayAcc(accountId))}" disabled></div><div class="field"><label>Reporting Month</label><input name="reporting_month" type="month" value="${esc(S.month)}" required></div><div class="field"><label>Actual Balance</label><input name="actual_balance" type="number" required></div><div class="field"><label>Observed On</label><input name="balance_observed_date" type="date" value="${today()}" required></div><div class="field"><label>Source</label><select name="source"><option value="banking_app">Banking App</option><option value="statement">Statement</option></select></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save</button></div></form>`);$('cancelModal').onclick=closeModal;$('balanceForm').onsubmit=async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.target));b.account_id=accountId;await submitAndRefresh(e.target,'saveAccountBalance',{balance:b},()=>{const gap=unaccountedFor(b.reporting_month)[key(accountId)];return `Actual balance saved.${gap===undefined?'':` ${unaccountedText(gap)}${shortfallCounts(b.account_id,b.reporting_month,gap)?', counted as spending':''}.`}`})}}
function openMarketReconciliation(instrumentId,month){
  const id=key(instrumentId),instrument=maps().instruments[id];
  if(!instrument||!tracksReconciliationValue(id))return toast('Market reconciliation is not enabled for this holding.');
  const current=reconciliationValueFor(id,month);
  modal(`<h2>Update market value</h2><p class="hint">For Dashboard institution reconciliation only. This does not change Portfolio principal, forecasts or month-end snapshots.</p><form id="marketReconciliationForm"><div class="modal-grid cols-2"><div class="field"><label>Investment</label><input value="${esc(instrument.display_name||instrument.instrument_id)}" disabled></div><div class="field"><label>Reporting month</label><input value="${esc(monthLabel(month))}" disabled></div><div class="field"><label>Market value (Rp)</label><input name="amount" type="number" min="0" step="1" inputmode="numeric" value="${current?esc(current.amount):''}" required></div><div class="field"><label>Observed on</label><input value="${today()}" disabled></div></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">Save market value</button></div></form>`);
  $('cancelModal').onclick=closeModal;
  $('marketReconciliationForm').onsubmit=async e=>{
    e.preventDefault();
    const raw=e.target.elements.amount.value;
    if(!raw.trim()||!Number.isFinite(Number(raw))||Number(raw)<0)return toast('Enter a valid non-negative market value.');
    const valuation={instrument_id:id,reporting_month:month,value_type:RECONCILIATION_VALUE_TYPE,amount:raw,status:'confirmed',source:'banking_app',value_observed_date:today(),notes:'Market value for institution reconciliation'};
    await submitAndRefresh(e.target,'saveValuation',{valuation},'Market value saved and synced.');
  };
}
function openValuation(instrumentId,action){const i=maps().instruments[key(instrumentId)], isGold=key(i.valuation_method)==='manual_gold_gross_with_financing';const isFin=action==='financing', confirm=action==='confirm';const valueType=isGold?(isFin?'outstanding_financing':'gross_buyback_value'):'market_value';const source=(isFin||confirm)?'bank_statement':'app_display';const status=(isFin||confirm)?'confirmed':'provisional';modal(`<h2>${esc(isFin?'Update Statement Balance':confirm?'Confirm Statement Value':isGold?'Update Buyback Value':'Update Asset Value')}</h2><form id="valuationForm"><div class="field"><label>Asset</label><input value="${esc(i.display_name)}" disabled></div><div class="modal-grid cols-2"><div class="field"><label>Reporting Month</label><input name="reporting_month" type="month" value="${esc(S.month)}" required></div><div class="field"><label>${source==='bank_statement'?'Statement Received On':'Value Observed On'}</label><input name="${source==='bank_statement'?'statement_received_date':'value_observed_date'}" type="date" value="${today()}" required></div><div class="field"><label>${isFin?'Outstanding Financing':'Value'}</label><input name="amount" type="number" min="0" required></div><div class="field"><label>Source</label><input value="${source==='bank_statement'?'Bank Statement':'Banking App'}" disabled></div></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save</button></div></form>`);$('cancelModal').onclick=closeModal;$('valuationForm').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));Object.assign(v,{instrument_id:instrumentId,value_type:valueType,source,status});await submitAndRefresh(e.target,status==='confirmed'?'confirmValuation':'saveValuation',{valuation:v},'Valuation saved and synced.')} }
async function saveSnapshot(month){if(!monthHasEnded(month))return toast('Month-end snapshot is available only after the selected month has ended.');if(!readyToClose(month))return toast('Required month-end balance and valuation inputs are still pending.');const status=canConfirmMonth(month)?'confirmed_closed':'provisional_closed';const label=status==='confirmed_closed'?'Confirmed Closed':'Provisional Closed';if(!confirm(`Save ${monthLabel(month)} as ${label} snapshot?`))return;const rows=estimateHoldingRows(month).map(r=>({instrument_id:r.instrument_id,amount:r.amount,value_basis:r.value_basis,notes:'Saved from app month-end workflow'}));await actionAndRefresh($('snapshotBtn'),'saveMonthSnapshot',{reporting_month:month,status,rows},'Saving…',`${label} month-end snapshot saved and synced.`)}
function openConnectionEdit(){modal(`<h2>Edit Private Connection</h2><form id="connEdit"><div class="field"><label>Apps Script URL</label><input name="endpoint" value="${esc(apiUrl())}" required></div><div class="field"><label>Replace Secret Token</label><input name="token" type="password" placeholder="Enter current or new token" required></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save & Test</button></div></form>`);$('cancelModal').onclick=closeModal;$('connEdit').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),old=[apiUrl(),token()];localStorage.setItem(K.endpoint,f.endpoint);localStorage.setItem(K.token,f.token);if(await syncData(false)){closeModal();toast('Connection updated.')}else{localStorage.setItem(K.endpoint,old[0]);localStorage.setItem(K.token,old[1]);toast('Original connection retained.')}}}
function openChangePin(){modal(`<h2>Change Local PIN</h2><form id="pinChange"><div class="field"><label>New PIN (4–6 digits)</label><input name="pin" inputmode="numeric" type="password" required pattern="[0-9]{4,6}"></div><div class="field"><label>Confirm New PIN</label><input name="pin2" inputmode="numeric" type="password" required pattern="[0-9]{4,6}"></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save PIN</button></div></form>`);$('cancelModal').onclick=closeModal;$('pinChange').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(f.pin!==f.pin2)return toast('PIN confirmation does not match.');await setPin(f.pin);closeModal();toast('Local PIN changed.')}}
function confirmClearLocal(){modal(`<h2>Disconnect this device?</h2><p class="hint">This removes locally saved portfolio data, connection settings and local PIN protection from this device. Your Google Sheet data will not be deleted.</p><div class="modal-actions"><button class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-danger" id="confirmClear">Clear Data & Disconnect</button></div>`);$('cancelModal').onclick=closeModal;$('confirmClear').onclick=()=>{closeModal();clearLocal()}}
function drawBalanceHistory(){if(!window.Chart||!$('balanceHistoryChart'))return;const months=closedMonths(),groups=[...new Set(months.flatMap(m=>Object.keys(monthlyGroupTotals(m))))],palette=[cssToken('--accent'),cssToken('--ink-3'),'color-mix(in srgb, var(--ink-3) 60%, transparent)','color-mix(in srgb, var(--accent) 40%, var(--surface))','color-mix(in srgb, var(--ink-3) 35%, transparent)','color-mix(in srgb, var(--accent) 20%, var(--surface))'];S.charts.balanceHistory=new Chart($('balanceHistoryChart'),{type:'bar',data:{labels:months.map(monthLabel),datasets:groups.map((g,i)=>({label:g,data:months.map(m=>monthlyGroupTotals(m)[g]||0),backgroundColor:palette[i%palette.length]}))},options:{responsive:true,maintainAspectRatio:false,plugins:{tooltip:{callbacks:{label:c=>S.masked?`${c.dataset.label}: Rp ••••••`:`${c.dataset.label}: ${compact(c.raw)}`}},legend:{position:'bottom'}},scales:{x:{stacked:true},y:{stacked:true,ticks:{callback:v=>S.masked?'••':compactAxis(v)}}}}})}
function drawGroupTrends(){if(!window.Chart||!$('groupTrendsChart'))return;const months=closedMonths(),groups=[...new Set(months.flatMap(m=>Object.keys(monthlyGroupTotals(m))))],palette=[cssToken('--accent'),cssToken('--ink-3'),'color-mix(in srgb, var(--ink-3) 60%, transparent)','color-mix(in srgb, var(--accent) 40%, var(--surface))','color-mix(in srgb, var(--ink-3) 35%, transparent)','color-mix(in srgb, var(--accent) 20%, var(--surface))'];S.charts.groupTrends=new Chart($('groupTrendsChart'),{type:'line',data:{labels:months.map(monthLabel),datasets:groups.map((g,i)=>({label:g,data:months.map(m=>monthlyGroupTotals(m)[g]||0),borderColor:palette[i%palette.length],backgroundColor:palette[i%palette.length],tension:.25}))},options:{responsive:true,maintainAspectRatio:false,plugins:{tooltip:{callbacks:{label:c=>S.masked?`${c.dataset.label}: Rp ••••••`:`${c.dataset.label}: ${compact(c.raw)}`}},legend:{position:'bottom'}},scales:{y:{ticks:{callback:v=>S.masked?'••':compactAxis(v)}}}}})}
function portfolioChartSeries(){
  const months=allMonths().filter(m=>m&&m!=='OPENING').sort();
  const actualMonths=closedMonths();
  const anchor=baselineAnchorMonth();
  const actual=months.map(m=>actualMonths.includes(m)?snapshotTotal(m):null);
  const baseline=months.map(m=>m<=anchor?(rowsAt(m).length?snapshotTotal(m):null):rowsTotal(baselineHoldingRows(m)));
  const updated=months.map(m=>{
    if(m<=latestClosed())return rowsAt(m).length?snapshotTotal(m):null;
    return rowsTotal(portfolioRowsForSelectedMonth(m));
  });
  return{months,actual,baseline,updated};
}
function drawForecast(){
  if(!window.Chart)return;
  const series=portfolioChartSeries();
  S.charts.forecast=new Chart($('forecastChart'),{type:'line',data:{labels:series.months.map(monthLabel),datasets:[{label:'Actual Portfolio Value',data:series.actual,borderColor:cssToken('--accent'),backgroundColor:cssToken('--accent'),borderWidth:2.5,pointRadius:2,tension:.25,spanGaps:false},{label:'Regular Baseline Forecast',data:series.baseline,borderColor:cssToken('--ink-3'),borderWidth:1.5,borderDash:[5,4],tension:.25,spanGaps:true},{label:'Updated Forecast',data:series.updated,borderColor:cssToken('--accent'),borderWidth:2,borderDash:[1.5,4],borderCapStyle:'round',tension:.25,spanGaps:true}]},options:{responsive:true,maintainAspectRatio:false,plugins:{tooltip:{callbacks:{label:c=>S.masked?`${c.dataset.label}: Rp ••••••`:`${c.dataset.label}: ${compact(c.raw)}`}},legend:{display:false}},scales:{x:{grid:{display:false},ticks:{color:cssToken('--ink-3')}},y:{grid:{color:cssToken('--line'),borderDash:[2,4]},ticks:{color:cssToken('--ink-3'),callback:v=>S.masked?'••':compactAxis(v)}}}}});
  const holder=$('forecastChart')?.closest('.chart-wrap');if(holder&&!holder.nextElementSibling?.classList.contains('chart-legend'))holder.insertAdjacentHTML('afterend',`<div class="chart-legend"><span class="actual"><i></i>Actual</span><span class="updated"><i></i>Updated forecast</span><span class="baseline"><i></i>Baseline</span></div>`);
}
function configureAdaptiveDetails(){const mobile=window.matchMedia('(max-width:719px)').matches;qa('.adaptive-details').forEach(d=>{d.open=!mobile})}



function destroyCharts(){Object.values(S.charts).forEach(c=>{try{c.destroy()}catch{}});S.charts={}}
document.addEventListener('click',touchSession);document.addEventListener('keydown',touchSession);document.addEventListener('touchstart',touchSession,{passive:true});document.addEventListener('mousemove',touchSession,{passive:true});document.addEventListener('visibilitychange',()=>{if(document.hidden&&isUnlocked())sessionStorage.setItem(K.away,String(Date.now()));else if(!document.hidden){const away=Date.now()-Number(sessionStorage.getItem(K.away)||0);if(away>AWAY_MS)lock()}});window.addEventListener('online',()=>backgroundSync(true));
if(window.matchMedia)window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(S.theme==='system'){applyTheme();if(S.data&&isUnlocked())renderApp()}});
window.addEventListener('load',()=>{applyTheme();registerPortosServiceWorker();const cached=getCache();if(cached&&localStorage.getItem(K.pin)){S.data=cached;S.month=currentAnalysisMonth();if(isUnlocked()){renderApp();backgroundSync(true)}else renderLock()}else renderPublic()});
