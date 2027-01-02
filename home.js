'use strict';
/* PortOS Home and its detail pages. Loaded before app.js and uses its helpers and those of cards.js.
   Presentation only: every amount comes from the functions the other pages already use. */

/* ---------- Menu ---------- */
const HOME_TABS=[['home','dashboard','Home'],['transactions','receivable','Transactions'],['all','menu','All']];
const MONTH_PAGES=['transactions','budgets','cash','owed','monthly','portfolio'];
// [page, name, what it is for, name on a wide screen].
function menuGroups(){
  return [
    ['Ongoing',[['transactions','Transactions','Search, edit and delete'],['update','Monthly update','Every balance and value on one page'],['budgets','Budgets','What is left in each budget'],...(cardMenuAvailable()?[['cards','Credit cards','Spending, limit and bills']]:[]),['investments','Investments','Each one, and everything by institution'],['owed','People who owe you','Loans and shared bills']]],
    ['Forecasts',[['portfolio','Portfolio','Forecast, what you can invest now and month-end','Total and cash']]],
    ['Records',[['monthly','Monthly','Figures and where the money went','Monthly figures']]],
    ['App',[['settings','Settings','Sync, PIN, theme and updates']]]
  ];
}
const entryName=e=>wideScreen.matches&&e[3]||e[1];
function pageTitle(page){if(page==='home')return 'PortOS';if(page==='all')return 'All';const entry=menuGroups().flatMap(g=>g[1]).find(e=>e[0]===page);return entry?entryName(entry):'PortOS'}
// The tab where the steps started. A page that is not a tab belongs to All.
function currentTab(){const page=(S.cardStack?.[0]||S).page;return HOME_TABS.some(t=>t[0]===page)?page:'all'}

/* ---------- Left to spend ---------- */
/* Budgeted: categories with a plan above zero. Outside: spending without a monthly budget, listed but not subtracted.
   budgetFrameworkData: consumptionPlan − consumption = left − outside. */
function leftToSpend(month){
  const data=budgetFrameworkData(month),rows=Object.values(data.byCategory),sum=(list,pick)=>list.reduce((s,r)=>s+pick(r),0);
  const budgets=rows.filter(r=>r.plan>0).map(r=>({...r,left:r.plan-r.actual})),others=rows.filter(r=>!(r.plan>0)&&r.actual-r.plan!==0).map(r=>({...r,spent:r.actual-r.plan}));
  return{month,comparison:data.comparison,budgets,others,plan:sum(budgets,r=>r.plan),spent:sum(budgets,r=>r.actual),left:sum(budgets,r=>r.left),outside:sum(others,r=>r.spent),consumption:data.consumption};
}
/* Budgets marked "fixed" in the Sheet are bills: what is left of them still has to be paid, so it is not free to spend.
   A bill that went over takes from the free part. free + toCome = left. There is no split for a month that is over, without both kinds of budget, or before
   the household items start, because the earlier groups mix bills with daily spending. */
const isBillBudget=id=>key(maps().categories[key(id)]?.behaviour)==='fixed';
function budgetSplit(b){
  const bills=b.budgets.filter(r=>isBillBudget(r.id));if(!b.comparison||!bills.length||b.month<HOUSEHOLD_START||isPastMonth(b.month))return null;
  const waiting=bills.filter(r=>r.left>0),toCome=waiting.reduce((s,r)=>s+r.left,0),over=bills.reduce((s,r)=>s+Math.max(0,-r.left),0),plan=b.plan-bills.reduce((s,r)=>s+r.plan,0),free=b.left-toCome;if(!(plan>0))return null;
  return{free,toCome,over,plan,used:plan-free,waiting:waiting.sort((x,y)=>y.left-x.left||x.label.localeCompare(y.label))};
}
const budgetLevel=(used,plan)=>used>plan?'over':used>=plan*.85?'near':'ok';
const leftText=left=>left<0&&!S.masked?`Over by ${compact(-left)}`:`${compact(left)} left`;
const billTag=(r,split)=>split&&r.left>0&&isBillBudget(r.id)?`${compact(r.left)} to come`:leftText(r.left);
const leftTone=left=>left<0&&!S.masked?'neg':'';
// Words, not only color. Hidden values hide them too, because they say how much was used.
const levelTag=(used,plan)=>S.masked||budgetLevel(used,plan)!=='near'?'':'<em class="level-tag">Almost used</em>';
function budgetBar(used,plan,month){
  if(S.masked)return '';
  const share=plan>0?Math.min(100,Math.max(0,used/plan*100)):0,today=isCurrentMonth(month)?localDateParts(new Date()).day/cardLastDay(month)*100:null;
  return `<span class="budget-bar ${budgetLevel(used,plan)}" aria-hidden="true"><span style="width:${share.toFixed(1)}%"></span>${today===null?'':`<i style="left:${today.toFixed(1)}%"></i>`}</span>`;
}

const budgetNote=(used,plan,month)=>`${compact(used)} of ${compact(plan)} spent.${S.masked||!isCurrentMonth(month)?'':' The line marks today.'}`;
const billOverNote=split=>split.over&&!S.masked?`Includes ${compact(split.over)} that bills went over.`:'';
function billNames(split){const names=[...new Set(split.waiting.map(r=>categoryShortName(r.id)))],more=names.length-3;return more>0?`${names.slice(0,3).join(', ')} and ${more} more`:names.join(', ')}
const toComeHtml=split=>`<span class="budget-head to-come"><span>Still to be charged<small>${split.waiting.length?esc(billNames(split)):'Every bill of this month is paid'}</small></span><b>${compact(split.toCome)}</b></span>`;
// What is left, spread over the days that are left, today included.
function dailyAllowanceHtml(left,month){
  if(!isCurrentMonth(month)||left<=0)return '';const days=cardLastDay(month)-localDateParts(new Date()).day+1;
  return `<div class="metric-sub daily-allowance">About ${compact(left/days)} a day until the end of the month, today included</div>`;
}
// The card above the list of budgets, for phone and wide screens.
function budgetSummaryHtml(b,month){
  const split=budgetSplit(b),value=split?split.free:b.left,used=split?split.used:b.spent,plan=split?split.plan:b.plan,over=split?billOverNote(split):'';
  return `<div class="card"><div class="metric-label">${split?'Free to spend':'Left to spend'} · ${esc(monthLabel(month))}</div><div class="metric-value ${leftTone(value)}">${leftTone(value)?leftText(value):compact(value)}</div>${budgetBar(used,plan,month)}<div class="metric-sub">${budgetNote(used,plan,month)}${over?` ${over}`:''}</div>${dailyAllowanceHtml(value,month)}${split?toComeHtml(split):''}</div>`;
}

