'use strict';
/* PortOS credit cards. Loaded before app.js and uses its helpers.
   Rules: a purchase is spending on its own date, a payment is a transfer, and a bill is only what the bank printed. */

const CARD_CHARGE_TYPES=['expense','split_bill','card_refund'];
const CARD_BASE_LABELS={instalment:'Instalment',subscription:'Subscription',yearly:'Yearly charge',fee:'Interest and fees'};

/* ---------- Dates ---------- */
const cardDay=v=>String(v||'').slice(0,10);
const cardLastDay=month=>{const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate()};
const cardAddMonths=(month,count)=>{const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+count,1)).toISOString().slice(0,7)};
const cardDateIn=(month,day)=>`${month}-${pad2(Math.min(day,cardLastDay(month)))}`;
const cardDaysBetween=(from,to)=>Math.round((Date.parse(`${to}T00:00:00Z`)-Date.parse(`${from}T00:00:00Z`))/864e5);
const cardAddDays=(date,count)=>new Date(Date.parse(`${date}T00:00:00Z`)+count*864e5).toISOString().slice(0,10);
const cardDateLabel=date=>date?new Date(`${date}T00:00:00`).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—';

/* ---------- Data ---------- */
function isCardAccount(id){return key(maps().accounts[key(id)]?.account_type)==='credit_card'}
// An older Google script does not send card bills. Then there is no card menu at all.
function cardMenuAvailable(){return Array.isArray(S.data?.cardBills)&&Array.isArray(S.data?.cardBase)&&cardAccounts().length>0}
function allCards(){return Object.values(maps().accounts).filter(a=>key(a.account_type)==='credit_card').sort((a,b)=>(n(a.display_order)||999)-(n(b.display_order)||999)).map(a=>key(a.account_id))}
function cardAccounts(){return allCards().filter(id=>bool(maps().accounts[id].active))}
function cardBills(id){return (S.data?.cardBills||[]).filter(b=>key(b.account_id)===key(id)).map(b=>({...b,bill_date:cardDay(b.bill_date),due_date:cardDay(b.due_date)})).sort((a,b)=>a.bill_date.localeCompare(b.bill_date))}
function cardOpening(id){return cardBills(id).find(b=>key(b.kind)==='opening')||null}
function startedCards(){return cardMenuAvailable()?cardAccounts().filter(cardOpening):[]}
function cashAccounts(){return Object.values(maps().accounts).filter(a=>key(a.account_type)!=='credit_card')}
// Cards come after the bank and cash accounts, so today's first choice stays the same.
function accountsWithCards(currentId=''){const started=startedCards();return [...cashAccounts(),...Object.values(maps().accounts).filter(a=>key(a.account_type)==='credit_card'&&(started.includes(key(a.account_id))||key(a.account_id)===key(currentId)))]}

function cardBillingDate(t){return cardDay(t.card_posting_date)||cardDay(t.transaction_date)}
function cardCharges(id){return (S.data?.transactions||[]).filter(t=>key(t.account_id)===key(id)&&CARD_CHARGE_TYPES.includes(key(t.transaction_type)))}
function cardPayments(id){return (S.data?.transactions||[]).filter(t=>key(t.transaction_type)==='transfer'&&key(t.to_account_id)===key(id))}
// The full amount the bank charges. A refund counts as minus. personalExpense() is the owner's own part of it.
function cardAmount(t){return key(t.transaction_type)==='card_refund'?-n(t.amount):n(t.amount)}
const cardSum=(rows,pick)=>rows.reduce((s,t)=>s+pick(t),0);
// Subscriptions on all cards. The Sheet keeps yearly subscriptions and yearly card fees under one kind, so a yearly charge with the word "fee", "fees" or "iuran" in its name is left out.
// One that ended is not listed. One that starts later is listed, but not in the totals.
function cardSubscriptions(month=thisMonth()){
  const list=cardAccounts().flatMap(cardBaseItems).filter(i=>{const end=String(i.end_month||'').slice(0,7);return(key(i.kind)==='subscription'||(key(i.kind)==='yearly'&&!/\b(fees?|iuran)\b/i.test(i.display_name)))&&(!end||end>=month)}).map(i=>({...i,later:String(i.start_month||'').slice(0,7)>month})).sort((a,b)=>n(b.amount)-n(a.amount));
  const monthly=list.filter(i=>key(i.kind)==='subscription'),yearly=list.filter(i=>key(i.kind)==='yearly'),total=rows=>cardSum(rows.filter(i=>!i.later),i=>n(i.amount));
  return{monthly,yearly,perMonth:total(monthly),perYear:total(monthly)*12+total(yearly)};
}
function cardBaseItems(id){return (S.data?.cardBase||[]).filter(i=>key(i.account_id)===key(id)&&bool(i.active))}

/* ---------- Settings ---------- */
// Google Sheets stores 21% as 0.21. A plain 21 is read as 21% too.
function cardRate(name){const raw=settings()?.[name],value=typeof raw==='string'&&raw.trim().endsWith('%')?Number(raw.trim().slice(0,-1).replace(',','.'))/100:privateNumberSetting(name);return value===null||!Number.isFinite(value)?null:value>1?value/100:value}
function cardMinimum(bill){return String(bill.minimum_due??'').trim()!==''?n(bill.minimum_due):Math.round(Math.max(0,n(bill.total_amount))*(cardRate('card_minimum_rate')||0))}

