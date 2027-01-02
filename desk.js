'use strict';
/* PortOS on wide screens (980 px and up): tables, side panels and a larger forecast instead of the phone pages.
   Also the page People who owe you and the spending comparison on Monthly, which exist at every width.
   Loaded after home.js and before app.js. Presentation only: every amount comes from the functions the other pages use. */

/* ---------- Side menu ---------- */
// The groups that were closed, remembered in this browser. Anything unreadable counts as none.
function closedGroups(){try{const saved=JSON.parse(localStorage.getItem(K.menu));return Array.isArray(saved)?saved.filter(x=>typeof x==='string'):[]}catch{return []}}
function sideMenuHtml(button,shown){
  const closed=closedGroups(),groups=menuGroups(),bottom=groups.find(g=>g[0]==='App')[1],item=e=>button(e[0],e[3]||e[1]);
  const group=([name,entries],i)=>{
    const open=!closed.includes(name),pages=entries.filter(e=>e[0]!=='transactions'),here=open?null:pages.find(e=>e[0]===shown);
    return `<button type="button" class="side-group" data-side-group="${name}" aria-expanded="${open}" aria-controls="sideGroup${i}"><span>${name}${here?`<em>${here[3]||here[1]}</em>`:''}</span>${uiIcon('chevronDown')}</button><div class="side-pages" id="sideGroup${i}" ${open?'':'hidden'}>${pages.map(item).join('')}</div>`;
  };
  return `<div class="side-brand"><h2>Port<span class="brand-accent">OS</span></h2><div class="version">Private portfolio · ${APP_VERSION}</div></div><nav class="side-list" id="sideList" aria-label="Pages">${button('home','Home')}${button('transactions','Transactions')}${groups.filter(g=>g[0]!=='App').map(group).join('')}</nav><div class="side-end">${bottom.map(item).join('')}</div>`;
}
function bindSideMenu(){
  const list=$('sideList');if(!list)return;
  list.scrollTop=S.sideScroll||0;list.onscroll=()=>{S.sideScroll=list.scrollTop};
  qa('[data-side-group]').forEach(b=>b.onclick=()=>{
    const name=b.dataset.sideGroup,closed=closedGroups();
    try{localStorage.setItem(K.menu,JSON.stringify(closed.includes(name)?closed.filter(x=>x!==name):[...closed,name]))}catch{}
    renderNav();q(`[data-side-group="${name}"]`)?.focus({preventScroll:true});
  });
}

/* ---------- Shared pieces ---------- */
function deskPages(){return{home:deskHome,transactions:deskTransactions,budgets:deskBudgets,investments:deskInvestments,portfolio:deskPortfolio,monthly:deskMonthly}}
function keepScroll(run){const y=window.scrollY;run();if(window.scrollY!==y)window.scrollTo({top:y,left:0,behavior:'instant'})}
const signed=v=>S.masked||!Math.round(n(v))?compact(v):`${n(v)>0?'+':''}${compact(v)}`;
const signTone=v=>S.masked||!Math.round(n(v))?'':n(v)>0?'pos':'neg';
/* columns: [label, class]. rows: {cells, group, attrs}. The first cell of a row is its heading.
   Cells are HTML, so the caller escapes text from the Sheet. */