/* ---------- Bank logos and stacks of cards ---------- */
const BANK_LOGOS={BNI:['icons/bank-bni.svg',42,13],BSI:['icons/bank-bsi.svg',30,18]};
const WALLET_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8V6.5A2.5 2.5 0 0 1 7.5 4H17"/><rect x="4" y="8" width="16" height="11" rx="2"/><path d="M15 13h5"/></svg>';
function accountInstitution(id){return dashboardInstitutionName(maps().accounts[key(id)]?.institution)}
function bankLogoHtml(institution){
  if(institution==='Cash')return `<i class="bank-logo">${WALLET_ICON}</i>`;
  const logo=BANK_LOGOS[institution];
  return logo?`<i class="bank-logo"><img src="${logo[0]}" alt="" width="${logo[1]}" height="${logo[2]}" draggable="false"></i>`:institution?`<i class="bank-logo bank-name">${esc(institution)}</i>`:'';
}
// The logo already says the bank, so a credit card's visible name leaves it out.
function cardShortName(id){const name=displayAcc(id),bank=accountInstitution(id);return BANK_LOGOS[bank]&&key(name).startsWith(key(bank)+' ')?name.slice(bank.length+1):name}
const CARD_TINTS=['gold','slate','green','blue','violet'];
function cashStackItems(month){
  const liquid=monthlyLiquidBalances(month);
  return Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash)).sort((a,b)=>n(a.display_order)-n(b.display_order)||String(a.display_name).localeCompare(String(b.display_name))).map((a,i)=>{
    const id=key(a.account_id),live=liquid[id]||{amount:0,anchor:'',confirmed:false},basis=dashboardCashBalanceBasis(id,month,live),bank=accountInstitution(id);
    return{id,name:displayAcc(id),full:displayAcc(id),logo:bankLogoHtml(bank),tint:{BSI:'teal',BNI:'orange',Cash:'blue'}[bank]||CARD_TINTS[i%CARD_TINTS.length],value:compact(live.amount),amount:n(live.amount),under:'',lines:[basis.charAt(0).toUpperCase()+basis.slice(1)]};
  });
}
function cardDueText(state){
  if(state.billMissing)return 'Bill not entered yet';
  if(state.owed<=0)return 'Nothing to pay';
  const by=state.bill.due_date?` by ${cardDateLabel(state.bill.due_date)}`:'';
  if(state.mode==='minimum')return state.minimumLeft?`Pay at least ${compact(state.minimumLeft)}${by}`:'The minimum is paid';
  return `Pay ${compact(state.owed)}${by}`;
}
function cardStackItems(month){
  return cardAccounts().map((id,i)=>{
    const state=cardState(id),base={id,name:cardShortName(id),full:displayAcc(id),logo:bankLogoHtml(accountInstitution(id)),tint:CARD_TINTS[i%CARD_TINTS.length]};
    if(!state)return{...base,value:'Not started',under:'',lines:['Enter its last bill to start']};
    const estimate=state.estimate<0?`${compact(-state.estimate)} in your favour`:compact(state.estimate);
    return{...base,value:compact(cardSpending(month,[id]).spent),under:'spent this month',lines:[state.expectedTotal?`${compact(state.expectedTotal)} base still to come`:'',`Next bill, estimated ${estimate}`,cardDueText(state)].filter(Boolean)};
  });
}
const STACK_STRIP=56,STACK_FRONT=140,STACKS={};
// Keeps the chosen front card while the app is open, also when accounts are added or removed.
function stackOrder(kind,ids){const kept=(S.stacks?.[kind]||[]).filter(id=>ids.includes(id));const order=[...kept,...ids.filter(id=>!kept.includes(id))];S.stacks={...S.stacks,[kind]:order};return order}
const stackLabel=(item,front)=>`${item.full}, ${item.value}${item.under?' '+item.under:''}. ${item.lines.join('. ')}. ${front?'Open details':'Bring to front'}`;
function stackHtml(kind,label,items){
  const ids=items.map(x=>x.id),order=stackOrder(kind,ids);STACKS[kind]=items;
  return `<div class="stack" data-stack="${kind}" role="group" aria-label="${label}" style="height:${(ids.length-1)*STACK_STRIP+STACK_FRONT}px">${items.map(item=>{
    const at=order.indexOf(item.id);
    return `<button type="button" class="stack-card tint-${item.tint} ${at?'':'front'}" data-stack-card="${esc(item.id)}" style="top:${(ids.length-1-at)*STACK_STRIP}px;z-index:${ids.length-at}" aria-label="${esc(stackLabel(item,!at))}"><span class="stack-top"><span class="stack-name">${item.logo}<span>${esc(item.name)}</span></span><b>${item.value}${item.under?`<small>${item.under}</small>`:''}</b></span><span class="stack-lines"><span>${item.lines.map(l=>`<small>${esc(l)}</small>`).join('')}</span><small>Details</small></span></button>`;
  }).join('')}</div>${ids.length>1?`<div class="stack-nav" data-stack-nav="${kind}"><button type="button" data-stack-turn="-1" aria-label="Previous card, ${label}">${uiIcon('chevronLeft')}</button><span aria-hidden="true">${ids.map(id=>`<i class="${id===order[0]?'on':''}"></i>`).join('')}</span><button type="button" data-stack-turn="1" aria-label="Next card, ${label}">${uiIcon('chevronRight')}</button></div>`:''}`;
}
function placeStack(kind){
  const order=S.stacks[kind],last=order.length-1;
  qa(`[data-stack="${kind}"] .stack-card`).forEach(card=>{
    const id=card.dataset.stackCard,at=order.indexOf(id);card.style.top=`${(last-at)*STACK_STRIP}px`;card.style.zIndex=order.length-at;card.style.transform='';card.classList.remove('dragged');card.classList.toggle('front',!at);
    card.setAttribute('aria-label',stackLabel(STACKS[kind].find(x=>x.id===id),!at));
  });
  qa(`[data-stack-nav="${kind}"] i`).forEach((dot,i)=>dot.classList.toggle('on',STACKS[kind][i].id===order[0]));
}
function turnStack(kind,by){const o=S.stacks[kind];S.stacks[kind]=by>0?[...o.slice(1),o[0]]:[o.at(-1),...o.slice(0,-1)];placeStack(kind)}
function bindStacks(){
  qa('[data-stack-turn]').forEach(b=>b.onclick=()=>turnStack(b.closest('[data-stack-nav]').dataset.stackNav,Number(b.dataset.stackTurn)));
  qa('.stack').forEach(stack=>{
    const kind=stack.dataset.stack;let drag=null,swiped=false;
    stack.onpointerdown=e=>{swiped=false;if(e.button||S.stacks[kind].length<2)return;drag={id:e.pointerId,x:e.clientX,dx:0,card:q('.stack-card.front',stack)}};
    stack.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id)return;drag.dx=e.clientX-drag.x;
      if(Math.abs(drag.dx)>6){if(!swiped){swiped=true;try{stack.setPointerCapture(drag.id)}catch{}}drag.card.classList.add('dragged');drag.card.style.transform=`translateX(${drag.dx}px) rotate(${drag.dx/40}deg)`}
    };
    const end=e=>{if(!drag||e.pointerId!==drag.id)return;const{dx}=drag;drag=null;if(e.type==='pointerup'&&Math.abs(dx)>45)turnStack(kind,dx<0?1:-1);else if(swiped)placeStack(kind)};
    stack.onpointerup=end;stack.onpointercancel=end;
    // A swipe ends in a click too. It never opens or changes a card.
    stack.addEventListener('click',e=>{if(swiped&&e.detail){swiped=false;e.stopPropagation();e.preventDefault()}},true);
    qa('.stack-card',stack).forEach(card=>card.onclick=()=>{
      const id=card.dataset.stackCard;
      if(id!==S.stacks[kind][0]){S.stacks[kind]=[id,...S.stacks[kind].filter(x=>x!==id)];placeStack(kind);return}
      if(kind==='cash')openCashAccount(id);else openCardView({type:'card',id});
    });
  });
}