/* ---------- Calculations ---------- */
function cardNextBillDate(id){
  const bills=cardBills(id),last=bills.at(-1);if(!last)return '';
  const day=Math.max(...bills.slice(-3).map(b=>Number(b.bill_date.slice(8))));
  return cardDateIn(cardAddMonths(last.bill_date.slice(0,7),1),day);
}
// Base charges due after `from`, up to and including `to`, that have no recorded charge in that period.
function cardExpectedBase(id,from,to,recorded){
  const months=[];for(let m=from.slice(0,7);m<=to.slice(0,7);m=cardAddMonths(m,1))months.push(m);
  return cardBaseItems(id).filter(item=>{
    if(key(item.kind)==='fee')return false;
    const start=String(item.start_month||'').slice(0,7),end=String(item.end_month||'').slice(0,7);
    const dates=n(item.usual_day)?months.map(m=>cardDateIn(m,n(item.usual_day))):[to];
    const due=dates.some(d=>d>from&&d<=to&&d.slice(0,7)>=start&&(!end||d.slice(0,7)<=end)&&(key(item.kind)!=='yearly'||d.slice(5,7)===start.slice(5,7)));
    return due&&!recorded.some(t=>key(t.transaction_type)!=='card_refund'&&String(t.base_item_id||'')===String(item.base_item_id));
  });
}
// Estimated interest or fee on the part that is not paid. Deliberately simple: the bill has the real amount.
function cardEstimatedFee(id,unpaid,days){
  if(!(unpaid>0))return 0;
  if(key(settings()[`${key(id)}_fee_method`])==='fee_rebate'){
    const base=privateNumberSetting(`${key(id)}_fee_base`)||0,fee=cardRate(`${key(id)}_fee_rate`)||0,rebate=cardRate(`${key(id)}_rebate_rate`)||0;
    return Math.max(0,Math.round(base*fee-(base-unpaid)*rebate));
  }
  return Math.max(0,Math.round(unpaid*(cardRate(`${key(id)}_interest_rate`)||0)*days/365));
}
function cardState(id,on=today()){
  const bill=cardBills(id).at(-1);if(!bill)return null;
  const from=bill.bill_date,next=cardNextBillDate(id),charges=cardCharges(id).filter(t=>cardBillingDate(t)>from),payments=cardPayments(id).filter(t=>cardDay(t.transaction_date)>from);
  const paid=cardSum(payments,t=>n(t.amount)),owed=n(bill.total_amount)-paid,newCharges=cardSum(charges,cardAmount);
  const expected=cardExpectedBase(id,from,next,charges),expectedTotal=cardSum(expected,i=>n(i.amount));
  const minimumLeft=Math.max(0,Math.min(owed,cardMinimum(bill)-paid)),mode=key(settings()[`${key(id)}_payment_mode`])==='minimum'?'minimum':'full';
  const duePassed=on>(bill.due_date||next);
  const carried=owed<=0?owed:mode==='minimum'?Math.max(0,owed-minimumLeft):(!payments.length&&!duePassed?0:owed);
  const fee=cardEstimatedFee(id,Math.max(0,carried),cardDaysBetween(from,next));
  const lateRate=cardRate('card_late_rate'),lateCap=privateNumberSetting('card_late_cap'),lateRaw=Math.round(n(bill.total_amount)*(lateRate||0));
  return{bill,next,charges,payments,paid,owed,newCharges,expected,expectedTotal,minimumLeft,mode,duePassed,carried,fee,
    estimate:carried+newCharges+expectedTotal+fee,late:duePassed&&minimumLeft>0,lateFee:lateCap===null?lateRaw:Math.min(lateRaw,lateCap),billMissing:on>next};
}
// Printed total minus what PortOS can explain. `ticked` are base charges that will be recorded with this bill.
function cardBillCheck(id,{bill_id='',bill_date,total_amount},ticked=0){
  const old=cardBills(id).find(b=>b.bill_id===bill_id&&bill_id),previous=cardBills(id).filter(b=>b.bill_id!==bill_id&&b.bill_date<bill_date).at(-1);if(!previous)return null;
  // Charges recorded with this bill move with it when its date changes.
  const date=t=>{const d=cardBillingDate(t);return old&&d===old.bill_date&&String(t.transaction_id).startsWith(`tx_${bill_id}_`)?bill_date:d};
  const inside=d=>d>previous.bill_date&&d<=bill_date,charges=cardCharges(id).filter(t=>inside(date(t)));
  const paid=cardSum(cardPayments(id).filter(t=>inside(cardDay(t.transaction_date))),t=>n(t.amount));
  const base=cardSum(charges.filter(t=>t.base_item_id&&key(t.transaction_type)!=='card_refund'),cardAmount),all=cardSum(charges,cardAmount);
  const calculated=n(previous.total_amount)-paid+all+ticked;
  return{previous,left:n(previous.total_amount)-paid,base,extras:all-base,ticked,calculated,unaccounted:Math.round(n(total_amount)-calculated),expected:cardExpectedBase(id,previous.bill_date,bill_date,charges)};
}
function cardUnaccountedIn(id,month){return cardBills(id).filter(b=>key(b.kind)!=='opening'&&b.bill_date.slice(0,7)===month).reduce((s,b)=>s+cardBillCheck(id,b).unaccounted,0)}
// The one place that says what was spent on cards in a month. Every page uses it.
// A card that is no longer active keeps counting in the months it was used.
function cardSpending(month,ids=allCards().filter(cardOpening)){
  const total={spent:0,base:0,extras:0,unaccounted:0};
  ids.forEach(id=>{
    const rows=cardCharges(id).filter(t=>t.reporting_month===month),base=cardSum(rows.filter(t=>t.base_item_id&&key(t.transaction_type)!=='card_refund'),personalExpense),all=cardSum(rows,personalExpense),gap=cardUnaccountedIn(id,month);
    total.base+=base;total.unaccounted+=gap;total.extras+=all-base+gap;total.spent+=all+gap;
  });
  return total;
}
function cardLimit(month){
  const limit=privateNumberSetting('card_extras_limit'),used=Math.max(0,cardSpending(month).extras);if(!limit||limit<=0)return null;
  const ratio=used/limit*100;return{limit,used,left:limit-used,ratio,level:ratio>100?'over':ratio>=85?'near':'ok'};
}
// Money paid to cards, and the part of it that went to bills from before the start (those are never spending).
function cardReport(month){
  const report={available:allCards().some(cardOpening),bought:0,paid:0,paidOld:0};
  allCards().filter(cardOpening).forEach(id=>{
    const opening=cardOpening(id),owed=Math.max(0,n(opening.total_amount)),since=cardPayments(id).filter(t=>cardDay(t.transaction_date)>opening.bill_date);
    const upTo=test=>Math.min(owed,cardSum(since.filter(test),t=>n(t.amount)));
    report.bought+=cardSum(cardCharges(id).filter(t=>t.reporting_month===month),cardAmount);
    report.paid+=cardSum(cardPayments(id).filter(t=>t.reporting_month===month),t=>n(t.amount));
    report.paidOld+=upTo(t=>t.reporting_month<=month)-upTo(t=>t.reporting_month<month);
  });
  return report;
}
// An old card payment recorded as spending may have lowered an opening amount.
function touchesCardOpening(t){return key(t?.category_id)==='credit_card'&&!isCardAccount(t.account_id)&&allCards().filter(cardOpening).some(id=>cardDay(t.transaction_date)>cardOpening(id).bill_date)}
const CARD_OPENING_WARNING='This card payment may have lowered an opening bill. If you change it, correct that card\'s opening bill too.';