function deskTable(caption,columns,rows,{cls='',foot=null}={}){
  const row=(r,tag='')=>`<tr class="${r.group?'group':''} ${tag}" ${r.attrs||''}>${r.cells.map((cell,i)=>i?`<td class="${columns[i][1]||''}">${cell}</td>`:`<th scope="row" class="${columns[0][1]||''}">${cell}</th>`).join('')}</tr>`;
  return `<table class="desk-table ${cls}"><caption>${caption}</caption><thead><tr>${columns.map(([label,c])=>`<th scope="col" class="${c||''}">${label}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>row(r)).join('')}</tbody>${foot?`<tfoot>${row({cells:foot},'total')}</tfoot>`:''}</table>`;
}
const deskTitle=(title,sub='',page='',label='')=>`<h2 class="section-title">${title}${page?pageLink(page,label):sub?` <span>${sub}</span>`:''}</h2>`;
const tableCard=html=>`<div class="card table-card">${html}</div>`;
const shareText=v=>S.masked?'':v>0&&v<1?'&lt;1%':`${Math.round(v)}%`;
const shareBar=v=>S.masked?'':`<span class="budget-bar" aria-hidden="true"><span style="width:${Math.min(100,Math.max(0,v)).toFixed(1)}%"></span></span>`;
// A click anywhere on a row works like its button.
function bindRows(root=$('page')){qa('tr[data-row]',root).forEach(row=>row.onclick=e=>{if(!e.target.closest('button'))q('button',row)?.click()})}
function bindMarketValues(){qa('[data-market-value]').forEach(b=>b.onclick=()=>openMarketReconciliation(b.dataset.marketValue,b.dataset.marketMonth))}
function bindBalances(){qa('[data-balance]').forEach(b=>b.onclick=()=>openBalance(b.dataset.balance))}
function tileHtml(item,attrs,pressed){
  return `<button type="button" class="stack-card tile tint-${item.tint}" ${attrs} ${pressed===undefined?'':`aria-pressed="${pressed}"`}><span class="stack-name">${item.logo}<span>${esc(item.name)}</span></span><b>${item.value}${item.under?`<small>${item.under}</small>`:''}</b><span class="tile-lines">${item.lines.map(line=>`<small>${esc(line)}</small>`).join('')}</span></button>`;
}

/* ---------- Forecast ---------- */
// Liquid cash at the end of each month: the cash part of Portfolio's Month value.
function cashForecast(){
  const cash=new Set(Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash)).map(a=>key(a.account_id))),closed=latestClosed();
  return allMonths().map(month=>({month,value:month<=closed&&!rowsAt(month).length?null:portfolioRowsForSelectedMonth(month).filter(r=>cash.has(key(r.instrument_id))).reduce((s,r)=>s+n(r.amount),0)}));
}
/* Investing that Month value still counts as cash, for each month. The forecast total does not fall when money is invested,
   so an amount that no holding takes up is put back into cash: a plan for a group of investments. Gold instalments do leave the total, so they are not part of it.
   It counts from the last closed month. */
function investingInCash(months){
  const start=latestClosed(),series=forecastSeries().current.map(x=>x.month),holdings=Object.values(maps().instruments).filter(i=>bool(i.active)&&bool(i.include_in_total_portfolio));
  const typeOf=i=>key(i.valuation_method)==='manual_gold_gross_with_financing'?'gross_buyback_value':'market_value';
  const flows=Object.fromEntries(series.map(month=>{const f=monthlyForecast(month);return[month,{amount:isPastMonth(month)?f.actualInvest-committedInvestmentActual(month):f.invest-expectedInstalments(month),into:holdings.map(i=>plannedContributionFor(month,i.instrument_id))}]}));
  return months.map(month=>{
    if(month<=start||isPastMonth(month))return 0;
    const takes=holdings.map(i=>key(i.valuation_method)==='transaction_balance'||!!activeValuation(i.instrument_id,month,typeOf(i))||key(i.valuation_method)==='manual_market_value_confirmable'&&!!activeValuationOnOrBefore(i.instrument_id,month,'market_value'));
    return series.filter(m=>m<=month).reduce((sum,m)=>sum+Math.max(0,flows[m].amount-flows[m].into.reduce((s,v,i)=>s+(takes[i]?v:key(holdings[i].valuation_method)==='manual_market_value'?recordedInto(m,holdings[i].instrument_id):0),0)),0);
  });
}
/* What changes in a month: the month before, plus income, minus spending and gold instalments, plus valuation return, is the month's forecast.
   The first month of the forecast also pays what was owed on the cards.
   That holds only for a month in the plan that is not closed or over, when the month before is closed or in the plan. */
function forecastChange(month){
  const series=forecastSeries(),list=series.current,at=list.findIndex(x=>x.month===month),before=addMonths(month,-1);
  if(!closedMonths().length||at<0||isPastMonth(month)||!(before===series.start||list[at-1]?.month===before))return null;
  const f=monthlyForecast(month);return{income:f.income,expense:f.expense,invest:f.invest,instalments:expectedInstalments(month),cardDebt:at===0?forecastCardDebt():0,valuationReturn:f.valuationReturn};
}
function forecastData(){
  const series=portfolioChartSeries(),cash=Object.fromEntries(cashForecast().map(x=>[x.month,x.value]));
  return{...series,cash:series.months.map(m=>cash[m]??null),planned:investingInCash(series.months)};
}
const forecastValues=(data,kind)=>kind==='cash'?data.cash:data.updated;
// Three months ahead at first, or the last month there is.
function chosenMonth(data){
  if(S.page==='portfolio')return S.month;
  if(data.months.includes(S.deskMonth))return S.deskMonth;
  const wanted=addMonths(currentAnalysisMonth(),3);return data.months.filter(m=>m<=wanted).at(-1)||currentAnalysisMonth();
}
function forecastSideHtml(data,kind){
  const month=chosenMonth(data),now=currentAnalysisMonth(),values=forecastValues(data,kind),value=values[data.months.indexOf(month)],base=values[data.months.indexOf(now)],change=forecastChange(month),planned=data.planned[data.months.indexOf(month)];
  const known=value!==null&&value!==undefined,line=(label,amount)=>`<div><dt>${label}</dt><dd>${amount}</dd></div>`;
  const list=!change?'':`<p class="desk-sub desk-during">During ${esc(monthLabel(month))}</p><dl class="desk-list">${line('Income',signed(change.income))}${line('Spending',signed(-change.expense))}${kind==='cash'?line('To invest',signed(-change.invest)):`${change.instalments?line('Gold instalments',signed(-change.instalments)):''}${line('Valuation return',signed(change.valuationReturn))}`}${change.cardDebt?line('Owed on cards',signed(-change.cardDebt)):''}</dl>`;
  return `<p class="metric-label">${kind==='cash'?'Cash':'Total'} at the end of ${esc(monthLabel(month))}</p><strong class="desk-value">${known?compact(value):'No value'}</strong><p class="desk-sub">${esc(monthValueBasisLabel(month))}</p>${known&&month!==now&&base!==null&&base!==undefined?`<p class="desk-sub">${signed(value-base)} from the end of ${esc(monthLabel(now))}</p>`:''}${kind==='cash'&&known&&planned>0?`<p class="desk-sub">Includes ${compact(planned)} you plan to invest by then</p>`:''}${kind!=='cash'&&known&&S.page!=='portfolio'?marketNote(month,value):''}${list}`;
}
const forecastLabel=(data,kind)=>{const month=chosenMonth(data),value=forecastValues(data,kind)[data.months.indexOf(month)];return `${monthLabel(month)}, ${value===null||value===undefined?'no value':compact(value)}`};
function forecastChartHtml(data,kind){
  if(S.masked)return '<div class="empty desk-chart-off">The chart is hidden while values are hidden.</div>';
  if(!window.Chart)return '<div class="empty desk-chart-off">The chart could not be loaded. The amounts are listed by month under Total and cash.</div>';
  const at=data.months.indexOf(chosenMonth(data)),legend=kind==='cash'?'<span class="updated"><i></i>Cash forecast</span>':'<span class="updated"><i></i>Updated forecast</span><span class="baseline"><i></i>Baseline</span>';
  return `<div class="desk-chart" id="deskChart" tabindex="0" role="slider" aria-label="Month of the ${kind==='cash'?'cash':'total'} forecast" aria-valuemin="0" aria-valuemax="${data.months.length-1}" aria-valuenow="${at}" aria-valuetext="${esc(forecastLabel(data,kind))}"><canvas id="deskCanvas"></canvas></div><div class="chart-legend"><span class="actual"><i></i>Actual</span>${legend}${kind==='cash'&&privateNumberSetting('emergency_reserve_target')!==null?'<span class="reserve"><i></i>Emergency reserve</span>':''}</div>`;
}
// Draws the chart and lets a month be chosen by mouse, touch or arrow keys.
function drawDeskForecast(data,kind,choose){
  const holder=$('deskChart');if(!holder||!window.Chart)return;
  const values=forecastValues(data,kind),closed=closedMonths(),accent=cssToken('--accent'),ink=cssToken('--ink-3'),reserve=kind==='cash'?privateNumberSetting('emergency_reserve_target'):null;
  const picked=()=>data.months.indexOf(chosenMonth(data)),dots=c=>c.dataIndex===picked()?5:0;
  const line=(label,points,style)=>({label,data:points,borderColor:accent,backgroundColor:accent,borderWidth:2,pointRadius:0,pointHoverRadius:4,tension:.2,spanGaps:false,...style});
  const sets=[line('Actual',data.months.map((m,i)=>closed.includes(m)?values[i]:null),{borderWidth:2.5,pointRadius:c=>dots(c)||2}),line(kind==='cash'?'Cash forecast':'Updated forecast',values,{borderDash:[2,4],borderCapStyle:'round',pointRadius:dots,spanGaps:true})];
  if(kind!=='cash')sets.push(line('Baseline',data.baseline,{borderColor:ink,borderWidth:1.5,borderDash:[5,4],spanGaps:true}));
  if(reserve!==null)sets.push(line('Emergency reserve',data.months.map(()=>reserve),{borderColor:cssToken('--warn'),borderWidth:1.5,pointHoverRadius:0}));
  const marker={id:'marker',beforeDatasetsDraw(chart){const x=chart.scales.x.getPixelForValue(picked()),{top,bottom}=chart.chartArea,g=chart.ctx;g.save();g.strokeStyle=cssToken('--line-strong');g.lineWidth=1;g.beginPath();g.moveTo(x,top);g.lineTo(x,bottom);g.stroke();g.restore()}};
  const chart=S.charts.desk=new Chart($('deskCanvas'),{type:'line',data:{labels:data.months.map(monthLabel),datasets:sets},plugins:[marker],options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.dataset.label}: ${compact(c.raw)}`}}},scales:{x:{grid:{display:false},ticks:{color:ink,maxRotation:0,autoSkipPadding:16}},y:{grid:{color:cssToken('--line')},ticks:{color:ink,callback:compactAxis}}}}});
  const pick=i=>{if(i<0||i>=data.months.length||i===picked())return;choose(data.months[i])};
  holder.onclick=e=>{const hit=chart.getElementsAtEventForMode(e,'index',{intersect:false},true)[0];if(hit)pick(hit.index)};
  holder.onkeydown=e=>{const at=picked(),to={ArrowLeft:at-1,ArrowDown:at-1,ArrowRight:at+1,ArrowUp:at+1,Home:0,End:data.months.length-1}[e.key];if(to===undefined)return;e.preventDefault();pick(to)};
}
// Shows a newly chosen month without drawing the page again.
function showDeskMonth(data,kind){
  if($('deskSide'))$('deskSide').innerHTML=forecastSideHtml(data,kind);
  const holder=$('deskChart');if(holder){holder.setAttribute('aria-valuenow',data.months.indexOf(chosenMonth(data)));holder.setAttribute('aria-valuetext',forecastLabel(data,kind))}
  S.charts.desk?.update('none');
}
const forecastSwitch=()=>`<div class="segmented glass desk-switch" role="group" aria-label="Forecast of">${[['total','Total'],['cash','Cash']].map(([id,label])=>`<button type="button" class="small-btn ${deskKind()===id?'primary':''}" data-forecast="${id}" aria-pressed="${deskKind()===id}">${label}</button>`).join('')}</div>`;
const deskKind=()=>S.deskForecast==='cash'?'cash':'total';
function bindForecast(data,kind=deskKind()){
  qa('[data-forecast]').forEach(b=>b.onclick=()=>{S.deskForecast=b.dataset.forecast;keepScroll(renderPage);q(`[data-forecast="${S.deskForecast}"]`)?.focus({preventScroll:true})});
  drawDeskForecast(data,kind,month=>{
    if(S.page!=='portfolio'){S.deskMonth=month;showDeskMonth(data,kind);return}
    S.month=month;renderTopbar();keepScroll(renderPage);$('deskChart')?.focus({preventScroll:true});
  });
}
// All liquid cash together. You can invest now looks at BNI Saving only, so the sentence says which one it means.
function reserveSentence(data){
  if(S.masked)return '';
  const reserve=privateNumberSetting('emergency_reserve_target');if(reserve===null)return 'Set an emergency reserve target in the Settings sheet to compare it with your cash.';
  const ahead=data.months.map((month,i)=>({month,value:data.cash[i]===null?null:data.cash[i]-data.planned[i]})).filter(x=>x.month>=currentAnalysisMonth()&&x.value!==null),low=ahead.find(x=>x.value<reserve);if(!ahead.length)return '';
  const after=data.planned.at(-1)>0?'After investing, all':'All';
  if(low?.month===currentAnalysisMonth())return `${after} your cash accounts together are below the ${compact(reserve)} reserve this month, at ${compact(low.value)}.`;
  return low?`${after} your cash accounts together drop below the ${compact(reserve)} reserve in ${monthLabel(low.month)}, to ${compact(low.value)}.`:`${after} your cash accounts together stay above the ${compact(reserve)} reserve until ${monthLabel(ahead.at(-1).month)}.`;
}
const reserveNote=data=>{const text=reserveSentence(data);return text?`<p class="desk-note">${esc(text)}</p>`:''};

