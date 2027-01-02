'use strict';
/* PortOS OS v13.11.2 — Monthly Financial Command Centre. */
const APP_VERSION='OS v13.11.2';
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
const S={data:null,page:'home',month:'',masked:localStorage.getItem(K.mask)==='1',txnExpanded:false,txnPage:0,sort:'date',filters:{type:'',account:'',category:'',costCentre:'',needsNote:false,query:''},charts:{},busy:false,syncing:false,theme:localStorage.getItem(K.theme)||'system',updateMessage:'Ready to check for updates.',updateAvailable:false,updateBusy:false,planScenario:'base'};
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
const today=()=>localDateString(new Date()), thisMonth=()=>localMonthString(new Date());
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
function cssToken(name){return getComputedStyle($('page')||document.documentElement).getPropertyValue(name).trim()}
function applyTheme(){const t=resolvedTheme();document.documentElement.dataset.theme=t;const meta=q('meta[name="theme-color"]');if(meta)meta.content=cssToken('--bg')||(t==='dark'?'#070f18':'#eef2f6');if(window.Chart){Chart.defaults.font.family=cssToken('--font')||'sans-serif';Chart.defaults.color=cssToken('--ink-3');Chart.defaults.borderColor=cssToken('--line');Chart.defaults.font.size=11}}
function setTheme(theme){S.theme=['system','light','dark'].includes(theme)?theme:'system';localStorage.setItem(K.theme,S.theme);applyTheme();if(S.data&&isUnlocked())renderApp()}

function toast(msg){$('toastHost').innerHTML=`<div class="toast">${esc(msg)}</div>`;clearTimeout(toast.timer);toast.timer=setTimeout(()=>{$('toastHost').innerHTML='';},2800)}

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
function baselineForecastValue(month){const anchor=baselineAnchorMonth();if(month<=anchor)return snapshotTotal(month);let total=snapshotTotal(anchor);periodsAfterTo(anchor,month).forEach(m=>{total+=planCashIncome(m)-plannedExpenseBaseline(m)-Object.values(plannedInstalments(m)).reduce((s,v)=>s+v,0)+plannedValuationReturnFor(m)});return total;}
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
function personalExpense(t){if(key(t.transaction_type)==='expense')return n(t.amount);if(key(t.transaction_type)==='split_bill')return n(t.my_share);if(key(t.transaction_type)==='card_refund')return -n(t.amount);return 0}
function transactionCategory(t){return maps().categories[key(t?.category_id)]||{}}
function isCommittedInvestmentExpense(t){return personalExpense(t)!==0&&key(transactionCategory(t).cost_centre)==='committed_investment'}
function consumptionExpense(t){const amount=personalExpense(t),cat=transactionCategory(t);return amount!==0&&bool(cat.include_in_spending_composition)&&key(cat.cost_centre)!=='committed_investment'?amount:0}
function committedInvestmentActual(month){return transactions(month).filter(isCommittedInvestmentExpense).reduce((s,t)=>s+personalExpense(t),0)}
function actualInvestmentTotal(month){return actualByType(month,'investment')+committedInvestmentActual(month)}
function reallocationDeltaForInstrument(t,instrumentId){if(key(t?.transaction_type)!=='reallocation')return 0;const id=key(instrumentId);return (key(t.to_instrument_id)===id?n(t.amount):0)-(key(t.from_instrument_id)===id?n(t.amount):0)}
function actualReallocationDelta(month,instrumentId){return transactions(month).filter(t=>key(t.transaction_type)==='reallocation').reduce((s,t)=>s+reallocationDeltaForInstrument(t,instrumentId),0)}
function actualReallocationRows(month,instrumentId){const id=key(instrumentId);return transactions(month).filter(t=>key(t.transaction_type)==='reallocation'&&(key(t.from_instrument_id)===id||key(t.to_instrument_id)===id))}
function effectiveReallocationFor(month,instrumentId){const rows=actualReallocationRows(month,instrumentId);return rows.length?rows.reduce((s,t)=>s+reallocationDeltaForInstrument(t,instrumentId),0):plannedReallocationFor(month,instrumentId)}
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
function recordedInto(month,instrumentId){return transactions(month).filter(t=>key(t.transaction_type)==='investment'&&key(t.instrument_id)===key(instrumentId)).reduce((s,t)=>s+n(t.amount),0)}
function plannedContributionFor(month,instrumentId){const target=key(instrumentId),actual=transactions(month).filter(t=>key(t.transaction_type)==='investment'&&key(t.instrument_id)===target).reduce((s,t)=>s+n(t.amount),0);if(actual>0)return actual;return instrumentPlanContribution(month,target)}
function plannedReallocationFor(month,instrumentId){const keys=planKeysForInstrument(instrumentId);return planRows(month,'reallocation').filter(p=>keys.includes(key(p.category_id))).reduce((s,p)=>s+n(p.planned_amount),0)}
function plannedValuationReturnFor(month){return planRows(month,'income').filter(p=>{const c=maps().categories[key(p.category_id)];return bool(c?.include_in_investment_earnings)&&!bool(c?.allow_transaction_entry)}).reduce((s,p)=>s+n(p.planned_amount),0)}
function activeValuationOnOrBefore(instrumentId,month,valueType){const periods=[...new Set((S.data?.assetValuations||[]).filter(v=>key(v.instrument_id)===key(instrumentId)&&key(v.value_type)===key(valueType)&&(v.reporting_month==='OPENING'||v.reporting_month<=month)).map(v=>v.reporting_month==='OPENING'?'':v.reporting_month))].sort();const p=periods.length?periods.at(-1)||'OPENING':'';return p?activeValuation(instrumentId,p,valueType):null}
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
      else if(method==='manual_market_value'){activityMonths.forEach(m=>{amount+=recordedInto(m,inst.instrument_id)+effectiveReallocationFor(m,inst.instrument_id)});basis='latest_value_plus_reallocation';}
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
// Spending expected by the end of the month, for each category: its plan, or what was spent when that is more. So an unplanned cost counts right away.
function expectedExpenses(month){
  const plan={},spent={},add=(to,id,amount)=>{id=key(id);to[id]=(to[id]||0)+amount};
  planRows(month,'expenses').forEach(p=>add(plan,p.category_id,n(p.planned_amount)));
  planRows(month,'sinking').filter(p=>key(p.plan_classification)==='draw'&&n(p.planned_amount)<0).forEach(p=>add(plan,p.category_id,Math.abs(n(p.planned_amount))));
  transactions(month).forEach(t=>{const amount=consumptionExpense(t);if(amount)add(spent,t.category_id,amount)});
  // A cost paid in a later month counts in the month it is paid, on top of that month's own plan, and no longer in the month it was planned for.
  const late={};plannedCosts().filter(c=>c.paidIn).forEach(c=>{if(c.month===month)plan[c.id]-=c.left;if(c.paidIn===month&&c.id in spent){spent[c.id]-=c.paid;late[c.id]=(late[c.id]||0)+c.paid}});
  return Object.fromEntries([...new Set([...Object.keys(plan),...Object.keys(spent)])].map(id=>[id,(id in plan?Math.max(plan[id],spent[id]||0):spent[id])+(late[id]||0)]));
}
function planExpenseUpdated(month){return Object.values(expectedExpenses(month)).reduce((s,v)=>s+v,0)}
// Instalments on something already counted at its full value (gold). They leave cash, and nothing you own goes up, so the total falls.
function plannedInstalments(month){const out={};planRows(month,'investments').filter(p=>key(maps().categories[key(p.category_id)]?.cost_centre)==='committed_investment').forEach(p=>{const id=key(p.category_id);out[id]=(out[id]||0)+n(p.planned_amount)});return out}
function expectedInstalments(month){
  const plan=plannedInstalments(month),paid={};transactions(month).filter(isCommittedInvestmentExpense).forEach(t=>{const id=key(t.category_id);paid[id]=(paid[id]||0)+personalExpense(t)});
  return[...new Set([...Object.keys(plan),...Object.keys(paid)])].reduce((s,id)=>s+Math.max(plan[id]||0,paid[id]||0),0);
}
// Investing without those instalments: the plan, or what was invested when that is more.
function expectedInvesting(month){return Math.max(planSum(month,'investments')-Object.values(plannedInstalments(month)).reduce((s,v)=>s+v,0),actualByType(month,'investment'))}
/* What was owed on the cards at the end of the last closed month. That money is still in cash, so the forecast takes it out once, in its first month.
   It is what is owed now, without the purchases and payments made since; those purchases are spending of their own month.
   Card payments that are still in the plan as spending pay a part of it, so that part is not taken out twice. A balance in your favour is left out. */