/* ---------- Pages ---------- */
// S.cardView: {type:'cards'}, {type:'card',id}, {type:'subscriptions'} or {type:'cash',id} (one cash account, in home.js), shown over the page it was opened from.
// Each step remembers the page, the card view and the scroll position; Back returns to the same place.
function showPage(page,view=null){if(S.page!==page)S.txnPage=0;S.page=page;S.cardView=view||(page==='cards'?{type:'cards'}:null);if(page==='transactions')S.txnPage=0;renderApp();window.scrollTo({top:0,left:0,behavior:'instant'})}
function openStep(page,{view=null,month=''}={}){S.cardStack=[...(S.cardStack||[]),{page:S.page,view:S.cardView||null,y:window.scrollY}];history.pushState({portosStep:true},'');if(month)S.month=month;showPage(page,view)}
function openCardView(view){openStep(S.page,{view})}
function closeStep(){
  if(!(S.cardStack||[]).length)return;
  // The report lies on top of the step, so it closes first and the step gets its place in the history back.
  if(S.report){history.pushState({portosStep:true},'');closeMonthlyReport();return}
  const last=S.cardStack.pop();if(S.page!==last.page)S.txnPage=0;S.page=last.page;S.cardView=last.view;closeModal();renderApp();window.scrollTo({top:last.y,left:0,behavior:'instant'});
}
function resetCardView(){const depth=(S.cardStack||[]).length;S.cardStack=[];S.cardView=null;if(depth)history.go(-depth)}
// A page chosen in the side menu has no step. On a narrow screen its Back goes to All, where it is listed.
function goBack(){if((S.cardStack||[]).length)history.back();else navigateToPage('all')}
window.addEventListener('popstate',closeStep);
function cardViewTitle(){return !S.cardView?'':['card','cash'].includes(S.cardView.type)?displayAcc(S.cardView.id):S.cardView.type==='subscriptions'?'Subscriptions':'Credit cards'}