/* ---------- Alerts for cards ---------- */
// One line per card at most, the first that applies.
function cardAlerts(){
  return startedCards().map(id=>{
    const s=cardState(id),name=esc(displayAcc(id)),bill=cardDateLabel(s.bill.bill_date);
    if(s.late)return{id,level:'bad',text:`${name}: The minimum of the ${bill} bill is not fully paid`};
    if(s.billMissing)return{id,level:'warn',text:`${name}: The ${cardDateLabel(s.next)} bill is not entered yet`};
    const due=s.bill.due_date,amount=s.mode==='minimum'?s.minimumLeft:s.owed,days=due?cardDaysBetween(today(),due):-1;
    return amount>0&&days>=0&&days<=7?{id,level:'warn',text:`${name}: Pay ${compact(amount)} by ${cardDateLabel(due)}`}:null;
  }).filter(Boolean);
}

/* ---------- Pages ---------- */
const pageLink=(page,label)=>`<button type="button" class="link-btn" data-open="${page}" data-month-now>${label}</button>`;
const homeTitle=(title,page='',label='Details')=>`<h2 class="section-title">${title}${page?pageLink(page,label):''}</h2>`;
const homeRow=(open,label,sub,value='',cls='')=>`<button type="button" class="list-row" ${open}><span>${label}${sub?`<small>${sub}</small>`:''}</span>${value?`<b class="${cls}">${value}</b>`:''}${uiIcon('chevronRight')}</button>`;
function bindOpen(){qa('[data-open]').forEach(b=>b.onclick=()=>{if(b.classList.contains('alert'))S.updateMonth='';openStep(b.dataset.open,{month:'monthNow' in b.dataset?currentAnalysisMonth():''})})}