function cardDebtToPay(start,months){
  if(!start)return 0;const since=rows=>rows.filter(t=>t.reporting_month>start);
  const owed=startedCards().reduce((s,id)=>{const c=cardState(id);return s+c.owed+c.newCharges+cardSum(since(cardPayments(id)),t=>n(t.amount))-cardSum(since(cardCharges(id)),cardAmount)},0);
  return Math.max(0,owed-months.reduce((s,m)=>s+Math.max(0,expectedExpenses(m).credit_card||0),0));
}
function forecastCardDebt(){const f=forecastSeries();return cardDebtToPay(f.start,f.current.map(x=>x.month))}
function investmentForecast(month){const planned=planRows(month,'investments').reduce((s,p)=>s+n(p.planned_amount),0),actual=actualInvestmentTotal(month);return Math.max(planned,actual)}
function monthlyForecast(month){const income=planIncomeUpdated(month),expense=planExpenseUpdated(month),invest=investmentForecast(month),valuationReturn=plannedValuationReturnFor(month);const actualIncome=actualCashIncome(month),actualExpense=transactions(month).reduce((s,t)=>s+consumptionExpense(t),0),actualInvest=actualInvestmentTotal(month);return{income,expense,invest,valuationReturn,net:income-expense-invest,actualIncome,actualExpense,actualInvest,actualNet:actualIncome-actualExpense-actualInvest}}
function planAmount(month,section,categoryId,classification=''){return planRows(month,section).filter(p=>key(p.category_id)===key(categoryId)&&(!classification||key(p.plan_classification)===key(classification))).reduce((s,p)=>s+n(p.planned_amount),0)}
function thpForMonth(month){return planAmount(month,'income','salary')||GUARANTEED_THP}
function expenseRows(month){return transactions(month).filter(t=>personalExpense(t)!==0)}
function budgetFrameworkData(month){
  const centres={},byCategory={},ensure=id=>{id=key(id)||'unassigned';centres[id]=centres[id]||{id,label:costCentreLabel(id),consumption:0,cashOutflow:0,plan:0,cashPlan:0,categories:{}};return centres[id]};
  let consumption=0,cashOutflow=0;
  expenseRows(month).forEach(t=>{const id=key(t.category_id),cat=maps().categories[id]||{},cc=key(cat.cost_centre)||'unassigned',amt=personalExpense(t),isConsumption=bool(cat.include_in_spending_composition);cashOutflow+=amt;if(isConsumption)consumption+=amt;const c=ensure(cc);c.cashOutflow+=amt;if(isConsumption)c.consumption+=amt;c.categories[id]=c.categories[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,consumption:isConsumption};c.categories[id].cashOutflow+=amt;if(isConsumption)c.categories[id].actual+=amt;byCategory[id]=byCategory[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,costCentre:cc,consumption:isConsumption};byCategory[id].cashOutflow+=amt;if(isConsumption)byCategory[id].actual+=amt});
  const comparison=budgetComparisonAvailable(month);
  let consumptionPlan=0;
  planRows(month,'expenses').forEach(p=>{const id=key(p.category_id),cat=maps().categories[id]||{},cc=key(cat.cost_centre)||'unassigned',amt=n(p.planned_amount);consumptionPlan+=amt;const c=ensure(cc);c.plan+=amt;c.cashPlan+=amt;c.categories[id]=c.categories[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,consumption:true};c.categories[id].plan+=amt;byCategory[id]=byCategory[id]||{id,label:displayCat(id),actual:0,cashOutflow:0,plan:0,costCentre:cc,consumption:true};byCategory[id].plan+=amt});
  const goldPlan=planAmount(month,'investments','gold_instalment');if(goldPlan){const c=ensure('committed_investment');c.cashPlan+=goldPlan;c.categories.gold_instalment=c.categories.gold_instalment||{id:'gold_instalment',label:displayCat('gold_instalment'),actual:0,cashOutflow:0,plan:0,consumption:false};c.categories.gold_instalment.cashPlan=goldPlan}
  const thp=thpForMonth(month),incomePlan=planCashIncome(month),incomeActual=actualCashIncome(month);
  const investmentRows=planRows(month,'investments'),investmentPlan=investmentRows.reduce((s,p)=>s+n(p.planned_amount),0),investablePlan=investmentRows.filter(p=>key(p.category_id)!=='gold_instalment').reduce((s,p)=>s+n(p.planned_amount),0),investmentActual=actualInvestmentTotal(month),investableActual=actualByType(month,'investment');
  const cashOutflowPlan=consumptionPlan+goldPlan,totalSurplusPlan=incomePlan-cashOutflowPlan-plannedSinkingDraws(month),postInvestmentSurplusPlan=totalSurplusPlan-investablePlan,totalSurplusActual=incomeActual-cashOutflow,postInvestmentSurplusActual=totalSurplusActual-investableActual;
  const centreOrderIndex=id=>{const i=COST_CENTRE_ORDER.findIndex(x=>x[0]===id);return i<0?999:i};const centreList=Object.values(centres).filter(c=>c.consumption||c.cashOutflow||c.plan||c.cashPlan).sort((a,b)=>centreOrderIndex(a.id)-centreOrderIndex(b.id));
  return{month,comparison,centres,centreList,byCategory,consumption,cashOutflow,consumptionPlan,goldPlan,cashOutflowPlan,thp,cashOutflowVariance:cashOutflow-thp,incomePlan,incomeActual,investmentPlan,investablePlan,investmentActual,investableActual,totalSurplusPlan,totalSurplusActual,postInvestmentSurplusPlan,postInvestmentSurplusActual}
}
function planDeltaText(actual,plan){const diff=n(actual)-n(plan);if(Math.abs(diff)<1)return 'on plan';return diff>0?`${compact(diff)} over`:`${compact(Math.abs(diff))} under`}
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
function budgetKpiHtml(data){const showPlan=data.comparison,over=data.cashOutflow>data.thp;const surplusPct=budgetPct(data.postInvestmentSurplusActual,data.thp,'THP');return `<div class="grid grid-4 mobile-kpi-grid">${metric('Consumption',compact(data.consumption),showPlan?subParts(`Plan ${compact(data.consumptionPlan)}`,budgetPct(data.consumption,data.consumptionPlan,''),planDeltaText(data.consumption,data.consumptionPlan)):'Actual consumption only','neg')}${metric('Total Cash Outflow',compact(data.cashOutflow),subParts(`THP ${compact(data.thp)}`,budgetPct(data.cashOutflow,data.thp,''),over?'<strong class="neg">OVER</strong>':'<strong class="pos">OK</strong>'),over?'neg':'')}${metric('Post-Investment Surplus',compact(data.postInvestmentSurplusActual),subParts('Actual basis',surplusPct,showPlan?`Plan ${compact(data.postInvestmentSurplusPlan)}`:''),data.postInvestmentSurplusActual>=0?'pos':'neg')}</div>`}
function forecastSeries(){const months=(S.data?.monthlyPlan||[]).map(r=>r.reporting_month).filter(Boolean);const start=latestClosed(),fMonths=[...new Set(months.filter(m=>m>start))].sort();let base=snapshotTotal(start),updated=base-cardDebtToPay(start,fMonths);const baseline=[],current=[];fMonths.forEach(m=>{const regularIncome=planCashIncome(m),regularExpense=plannedExpenseBaseline(m),valuationReturn=plannedValuationReturnFor(m);base+=regularIncome-regularExpense-Object.values(plannedInstalments(m)).reduce((s,v)=>s+v,0)+valuationReturn;const f=monthlyForecast(m);updated+=f.income-f.expense-expectedInstalments(m)+f.valuationReturn;baseline.push({month:m,value:base});current.push({month:m,value:updated});});return{start,baseline,current}}
function groupLabelFor(id){if(id==='__receivables__')return 'Receivables';const m=maps(),a=m.accounts[key(id)],i=m.instruments[key(id)];const raw=key(i?.asset_group||a?.account_type||'other');if(raw==='gold'||raw==='market')return 'Market / Valuation Assets';if(raw==='cash')return 'Liquid Cash';return String(i?.asset_group||a?.account_type||'Other').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}
function forecastValue(month,series='current'){const f=forecastSeries();if(month<=f.start)return snapshotTotal(month);const row=f[series].find(x=>x.month===month);return row?row.value:totalForMonth(month)}
function projectedHoldingRows(month){const rows=estimateHoldingRows(month).map(r=>({...r}));if(month<=latestClosed())return rows;const delta=forecastValue(month,'current')-rows.reduce((s,r)=>s+n(r.amount),0);if(Math.abs(delta)>0.5){const cash=rows.find(r=>{const a=maps().accounts[key(r.instrument_id)];return a&&bool(a.include_in_liquid_cash)&&bool(a.include_in_quick_sum)})||rows.find(r=>{const a=maps().accounts[key(r.instrument_id)];return a&&bool(a.include_in_liquid_cash)});if(cash){cash.amount=n(cash.amount)+delta;cash.value_basis='updated_forecast_cash_adjustment'}else rows.push({instrument_id:'__forecast_adjustment__',amount:delta,value_basis:'updated_forecast_cash_adjustment'});}return rows}