/* ---------- Home ---------- */
function budgetTableRows(rows,month,{centre=false,split=null}={}){
  return rows.map(r=>({cells:[`${esc(categoryShortName(r.id))}${centre?`<small>${esc(costCentreLabel(r.costCentre))}</small>`:''}${levelTag(r.actual,r.plan)}`,budgetBar(r.actual,r.plan,month),compact(r.actual),compact(r.plan),`<b class="${leftTone(r.left)}">${billTag(r,split)}</b>`]}));
}
function investmentTableHtml(month,data){
  const list=data.groups.flatMap(g=>g.holdings.filter(h=>h.kind==='investment').map(h=>({...h,institution:g.name}))).sort((a,b)=>b.amount-a.amount||String(a.label).localeCompare(String(b.label))),total=data.groups.reduce((s,g)=>s+g.investmentSubtotal,0);
  if(!list.length)return '<div class="card empty">No investments yet.</div>';
  return tableCard(deskTable('Investments',[['Investment'],['Institution'],['Basis'],['Value','num'],['<span class="sr-only">Update</span>','num']],list.map(h=>({cells:[esc(h.label),esc(h.institution),`<small>${dashboardHoldingBasis(h)}</small>`,`<b>${compact(h.amount)}</b>`,tracksReconciliationValue(h.id)?`<button type="button" class="small-btn" data-market-value="${esc(h.id)}" data-market-month="${esc(month)}" aria-label="Update market value, ${esc(h.label)}">Update</button>`:'']})),{cls:'investment-table',foot:['Total','','',compact(total),'']}));
}
function deskHome(){
  const month=currentAnalysisMonth(),own=dashboardInstitutionSummaryData(month),growth=own.principalTotal-ytdStartValue(month.slice(0,4)),data=forecastData(),kind=deskKind(),b=leftToSpend(month),split=budgetSplit(b);
  const cash=cashStackItems(month),alerts=dashboardAlertHtml(month),cards=cardAlerts(),started=cardMenuAvailable()&&startedCards().length,limit=started?cardLimit(month):null;
  const cardPart=!cardMenuAvailable()?'':!started?homeCardsHtml(month):`${homeTitle('Credit cards','cards',`Spent this month ${compact(cardSpending(month).spent)}`)}${limit?`<button type="button" class="card budget-card" data-card-open=""><span class="budget-head"><span>Extra purchases${levelTag(limit.used,limit.limit)}<small>All cards. ${compact(limit.used)} of ${compact(limit.limit)}</small></span><b class="${leftTone(limit.left)}">${leftText(limit.left)}</b>${uiIcon('chevronRight')}</span>${budgetBar(limit.used,limit.limit,month)}</button>`:`<div class="card list-card">${homeRow('data-card-open=""','Extra purchases','No limit set',compact(cardSpending(month).extras))}</div>`}<div class="tiles">${cardStackItems(month).map(x=>tileHtml(x,`data-card-open="${esc(x.id)}"`)).join('')}</div>`;
  const rows=[...b.budgets].sort((x,y)=>y.actual/y.plan-x.actual/x.plan||x.label.localeCompare(y.label));
  $('page').innerHTML=`<section class="hero desk-hero"><div class="desk-hero-side"><button type="button" class="desk-own" data-open="investments" data-month-now><span class="metric-label">What I own</span><span class="hero-value">${compact(own.total)}</span><span class="home-growth">${growthText(growth)}</span></button><div id="deskSide" aria-live="polite">${forecastSideHtml(data,kind)}</div></div><div><div class="desk-chart-head">${forecastSwitch()}${pageLink('portfolio','Full forecast')}</div>${forecastChartHtml(data,kind)}${kind==='cash'?reserveNote(data):''}</div></section>
  <div class="shortcuts desk-shortcuts"><button type="button" id="homeSpend">${uiIcon('expense')}Add spending</button><button type="button" id="homeTransfer">${uiIcon('transfer')}Transfer</button></div>
  <div class="desk-columns"><div>${deskTitle('Cash accounts',`Total ${compact(cash.reduce((s,x)=>s+x.amount,0))}`)}${cash.length?`<div class="tiles">${cash.map(x=>tileHtml(x,`data-cash-open="${esc(x.id)}"`)).join('')}</div>`:'<div class="card empty">No cash accounts.</div>'}
  ${cardPart}
  ${homeTitle('Investments')}${investmentTableHtml(month,own)}</div>
  <div>${homeTitle(split?'Free to spend':'Left to spend','budgets','All budgets')}${homeBudgetHtml(month)}${b.comparison&&rows.length?`<div class="card list-card desk-budgets">${rows.map(r=>`<div class="budget-row"><div class="budget-head"><span>${esc(r.label)}${levelTag(r.actual,r.plan)}</span><b class="${leftTone(r.left)}">${billTag(r,split)}</b></div>${budgetBar(r.actual,r.plan,month)}</div>`).join('')}</div>`:''}
  ${alerts||cards.length?`${homeTitle('Alerts')}${alerts}${cards.length?`<div class="dashboard-alerts">${cards.map(a=>`<button type="button" class="alert ${a.level} alert-open" data-card-open="${esc(a.id)}">${uiIcon('alert')}<span>${a.text}</span>${uiIcon('chevronRight')}</button>`).join('')}</div>`:''}`:''}</div></div>`;
  $('homeSpend').onclick=()=>openTransactionForm('expense');$('homeTransfer').onclick=()=>openTransactionForm('transfer');
  bindOpen();bindCardOpen();bindCashOpen();bindMarketValues();bindForecast(data,kind);
}