function homeBudgetHtml(month){
  const b=leftToSpend(month),name=new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB',{month:'long'}),now=isCurrentMonth(month),days=now?cardLastDay(month)-localDateParts(new Date()).day:0;
  const outside=!b.outside?'':`<small>${b.outside<0&&!S.masked?'More came back than was spent':`${compact(b.outside)} more was spent`} outside the monthly budgets.</small>`;
  if(!b.comparison||!b.budgets.length)return `<button type="button" class="card budget-card" data-open="budgets" data-month-now><span class="budget-head"><span>${name}<small>${b.comparison?'No monthly budgets in the plan':'Spending only'}</small></span><b>${compact(b.consumption)} spent</b>${uiIcon('chevronRight')}</span></button>`;
  const split=budgetSplit(b),free=split?split.free:b.left,used=split?split.used:b.spent,plan=split?split.plan:b.plan,over=split?billOverNote(split):'';
  return `<button type="button" class="card budget-card" data-open="budgets" data-month-now><span class="budget-head"><span>${name}${levelTag(used,plan)}${now?`<small>${days?`${days} ${days===1?'day':'days'} left this month`:'Last day of the month'}</small>`:''}</span><b class="${leftTone(free)}">${leftText(free)}</b>${uiIcon('chevronRight')}</span>${budgetBar(used,plan,month)}<small>${budgetNote(used,plan,month)}</small>${over?`<small>${over}</small>`:''}${outside}${split?toComeHtml(split):''}</button>`;
}
const budgetTitle=month=>budgetSplit(leftToSpend(month))?'Free to spend':'Left to spend';
function homeCardsHtml(month){
  if(!cardMenuAvailable())return '';
  if(!startedCards().length)return homeTitle('Credit cards')+`<div class="card list-card">${homeRow('data-card-open=""','Credit cards','No card started yet')}</div>`;
  const limit=cardLimit(month),total=cardSpending(month),toCome=startedCards().reduce((s,id)=>s+cardState(id).expectedTotal,0);
  const extras=limit?`<button type="button" class="card budget-card" data-card-open=""><span class="budget-head"><span>Extra purchases${levelTag(limit.used,limit.limit)}<small>All cards</small></span><b class="${leftTone(limit.left)}">${leftText(limit.left)}</b>${uiIcon('chevronRight')}</span>${budgetBar(limit.used,limit.limit,month)}<small>${compact(limit.used)} of ${compact(limit.limit)} limit used</small></button>`:`<div class="card list-card">${homeRow('data-card-open=""','Extra purchases','No limit set',compact(total.extras))}</div>`;
  return `${homeTitle('Credit cards','cards')}${extras}<div class="stack-total"><span>Spent this month<small>All cards, with base charges${toCome?`. ${compact(toCome)} still to come`:''}</small></span><strong>${compact(total.spent)}</strong></div>${stackHtml('cards','Credit cards',cardStackItems(month))}`;
}
const growthText=growth=>`${S.masked?'':growth<0?'Down ':'Up '}${compact(Math.abs(growth))} this year`;
function renderHome(){
  const month=currentAnalysisMonth(),own=dashboardInstitutionSummaryData(month),growth=own.principalTotal-ytdStartValue(month.slice(0,4)),end=rowsTotal(portfolioRowsForSelectedMonth(month))+(month>latestClosed()?own.unrealised:0),cardDebt=cardDebtBy(month);
  const cash=cashStackItems(month),investments=own.groups.reduce((s,g)=>s+g.investmentSubtotal,0),alerts=dashboardAlertHtml(month),cards=cardAlerts(),cardsHtml=homeCardsHtml(month);
  const part=(side,html)=>html?`<section class="part" data-side="${side}">${html}</section>`:'';
  $('page').innerHTML=`<div class="parts">
  ${part('left',`<div class="hero dashboard-portfolio-summary home-hero"><button type="button" class="home-own" data-open="investments" data-month-now><span class="metric-label">What I own</span><span class="hero-value">${compact(own.total)}</span><span class="home-growth">${growthText(growth)}</span><span class="home-growth home-invested">${compact(investments)} of it in investments</span>${uiIcon('chevronRight')}</button><button type="button" class="home-forecast" data-open="portfolio" data-month-now><span>End of ${esc(monthLabel(month))}, forecast ${compact(end)}${cardDebt>=1?' <small>After paying your cards</small>':''}</span>${uiIcon('chevronRight')}</button></div>
  <div class="shortcuts"><button type="button" id="homeSpend">${uiIcon('expense')}Add spending</button><button type="button" id="homeTransfer">${uiIcon('transfer')}Transfer</button></div>`)}
  ${part('left',homeTitle(budgetTitle(month),'budgets','All budgets')+homeBudgetHtml(month))}
  ${part('right',homeTitle('Cash accounts')+(cash.length?`<div class="stack-total"><span>Total</span><strong>${compact(cash.reduce((s,x)=>s+x.amount,0))}</strong></div>${stackHtml('cash','Cash accounts',cash)}`:'<div class="card empty">No cash accounts.</div>'))}
  ${part('right',cardsHtml)}
  ${part('left',alerts||cards.length?`${homeTitle('Alerts')}${alerts}${cards.length?`<div class="dashboard-alerts">${cards.map(a=>`<button type="button" class="alert ${a.level} alert-open" data-card-open="${esc(a.id)}">${uiIcon('alert')}<span>${a.text}</span>${uiIcon('chevronRight')}</button>`).join('')}</div>`:''}`:'')}
  </div>`;
  $('homeSpend').onclick=()=>openTransactionForm('expense');$('homeTransfer').onclick=()=>openTransactionForm('transfer');
  bindOpen();bindCardOpen();bindStacks();arrangeParts();
}
function renderAll(){
  $('page').innerHTML=menuGroups().map(([group,entries])=>`<h2 class="section-title">${group}</h2><div class="card list-card">${entries.map(([id,label,sub])=>homeRow(`data-open="${id}"`,label,sub)).join('')}</div>`).join('');
  bindOpen();
}
function renderTransactions(){
  const y=window.scrollY;
  $('page').innerHTML=recentTransactionsHtml(true);bindMonthNav();bindRecent();
  if(window.scrollY!==y)window.scrollTo({top:y,left:0,behavior:'instant'});
}
// One cash account, opened from its card on Home: its balance, what changed it in the month, and its transactions.
const CASH_ROWS=10;
function openCashAccount(id){openStep('cash',{view:{type:'cash',id:key(id)},month:currentAnalysisMonth()})}
function bindCashOpen(){qa('[data-cash-open]').forEach(b=>b.onclick=()=>openCashAccount(b.dataset.cashOpen))}
// What was really spent and earned, apart from money in and out, which also have transfers and investments.
function accountFlowsHtml(month,id){
  const f=accountFlows(month,id),notes=[f.missing?`With ${money(f.missing)} missing cash`:'',f.shared?'Only your share of shared bills':'',f.cardPayments?`Without ${money(f.cardPayments)} in old card payments`:''].filter(Boolean).join('. ');
  return `<div class="card">${cardLine('Spent this month',money(f.spent),notes)}${f.income?cardLine('Income this month',money(f.income)):''}</div>`;
}
function renderCashAccount(){
  const month=S.month,id=key(S.cardView.id),r=cashMovement(month).find(x=>x.id===id);
  // The account is no longer a cash account: go to Home instead.
  if(!r){navigateToPage('home');return}
  const basis=dashboardCashBalanceBasis(id,month,monthlyLiquidBalances(month)[id]),repaid=reportCashRows(month).find(x=>x.id===id)?.reimbursementIn||0;
  const list=transactions(month).filter(t=>flowForAccount(t,id)).sort((a,b)=>String(b.transaction_date).localeCompare(String(a.transaction_date))||String(b.created_timestamp).localeCompare(String(a.created_timestamp))),shown=S.cardView.all?list:list.slice(0,CASH_ROWS);
  const before=r.opening===null?'':cardLine(`End of ${esc(monthLabel(addMonths(month,-1)))}`,money(r.opening));
  const moves=r.into===null?`<p class="card-note">${r.opening===null?'Money in and out are not shown, because the balance at the end of the month before is not known.':'The recorded transactions alone do not explain this balance, for example after a shared bill or a balance check during the month.'}</p>`:`${cardLine('Money in',money(r.into),repaid?`With ${money(repaid)} paid back for shared bills, not in the list below`:'')}${cardLine('Money out',money(r.out))}`;
  $('page').innerHTML=`<div class="card card-summary"><div class="metric-label">Balance · ${esc(monthLabel(month))}</div><div class="metric-value">${money(r.balance)}</div><p class="card-note">${esc(basis.charAt(0).toUpperCase()+basis.slice(1))}</p>${before}${moves}${r.gap?cardLine('Unaccounted',unaccountedText(r.gap).replace('Unaccounted ',''),shortfallCounts(id,month,r.gap)?'Counted as spending':'Difference between the checked balance and what is recorded'):''}<div class="inline-actions"><button type="button" class="btn btn-primary" data-balance="${esc(id)}">Update balance</button></div></div>${accountFlowsHtml(month,id)}
  <h2 class="section-title">Transactions <span>${list.length} in ${esc(monthLabel(month))}</span></h2>
  <div class="card txn-feed-card"><div class="txn-feed-list">${shown.map(txHtml).join('')||'<div class="empty">No transactions in this account this month.</div>'}</div>${shown.length<list.length?`<div class="inline-actions"><button type="button" class="small-btn card-tap" id="cashAll">Show all ${list.length}</button></div>`:''}</div>`;
  if($('cashAll'))$('cashAll').onclick=()=>{S.cardView.all=true;keepScroll(renderPage)};
  bindMonthNav();bindBalances();bindDashboardRecent();groupSections();
}
function budgetRow(r,month,split){
  const note=r.id==='credit_card'&&!bool(maps().categories[r.id]?.allow_transaction_entry)?'<small>Old card payments. Card purchases now count in their own budgets.</small>':'';
  return `<div class="budget-row"><div class="budget-head"><span>${esc(categoryShortName(r.id))}${levelTag(r.actual,r.plan)}</span><b class="${leftTone(r.left)}">${billTag(r,split)}</b></div>${budgetBar(r.actual,r.plan,month)}<small>${compact(r.actual)} of ${compact(r.plan)} spent</small>${note}</div>`;
}
function renderBudgets(){
  const month=S.month,b=leftToSpend(month),split=budgetSplit(b),order=id=>{const i=COST_CENTRE_ORDER.findIndex(x=>x[0]===id);return i<0?999:i},rank=r=>categorySortValue(maps().categories[r.id]||{});
  const grouped=rows=>[...new Set(rows.map(r=>r.costCentre))].sort((x,y)=>order(x)-order(y)).map(id=>[costCentreLabel(id),rows.filter(r=>r.costCentre===id).sort((x,y)=>rank(x)-rank(y)||x.label.localeCompare(y.label))]);
  const plain=(rows,amount)=>rows.map(r=>`<div class="budget-row"><div class="budget-head"><span>${esc(r.label)}</span><b>${compact(amount(r))}</b></div></div>`).join('');
  if(!b.comparison){
    const rows=[...b.budgets,...b.others].filter(r=>r.actual);
    $('page').innerHTML=`<div class="card"><div class="metric-label">Spent · ${esc(monthLabel(month))}</div><div class="metric-value">${compact(b.consumption)}</div><div class="metric-sub">${esc(budgetBoundaryNote())}</div></div>${grouped(rows).map(([label,list])=>`<div class="card list-card"><div class="list-head"><span>${esc(label)}</span><strong>${compact(list.reduce((s,r)=>s+r.actual,0))}</strong></div>${plain(list,r=>r.actual)}</div>`).join('')||'<div class="card empty">No spending recorded this month.</div>'}`;
  }else{
    const outside=b.others.length?`<h2 class="section-title">Outside the monthly budgets <span>Not subtracted above</span></h2><div class="card list-card"><div class="list-head"><span>Total</span><strong>${compact(b.outside)}</strong></div>${plain(b.others.sort((x,y)=>y.spent-x.spent),r=>r.spent)}</div>`:'';
    $('page').innerHTML=`${budgetSummaryHtml(b,month)}${b.budgets.length?`<h2 class="section-title">What is left <span>Plans are set in the Sheet</span></h2>`:'<div class="card empty">No monthly budgets in the plan for this month.</div>'}${grouped(b.budgets).map(([label,list])=>{const left=list.reduce((s,r)=>s+r.left,0);return `<div class="card list-card"><div class="list-head"><span>${esc(label)}</span><strong class="${leftTone(left)}">${leftText(left)}</strong></div>${list.map(r=>budgetRow(r,month,split)).join('')}</div>`}).join('')}${outside}`;
  }
  bindMonthNav();groupSections();
}
// Growth counts what was put in, so a change in market value is not in it.
function investmentYear(month,own){
  const year=month.slice(0,4),start=ytdStartValue(year),growth=own.principalTotal-start;
  return{growth,share:start?growth/start*100:0,earned:investmentEarningsYtd(year)};
}
function renderInvestments(){
  const month=currentAnalysisMonth(),data=dashboardInstitutionSummaryData(month),list=data.groups.flatMap(g=>g.holdings.filter(h=>h.kind==='investment')).sort((a,b)=>b.amount-a.amount||String(a.label).localeCompare(String(b.label))),total=data.groups.reduce((s,g)=>s+g.investmentSubtotal,0);
  const groups=data.groups.filter(g=>Math.abs(n(g.subtotal))>0.000001||g.holdings.length>0),grand=groups.reduce((s,g)=>s+Math.max(0,n(g.subtotal)),0),share=g=>grand?Math.max(0,n(g.subtotal))/grand*100:0,shareText=v=>v>0&&v<1?'&lt;1%':`${Math.round(v)}%`,year=investmentYear(month,data);
  $('page').innerHTML=`<div class="card"><div class="metric-label">Total investments</div><div class="metric-value">${compact(total)}</div><div class="metric-sub">${esc(data.closed?'At market value where available':'Waiting for the first month-end snapshot')}</div><div class="metric-sub">With cash, you own ${compact(data.total)}</div></div>
  <h2 class="section-title">This year</h2><div class="card list-card"><div class="list-row static"><span>Growth<small>Since the end of last year, from recorded values</small></span><b class="${signTone(year.growth)}">${signed(year.growth)}${S.masked?'':`<small>${pct(year.share)}</small>`}</b></div><div class="list-row static"><span>Investment earnings<small>Coupons and confirmed gains</small></span><b class="${signTone(year.earned)}">${signed(year.earned)}</b></div></div>
  <h2 class="section-title">Each investment</h2><div class="card list-card">${list.map(h=>`<div class="list-row static"><span>${esc(h.label)}<small>${dashboardHoldingBasis(h)}</small></span><b>${compact(h.amount)}</b>${tracksReconciliationValue(h.id)?`<div class="list-action"><button type="button" class="small-btn" data-market-value="${esc(h.id)}" data-market-month="${esc(month)}">Update market value</button></div>`:''}</div>`).join('')||'<div class="empty">No investments yet.</div>'}</div>
  <h2 class="section-title">By institution <span>Everything you own, with cash</span></h2><div class="card list-card"><div class="list-head"><span>Total</span><strong>${compact(data.total)}</strong></div>${groups.map(g=>`<div class="budget-row"><div class="budget-head"><span>${esc(g.name)}</span><b>${compact(g.subtotal)}${S.masked?'':`<em>${shareText(share(g))}</em>`}</b></div>${S.masked?'':`<span class="budget-bar" aria-hidden="true"><span style="width:${share(g).toFixed(1)}%"></span></span>`}<small>${g.holdings.map(h=>`${esc(h.label)} ${compact(h.amount)}`).join(', ')}</small></div>`).join('')}<div class="list-row static"><span>Principal<small>What you put in</small></span><b>${compact(data.principalTotal)}</b></div><div class="list-row static"><span>Unrealised<small>Value now, minus principal</small></span><b class="${S.masked||!data.unrealised?'':data.unrealised<0?'neg':'pos'}">${S.masked||data.unrealised<=0?'':'+'}${compact(data.unrealised)}</b></div></div>
  <h2 class="section-title">Forecast and month-end</h2><div class="card list-card">${homeRow('data-open="portfolio" data-month-now','Portfolio','Forecast and what you own at the end of a month')}</div>`;
  qa('[data-market-value]').forEach(b=>b.onclick=()=>openMarketReconciliation(b.dataset.marketValue,b.dataset.marketMonth));bindOpen();groupSections();
}