// Loans are left out, because what you own now does not count them either.
function ytdStartValue(year){const jan=`${year}-01`;const previous=[...closedMonths()].filter(m=>m<jan).at(-1)||'OPENING';return rowsAt(previous).filter(r=>key(r.instrument_id)!=='__receivables__').reduce((s,r)=>s+n(r.amount),0)}

// A fund's gain is its value minus the value recorded before it, also across the turn of the year, without what was put in between the two.
function investmentEarningsYtd(year){const vals=S.data?.assetValuations||[], trans=S.data?.transactions||[];let total=trans.filter(t=>String(t.reporting_month).startsWith(year)&&key(t.transaction_type)==='income'&&bool(maps().categories[key(t.category_id)]?.include_in_investment_earnings)).reduce((s,t)=>s+n(t.amount),0);Object.values(maps().instruments).filter(i=>key(i.valuation_method)==='manual_market_value_confirmable').forEach(i=>{const months=[...new Set(vals.filter(v=>key(v.instrument_id)===key(i.instrument_id)&&String(v.reporting_month).startsWith(year)&&key(v.value_type)==='market_value').map(v=>v.reporting_month))].sort();months.forEach(m=>{const end=activeValuation(i.instrument_id,m,'market_value'),prev=activeValuationOnOrBefore(i.instrument_id,addMonths(m,-1),'market_value');if(end&&prev){const from=prev.reporting_month==='OPENING'?'':prev.reporting_month,since=trans.filter(t=>t.reporting_month>from&&t.reporting_month<=m),contrib=since.filter(t=>key(t.transaction_type)==='investment'&&key(t.instrument_id)===key(i.instrument_id)).reduce((s,t)=>s+n(t.amount),0),realloc=since.reduce((s,t)=>s+reallocationDeltaForInstrument(t,i.instrument_id),0);total+=n(end.amount)-n(prev.amount)-contrib-realloc;}})});return total}
function canConfirmMonth(month){const required=Object.values(maps().instruments).filter(i=>bool(i.required_for_month_close));return readyToClose(month)&&required.every(i=>{const method=key(i.valuation_method);if(method==='manual_market_value_confirmable')return !!activeValuation(i.instrument_id,month,'market_value')&&key(activeValuation(i.instrument_id,month,'market_value').status)==='confirmed';if(method==='manual_gold_gross_with_financing')return !!activeValuation(i.instrument_id,month,'outstanding_financing')&&key(activeValuation(i.instrument_id,month,'outstanding_financing').status)==='confirmed';return true})}
function readyToClose(month){const liquid=Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash));const balances=S.data?.accountBalances||[];const balanceOk=liquid.every(a=>balances.some(b=>b.reporting_month===month&&key(b.account_id)===key(a.account_id)&&n(b.actual_balance)>=0));const required=Object.values(maps().instruments).filter(i=>bool(i.required_for_month_close));const valueOk=required.every(i=>{const t=key(i.valuation_method)==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';return !!activeValuation(i.instrument_id,month,t)});return balanceOk&&valueOk}
function renderPublic(){destroyCharts();$('publicShell').innerHTML=`<div class="public-screen"><div class="public-card"><div class="brand-panel"><h1>Port<span class="brand-accent">OS</span></h1><p>Connect your authorised private data source to load your portfolio dashboard.</p></div><form class="setup-form" id="connectForm"><div class="field"><label>Apps Script Web App URL</label><input name="endpoint" required autocomplete="off" placeholder="Paste your v13 Apps Script deployment URL"></div><div class="field"><label>Secret Token</label><input name="token" required type="password" placeholder="Stored only on this authorised device"></div><div class="field"><label>Create Local PIN (4–6 digits)</label><input name="pin" required type="password" pattern="[0-9]{4,6}" inputmode="numeric"></div><div class="field"><label>Confirm PIN</label><input name="pin2" required type="password" pattern="[0-9]{4,6}" inputmode="numeric"></div><button class="btn btn-primary wide" type="submit">Connect Securely</button><p class="hint">No personal accounts, categories, balances or assumptions are stored in this public application source.</p></form></div></div>`;$('app').classList.add('hidden');q('#connectForm').onsubmit=connectFirstUse}
async function connectFirstUse(e){e.preventDefault();const f=new FormData(e.target),endpoint=String(f.get('endpoint')).trim(),tok=String(f.get('token')).trim(),pin=String(f.get('pin')).trim();if(pin!==String(f.get('pin2')).trim())return toast('PIN confirmation does not match.');if(!/^\d{4,6}$/.test(pin))return toast('Use a 4–6 digit PIN.');localStorage.setItem(K.endpoint,endpoint);localStorage.setItem(K.token,tok);try{const d=await post('getAll');saveCache(d);await setPin(pin);S.month=currentAnalysisMonth();renderApp();toast('Device connected and locally protected.')}catch(err){localStorage.removeItem(K.endpoint);localStorage.removeItem(K.token);toast(err.message)}}
function renderLock(){destroyCharts();$('app').classList.add('hidden');$('publicShell').innerHTML='';$('lockHost').innerHTML=`<div class="lock-screen"><div class="lock-card"><div class="brand-panel"><h1>Port<span class="brand-accent">OS</span></h1><p>Private data on this device is locked</p></div><form class="lock-form" id="unlockForm"><div class="field"><label>Enter PIN</label><input name="pin" class="pin-input" maxlength="6" inputmode="numeric" type="password" required autofocus></div><button class="btn btn-primary wide">Unlock</button><div class="form-actions"><button type="button" class="btn btn-ghost" id="forgetDevice">Disconnect device</button></div></form></div></div>`;q('#unlockForm').onsubmit=async e=>{e.preventDefault();const pin=new FormData(e.target).get('pin');if(await verifyPin(String(pin))){unlock();S.data=getCache();if(!S.data){await syncData(false);S.data=getCache()}S.month=S.month||currentAnalysisMonth();renderApp();backgroundSync(true)}else toast('Incorrect PIN.')};q('#forgetDevice').onclick=()=>confirmClearLocal()}
function navigateToPage(page){resetCardView();showPage(page)}
function renderApp(){applyTheme();if(!S.data){renderPublic();return}if(!isUnlocked()){renderLock();return}$('publicShell').innerHTML='';$('lockHost').innerHTML='';$('app').classList.remove('hidden');renderNav();renderTopbar();renderPage();$('fab').classList.remove('hidden');$('fab').innerHTML=uiIcon('plus');$('fab').onclick=()=>openTransactionMenu()}
function renderNav(){
  const button=(id,icon,label,active)=>`<button class="nav-btn ${active?'active':''}" data-page="${id}" ${active?'aria-current="page"':''}>${icon?`<span class="nav-icon">${uiIcon(icon)}</span>`:''}<span>${label}</span></button>`;
  const tab=currentTab(),shown=S.cardView&&S.cardView.type!=='cash'?'cards':S.page;
  $('mobileNav').innerHTML=HOME_TABS.map(([id,icon,label])=>button(id,icon,label,tab===id)).join('');
  $('sidebar').innerHTML=sideMenuHtml((id,label)=>button(id,'',label,shown===id),shown);bindSideMenu();
  qa('[data-page]').forEach(b=>b.onclick=()=>navigateToPage(b.dataset.page));
}
function renderTopbar(){const title=cardViewTitle()||pageTitle(S.page),steps=(S.cardStack||[]).length,back=steps||!HOME_TABS.some(t=>t[0]===S.page)?`<button type="button" class="icon-btn topbar-back ${steps?'':'topbar-back-menu'}" id="backBtn" title="Back" aria-label="Back">${uiIcon('chevronLeft')}</button>`:'',hasMonth=(!S.cardView||S.cardView.type==='cash')&&MONTH_PAGES.includes(S.page),monthTools=hasMonth?`<div class="topbar-month">${monthNavigator()}</div>`:'';$('topbar').innerHTML=`<div class="topbar-context">${back}<div class="mobile-page-label" title="${esc(title)}" aria-label="${esc(title)}">${esc(title)}</div><div class="topbar-title"><h1>${esc(title)}</h1><p>${S.data?.lastSync?`Synced ${syncTimeLabel(S.data.lastSync)}`:'Private data loaded'}</p></div>${monthTools}</div><div class="header-actions"><button class="btn btn-primary desktop-record" id="desktopRecord">${uiIcon('plus')} Record activity</button><button class="icon-btn" title="${S.masked?'Show':'Hide'} values" aria-label="${S.masked?'Show':'Hide'} values" id="maskBtn">${uiIcon(S.masked?'eyeOff':'eye')}</button><button class="icon-btn sync-control ${S.syncing?'syncing':''}" title="Sync" aria-label="Sync" id="syncBtn" data-sync-control aria-busy="${S.syncing?'true':'false'}"><span class="sync-glyph">${uiIcon('sync')}</span></button><button class="icon-btn" title="Lock" aria-label="Lock" id="lockBtn">${uiIcon('lock')}</button></div>`;if($('backBtn'))$('backBtn').onclick=goBack;if($('desktopRecord'))$('desktopRecord').onclick=openTransactionMenu;if($('maskBtn'))$('maskBtn').onclick=()=>{S.masked=!S.masked;localStorage.setItem(K.mask,S.masked?'1':'0');renderApp()};if($('syncBtn')){$('syncBtn').onclick=()=>syncData(true);$('syncBtn').disabled=S.syncing}if($('lockBtn'))$('lockBtn').onclick=lock}
function planScenarioControlHtml(){const scenario=currentPlanScenario();return `<div class="plan-scenario-block"><div class="plan-scenario-label">Projection scenario</div><div class="plan-scenario-toggle segmented glass" role="group" aria-label="Projection scenario"><button class="small-btn ${scenario==='base'?'primary':''}" data-plan-scenario="base">Base plan</button><button class="small-btn ${scenario==='guaranteed_only'?'primary':''}" data-plan-scenario="guaranteed_only">Guaranteed income only</button></div><div class="plan-scenario-help">Base includes all planned income streams. Guaranteed only excludes variable compensation from projections.</div></div>`}
function scenarioBannerHtml(){return currentPlanScenario()==='base'?'':`<div class="scenario-banner"><span><strong>Scenario: guaranteed income only</strong> — variable compensation excluded from all projections.</span><button class="small-btn" id="resetPlanScenario">Reset to base plan</button></div>`}
function setPlanScenario(value){S.planScenario=value==='guaranteed_only'?'guaranteed_only':'base';renderPage()}
function bindPlanScenarioControl(){qa('[data-plan-scenario]').forEach(b=>b.onclick=()=>setPlanScenario(b.dataset.planScenario))}
function applyScenarioBanner(){if(S.cardView||!['home','monthly','portfolio'].includes(S.page))return;const html=scenarioBannerHtml();if(!html)return;$('page').insertAdjacentHTML('afterbegin',html);if($('resetPlanScenario'))$('resetPlanScenario').onclick=()=>setPlanScenario('base')}
function renderPage(){
  destroyCharts();
  const look=`page look page-${S.cardView?'card':S.page}`;
  if($('page').className!==look){$('page').className=look;applyTheme()}
  if(S.cardView){renderCardView();if(S.cardView&&wideScreen.matches)deskCardView();return}
  ((wideScreen.matches&&deskPages()[S.page])||{home:renderHome,transactions:renderTransactions,all:renderAll,budgets:renderBudgets,investments:renderInvestments,portfolio:renderPortfolio,monthly:renderMonthly,settings:renderSettings,owed:renderOwed,update:renderUpdate}[S.page]||renderHome)();
  applyScenarioBanner();
}
function metric(label,value,sub,cls=''){return `<div class="card metric"><div class="metric-label">${esc(label)}</div><div class="metric-value ${cls}">${value}</div><div class="metric-sub">${sub||''}</div></div>`}
function dashboardAlertHtml(month){const alerts=[...dashboardAlerts(month),...dashboardInstitutionSummaryData(month).alerts];return alerts.length?`<div class="dashboard-alerts">${alerts.map(a=>a.open?`<button type="button" class="alert ${a.level} alert-open" data-open="${a.open}">${uiIcon('alert')}<span>${esc(a.text)}</span>${uiIcon('chevronRight')}</button>`:`<div class="alert ${a.level}">${uiIcon('alert')}<span>${esc(a.text)}</span></div>`).join('')}</div>`:''}
function privateNumberSetting(name){const raw=settings()?.[name];if(raw===undefined||raw===null||String(raw).trim()==='')return null;const value=Number(String(raw).replace(/,/g,''));return Number.isFinite(value)?value:null}
function availableToDeployData(month){const liquid=balancesForMonth(month),bniId=key(accountIdByName('BNI Saving'))||'bni_saving',bni=liquid[bniId]||{amount:0,anchor:'',confirmed:false},reserve=privateNumberSetting('emergency_reserve_target'),costs=plannedCostsAhead(month);return{bniId,bni,reserve,costs,available:reserve===null?null:bni.amount-reserve-costs.reduce((s,c)=>s+c.amount,0),basis:'Planned basis'}}
function availableToDeployHtml(month){const d=availableToDeployData(month),configured=d.reserve!==null,value=configured?compact(d.available):'—';return `<div class="card available-deploy-card"><div class="card-head"><div><p>BNI Saving after your emergency reserve and planned costs</p></div><span class="badge ${configured?'prov':'warn'}">${configured?esc(d.basis):'Setup required'}</span></div><div class="available-deploy-value ${configured&&d.available<0?'neg':''}">${value}</div><div class="available-deploy-rows"><div class="row"><div class="row-label">BNI Saving<div class="row-sub">${d.bni.confirmed?'Reconciled for this month':`Calculated from ${d.bni.anchor?monthLabel(d.bni.anchor):'available history'}`}</div></div><div class="row-val">${compact(d.bni.amount)}</div></div><div class="row"><div class="row-label">Emergency reserve target</div><div class="row-val">${configured?compact(d.reserve):'Not configured'}</div></div>${d.costs.map(c=>`<div class="row"><div class="row-label">${esc(c.label)}, ${esc(monthLabel(c.month))}<div class="row-sub">Planned cost, held back until you pay it</div></div><div class="row-val">${compact(c.amount)}</div></div>`).join('')}</div>${configured?'':`<div class="available-deploy-warning">Add an emergency reserve target in the Settings sheet to use this figure for deployment decisions.</div>`}</div>`}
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
  accounts.forEach(a=>{const name=dashboardInstitutionName(a.institution),g=groups[name],id=key(a.account_id),live=liquid[id]||{amount:0,anchor:'',confirmed:false};if(!g){alerts.push({level:'warn',text:`The list by institution cannot place cash account ${a.display_name||a.account_id} under BNI, BPJS, BRI, BSI, Mandiri or Cash.`});return}const amount=n(live.amount);g.cashSubtotal+=amount;principalTotal+=amount;g.holdings.push({id,label:a.display_name||a.account_id,amount,kind:'cash',basis:dashboardCashBalanceBasis(id,month,live)})});
  const closed=closedMonths().at(-1)||'';
  if(closed){dashboardRecordedInvestmentRows(closed,month).forEach(r=>{
    const id=key(r.instrument_id),inst=maps().instruments[id],amount=n(r.amount);
    if(!inst){if(id==='__receivables__')return;if(Math.abs(amount)>0.000001)alerts.push({level:'warn',text:`${dashboardHoldingLabel(id)} (${compact(amount)}) has no institution mapping and is left out of the total by institution.`});return}
    const name=dashboardInstitutionName(inst.institution),g=groups[name];
    if(!g){if(Math.abs(amount)>0.000001)alerts.push({level:'warn',text:`The list by institution cannot place ${inst.display_name||inst.instrument_id} under BNI, BPJS, BRI, BSI, Mandiri or Cash.`});return}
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
function bindDashboardRecent(){qa('[data-edit]').forEach(b=>b.onclick=()=>openEditTransaction(b.dataset.edit));qa('[data-delete]').forEach(b=>b.onclick=()=>deleteTransaction(b.dataset.delete,b));qa('[data-reimburse]').forEach(b=>b.onclick=()=>openReimbursement(b.dataset.reimburse))}


function monthHasEnded(month){return isPastMonth(month)}
function snapshotStatus(month){const states=rawRowsAt(month).map(r=>key(r.status));return states.includes('confirmed_closed')?'confirmed_closed':states.includes('provisional_closed')?'provisional_closed':''}
function snapshotBasisLabel(month){if(!month||month==='OPENING')return 'Opening baseline';const status=snapshotStatus(month);if(status==='confirmed_closed')return `${monthLabel(month)} actual`;if(status==='provisional_closed')return `${monthLabel(month)} provisional`;if(rawRowsAt(month).length)return `${monthLabel(month)} snapshot`;if(month>latestClosed())return `${monthLabel(month)} updated forecast`;return `${monthLabel(month)} snapshot`}
function monthValueBasisLabel(month){if(!month||month==='OPENING')return 'Opening baseline';if(rawRowsAt(month).length)return snapshotBasisLabel(month);const status=selectedMonthStatus(month);if(status==='future')return `${monthLabel(month)} forecast plan`;if(status==='current')return `${monthLabel(month)} updated forecast`;return month>latestClosed()?`${monthLabel(month)} updated forecast`:`${monthLabel(month)} snapshot`}

function dashboardAlerts(month=S.month){const out=[];if(monthWaiting())out.push({level:'warn',open:'update',text:`${monthLabel(monthWaiting())} still needs its balances and values.`});return out}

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
function portfolioBasisDescription(month){const status=selectedMonthStatus(month),basis=monthValueBasisLabel(month);if(status==='future')return 'Future forecast plan based on planned contributions, carried-forward values and forecast assumptions.';if(status==='current')return 'Updated Forecast combining recorded activity, latest values and selected-month plan assumptions.';if(snapshotStatus(month)==='provisional_closed')return 'Provisional month-end position pending final statement confirmation.';if(snapshotStatus(month)==='confirmed_closed')return 'Confirmed closed month-end position.';return `${basis}.`}
function planBasisLabel(month){return `${monthLabel(month)} baseline plan`}
function renderPortfolio(){
  const showPlan=budgetComparisonAvailable(S.month),planRowsList=showPlan?baselineHoldingRows(S.month):[];
  const currentRows=portfolioRowsForSelectedMonth(S.month),prev=S.month>latestClosed()?beforePlannedMonth(S.month):beforeMonth(S.month),selectedTotal=rowsTotal(currentRows),baselineTotal=showPlan?rowsTotal(planRowsList):0,variance=showPlan?selectedTotal-baselineTotal:0,variancePct=baselineTotal?variance/baselineTotal*100:0,prevRows=prev?portfolioRowsForSelectedMonth(prev):[],prevTotal=prev?rowsTotal(prevRows):0,mom=selectedTotal-prevTotal,momPct=prevTotal?mom/prevTotal*100:0,selectedBasis=monthValueBasisLabel(S.month),prevBasis=monthValueBasisLabel(prev),forecast=wideScreen.matches?null:forecastData(),kind=deskKind(),liquidTotal=Object.values(monthlyLiquidBalances(S.month)).reduce((sum,x)=>sum+n(x.amount),0),regularExpense=planSum(S.month,'expenses'),emergencyMultiple=regularExpense?liquidTotal/regularExpense:0;
  const planMetric=showPlan?metric('Variance vs plan',compact(variance),`<strong class="${variance>=0?'pos':'neg'}">${pct(variancePct)}</strong> · vs ${planBasisLabel(S.month)}`,variance>=0?'pos':'neg'):'';
  $('page').innerHTML=`<div class="page-header page-context"><div><p>Your forecast, what you can invest and what you own</p></div></div>${planScenarioControlHtml()}<div class="basis-card card"><div><div class="basis-title">${esc(monthLabel(S.month))} · ${esc(selectedBasis.replace(monthLabel(S.month),'').replace(/^\s+/,'')||selectedBasis)}</div><div class="basis-text">${esc(portfolioBasisDescription(S.month))}</div></div></div><div class="grid ${showPlan?'grid-4':'grid-3'} mobile-kpi-grid">${metric('Month value',compact(selectedTotal),selectedBasis)}${planMetric}${metric('Change vs previous month',compact(mom),`<strong class="${mom>=0?'pos':'neg'}">${pct(momPct)}</strong> · vs ${prevBasis}`,mom>=0?'pos':'neg')}${metric('Emergency fund',regularExpense?mult(emergencyMultiple):'—','Liquid cash ÷ monthly planned expenses',emergencyMultiple>=6?'pos':'')}</div>${wideScreen.matches?'':`<div class="section-title">Forecast</div><div class="card portfolio-forecast"><div class="desk-chart-head">${forecastSwitch()}</div>${kind==='cash'?`<div id="deskSide" class="desk-side-row" aria-live="polite">${forecastSideHtml(forecast,kind)}</div>`:''}${forecastChartHtml(forecast,kind)}${kind==='cash'?reserveNote(forecast):''}</div>`}<div class="portfolio-deploy"><div class="section-title">You can invest now <span>BNI Saving only</span></div>${availableToDeployHtml(currentAnalysisMonth())}</div><div class="portfolio-own"><div class="section-title">What you own</div>${holdingsHtml(S.month)}${plannedInCashNote(S.month)}${forecastNotes(S.month)}${monthValuesHtml(S.month)}</div>`;
  bindMonthNav();bindPlanScenarioControl();bindMonthValues();if(forecast)bindForecast(forecast,kind)
}
function beforePlannedMonth(month){const arr=allMonths().filter(m=>m<month);return arr.at(-1)||latestClosed()}
function monthNavigator(){return `<div class="month-switch glass"><button type="button" aria-label="Previous month" id="prevMonth">${uiIcon('chevronLeft')}</button><div class="month-pill">${monthLabel(S.month)}</div><button type="button" aria-label="Next month" id="nextMonth">${uiIcon('chevronRight')}</button></div>`}
function bindMonthNav(){if($('prevMonth'))$('prevMonth').onclick=()=>setMonth(-1);if($('nextMonth'))$('nextMonth').onclick=()=>setMonth(1)}
const reportMoney=v=>{const x=Math.round(n(v));return `${x<0?MINUS:''}Rp ${Math.abs(x).toLocaleString('en-US')}`};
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




function addMonths(month,offset){const [y,m]=month.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+offset,1));return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`}

const monthlyDetailsState={month:null,open:new Map()};
function mfcSection(id,title,html,opened=false){
  const state=monthlyDetailsState.open.get(id);
  return `<details id="${id}" data-mfc-section class="adaptive-details mfc-details"${(state??opened)?' open':''}><summary>${title}</summary><div class="mfc-detail-body">${html}</div></details>`;
}
// overTone: the fill class to use past 100%. Overshooting is bad for a spending
// envelope ('bad') and good for a contribution target ('pos'), so the caller says which.
// A value with its percentage beside it, over a bar. The shared shape of every command-centre card.
function mfcCapture(page,month){
  if(monthlyDetailsState.month!==month){monthlyDetailsState.month=month;monthlyDetailsState.open.clear();return null}
  if(!page.querySelector('#mfc-figures'))return null;
  for(const d of page.querySelectorAll('details[data-mfc-section]'))monthlyDetailsState.open.set(d.id,d.open);
  return window.scrollY;
}
function mfcBindMonthly(page,scrollY){
  for(const d of page.querySelectorAll('details[data-mfc-section]'))d.addEventListener('toggle',()=>{if(d.isConnected)monthlyDetailsState.open.set(d.id,d.open)});
  if(scrollY!==null&&window.scrollY!==scrollY)window.scrollTo({left:0,top:scrollY,behavior:'instant'});
}
function tidyBudgetLabels(){
  qa('.budget-framework-card .metric-label').forEach(el=>{const labels={'Total Cash Outflow':'Total cash outflow','Post-Investment Surplus':'Surplus after investing'};el.textContent=labels[el.textContent]||el.textContent});
  qa('.budget-framework-card .metric-sub strong').forEach(el=>{if(el.textContent==='OK')el.textContent='within plan';else if(el.textContent==='OVER')el.textContent='over plan'});
}
function renderMonthly(){
  const page=$('page'),month=S.month,f=monthlyForecast(month),budget=budgetFrameworkData(month),tx=transactions(month),scrollY=mfcCapture(page,month);
  page.innerHTML=`<div class="page-header page-context"><div><p>${isCurrentMonth(month)?'In progress · actual activity plus remaining plan':'Monthly reporting view'}</p></div></div>
  <section id="mfc-figures"><h2 class="section-title">Actual and forecast</h2><div class="grid grid-4 mobile-kpi-grid">${metric('Income',compact(f.actualIncome),`Forecast: ${compact(f.income)}`,f.actualIncome>=0?'pos':'')}${metric('Expenses',compact(f.actualExpense),`Forecast: ${compact(f.expense)}`)}${metric('Invested',compact(f.actualInvest),`Forecast: ${compact(f.invest)}`,'blue')}${metric('Net cash flow',compact(f.actualNet),`Forecast: ${compact(f.net)}`,f.actualNet>=0?'pos':'neg')}</div></section>
  <h2 class="section-title">Budget framework</h2><div class="budget-framework-card">${budgetKpiHtml(budget)}</div>
  ${spendingComparisonHtml(month)}
  <section class="mfc-analysis"><h2 class="section-title">Money in and invested</h2>${mfcSection('mfc-income','Income breakdown',`<div class="card">${breakdown(tx.filter(t=>key(t.transaction_type)==='income'),'category_id')}</div>`)}
  ${mfcSection('mfc-investment','Investments, transfers and reallocation',`<div class="card">${investmentTransferHtml(tx)}</div>`)}</section>`;
  tidyBudgetLabels();bindMonthNav();bindOpen();mfcBindMonthly(page,scrollY);
}
function expenseComposition(month){const items={},centres={};transactions(month).forEach(t=>{const amt=personalExpense(t);if(amt!==0){const id=key(t.category_id),cat=maps().categories[id]||{},cc=key(cat.cost_centre)||'unassigned';if(bool(cat.include_in_spending_composition)){items[id]=(items[id]||0)+amt;centres[cc]=(centres[cc]||0)+amt}}});const total=Object.values(items).reduce((a,b)=>a+b,0);let list=Object.entries(items).map(([category,amount])=>({category,amount,share:total?amount/total*100:0})).sort((a,b)=>b.amount-a.amount);let costCentreList=Object.entries(centres).map(([centre,amount])=>({centre,label:costCentreLabel(centre),amount,share:total?amount/total*100:0})).sort((a,b)=>{const ia=COST_CENTRE_ORDER.findIndex(x=>x[0]===a.centre),ib=COST_CENTRE_ORDER.findIndex(x=>x[0]===b.centre);return (ia<0?999:ia)-(ib<0?999:ib)});return{items,total,list,costCentreItems:centres,costCentreList}}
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
  modal(`<h2>Update market value</h2><p class="hint">Only for the value by institution on Investments. The principal, the forecast and saved months do not change.</p><form id="marketReconciliationForm"><div class="modal-grid cols-2"><div class="field"><label>Investment</label><input value="${esc(instrument.display_name||instrument.instrument_id)}" disabled></div><div class="field"><label>Reporting month</label><input value="${esc(monthLabel(month))}" disabled></div><div class="field"><label>Market value (Rp)</label><input name="amount" type="number" min="0" step="1" inputmode="numeric" value="${current?esc(current.amount):''}" required></div><div class="field"><label>Observed on</label><input value="${today()}" disabled></div></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">Save market value</button></div></form>`);
  $('cancelModal').onclick=closeModal;
  $('marketReconciliationForm').onsubmit=async e=>{
    e.preventDefault();
    const raw=e.target.elements.amount.value;
    if(!raw.trim()||!Number.isFinite(Number(raw))||Number(raw)<0)return toast('Enter a valid non-negative market value.');
    const valuation={instrument_id:id,reporting_month:month,value_type:RECONCILIATION_VALUE_TYPE,amount:raw,status:'confirmed',source:'banking_app',value_observed_date:today(),notes:'Market value for institution reconciliation'};
    await submitAndRefresh(e.target,'saveValuation',{valuation},'Market value saved and synced.');
  };
}
function openConnectionEdit(){modal(`<h2>Edit Private Connection</h2><form id="connEdit"><div class="field"><label>Apps Script URL</label><input name="endpoint" value="${esc(apiUrl())}" required></div><div class="field"><label>Replace Secret Token</label><input name="token" type="password" placeholder="Enter current or new token" required></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save & Test</button></div></form>`);$('cancelModal').onclick=closeModal;$('connEdit').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),old=[apiUrl(),token()];localStorage.setItem(K.endpoint,f.endpoint);localStorage.setItem(K.token,f.token);if(await syncData(false)){closeModal();toast('Connection updated.')}else{localStorage.setItem(K.endpoint,old[0]);localStorage.setItem(K.token,old[1]);toast('Original connection retained.')}}}
function openChangePin(){modal(`<h2>Change Local PIN</h2><form id="pinChange"><div class="field"><label>New PIN (4–6 digits)</label><input name="pin" inputmode="numeric" type="password" required pattern="[0-9]{4,6}"></div><div class="field"><label>Confirm New PIN</label><input name="pin2" inputmode="numeric" type="password" required pattern="[0-9]{4,6}"></div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-primary">Save PIN</button></div></form>`);$('cancelModal').onclick=closeModal;$('pinChange').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(f.pin!==f.pin2)return toast('PIN confirmation does not match.');await setPin(f.pin);closeModal();toast('Local PIN changed.')}}
function confirmClearLocal(){modal(`<h2>Disconnect this device?</h2><p class="hint">This removes locally saved portfolio data, connection settings and local PIN protection from this device. Your Google Sheet data will not be deleted.</p><div class="modal-actions"><button class="btn btn-ghost" id="cancelModal">Cancel</button><button class="btn btn-danger" id="confirmClear">Clear Data & Disconnect</button></div>`);$('cancelModal').onclick=closeModal;$('confirmClear').onclick=()=>{closeModal();clearLocal()}}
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