/* ---------- Transactions ---------- */
function transactionTableHtml(list){
  const day=t=>{const d=new Date(`${String(t.transaction_date).slice(0,10)}T00:00:00`);return Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})};
  const account=t=>['transfer','reallocation'].includes(key(t.transaction_type))?'':displayAcc(t.account_id),category=t=>t.category_id?`${esc(categoryShortName(t.category_id))}<small>${esc(costCentreLabel(costCentreIdForCategory(t.category_id)))}</small>`:esc(key(t.transaction_type).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()));
  const tone=t=>['income','card_refund','receivable_settlement'].includes(key(t.transaction_type))?'pos':'';
  return deskTable('Transactions',[['Transaction'],['Date'],['Category'],['Account'],['Amount','num']],list.map(t=>({attrs:'data-row',cells:[`<button type="button" class="row-button" data-pick="${esc(t.transaction_id)}" aria-pressed="${S.deskTxn===t.transaction_id}">${esc(transactionTitle(t))}</button>`,day(t),category(t),esc(account(t)||''),`<b class="${tone(t)}">${money(t.amount)}</b>`]})),{cls:'transaction-table'});
}
function transactionPanelHtml(list){
  const t=list.find(x=>x.transaction_id===S.deskTxn);if(!t)return '<div class="card empty">Choose a transaction to see its details, change it or delete it.</div>';
  const line=(label,value)=>value?`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`:'',centre=t.category_id?costCentreLabel(costCentreIdForCategory(t.category_id)):'';
  return `<div class="card desk-detail">${txHtml(t)}<dl class="desk-list">${line('Date',fullDate(t.transaction_date))}${line('Cost centre',centre)}${line('Posted by the bank',fullDate(t.card_posting_date))}${line('Entered',fullDate(t.created_timestamp))}</dl></div>`;
}
function fullDate(value){const day=String(value||'').slice(0,10),d=new Date(`${day}T00:00:00`);return !day||Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}
function deskTransactions(){
  keepScroll(()=>{$('page').innerHTML=`<div class="desk-columns panel"><div>${recentTransactionsHtml(true,25,transactionTableHtml)}</div><aside id="txnPanel" aria-label="Chosen transaction" aria-live="polite">${transactionPanelHtml(recentTransactionsFiltered())}</aside></div>`});
  bindMonthNav();bindRecent();bindRows();
  qa('[data-pick]').forEach(b=>b.onclick=()=>{
    S.deskTxn=S.deskTxn===b.dataset.pick?'':b.dataset.pick;qa('[data-pick]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.pick===S.deskTxn)));
    $('txnPanel').innerHTML=transactionPanelHtml(recentTransactionsFiltered());bindRecent();
  });
}

/* Money in and out are shown only when they explain the balance: opening + in − out = balance, or the difference is the
   Unaccounted amount. A split bill paid in full, or a month before that is not closed, gives other differences. */
function cashMovement(month){
  const live=monthlyLiquidBalances(month),gaps=unaccountedFor(month),continuous=beforeMonth(month)===addMonths(month,-1);
  return reportCashRows(month).map(r=>{
    const into=r.income+r.settlementIn+r.reimbursementIn+r.transferIn+r.reallocationIn,out=r.expense+r.investment+r.receivableOut+r.transferOut+r.reallocationOut,balance=n(live[r.id]?.amount),rest=balance-(r.opening+into-out),known=r.id in gaps;
    const explained=continuous&&(Math.abs(rest)<=1||known&&Math.abs(rest-gaps[r.id])<=1);
    return{id:r.id,label:r.label,opening:continuous?r.opening:null,into:explained?into:null,out:explained?out:null,gap:known?gaps[r.id]:null,balance,confirmed:!!live[r.id]?.confirmed,anchor:live[r.id]?.anchor||''};
  });
}

/* ---------- Budgets ---------- */
function deskBudgets(){
  const month=S.month,b=leftToSpend(month),split=budgetSplit(b);if(!b.comparison||!b.budgets.length){renderBudgets();return}
  const order=id=>{const i=COST_CENTRE_ORDER.findIndex(x=>x[0]===id);return i<0?999:i},rank=r=>categorySortValue(maps().categories[r.id]||{}),sum=(list,pick)=>list.reduce((s,r)=>s+pick(r),0);
  const rows=[...new Set(b.budgets.map(r=>r.costCentre))].sort((x,y)=>order(x)-order(y)).flatMap(id=>{
    const list=b.budgets.filter(r=>r.costCentre===id).sort((x,y)=>rank(x)-rank(y)||x.label.localeCompare(y.label)),left=sum(list,r=>r.left);
    return [{group:true,cells:[esc(costCentreLabel(id)),'',compact(sum(list,r=>r.actual)),compact(sum(list,r=>r.plan)),`<span class="${leftTone(left)}">${leftText(left)}</span>`]},...budgetTableRows(list,month,{split})];
  });
  const old=b.budgets.some(r=>r.id==='credit_card')&&!bool(maps().categories.credit_card?.allow_transaction_entry)?`<p class="desk-note">${esc(displayCat('credit_card'))} holds old card payments. Card purchases now count in their own budgets.</p>`:'';
  $('page').innerHTML=`${budgetSummaryHtml(b,month)}
  ${deskTitle('What is left','Plans are set in the Sheet')}${tableCard(deskTable('Budgets',[['Budget'],['Used'],['Spent','num'],['Plan','num'],['Left','num']],rows,{cls:'budget-table',foot:['Total','',compact(b.spent),compact(b.plan),leftText(b.left)]}))}${old}
  ${b.others.length?`${deskTitle('Outside the monthly budgets','Not subtracted above')}${tableCard(deskTable('Outside the monthly budgets',[['Category'],['Cost centre'],['Spent','num']],[...b.others].sort((x,y)=>y.spent-x.spent).map(r=>({cells:[esc(r.label),esc(costCentreLabel(r.costCentre)),compact(r.spent)]})),{foot:['Total','',compact(b.outside)]}))}`:''}`;
  bindMonthNav();
}

/* ---------- Credit cards ---------- */
// The existing card pages, with every card above them to choose from. The same for one cash account.
function deskCardView(){
  if(S.cardView.type==='cash'){deskCashAccount();return}
  if(S.cardView.type==='subscriptions')return;
  const one=S.cardView.type==='card'?key(S.cardView.id):'',items=cardStackItems(currentAnalysisMonth());
  qa('.card-tiles').forEach(e=>{const part=e.closest('.part');e.remove();if(part&&!part.children.length)part.remove()});arrangeParts();
  $('page').insertAdjacentHTML('afterbegin',`<div class="tiles card-choice">${items.map(x=>tileHtml(x,`data-card-tile="${esc(x.id)}"`,x.id===one)).join('')}</div>`);
  qa('[data-card-tile]').forEach(b=>b.onclick=()=>{
    const view={type:'card',id:b.dataset.cardTile};if(!one){openCardView(view);return}
    if(view.id===one)return;S.cardView=view;keepScroll(renderApp);q(`[data-card-tile="${CSS.escape(view.id)}"]`)?.focus({preventScroll:true});
  });
}

function deskCashAccount(){
  const one=key(S.cardView.id);
  $('page').insertAdjacentHTML('afterbegin',`<div class="tiles card-choice">${cashStackItems(S.month).map(x=>tileHtml(x,`data-cash-tile="${esc(x.id)}"`,x.id===one)).join('')}</div>`);
  qa('[data-cash-tile]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.cashTile;if(id===one)return;S.cardView={type:'cash',id};keepScroll(renderApp);q(`[data-cash-tile="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
  });
}