/* ---------- Two columns on wide screens ---------- */
const wideScreen=window.matchMedia?window.matchMedia('(min-width:980px)'):{matches:false};
// Puts each heading in one part with what follows it, so they stay together. A card without a heading is a part of its own.
function groupSections(){
  const page=$('page'),host=document.createElement('div'),filled=part=>[...part.children].some(e=>!e.matches('.section-title'));host.className='parts';let part=null;
  [...page.children].forEach(el=>{
    if(!part||(el.matches('.section-title')&&filled(part))||(!el.matches('.section-title')&&filled(part))){part=document.createElement('section');part.className='part';host.append(part)}
    part.append(el);
  });
  page.append(host);arrangeParts();
}
// Moves the parts between one and two columns without drawing them again, so nothing typed or chosen is lost.
function arrangeParts(){
  const host=q('#page > .parts');if(!host)return;
  const parts=qa('.part',host);parts.forEach((p,i)=>{if(p.dataset.at===undefined)p.dataset.at=i});parts.sort((a,b)=>a.dataset.at-b.dataset.at);
  const focused=document.activeElement;
  host.classList.remove('two');host.append(...parts);qa('.part-column',host).forEach(c=>c.remove());
  if(wideScreen.matches&&parts.length>1){
    const columns=[0,1].map(()=>{const c=document.createElement('div');c.className='part-column';return c}),heights=parts.map(p=>p.offsetHeight+16),half=heights.reduce((a,b)=>a+b,0)/2;let run=0;
    parts.forEach((p,i)=>{const right=p.dataset.side?p.dataset.side==='right':i>0&&run+heights[i]/2>half;run+=heights[i];columns[right?1:0].append(p)});
    host.classList.add('two');host.append(...columns);
  }
  if(focused&&focused!==document.activeElement&&host.contains(focused))focused.focus({preventScroll:true});
}