function destroyCharts(){Object.values(S.charts).forEach(c=>{try{c.destroy()}catch{}});S.charts={}}
document.addEventListener('click',touchSession);document.addEventListener('keydown',touchSession);document.addEventListener('touchstart',touchSession,{passive:true});document.addEventListener('mousemove',touchSession,{passive:true});document.addEventListener('visibilitychange',()=>{if(document.hidden&&isUnlocked())sessionStorage.setItem(K.away,String(Date.now()));else if(!document.hidden){const away=Date.now()-Number(sessionStorage.getItem(K.away)||0);if(away>AWAY_MS)lock()}});window.addEventListener('online',()=>backgroundSync(true));
if(window.matchMedia)window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(S.theme==='system'){applyTheme();if(S.data&&isUnlocked())renderApp()}});
window.addEventListener('load',()=>{applyTheme();registerPortosServiceWorker();const cached=getCache();if(cached&&localStorage.getItem(K.pin)){S.data=cached;S.month=currentAnalysisMonth();if(isUnlocked()){renderApp();backgroundSync(true)}else renderLock()}else renderPublic()});
// Irregular costs in the plan, oldest first, with what is not paid yet (left). Payments in a cost's own month lower it.
// A cost with a fixed amount (behaviour "fixed", such as a car service) without any payment in its month stays open for three more months. A payment then settles the oldest open cost first (paidIn, paid), also when it is less than planned.
// What is left of any other cost, or of a cost paid in part, ends with its month.
const COSTS_AHEAD=3;
function plannedCosts(){
  const planned={},paid={},out=[],open={},months=[...new Set((S.data?.monthlyPlan||[]).filter(p=>key(p.section)==='sinking').map(p=>p.reporting_month).filter(Boolean))].sort();
  months.forEach(m=>planRows(m,'sinking').filter(p=>key(p.plan_classification)==='draw'&&n(p.planned_amount)<0).forEach(p=>{const id=key(p.category_id);(planned[id]=planned[id]||{})[m]=(planned[id][m]||0)+Math.abs(n(p.planned_amount))}));
  (S.data?.transactions||[]).forEach(t=>{const id=key(t.category_id);if(planned[id]){paid[id]=paid[id]||{};paid[id][t.reporting_month]=(paid[id][t.reporting_month]||0)+personalExpense(t)}});
  Object.keys(planned).forEach(id=>{
    const fixed=key(maps().categories[id]?.behaviour)==='fixed',all=[...new Set([...Object.keys(planned[id]),...Object.keys(paid[id]||{})])].sort();let late=[];
    all.forEach(month=>{
      let money=Math.max(0,paid[id]?.[month]||0);
      late=late.filter(c=>{if(addMonths(c.month,COSTS_AHEAD)<month)return false;if(money<=0)return true;c.paid=Math.min(money,c.left);c.paidIn=month;money-=c.paid;return false});
      if(!planned[id][month])return;
      const cost={id,month,left:Math.max(0,planned[id][month]-money),late:fixed&&money<=0,paidIn:'',paid:0};out.push(cost);if(cost.late)late.push(cost);
    });
  });
  return out.sort((a,b)=>a.month.localeCompare(b.month));
}
// Held back in You can invest now: what is not paid yet of this month, the next three, and late costs.
function plannedCostsAhead(month){
  return plannedCosts().filter(c=>c.left&&c.month<=addMonths(month,COSTS_AHEAD)&&(c.month>=month||c.late&&addMonths(c.month,COSTS_AHEAD)>=month&&!(c.paidIn&&c.paidIn<=month))).map(c=>({month:c.month,label:displayCat(c.id),amount:c.left}));
}