/* ---------- Investments ---------- */
function deskInvestments(){
  const month=currentAnalysisMonth(),data=dashboardInstitutionSummaryData(month),groups=data.groups.filter(g=>Math.abs(n(g.subtotal))>0.000001||g.holdings.length>0),grand=groups.reduce((s,g)=>s+Math.max(0,n(g.subtotal)),0),share=g=>grand?Math.max(0,n(g.subtotal))/grand*100:0,year=investmentYear(month,data);
  $('page').innerHTML=`<div class="desk-columns"><div>${deskTitle('Each investment',data.closed?'At market value where available':'Waiting for the first month-end snapshot')}${investmentTableHtml(month,data)}</div>
  <div>${deskTitle('By institution','Everything you own, with cash')}${tableCard(deskTable('By institution',[['Institution'],['Share'],['<span class="sr-only">Percent</span>','num'],['Value','num']],groups.map(g=>({cells:[esc(g.name),shareBar(share(g)),shareText(share(g)),`<b>${compact(g.subtotal)}</b>`]})),{cls:'share-table',foot:['Total','','',compact(data.total)]}))}
  ${tableCard(deskTable('Principal and unrealised',[['Part'],['Value','num']],[{cells:['Principal<small>What you put in, and cash</small>',compact(data.principalTotal)]},{cells:['Unrealised<small>Value now, minus principal</small>',`<span class="${signTone(data.unrealised)}">${signed(data.unrealised)}</span>`]}],{cls:'plain-table'}))}
  ${deskTitle('This year')}${tableCard(deskTable('This year',[['Figure'],['Amount','num']],[{cells:['Growth<small>Since the end of last year, from recorded values</small>',`<span class="${signTone(year.growth)}">${signed(year.growth)}${S.masked?'':`<small>${pct(year.share)}</small>`}</span>`]},{cells:['Investment earnings<small>Coupons and confirmed gains</small>',`<span class="${signTone(year.earned)}">${signed(year.earned)}</span>`]}],{cls:'plain-table year-table'}))}
  <div class="card list-card">${homeRow('data-open="portfolio" data-month-now','Total and cash','Forecast and what you own at the end of a month')}</div></div></div>`;
  bindMarketValues();bindOpen();
}