/* ---------- Monthly update ---------- */
/* Every cash balance and investment value of one month on one page. Only what was typed is saved, with the actions the single
   forms use. When the last value of a finished month is in, the month is saved too, as "Save provisional snapshot" does. */
function updateMonths(){const now=currentAnalysisMonth(),first=closedMonths()[0]||now;return allMonths().filter(m=>m>=first&&m<=now).slice(-7).reverse()}
const updateMonth=()=>{const list=updateMonths(),before=addMonths(currentAnalysisMonth(),-1);return list.includes(S.updateMonth)?S.updateMonth:list.includes(before)?before:list[0]};
// The finished month that still has to be saved, for the alert on Home.
function monthWaiting(){const month=addMonths(currentAnalysisMonth(),-1);return closedMonths().length&&month>latestClosed()?month:''}
function updateRows(month){
  const expected=balancesForMonth(month,month),before=addMonths(month,-1),last=Object.fromEntries(portfolioRowsForSelectedMonth(before).map(r=>[key(r.instrument_id),n(r.amount)]));
  const cash=Object.values(maps().accounts).filter(a=>bool(a.include_in_liquid_cash)).sort((a,b)=>n(a.display_order)-n(b.display_order)).map(a=>{
    const id=key(a.account_id),row=(S.data?.accountBalances||[]).find(b=>b.reporting_month===month&&key(b.account_id)===id&&hasCheckedAmount(b));
    return{field:`cash:${id}`,id,cash:true,required:true,label:displayAcc(id),saved:row?n(row.actual_balance):null,base:expected[id]?.anchor?Math.round(expected[id].amount):null,baseText:'expected from your entries'};
  });
  const invested=Object.values(maps().instruments).filter(i=>bool(i.active)&&(bool(i.allow_update_value)||bool(i.required_for_month_close))&&valuationTypeForInstrument(i)).sort((a,b)=>n(a.display_order)-n(b.display_order)).flatMap(i=>{
    const id=key(i.instrument_id),type=valuationTypeForInstrument(i),value=(valueType,label,snapshot)=>{const row=activeValuation(id,month,valueType);return{field:`${valueType}:${id}`,id,valueType,snapshot,required:snapshot&&bool(i.required_for_month_close),confirmed:key(row?.status)==='confirmed',label,saved:row?n(row.amount):null,base:snapshot&&id in last?last[id]:null,baseText:`at the end of ${monthLabel(before)}`}};
    return[value(type,type==='gross_buyback_value'?`${displayInst(id)}, buyback value`:displayInst(id),true)];
  });
  return{cash,invested};
}
// 53000000, 53.000.000 and 53,000,000 are the same amount. Null is an empty field, NaN is not an amount.
function typedAmount(text){
  const t=String(text??'').replace(/\s|^\s*Rp/gi,'').replace('−','-'),grouped=t.match(/^(-?[1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d+))?$/)||t.match(/^(-?[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d+))?$/);
  if(t==='')return null;if(grouped)return Number(grouped[1].replace(/[.,]/g,'')+'.'+(grouped[2]||0));
  return /^-?\d+([.,]\d+)?$/.test(t)?Number(t.replace(',','.')):NaN;
}
function updateNote(row,text){
  if(S.masked)return '';const entered=typedAmount(text),typed=entered!==null,amount=typed?entered:row.saved,base=row.base===null?'':`${compact(row.base)} ${row.baseText}`;
  if(amount===null)return base;if(!Number.isFinite(amount))return 'This is not an amount.';
  const gap=row.base===null?null:amount-row.base;
  return [typed&&amount!==row.saved?`${money(amount)}, not saved yet`:'Saved',gap===null?'':gap?`${signed(gap)} against ${base}`:`the same as ${base}`].filter(Boolean).join('. ');
}
function renderUpdate(){
  const month=updateMonth(),{cash,invested}=updateRows(month),rows=[...cash,...invested],ended=monthHasEnded(month),saved=!!snapshotStatus(month),missing=rows.filter(r=>r.required&&r.saved===null).length;
  // What was typed for a month stays when another month is chosen.
  const drafts=S.updateDrafts=S.updateDrafts||{},draft=drafts[month]=drafts[month]||{values:{},late:[],date:today()},textOf=r=>draft.values[r.field]??(r.saved===null?'':String(r.saved));
  const status=saved?`${monthLabel(month)} is saved. You can still correct a value.`:!ended?`${monthLabel(month)} is not over. You can already update any value.`:missing?`${missing} of ${rows.filter(r=>r.required).length} values still needed. ${monthLabel(month)} is saved when the last one is in.`:!readyToClose(month)?`Every value is in, but ${monthLabel(month)} cannot be saved while a cash account is below zero.`:`Every value is in. Save to finish ${monthLabel(month)}.`;
  const list=(title,sub,items)=>items.length?`<div>${deskTitle(title,sub)}<div class="card list-card">${items.map(r=>`<label class="list-row static update-row"><span>${esc(r.label)}<small data-note="${esc(r.field)}">${esc(updateNote(r,draft.values[r.field]??''))}</small></span><input type="text" inputmode="decimal" autocomplete="off" name="${esc(r.field)}" value="${S.masked?'':esc(textOf(r))}" placeholder="${S.masked?'Hidden':'Amount'}" ${S.masked?'disabled':''}></label>`).join('')}</div></div>`:'';
  $('page').innerHTML=`<form id="updateForm" novalidate><div class="card update-head"><div class="update-fields"><div class="field"><label for="updateMonth">Values at the end of</label><select id="updateMonth">${updateMonths().map(m=>`<option value="${m}" ${m===month?'selected':''}>${esc(monthLabel(m))}${isCurrentMonth(m)?', so far':''}</option>`).join('')}</select></div><div class="field"><label for="updateDate">Checked on</label><input id="updateDate" type="date" value="${esc(draft.date)}" required></div></div><p class="metric-sub">${esc(status)}</p>${S.masked?'<p class="metric-sub">Show values to change them.</p>':''}</div>
  <div class="desk-columns even">${list('Cash accounts','',cash)}${list('Investments','',invested)}</div><p class="card-note">Leave a line empty to skip it.</p><div class="modal-actions update-actions"><button type="submit" class="btn btn-primary" ${S.masked?'disabled':''}>Save values</button></div></form>`;
  $('updateMonth').onchange=e=>{S.updateMonth=e.target.value;renderPage()};$('updateDate').onchange=e=>{draft.date=e.target.value};
  qa('.update-row input').forEach(input=>input.oninput=()=>{const row=rows.find(r=>r.field===input.name);draft.values[row.field]=input.value;q(`[data-note="${CSS.escape(row.field)}"]`).textContent=updateNote(row,input.value)});
  $('updateForm').onsubmit=e=>{e.preventDefault();saveUpdate(e.target,month,rows)};
}
async function saveUpdate(form,month,rows){
  // Late: saved as a value, but not yet in the copy of a saved month, because something failed on the way. It is sent again.
  const draft=S.updateDrafts[month],late=r=>draft.late.includes(r.field);rows.filter(late).forEach(r=>{if(!draft.values[r.field]?.trim())draft.values[r.field]=String(r.saved)});
  // A value typed again also counts when the saved month has another one, for example after a reload.
  const copyRows=snapshotStatus(month)?rawRowsAt(month):[],inMonth=r=>{const line=r.cash||r.snapshot?copyRows.find(x=>key(x.instrument_id)===r.id):null;return line?n(line.amount):null};
  const changed=rows.filter(r=>{const t=typedAmount(draft.values[r.field]);return t!==null&&(late(r)||t!==r.saved||inMonth(r)!==null&&t!==inMonth(r))});
  const wrong=changed.find(r=>{const t=typedAmount(draft.values[r.field]);return !Number.isFinite(t)||!r.cash&&t<0});if(wrong)return toast(`Check the amount of ${wrong.label}.`);
  if(!draft.date)return toast('Enter the date you checked the values.');
  const finish=()=>monthHasEnded(month)&&!snapshotStatus(month)&&readyToClose(month);if(!changed.length&&!finish())return toast('Nothing new to save.');
  let done=0;
  try{
    for(const r of changed){
      setFormBusy(form,true,`Saving ${done+1} of ${changed.length}…`);const amount=String(typedAmount(draft.values[r.field]));
      if(r.cash)await post('saveAccountBalance',{balance:{reporting_month:month,account_id:r.id,actual_balance:amount,balance_observed_date:draft.date,source:'banking_app'}});
      else{const statement=r.confirmed;await post(statement?'confirmValuation':'saveValuation',{valuation:{reporting_month:month,instrument_id:r.id,value_type:r.valueType,amount,source:statement?'bank_statement':'app_display',status:statement?'confirmed':'provisional',[statement?'statement_received_date':'value_observed_date']:draft.date}})}
      done++;delete draft.values[r.field];r.typed=Number(amount);if(snapshotStatus(month)&&(r.cash||r.snapshot)&&!late(r))draft.late.push(r.field);
    }
    setFormBusy(form,true,'Refreshing app data…');
    // A saved month keeps its own copy of the values, so a correction is written there too.
    const status=snapshotStatus(month),copy=changed.filter(r=>r.cash||r.snapshot);
    if(status&&copy.length){const own=rawRowsAt(month).map(r=>({instrument_id:r.instrument_id,amount:r.amount,value_basis:r.value_basis,source_reference:r.source_reference,notes:r.notes}));copy.forEach(r=>{const line=own.find(x=>key(x.instrument_id)===r.id);if(line)line.amount=r.typed;else own.push({instrument_id:r.id,amount:r.typed,value_basis:'compiled_month_end'})});await post('saveMonthSnapshot',{reporting_month:month,status,rows:own});draft.late=[]}
    if(!await syncData(false,false))return toast('Saved to Google Sheets, but app refresh failed — tap Sync.');
    if(finish()){await post('saveMonthSnapshot',{reporting_month:month,status:canConfirmMonth(month)?'confirmed_closed':'provisional_closed',rows:estimateHoldingRows(month).map(r=>({instrument_id:r.instrument_id,amount:r.amount,value_basis:r.value_basis,notes:'Saved from app month-end workflow'}))});await syncData(false,false);return toast(`${monthLabel(month)} is complete and saved.`)}
    toast(`${done} ${done===1?'value':'values'} saved.`);
  }catch(err){await syncData(false,false);toast(done?`${done} of ${changed.length} saved. ${err.message}`:err.message)}
}