const cardLine=(label,value,sub='',cls='')=>`<div class="row"><div class="row-label">${label}${sub?`<div class="row-sub">${sub}</div>`:''}</div><div class="row-val ${cls}">${value}</div></div>`;
const cardEstimateText=value=>value<0?`${money(-value)} in your favour`:money(value);
function cardLimitHtml(month){
  const l=cardLimit(month);
  if(!l)return `<p class="card-note">No limit set for extra purchases.</p>`;
  if(S.masked)return `<div class="card-limit-head"><span>Extras limit</span><strong>${money(0)}</strong></div>`;
  const now=isCurrentMonth(month),point=localDateParts(new Date()).day/cardLastDay(month)*100,text=l.level==='over'?`Over by ${money(-l.left)}`:l.level==='near'?`Almost used · ${money(l.left)} left`:`${money(l.left)} left`;
  return `<div class="card-limit-head"><span>${text}</span><span>of ${money(l.limit)}</span></div><div class="card-limit-bar ${l.level}" role="img" aria-label="${l.ratio.toFixed(0)}% of the extras limit used"><span style="width:${Math.min(100,l.ratio).toFixed(1)}%"></span>${now?`<i style="left:${point.toFixed(1)}%"></i>`:''}</div>${now?'<p class="card-note">The line marks today\'s point in the month.</p>':''}`;
}
function cardsDashboardHtml(month){
  if(!cardMenuAvailable())return '';
  const total=cardSpending(month),started=startedCards().length;
  return `<div class="section-title">Credit cards <span>Spent this month</span></div><button type="button" class="card card-open" data-card-open="">${started?`<div class="card-open-head"><span class="metric-value">${money(total.spent)}</span>${uiIcon('chevronRight')}</div>${cardLimitHtml(month)}`:`<div class="card-open-head"><span>No card started yet</span>${uiIcon('chevronRight')}</div>`}</button>`;
}
function renderCards(){
  const month=currentAnalysisMonth(),ids=cardAccounts(),total=cardSpending(month),startsNow=startedCards().some(id=>cardOpening(id).bill_date.slice(0,7)===month);
  const tile=id=>{
    const state=cardState(id);
    if(!state)return `<button type="button" class="card card-open" data-card-open="${esc(id)}"><div class="card-open-head"><span class="card-name">${esc(displayAcc(id))}</span>${uiIcon('chevronRight')}</div><p class="card-note">Not started</p></button>`;
    return `<button type="button" class="card card-open" data-card-open="${esc(id)}"><div class="card-open-head"><span class="card-name">${esc(displayAcc(id))}</span>${uiIcon('chevronRight')}</div><span class="metric-value">${money(cardSpending(month,[id]).spent)}</span><p class="card-note">Next bill, estimated ${cardEstimateText(state.estimate)}${state.billMissing?' · Bill not entered yet':''}</p></button>`;
  };
  $('page').innerHTML=`<div class="card card-summary"><div class="metric-label">Spent this month · ${esc(monthLabel(month))}</div><div class="metric-value">${money(total.spent)}</div>${cardLimitHtml(month)}${cardLine('Extras','<span>'+money(total.extras)+'</span>','Count towards the limit')}${cardLine('Base charges',money(total.base),'Instalments, subscriptions and fees')}${startsNow?'<p class="card-note">This month counts purchases made after each card\'s opening bill.</p>':''}<div class="inline-actions"><button type="button" class="small-btn card-tap" id="cardLimitEdit">${cardLimit(month)?'Change limit':'Set limit'}</button></div></div>${cardSubscriptionsRow()}<div class="card-tiles">${ids.map(tile).join('')}</div>`;
  $('cardLimitEdit').onclick=openCardLimit;if($('cardSubscriptions'))$('cardSubscriptions').onclick=()=>openCardView({type:'subscriptions'});
}
function cardSubscriptionsRow(){
  const {monthly,yearly,perMonth}=cardSubscriptions(),count=rows=>rows.filter(i=>!i.later).length;if(!monthly.length&&!yearly.length)return '';
  return `<div class="card list-card">${homeRow('id="cardSubscriptions"','Subscriptions',[count(monthly)?`${count(monthly)} monthly`:'',count(yearly)?`${count(yearly)} yearly`:''].filter(Boolean).join(', ')||'Starting later',`${money(perMonth)}<small>a month</small>`,'per-month')}</div>`;
}
function renderSubscriptions(){
  const {monthly,yearly,perMonth,perYear}=cardSubscriptions();
  const row=i=>{
    const start=String(i.start_month||'').slice(0,7),when=i.later?`from ${monthLabel(start)}`:key(i.kind)==='yearly'?`every ${new Date(`${start}-01T00:00:00`).toLocaleDateString('en-GB',{month:'long'})}`:n(i.usual_day)?`around day ${n(i.usual_day)}`:'';
    return homeRow(`data-card-base="${esc(i.base_item_id)}" data-card-id="${esc(i.account_id)}"`,esc(i.display_name),[esc(displayAcc(i.account_id)),when,i.end_month?`until ${monthLabel(String(i.end_month).slice(0,7))}`:'',key(i.amount_status)==='estimated'?'estimated':''].filter(Boolean).join(' · '),money(i.amount));
  };
  const part=(title,rows)=>rows.length?`<h2 class="section-title">${title} <span>Tap to change</span></h2><div class="card list-card">${rows.map(row).join('')}</div>`:'';
  $('page').innerHTML=`<div class="card card-summary"><div class="metric-label">Subscriptions a month, all cards</div><div class="metric-value">${money(perMonth)}</div>${cardLine('In a full year',money(perYear),yearly.length?'If they all continue, yearly ones at full price':'If they all continue')}</div>${part('Monthly',monthly)}${part('Yearly, not in the monthly total',yearly)}${monthly.length||yearly.length?'':'<div class="card"><div class="empty">No subscriptions on your cards.</div></div>'}`;
  qa('[data-card-base]').forEach(b=>b.onclick=()=>openCardBase(b.dataset.cardId,b.dataset.cardBase));
}
function cardBaseRow(item){
  const kind=key(item.kind),when=kind==='yearly'?new Date(`${String(item.start_month).slice(0,7)}-01T00:00:00`).toLocaleDateString('en-GB',{month:'long'}):n(item.usual_day)?`around day ${n(item.usual_day)}`:'';
  const sub=[CARD_BASE_LABELS[kind]||kind,when,item.end_month?`until ${monthLabel(String(item.end_month).slice(0,7))}`:'',key(item.amount_status)==='estimated'?'estimated':''].filter(Boolean).join(' · ');
  return `<button type="button" class="row card-row-button" data-card-base="${esc(item.base_item_id)}"><span class="row-label">${esc(item.display_name)}<span class="row-sub">${esc(sub)}</span></span><span class="row-val">${kind==='fee'&&!n(item.amount)?'':money(item.amount)}</span></button>`;
}
function renderCard(){
  const id=S.cardView.id,month=currentAnalysisMonth(),s=cardState(id);
  if(!s){
    $('page').innerHTML=`<div class="card"><h3>Not started</h3><p class="card-note">Enter this card's last bill to start. Purchases are recorded from the day after it.</p><div class="inline-actions"><button type="button" class="btn btn-primary" id="cardStart">Enter the opening bill</button></div></div>`;
    $('cardStart').onclick=()=>openOpeningBill(id);return;
  }
  const spent=cardSpending(month,[id]),items=cardBaseItems(id),monthly=items.filter(i=>key(i.kind)!=='yearly'),yearly=items.filter(i=>key(i.kind)==='yearly'),bills=cardBills(id).slice().reverse();
  const since=[...s.charges,...s.payments].sort((a,b)=>String(b.transaction_date).localeCompare(String(a.transaction_date))||String(b.created_timestamp).localeCompare(String(a.created_timestamp)));
  const expiring=items.filter(i=>i.end_month&&String(i.end_month).slice(0,7)<month);
  const carriedSub=s.owed>0&&!s.carried?'Paying the last bill in full':s.mode==='minimum'&&s.owed>0?(s.minimumLeft?`After the ${money(s.minimumLeft)} left of the minimum`:'The minimum is paid'):'';
  $('page').innerHTML=`${s.late?`<div class="alert bad">${uiIcon('alert')}<span>The minimum of the ${esc(cardDateLabel(s.bill.bill_date))} bill is not fully paid. ${s.lateFee?`The bank may add a late fee of about ${money(s.lateFee)}.`:'The bank may add a late fee.'}</span></div>`:''}
  <div class="card card-summary"><div class="metric-label">Spent this month · ${esc(monthLabel(month))}</div><div class="metric-value">${money(spent.spent)}</div>${cardLine('Extras',money(spent.extras))}${cardLine('Base charges',money(spent.base))}${spent.unaccounted?cardLine('Unaccounted, included in extras',`${unaccountedText(spent.unaccounted).replace('Unaccounted ','')}`,'Difference between the bill and what is recorded'):''}${s.expectedTotal?cardLine('Base still to come',money(s.expectedTotal),`Before the next bill: ${s.expected.map(i=>esc(i.display_name)).join(', ')}`):''}
  <div class="inline-actions"><button type="button" class="btn btn-primary" id="cardBuy">Add purchase</button><button type="button" class="btn btn-secondary" id="cardRefund">Add refund</button></div></div>
  <div class="section-title">Next bill, estimated <span>${esc(cardDateLabel(s.next))}</span></div>
  <div class="card"><div class="metric-value">${cardEstimateText(s.estimate)}</div>${s.billMissing?'<p class="card-note card-missing">Bill not entered yet</p>':''}
  ${cardLine('Carried over',money(s.carried),carriedSub)}${cardLine('New charges',money(s.newCharges),'Full amounts, less refunds')}${s.expectedTotal?cardLine('Base still to come',money(s.expectedTotal)):''}${s.fee?cardLine(key(settings()[`${id}_fee_method`])==='fee_rebate'?'Fee, estimated':'Interest, estimated',money(s.fee),'The real amount is on the bill'):''}
  <div class="inline-actions"><button type="button" class="btn btn-secondary" id="cardCheck">Check the bill</button></div></div>
  <div class="section-title">Last bill <span>${esc(cardDateLabel(s.bill.bill_date))}</span></div>
  <div class="card">${cardLine(s.owed<0?'In your favour':'Still owed',money(Math.abs(s.owed)),s.bill.due_date?`Pay by ${esc(cardDateLabel(s.bill.due_date))}`:'')}${s.minimumLeft?cardLine('Left of the minimum',money(s.minimumLeft)):''}<div class="inline-actions"><button type="button" class="btn btn-secondary" id="cardPay">Pay this card</button></div></div>
  <div class="section-title">Since the last bill <span>${since.length} ${since.length===1?'entry':'entries'}</span></div>
  <div class="card txn-feed-card"><div class="txn-feed-list">${since.map(txHtml).join('')||'<div class="empty">No purchases yet.</div>'}</div></div>
  <div class="section-title">Base charges <span>Tap to change</span></div>
  <div class="card">${monthly.map(cardBaseRow).join('')||'<div class="empty">No instalments or subscriptions.</div>'}${expiring.length?`<p class="card-note">Ended: ${expiring.map(i=>esc(i.display_name)).join(', ')}. They no longer count.</p>`:''}<div class="inline-actions"><button type="button" class="small-btn card-tap" id="cardBaseAdd">Add base charge</button></div></div>
  ${yearly.length?`<div class="section-title">Yearly charges</div><div class="card">${yearly.map(cardBaseRow).join('')}</div>`:''}
  <div class="section-title">Bills <span>Tap to correct</span></div>
  <div class="card">${bills.map(b=>{const check=key(b.kind)==='opening'?null:cardBillCheck(id,b);return `<button type="button" class="row card-row-button" data-card-bill="${esc(b.bill_id)}"><span class="row-label">${esc(cardDateLabel(b.bill_date))}<span class="row-sub">${check?unaccountedText(check.unaccounted):'Opening bill, what was still owed'}</span></span><span class="row-val">${money(b.total_amount)}</span></button>`}).join('')}</div>`;
  $('cardBuy').onclick=()=>openCardEntry('expense',null,{account_id:id});$('cardRefund').onclick=()=>openCardEntry('card_refund',null,{account_id:id});$('cardPay').onclick=()=>openCardPayment(id);$('cardCheck').onclick=()=>openBillCheck(id);$('cardBaseAdd').onclick=()=>openCardBase(id);
  qa('[data-card-base]').forEach(b=>b.onclick=()=>openCardBase(id,b.dataset.cardBase));
  qa('[data-card-bill]').forEach(b=>b.onclick=()=>{const bill=cardBills(id).find(x=>x.bill_id===b.dataset.cardBill);if(key(bill.kind)==='opening')openOpeningBill(id,bill);else openBillCheck(id,bill)});
  bindDashboardRecent();
}
function renderCardView(){
  if(S.cardView.type==='cash'){renderCashAccount();return}
  if(!cardMenuAvailable()||(S.cardView.type==='card'&&!cardAccounts().includes(key(S.cardView.id)))){resetCardView();if(S.page==='cards')S.page='home';renderNav();renderTopbar();renderPage();return}
  if(S.cardView.type==='card')renderCard();else if(S.cardView.type==='subscriptions')renderSubscriptions();else renderCards();
  bindCardOpen();groupSections();
}
function bindCardOpen(){qa('[data-card-open]').forEach(b=>b.onclick=()=>openCardView(b.dataset.cardOpen?{type:'card',id:b.dataset.cardOpen}:{type:'cards'}))}