/* ---------- People who owe you ---------- */
function openSplitBills(month){
  return (S.data?.transactions||[]).filter(t=>key(t.transaction_type)==='split_bill'&&t.reporting_month<=month&&key(t.reimbursement_status)!=='reimbursed').map(t=>({id:t.transaction_id,label:String(t.note||'').trim()||displayCat(t.category_id),date:t.transaction_date,left:Math.max(0,n(t.reimbursable_amount)-n(t.reimbursement_amount))})).filter(t=>t.left>0).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function renderOwed(){
  const month=S.month,loans=outstandingReceivables(month),bills=openSplitBills(month),sum=(list,pick)=>list.reduce((s,x)=>s+pick(x),0),lent=r=>Math.max(n(r.original_amount),r.outstanding);
  const loanTable=loans.length?`${tableCard(deskTable('Loans',[['Person or loan'],['Lent','num wide-only'],['Status','wide-only'],['Still owed','num'],['<span class="sr-only">Record</span>','num']],loans.map(r=>({cells:[esc(r.short_reference||'Receivable'),compact(lent(r)),esc(r.status),`<b>${compact(r.outstanding)}</b>`,`<button type="button" class="small-btn" data-settle="${esc(r.receivable_id)}" aria-label="Record a repayment, ${esc(r.short_reference||'Receivable')}">Repayment</button>`]})),{foot:['Total','','',compact(sum(loans,r=>r.outstanding)),'']}))}<p class="desk-note">These count in the total under Forecasts, but not in the total on Home.</p>`:'<div class="card empty">Nobody owes you a loan.</div>';
  const billTable=bills.length?`${tableCard(deskTable('Shared bills',[['Bill'],['Date','wide-only'],['Still to come back','num'],['<span class="sr-only">Record</span>','num']],bills.map(t=>({cells:[esc(t.label),esc(fullDate(t.date)),`<b>${compact(t.left)}</b>`,`<button type="button" class="small-btn" data-reimburse="${esc(t.id)}" aria-label="Record Reimbursement, ${esc(t.label)}">Reimbursement</button>`]})),{foot:['Total','',compact(sum(bills,t=>t.left)),'']}))}<p class="desk-note">You paid these in full. They are in no total until the money comes back.</p>`:'<div class="card empty">No shared bills are open.</div>';
  $('page').innerHTML=`<div class="desk-columns even"><div>${deskTitle('Loans',esc(monthLabel(month)))}${loanTable}</div><div>${deskTitle('Shared bills','Your part is already in your spending')}${billTable}</div></div>`;
  bindMonthNav();qa('[data-settle]').forEach(b=>b.onclick=()=>openSettlement(b.dataset.settle));qa('[data-reimburse]').forEach(b=>b.onclick=()=>openReimbursement(b.dataset.reimburse));
}

/* ---------- Total and cash ---------- */
// The existing Portfolio page with a larger forecast. Its parts are moved, not written again, so every action stays.
function deskPortfolio(){
  renderPortfolio();destroyCharts();
  const page=$('page'),take=s=>{const e=q(s,page);e?.remove();return e},data=forecastData(),kind=deskKind(),now=currentAnalysisMonth();
  const [scenario,deploy,basis,figures,own]=['.plan-scenario-block','.portfolio-deploy','.basis-card','.mobile-kpi-grid','.portfolio-own'].map(take);
  const months=data.months.map((month,i)=>({month,total:data.updated[i],cash:data.cash[i],planned:data.planned[i]})),ahead=months.filter(x=>x.month>=now),shown=S.deskAllMonths?months:ahead.slice(0,12),reserve=privateNumberSetting('emergency_reserve_target');
  if(!shown.some(x=>x.month===S.month)){const chosen=months.find(x=>x.month===S.month);if(chosen)shown[chosen.month<now?'unshift':'push'](chosen)}
  const value=v=>v===null?'–':compact(v),table=deskTable('Month by month',[['End of'],['Total','num'],['Cash','num']],shown.map(x=>({attrs:'data-row',cells:[`<button type="button" class="row-button" data-month="${esc(x.month)}" aria-pressed="${x.month===S.month}">${esc(monthLabel(x.month))}</button>`,`<b>${value(x.total)}</b>`,`<span class="${!S.masked&&reserve!==null&&x.cash!==null&&x.cash-x.planned<reserve?'warn-text':''}">${value(x.cash)}</span>`]})));
  page.innerHTML=`<section class="hero desk-hero"><div class="desk-hero-side" id="deskSide" aria-live="polite">${forecastSideHtml(data,kind)}</div><div><div class="desk-chart-head">${forecastSwitch()}<span class="desk-sub">Choose a month in the chart or in the table</span></div>${forecastChartHtml(data,kind)}${kind==='cash'?reserveNote(data):''}</div></section>
  <div class="desk-columns"><div data-slot="main"></div><div data-slot="side"><h2 class="section-title">Month by month</h2><div class="card table-card">${table}</div>${shown.length<months.length||S.deskAllMonths?`<button type="button" class="link-btn desk-more" id="deskAllMonths">${S.deskAllMonths?'Show the next 12 months':'Show all months'}</button>`:''}</div></div>`;
  const title=text=>{const h=document.createElement('h2');h.className='section-title';h.textContent=text;return h};
  q('[data-slot="main"]').append(title(monthLabel(S.month)),figures,basis,own);
  q('[data-slot="side"]').prepend(deploy);q('[data-slot="side"]').append(title('Income to include'),scenario);
  const choose=month=>{S.month=month;renderTopbar();keepScroll(renderPage);q(`[data-month="${CSS.escape(month)}"]`)?.focus({preventScroll:true})};
  qa('[data-month]').forEach(b=>b.onclick=()=>choose(b.dataset.month));bindRows();
  if($('deskAllMonths'))$('deskAllMonths').onclick=()=>{S.deskAllMonths=!S.deskAllMonths;keepScroll(renderPage)};
  bindMonthNav();bindForecast(data,kind);bindMonthValues();
}

/* ---------- Monthly figures ---------- */
function deskMonthly(){
  const month=S.month,f=monthlyForecast(month),budget=budgetFrameworkData(month),tx=transactions(month),over=selectedMonthStatus(month)==='past';
  const line=(label,actual,forecast,net)=>{const show=v=>net?`<span class="${signTone(v)}">${signed(v)}</span>`:compact(v);return{group:net,cells:[label,show(actual),...(over?[]:[show(forecast-actual)]),`<b>${show(forecast)}</b>`]}};
  const columns=over?[['Amount'],['Actual','num'],['Forecast','num']]:[['Amount'],['So far','num'],['Still expected','num'],['Expected at month end','num']];
  $('page').innerHTML=`<div class="desk-columns"><div><section id="mfc-figures">${deskTitle(esc(monthLabel(month)),over?'Completed month':'Actual activity plus the remaining plan')}${tableCard(deskTable('Monthly figures',columns,[line('Income',f.actualIncome,f.income),line('Expenses',f.actualExpense,f.expense),line('Invested',f.actualInvest,f.invest),line('Net cash flow',f.actualNet,f.net,true)]))}</section>
  ${spendingComparisonHtml(month)}</div>
  <div>${deskTitle('Budget framework')}<div class="budget-framework-card">${budgetKpiHtml(budget)}</div>
  ${deskTitle('Income')}<div class="card">${breakdown(tx.filter(t=>key(t.transaction_type)==='income'),'category_id')}</div>${deskTitle('Investments, transfers and reallocation')}<div class="card">${investmentTransferHtml(tx)}</div></div></div>`;
  tidyBudgetLabels();bindMonthNav();bindOpen();
}

/* ---------- Where the money went ---------- */
function analysisRows(month){
  const now=expenseComposition(month).items,last=expenseComposition(addMonths(month,-1)).items;
  return [...new Set([...Object.keys(now),...Object.keys(last)])].map(id=>({id,now:now[id]||0,last:last[id]||0})).filter(r=>r.now||r.last).sort((a,b)=>b.now-a.now||b.last-a.last);
}
// Each category against the month before: a table on wide screens, a list on the phone.
function spendingComparisonHtml(month){
  const name=monthLabel(month),before=monthLabel(addMonths(month,-1)),rows=analysisRows(month),peak=Math.max(1,...rows.flatMap(r=>[r.now,r.last])),sum=pick=>rows.reduce((s,r)=>s+r[pick],0),title=deskTitle('Where the money went',isCurrentMonth(month)?`${esc(name)} so far, against all of ${esc(before)}`:`${esc(name)} against ${esc(before)}`);
  if(!rows.length)return `${title}<div class="card empty">No spending recorded in these two months.</div>`;
  // A category with more refunds than spending has no bar. Its amount says so.
  const width=v=>(Math.max(0,v)/peak*100).toFixed(1),bars=r=>S.masked?'':`<span class="pair" aria-hidden="true"><i style="width:${width(r.now)}%"></i><i class="before" style="width:${width(r.last)}%"></i></span>`,pairKey=`<span class="pair-key"><i></i>${esc(name)}<i class="before"></i>${esc(before)}</span>`,centre=r=>esc(costCentreLabel(costCentreIdForCategory(r.id)));
  if(!wideScreen.matches)return `${title}<div class="card list-card spending-list"><div class="list-head"><span>Total<small>${compact(sum('last'))} in ${esc(before)}</small></span><strong>${compact(sum('now'))}</strong></div>${S.masked?'':`<div class="budget-row">${pairKey}</div>`}${rows.map(r=>`<div class="budget-row"><div class="budget-head"><span>${esc(categoryShortName(r.id))}</span><b>${compact(r.now)}</b></div>${bars(r)}<small>${centre(r)}. ${compact(r.last)} in ${esc(before)}, ${signed(r.now-r.last)}</small></div>`).join('')}</div>`;
  return title+tableCard(deskTable('Spending by category',[['Category'],[pairKey],[esc(name),'num'],[esc(before),'num'],['Difference','num']],rows.map(r=>({cells:[`${esc(categoryShortName(r.id))}<small>${centre(r)}</small>`,bars(r),`<b>${compact(r.now)}</b>`,compact(r.last),signed(r.now-r.last)]})),{cls:'analysis-table',foot:['Total','',compact(sum('now')),compact(sum('last')),signed(sum('now')-sum('last'))]}));
}

/* ---------- From one layout to the other ---------- */
// A page with a layout of its own for wide screens is drawn again for the new width; the others only change by style. Its month, steps, filters, scroll position and any open form stay.
wideScreen.addEventListener?.('change',()=>{
  if(!S.data||!$('app')||$('app').classList.contains('hidden')||!(S.cardView||deskPages()[S.page]))return;
  const typed=$('txnSearch')?.value;keepScroll(renderApp);if(typed!==undefined&&$('txnSearch'))$('txnSearch').value=typed;
});