/* ---------- What you own, on Portfolio ---------- */
/* Two amounts per line. A month that is running or still to come: now, and expected at its end. A finished month: the month before, and its end.
   Cash is one line, because the forecast is for all cash together. Each account is on Home. */
const HOLDING_GROUPS={'Liquid Cash':'Cash accounts','Saving Goal':'Savings goals','Fixed Income':'Bonds and deposits','Market / Valuation Assets':'Funds, shares and gold','Retirement':'Retirement','Receivables':'People who owe you'};
function holdingsData(month){
  const past=selectedMonthStatus(month)==='past',before=beforeMonth(month),first=past?rowsAt(before):portfolioRecordedRows(currentAnalysisMonth()),last=portfolioRowsForSelectedMonth(month),groups={};
  [first,last].forEach((rows,k)=>rows.forEach(r=>{
    const id=key(r.instrument_id),name=id==='__forecast_adjustment__'?'Liquid Cash':groupLabelFor(id),g=groups[name]=groups[name]||{name:HOLDING_GROUPS[name]||name,amounts:[0,0],items:{}};
    const item=g.items[id]=g.items[id]||{label:displayInst(id),amounts:[0,0]};g.amounts[k]+=n(r.amount);item.amounts[k]+=n(r.amount);
  }));
  const order=Object.keys(HOLDING_GROUPS),some=x=>x.amounts.some(v=>Math.abs(v)>0.5);
  const list=Object.keys(groups).filter(x=>some(groups[x])).sort((a,b)=>(order.indexOf(a)+99)%99-(order.indexOf(b)+99)%99).map(x=>({...groups[x],items:['Liquid Cash','Receivables'].includes(x)?[]:Object.values(groups[x].items).filter(some).sort((a,b)=>b.amounts[1]-a.amounts[1])}));
  return{past,before,list,total:[0,1].map(k=>rowsTotal(k?last:first))};
}
function holdingsHtml(month){
  const {past,before,list,total}=holdingsData(month),name=monthLabel(month),change=([a,b])=>S.masked||Math.abs(b-a)<1?'':`<small class="${signTone(b-a)}">${signed(b-a)}</small>`;
  const line=(label,amounts,group)=>({group,cells:[group?esc(label):`<span class="own-item">${esc(label)}</span>`,compact(amounts[0]),`${group?compact(amounts[1]):`<b>${compact(amounts[1])}</b>`}${change(amounts)}`]});
  return tableCard(deskTable('What you own',[['Type'],[past?(before==='OPENING'?'At the start':`End of ${esc(monthLabel(before))}`):'Now','num'],[past?`End of ${esc(name)}`:`Expected, end of ${esc(name)}`,'num']],list.flatMap(g=>[line(g.name,g.amounts,true),...g.items.map(i=>line(i.label,i.amounts,false))]),{cls:'holdings-table',foot:['Total',compact(total[0]),`${compact(total[1])}${change(total)}`]}));
}
// Planned top-ups stay in cash until they are recorded, as in the cash forecast.
function plannedInCashNote(month){const data=forecastData(),planned=selectedMonthStatus(month)==='past'?0:n(data.planned[data.months.indexOf(month)]);return S.masked||planned<1?'':`<p class="card-note">Cash at the end of ${esc(monthLabel(month))} includes ${compact(planned)} you plan to invest by then.</p>`}
/* "What I own" on Home counts bonds at their market price; the forecast counts them at what you paid. These lines say so where the two can be compared. */
const marketGap=month=>month>latestClosed()&&selectedMonthStatus(month)!=='past'?dashboardInstitutionSummaryData(currentAnalysisMonth()).unrealised:0;
// Card debt taken out of the forecast of this month, or 0 when the month has no forecast.
const cardDebtBy=month=>selectedMonthStatus(month)!=='past'&&forecastSeries().current.some(x=>x.month===month)?forecastCardDebt():0;
function marketNote(month,value){const gap=marketGap(month);return S.masked||Math.abs(gap)<1?'':`<p class="desk-sub">${compact(value+gap)} with bonds at today's market price, as in What I own</p>`}
function forecastNotes(month){
  const gap=marketGap(month),debt=cardDebtBy(month);if(S.masked)return '';
  return `${debt>=1?`<p class="card-note">The expected amount is after paying ${compact(debt)} owed on your cards at the end of ${esc(monthLabel(latestClosed()))}.</p>`:''}${Math.abs(gap)<1?'':`<p class="card-note">Bonds count at what you paid. At today's market price, as on Home, both totals are ${compact(Math.abs(gap))} ${gap>0?'higher':'lower'}.</p>`}`;
}
// What is left to do for the month on screen. Entering values and saving the month happen on Monthly update.
function monthValuesHtml(month){
  if(!updateMonths().includes(month))return '';
  const {cash,invested}=updateRows(month),missing=[...cash,...invested].filter(r=>r.required&&r.saved===null).length,name=monthLabel(month);
  const [title,text]=snapshotStatus(month)?[`${name} is saved`,'Correct a value']:monthHasEnded(month)?[missing?`${name} still needs ${missing} ${missing===1?'value':'values'}`:`${name} is ready to save`,'Open Monthly update']:['Update a value','Any balance or investment, on any day'];
  return `<div class="card list-card month-values"><button type="button" class="list-row" id="monthValues"><span>${esc(title)}<small>${esc(text)}</small></span>${uiIcon('chevronRight')}</button></div>`;
}
function bindMonthValues(){const b=$('monthValues');if(b)b.onclick=()=>{S.updateMonth=S.month;navigateToPage('update')}}