/* ---------- Forms ---------- */
const cardDigits=v=>String(v??'').replace(/[^\d]/g,'');
const cardTyped=v=>v===''||v===null||v===undefined?'':Math.abs(Math.round(n(v))).toLocaleString('id-ID');
// Shows 1.500.000 while typing. The form reads the plain number with cardFormAmount().
function cardAmountField(name,label,value,{required=true,hint='',signed=false}={}){return `<div class="field"><label for="card-${name}">${label}</label><input id="card-${name}" name="${name}" type="text" inputmode="numeric" autocomplete="off" data-card-amount ${signed?'data-card-signed':''} value="${n(value)<0?MINUS:''}${cardTyped(value)}" ${required?'required':''}>${hint?`<span class="hint">${hint}</span>`:''}</div>`}
function cardFormAmount(form,name){const raw=String(form.elements[name]?.value||''),digits=cardDigits(raw);return digits===''?'':(/^\s*[-−]/.test(raw)?-1:1)*Number(digits)}
function bindCardAmounts(form){qa('[data-card-amount]',form).forEach(el=>el.addEventListener('input',()=>{const minus=el.hasAttribute('data-card-signed')&&/^\s*[-−]/.test(el.value),digits=cardDigits(el.value);el.value=(minus?MINUS:'')+(digits?Number(digits).toLocaleString('id-ID'):'')}))}
function cardForm(title,body,save='Save',extra=''){modal(`<h2>${title}</h2><form id="cardForm" novalidate>${body}<div class="modal-actions">${extra}<button class="btn btn-ghost" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">${save}</button></div></form>`);$('cancelModal').onclick=closeModal;const form=$('cardForm');bindCardAmounts(form);return form}
function cardFormProblem(form,message,name){toast(message);form.elements[name]?.focus?.();return false}
function cardFormValid(form){const bad=qa('input,select',form).find(el=>el.required&&!String(el.value).trim());if(!bad)return true;const label=q(`label[for="${bad.id}"]`,form)?.textContent||'This field';return cardFormProblem(form,`${label} is needed.`,bad.name)}

function cardCategoryLabel(c){const centre=costCentreIdForCategory(c.category_id);return centre==='unassigned'?categoryDisplayName(c):`${categoryDisplayName(c)}, ${costCentreLabel(centre)}`}
function cardCategories(selected='',date){return Object.values(maps().categories).filter(c=>categoryMatchesType(c,'expense')&&key(c.category_id)!=='credit_card'&&((bool(c.active)&&bool(c.allow_transaction_entry)&&categoryOpenOn(c,date))||key(c.category_id)===key(selected))).sort((a,b)=>categorySortValue(a)-categorySortValue(b)||categoryDisplayName(a).localeCompare(categoryDisplayName(b)))}
const cardCategoryOptions=(cats,selected)=>`<option value="">Choose a category</option>${cats.map(c=>`<option value="${esc(c.category_id)}" ${key(c.category_id)===key(selected)?'selected':''}>${esc(cardCategoryLabel(c))}</option>`).join('')}`;
function cardCategoryField(selected='',date){
  const cats=cardCategories(selected,date),recent=[...new Set([...(S.data?.transactions||[])].filter(t=>CARD_CHARGE_TYPES.includes(key(t.transaction_type))).sort((a,b)=>String(b.created_timestamp).localeCompare(String(a.created_timestamp))).map(t=>key(t.category_id)))].map(id=>cats.find(c=>key(c.category_id)===id)).filter(Boolean).slice(0,4);
  return `<div class="field"><label for="card-category">Category</label><select id="card-category" name="category_id" required>${cardCategoryOptions(cats,selected)}</select>${recent.length?`<div class="card-chips">${recent.map(c=>`<button type="button" class="small-btn card-tap" data-card-category="${esc(c.category_id)}">${esc(displayCat(c.category_id))}</button>`).join('')}</div>`:''}</div>`;
}
function bindCardCategories(form){qa('[data-card-category]',form).forEach(b=>b.onclick=()=>{const cat=form.elements.category_id;if([...cat.options].some(o=>o.value===b.dataset.cardCategory))cat.value=b.dataset.cardCategory;else toast('Choose a category from the list for this date.')})}
const cardDateField=(name,label,value,{required=true,hint='',max=''}={})=>`<div class="field"><label for="card-${name}">${label}</label><input id="card-${name}" name="${name}" type="date" value="${esc(value||'')}" ${max?`max="${max}"`:''} ${required?'required':''}>${hint?`<span class="hint">${hint}</span>`:''}</div>`;

// A base charge that looks like this purchase. Only a suggestion: the owner confirms it.
function cardBaseSuggestion(id,amount,note,exclude=''){
  const s=cardState(id);if(!s||!(amount>0))return null;const words=key(note);
  return cardBaseItems(id).filter(i=>key(i.kind)!=='fee'&&!s.charges.some(t=>t.transaction_id!==exclude&&String(t.base_item_id)===String(i.base_item_id))).find(i=>Math.abs(n(i.amount)-amount)<=n(i.amount)*.02||(words.length>2&&key(i.display_name).split(/\s+/).some(w=>w.length>3&&words.includes(w))&&Math.abs(n(i.amount)-amount)<=n(i.amount)*.25))||null;
}
/** Purchase, shared purchase or refund on a card. `after` runs once it is saved. */
function openCardEntry(type,t=null,preset={},after=null){
  const cards=accountsWithCards(t?.account_id).filter(a=>isCardAccount(a.account_id)),refund=type==='card_refund',from={...preset,...(t||{})},card=key(from.account_id)||key(cards[0]?.account_id);
  if(!cards.length)return toast('Enter a card\'s opening bill first.');
  const form=cardForm(`${t?'Edit':'Add'} ${refund?'refund':'card purchase'}`,`${cardAmountField('amount',refund?'Amount refunded':'Amount',from.amount??'')}
    <div class="field"><label for="card-account">Card</label><select id="card-account" name="account_id" required>${cards.map(a=>`<option value="${esc(a.account_id)}" ${key(a.account_id)===card?'selected':''}>${esc(a.display_name)}</option>`).join('')}</select></div>
    ${cardCategoryField(from.category_id,from.transaction_date)}${refund?'<p class="hint">Use the category of the purchase that was refunded.</p>':''}
    <div class="field"><label for="card-note">Note</label><input id="card-note" name="note" value="${esc(from.note||'')}" autocomplete="off"></div>
    ${cardDateField('transaction_date',refund?'Refund date':'Purchase date',from.transaction_date||today())}
    ${refund?'':`<div class="field"><label for="card-base">Part of the base?</label><select id="card-base" name="base_item_id"></select><div id="cardSuggestion"></div></div>
    ${t&&key(t.transaction_type)==='expense'?'':`<label class="card-check"><input type="checkbox" name="shared" ${key(from.transaction_type)==='split_bill'?'checked':''} ${t?'disabled':''}> Shared with someone</label><div id="cardShare" class="hidden">${cardAmountField('my_share','Your share',from.my_share||'',{required:false})}</div>`}
    <label class="card-check"><input type="checkbox" name="estimated" ${key(from.amount_status)==='estimated'?'checked':''}> The amount is an estimate</label>`}
    <details class="card-more" ${from.card_posting_date?'open':''}><summary>The bank posted it on another day</summary>${cardDateField('card_posting_date','Posting date',cardDay(from.card_posting_date),{required:false,hint:'Decides which bill it belongs to. Leave blank when it is the same day.'})}</details>`);
  bindCardCategories(form);followCategoryDate(form,date=>cardCategoryOptions(cardCategories(t?.category_id||'',date),''));
  const el=form.elements,fillBase=()=>{if(!el.base_item_id)return;const chosen=el.base_item_id.options.length?el.base_item_id.value:String(from.base_item_id||''),items=(S.data?.cardBase||[]).filter(i=>key(i.account_id)===key(el.account_id.value)&&(bool(i.active)||String(i.base_item_id)===chosen));el.base_item_id.innerHTML=`<option value="">No, an extra purchase</option>${items.map(i=>`<option value="${esc(i.base_item_id)}">${esc(i.display_name)}</option>`).join('')}`;el.base_item_id.value=items.some(i=>String(i.base_item_id)===chosen)?chosen:''};
  const useBase=()=>{const item=(S.data?.cardBase||[]).find(i=>String(i.base_item_id)===el.base_item_id.value);if(item&&!el.category_id.value)el.category_id.value=item.category_id;suggest()};
  const suggest=()=>{const host=$('cardSuggestion');if(!host)return;const item=el.base_item_id.value?null:cardBaseSuggestion(el.account_id.value,cardFormAmount(form,'amount'),el.note.value,t?.transaction_id);host.innerHTML=item?`<button type="button" class="small-btn card-tap" id="cardUseBase">Is this ${esc(item.display_name)}? Tap to confirm</button>`:'';if(item)$('cardUseBase').onclick=()=>{el.base_item_id.value=item.base_item_id;useBase()}};
  const share=()=>{if(el.shared)$('cardShare').classList.toggle('hidden',!el.shared.checked)};
  fillBase();share();suggest();
  el.account_id.onchange=()=>{fillBase();suggest()};if(el.base_item_id)el.base_item_id.onchange=useBase;if(el.shared)el.shared.onchange=share;el.amount.addEventListener('input',suggest);el.note.addEventListener('input',suggest);
  form.onsubmit=async e=>{
    e.preventDefault();if(!cardFormValid(form))return;
    const shared=!!el.shared?.checked,amount=cardFormAmount(form,'amount'),mine=shared?cardFormAmount(form,'my_share'):'';
    if(!(amount>0))return cardFormProblem(form,'Enter an amount above zero.','amount');
    if(shared&&(!(mine>0)||mine>amount))return cardFormProblem(form,'Your share must be above zero and not more than the amount.','my_share');
    if(key(el.category_id.value)==='cash_withdrawal'&&!el.note.value.trim())return cardFormProblem(form,'What was this for?','note');
    const tx={transaction_type:refund?'card_refund':shared?'split_bill':'expense',transaction_date:el.transaction_date.value,amount,account_id:el.account_id.value,category_id:el.category_id.value,note:el.note.value.trim(),card_posting_date:el.card_posting_date.value,base_item_id:el.base_item_id?.value||'',amount_status:el.estimated?.checked?'estimated':''};
    if(shared)Object.assign(tx,{my_share:mine,...(t?{reimbursement_status:t.reimbursement_status,reimbursement_date:t.reimbursement_date,reimbursement_account_id:t.reimbursement_account_id,reimbursement_amount:t.reimbursement_amount}:{})});
    const saved=await submitAndRefresh(form,t?'updateTransaction':'addTransaction',t?{transaction_id:t.transaction_id,transaction:tx}:{transaction:tx},refund?'Refund saved and synced.':'Purchase saved and synced.');if(saved&&after)after();
  };
}
function openCardPayment(id,t=null){
  const s=cardState(id),cash=cashAccounts().filter(a=>bool(a.active)||key(a.account_id)===key(t?.from_account_id));
  const quick=[s?.owed>0?['All that is owed',s.owed]:null,s?.minimumLeft>0&&s.minimumLeft<s.owed?['Left of the minimum',s.minimumLeft]:null].filter(Boolean);
  const form=cardForm(`${t?'Edit payment to':'Pay'} ${esc(displayAcc(id))}`,`${cardAmountField('amount','Amount paid',t?.amount??'')}${t||!quick.length?'':`<div class="card-chips">${quick.map(([label,value])=>`<button type="button" class="small-btn card-tap" data-card-quick="${value}">${label} · ${money(value)}</button>`).join('')}</div>`}
    <div class="field"><label for="card-from">Paid from</label><select id="card-from" name="from_account_id" required><option value="">Choose an account</option>${cash.map(a=>`<option value="${esc(a.account_id)}" ${key(a.account_id)===key(t?.from_account_id)?'selected':''}>${esc(a.display_name)}</option>`).join('')}</select></div>
    ${cardDateField('transaction_date','Payment date',t?.transaction_date||today())}<div class="field"><label for="card-note">Note</label><input id="card-note" name="note" value="${esc(t?.note||'')}" autocomplete="off"></div><p class="hint">Saved as a transfer. It lowers the account and what you owe, and is not spending again.</p>`);
  qa('[data-card-quick]',form).forEach(b=>b.onclick=()=>{form.elements.amount.value=cardTyped(b.dataset.cardQuick)});
  form.onsubmit=async e=>{e.preventDefault();if(!cardFormValid(form))return;const amount=cardFormAmount(form,'amount');if(!(amount>0))return cardFormProblem(form,'Enter an amount above zero.','amount');const tx={transaction_type:'transfer',transaction_date:form.elements.transaction_date.value,amount,from_account_id:form.elements.from_account_id.value,to_account_id:key(id),note:form.elements.note.value.trim()};await submitAndRefresh(form,t?'updateTransaction':'addTransaction',t?{transaction_id:t.transaction_id,transaction:tx}:{transaction:tx},'Payment saved and synced.')};
}
function openOpeningBill(id,bill=null){
  const form=cardForm(`Opening bill · ${esc(displayAcc(id))}`,`<p class="hint">The last bill before you start. Purchases on it are not entered one by one.</p>${cardDateField('bill_date','Bill date',bill?.bill_date||'',{max:today()})}${cardAmountField('total_amount','Still owed on it',bill?.total_amount??'',{hint:'After the payments you already recorded. Enter 0 if it is paid.'})}${cardAmountField('minimum_due','Still left of the minimum payment',bill?.minimum_due??'',{hint:'Enter 0 if the minimum is paid.'})}${cardDateField('due_date','Pay by',bill?.due_date||'')}`);
  form.onsubmit=async e=>{e.preventDefault();if(!cardFormValid(form))return;await submitAndRefresh(form,'saveCardBill',{bill:{bill_id:bill?.bill_id||'',account_id:key(id),kind:'opening',bill_date:form.elements.bill_date.value,due_date:form.elements.due_date.value,total_amount:cardFormAmount(form,'total_amount'),minimum_due:cardFormAmount(form,'minimum_due')}},'Opening bill saved and synced.')};
}
/** Check the bill. `draft` keeps what was typed while a missed purchase is added. */
function openBillCheck(id,bill=null,draft=null){
  const last=cardBills(id).at(-1),gap=last.due_date?cardDaysBetween(last.bill_date,last.due_date):20,next=cardNextBillDate(id),fee=cardBaseItems(id).find(i=>key(i.kind)==='fee'),feeTx=bill&&fee?(S.data.transactions||[]).find(t=>t.transaction_id===`tx_${bill.bill_id}_${fee.base_item_id}`):null;
  const start=draft||{total_amount:bill?.total_amount??'',bill_date:bill?.bill_date||(next<=today()?next:today()),minimum_due:bill?.minimum_due??'',fee:feeTx?.amount??''};start.due_date=start.due_date||bill?.due_date||cardAddDays(start.bill_date,gap);
  const picked=draft?.picked||{};
  const form=cardForm(`Check the bill · ${esc(displayAcc(id))}`,`${cardAmountField('total_amount','Total on the bill',start.total_amount,{signed:true})}
    <div class="modal-grid cols-2">${cardDateField('bill_date','Bill date',start.bill_date,{max:today()})}${cardDateField('due_date','Pay by',start.due_date)}</div>
    ${cardAmountField('minimum_due','Minimum payment',start.minimum_due,{required:false,hint:'Leave blank to use the usual percentage.'})}
    ${fee?cardAmountField('fee','Interest and fees on the bill',start.fee,{required:false,hint:'Interest, bank fee and late fee together.'}):'<p class="hint">To record interest or fees, first add a base charge of the kind Interest and fees.</p>'}
    <div id="cardTicks"></div><div id="cardResult" class="card-result" aria-live="polite"></div>`,'Save bill','<button class="btn btn-ghost" type="button" id="cardMissed">Add a missed purchase</button>');
  const el=form.elements,ticks=()=>qa('[data-card-tick]',form).filter(c=>c.checked).map(c=>({base_item_id:c.value,amount:n(cardDigits(q(`[data-card-tick-amount="${CSS.escape(c.value)}"]`,form).value))}));
  const keep=()=>qa('[data-card-tick]',form).forEach(c=>{picked[c.value]={on:c.checked,amount:cardDigits(q(`[data-card-tick-amount="${CSS.escape(c.value)}"]`,form).value)}});
  const values=()=>({bill_id:bill?.bill_id||'',bill_date:el.bill_date.value,total_amount:cardFormAmount(form,'total_amount')});
  const drawTicks=()=>{
    keep();const check=el.bill_date.value?cardBillCheck(id,values()):null,items=check?check.expected:[];
    $('cardTicks').innerHTML=items.length?`<div class="field"><label>Base charges not recorded yet</label><span class="hint">Tick what is on this bill.</span>${items.map(i=>{const p=picked[i.base_item_id]||{on:!bill,amount:n(i.amount)};return `<div class="card-tick"><label class="card-check"><input type="checkbox" data-card-tick value="${esc(i.base_item_id)}" ${p.on?'checked':''}> ${esc(i.display_name)}</label><input type="text" inputmode="numeric" data-card-amount data-card-tick-amount="${esc(i.base_item_id)}" aria-label="Amount for ${esc(i.display_name)}" value="${cardTyped(p.amount)}"></div>`}).join('')}</div>`:'';
    bindCardAmounts($('cardTicks'));qa('input',$('cardTicks')).forEach(x=>x.addEventListener('input',result));result();
  };
  const result=()=>{
    const v=values(),check=v.bill_date?cardBillCheck(id,v):null,host=$('cardResult');
    if(!check){host.innerHTML='<p class="hint">Choose a bill date after the opening bill.</p>';return}
    const newFee=fee?cardFormAmount(form,'fee'):'',typedFee=newFee>0?newFee-n(feeTx?.amount):0,ticked=ticks().reduce((s,c)=>s+c.amount,0)+typedFee,full=cardBillCheck(id,v,ticked);
    host.innerHTML=`${cardLine('Left from the previous bill',money(full.left),esc(cardDateLabel(full.previous.bill_date)))}${cardLine('Base charges and fees',money(full.base+ticked))}${cardLine('Extras in this period',money(full.extras))}${cardLine('Calculated total',money(full.calculated))}${v.total_amount===''?'':`<div class="card-difference">${unaccountedText(full.unaccounted)}</div>${full.unaccounted<0?'<p class="hint">The bill is lower. Often a purchase was posted after this bill: open it and add the posting date.</p>':''}`}`;
  };
  el.bill_date.addEventListener('change',drawTicks);el.total_amount.addEventListener('input',result);el.fee?.addEventListener('input',result);drawTicks();
  $('cardMissed').onclick=()=>{keep();const saved={total_amount:cardFormAmount(form,'total_amount'),bill_date:el.bill_date.value,due_date:el.due_date.value,minimum_due:cardFormAmount(form,'minimum_due'),fee:el.fee?cardFormAmount(form,'fee'):'',picked};openCardEntry('expense',null,{account_id:id,transaction_date:el.bill_date.value},()=>openBillCheck(id,bill,saved))};
  form.onsubmit=async e=>{
    e.preventDefault();if(!cardFormValid(form))return;const v=values(),charges=ticks(),feeAmount=fee?cardFormAmount(form,'fee'):'';
    if(!cardBillCheck(id,v))return cardFormProblem(form,'The bill date must be after the opening bill.','bill_date');
    if(charges.some(c=>!(c.amount>0)))return toast('Enter an amount for each ticked base charge.');
    if(feeAmount>0&&feeAmount!==n(feeTx?.amount))charges.push({base_item_id:fee.base_item_id,amount:feeAmount});
    await submitAndRefresh(form,'saveCardBill',{bill:{...v,account_id:key(id),kind:'bill',due_date:el.due_date.value,minimum_due:cardFormAmount(form,'minimum_due'),charges}},()=>{const saved=cardBills(id).find(b=>b.bill_date===v.bill_date);return saved?`Bill saved. ${unaccountedText(cardBillCheck(id,saved).unaccounted)}.`:'Bill saved and synced.'});
  };
}
function openCardBase(id,baseId=''){
  const item=(S.data?.cardBase||[]).find(i=>String(i.base_item_id)===String(baseId)&&baseId)||{},kind=key(item.kind)||'subscription';
  const form=cardForm(item.base_item_id?'Edit base charge':'Add base charge',`<div class="field"><label for="card-kind">Kind</label><select id="card-kind" name="kind" required>${Object.entries(CARD_BASE_LABELS).map(([v,l])=>`<option value="${v}" ${v===kind?'selected':''}>${l}</option>`).join('')}</select></div>
    <div id="cardBaseAmount">${cardAmountField('amount','Amount',item.amount??'',{required:false})}</div><div class="field"><label for="card-name">Name</label><input id="card-name" name="display_name" value="${esc(item.display_name||'')}" autocomplete="off" required></div>${cardCategoryField(item.category_id)}
    <div class="modal-grid cols-2"><div class="field"><label for="card-start">First month</label><input id="card-start" name="start_month" type="month" value="${esc(String(item.start_month||'').slice(0,7)||thisMonth())}" required></div><div class="field"><label for="card-end">Last month</label><input id="card-end" name="end_month" type="month" value="${esc(String(item.end_month||'').slice(0,7))}"></div></div>
    <div id="cardBaseDay"><div class="field"><label for="card-day">Usual day of the month</label><input id="card-day" name="usual_day" type="number" min="1" max="31" inputmode="numeric" value="${esc(item.usual_day||'')}"><span class="hint">Leave blank if it changes.</span></div>
    <label class="card-check"><input type="checkbox" name="estimated" ${key(item.amount_status)==='estimated'?'checked':''}> The amount is an estimate</label></div>`,'Save',item.base_item_id?'<button class="btn btn-ghost" type="button" id="cardBaseStop">Stop this charge</button>':'');
  bindCardCategories(form);const el=form.elements,show=()=>{const fee=el.kind.value==='fee';$('cardBaseAmount').classList.toggle('hidden',fee);$('cardBaseDay').classList.toggle('hidden',fee)};el.kind.onchange=show;show();
  if($('cardBaseStop'))$('cardBaseStop').onclick=async()=>{await submitAndRefresh(form,'deactivateCardBase',{base_item_id:item.base_item_id},'Base charge stopped. Past charges are kept.')};
  form.onsubmit=async e=>{e.preventDefault();if(!cardFormValid(form))return;const fee=el.kind.value==='fee',amount=fee?0:cardFormAmount(form,'amount');if(!fee&&!(amount>0))return cardFormProblem(form,'Enter an amount above zero.','amount');if(el.kind.value==='instalment'&&!el.end_month.value)return cardFormProblem(form,'An instalment needs a last month.','end_month');await submitAndRefresh(form,'saveCardBase',{item:{base_item_id:item.base_item_id||'',account_id:key(id),kind:el.kind.value,display_name:el.display_name.value.trim(),amount,usual_day:fee?'':el.usual_day.value,start_month:el.start_month.value,end_month:el.end_month.value,category_id:el.category_id.value,amount_status:!fee&&el.estimated.checked?'estimated':''}},'Base charge saved and synced.')};
}
function openCardLimit(){
  const form=cardForm('Limit for extra purchases',`${cardAmountField('amount','Per month, all cards together',privateNumberSetting('card_extras_limit')??'')}<p class="hint">Base charges don't use this limit.</p>`);
  form.onsubmit=async e=>{e.preventDefault();if(!cardFormValid(form))return;const amount=cardFormAmount(form,'amount');if(!(amount>0))return cardFormProblem(form,'Enter an amount above zero.','amount');await submitAndRefresh(form,'saveCardLimit',{amount},'Limit saved and synced.')};
}
