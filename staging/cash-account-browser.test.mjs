// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/cash-account-browser.test.mjs [folder for pictures]
// Each cash card on Home opens its own account, in Chromium against apps-script.gs on a simulated Google Sheet. Invented amounts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {world,homeSheet} from './home-world.mjs'
const shots=process.argv[2],tables=homeSheet()
const add=row=>tables.Workbook.push(tables.Workbook[0].map(h=>({created_timestamp:`${row.transaction_date}T10:00:00Z`,reporting_month:row.transaction_date.slice(0,7),source:'demo',...row})[h]??''))
for(let i=1;i<=12;i++)add({transaction_id:'m'+i,transaction_date:'2027-05-07',transaction_type:'expense',category_id:'food',amount:1000*i,account_id:'ops',note:i===1?'<i>Lunch</i> 1':'Lunch '+i})
const w=await world({tables});let count=0;const ok=name=>{count++;console.log('ok',name)}
const at=p=>p.evaluate(()=>[S.page,S.cardView?.type||'',S.cardView?.id||'',S.cardStack.length].join('|')),flat=async(p,s='#page')=>(await p.locator(s).innerText()).replace(/\s+/g,' '),title=p=>p.evaluate(()=>q('.mobile-page-label').innerText||q('.topbar-title h1').innerText)
const names={ops:'Demo Daily',bank:'Demo Saving',wallet:'Demo Wallet'}
for(const width of [360,390,1280]){
  const wide=width>=980,p=await w.open(width),card=id=>wide?`.tile[data-cash-open="${id}"]`:`[data-stack-card="${id}"]`
  const open=async id=>{await p.evaluate(()=>navigateToPage('home'));if(!wide&&await p.evaluate(()=>S.stacks.cash[0])!==id)await p.locator(card(id)).click({position:{x:60,y:20}});await p.locator(card(id)).click();await p.waitForTimeout(50)}
  const seen=[]
  for(const id of Object.keys(names)){
    await open(id);assert.equal(await at(p),`cash|cash|${id}|1`);assert.equal((await title(p)).trim(),names[id])
    const r=await p.evaluate(id=>({balance:money(monthlyLiquidBalances(S.month)[id].amount),ids:qa('#page [data-edit]').map(b=>b.dataset.edit),want:transactions(S.month).filter(t=>flowForAccount(t,id)).map(t=>t.transaction_id),update:qa('#page [data-balance]').map(b=>b.dataset.balance),marked:qa('#sidebar [aria-current]').map(b=>b.dataset.page),wide:document.documentElement.scrollWidth<=innerWidth}),id)
    assert.equal(await p.locator('.card-summary .metric-value').innerText(),r.balance);assert.deepEqual(r.update,[id]);assert.ok(r.ids.every(x=>r.want.includes(x)));assert.equal(r.ids.length,Math.min(10,r.want.length));assert.ok(r.wide);if(wide)assert.deepEqual(r.marked,['cash'])
    seen.push(await flat(p));if(shots)await p.screenshot({path:join(shots,`${width}-${id}.png`),fullPage:true})
    await p.goBack();assert.equal(await at(p),'home|||0')
  }
  assert.equal(new Set(seen).size,3);ok(`${width}: each card opens its own account, and Back returns to Home`)

  // A transfer belongs to both accounts. Text from the Sheet stays text.
  await open('bank');assert.match(await flat(p),/Demo Saving → Demo Wallet/);await open('wallet');assert.match(await flat(p),/Demo Saving → Demo Wallet/)
  await open('ops');assert.equal(await p.locator('#page [data-edit]').count(),10);await p.click('#cashAll');assert.equal(await p.locator('#page [data-edit]').count(),await p.evaluate(()=>transactions(S.month).filter(t=>flowForAccount(t,'ops')).length));assert.equal(await p.locator('#cashAll').count(),0);assert.equal(await p.locator('#page .txn-feed-list i:text-is("Lunch")').count(),0);assert.match(await flat(p),/<i>Lunch<\/i> 1/)
  ok(`${width}: transfers in both accounts, all transactions on request, text from the Sheet is escaped`)

  const sums=await p.evaluate(()=>['ops','bank','wallet'].map(id=>cashMovement(S.month).find(r=>r.id===id)).filter(r=>r.into!==null).map(r=>Math.abs(r.opening+r.into-r.out+(r.gap||0)-r.balance)));assert.ok(sums.length&&sums.every(x=>x<=1))
  await p.click('#prevMonth');assert.equal(await at(p),'cash|cash|ops|1');assert.equal(await p.evaluate(()=>S.month),'2027-04');assert.match(await flat(p),/Balance · Apr 2027/i);assert.match(await flat(p),/April shop/);assert.doesNotMatch(await flat(p),/Weekly shop/)
  ok(`${width}: the month switch stays on the account`)

  await p.evaluate(()=>{S.masked=true;renderApp()});assert.doesNotMatch(await p.evaluate(()=>$('page').innerText+qa('#page [aria-label]').map(e=>e.getAttribute('aria-label')).join(' ')),/Rp [\d−-]/);await p.evaluate(()=>{S.masked=false;renderApp()});ok(`${width}: hidden values show no amounts`)

  if(wide){
    assert.equal(await p.locator('.card-choice .tile').count(),3);await p.click('[data-cash-tile="wallet"]');assert.equal(await at(p),'cash|cash|wallet|1');assert.equal(await p.locator('[data-cash-tile="wallet"]').getAttribute('aria-pressed'),'true')
    await p.setViewportSize({width:700,height:850});await p.waitForFunction(()=>!q('.card-choice'));assert.equal(await at(p),'cash|cash|wallet|1');await p.setViewportSize({width,height:850});await p.waitForFunction(()=>q('.card-choice'));await p.goBack();assert.equal(await at(p),'home|||0');ok('1280: the tiles change the account, one step deep, and a resize keeps it')
  }
  // All accounts together is still there.
  await p.evaluate(()=>navigateToPage('home'));await p.click('.link-btn[data-open="cash"]');assert.equal(await at(p),'cash|||1');for(const id of Object.keys(names))assert.ok(await p.locator(`[data-balance="${id}"]`).count(),id);ok(`${width}: Details still opens all cash accounts`)
  await p.context().close()
}
// Without the month before, or with a shared bill that is not paid back, one sentence stands in for money in and out.
const x=await w.open(1280),show=async(id,month)=>{await x.evaluate(()=>navigateToPage('home'));await x.waitForTimeout(100);await x.evaluate(([id,month])=>{openCashAccount(id);if(month){S.month=month;renderApp()}},[id,month]);return flat(x,'.card-summary')}
assert.equal(await x.evaluate(()=>cashMovement('2026-12').find(r=>r.id==='bank').opening),null)
let t=await show('ops','');assert.match(t,/End of Apr 2027 Rp 6,000,000 The recorded transactions alone do not explain this balance/);assert.doesNotMatch(t,/Money in|Money out|null|NaN/)
t=await show('bank','2026-12');assert.match(t,/end of the month before is not known/);assert.doesNotMatch(t,/Money in Rp|Money out|End of|null|NaN/)
// Paid back: the amount is named, because it is not in the list. Unrecorded money is unaccounted, also for entries posted by earlier versions, which are not in the list.
await x.evaluate(()=>{Object.assign(S.data.transactions.find(t=>t.transaction_id==='t9'),{reimbursement_status:'reimbursed',reimbursement_amount:200000,reimbursement_date:'2027-05-14',reimbursement_account_id:'wallet'})});assert.match(await show('wallet',''),/Money in With Rp 200,000 paid back for shared bills, not in the list below Rp 700,000/)
await x.evaluate(()=>S.data.transactions.push({transaction_id:'old',transaction_date:'2027-05-06',reporting_month:'2027-05',transaction_type:'expense',category_id:'cash_unaccounted',account_id:'wallet',amount:5000,note:'Wallet reconciliation 2027-05'}));await show('wallet','');assert.equal(await x.locator('[data-edit="old"]').count(),0)
ok('unexplained balance, shared bill paid back, and old posted differences')
// The tiles follow the month shown. All rows stay open for a month change and close for another account.
await show('ops','');await x.click('#cashAll');await x.click('#prevMonth');assert.equal(await x.locator('[data-cash-tile="ops"] b').innerText(),await x.evaluate(()=>compact(monthlyLiquidBalances('2027-04').ops.amount)));await x.click('#nextMonth');assert.equal(await x.locator('#cashAll').count(),0);await x.click('[data-cash-tile="bank"]');await x.click('[data-cash-tile="ops"]');assert.equal(await x.locator('#cashAll').count(),1)
ok('tiles follow the month, and Show all belongs to one account');await x.context().close()
const p=await w.open(390),sent=async run=>{const n=w.requests.length;await run();await p.waitForFunction(()=>!q('.modal')&&!S.syncing&&!S.busy);return w.requests.slice(n).filter(r=>!/^get/.test(r.action))}
await p.evaluate(()=>openCashAccount('ops'));await p.click('#prevMonth');await p.click('[data-balance="ops"]');assert.equal(await p.inputValue('[name=reporting_month]'),'2027-04');await p.fill('[name=actual_balance]','6100000')
const [save]=await sent(()=>p.click('#balanceForm .btn-primary'));assert.equal(save.action,'saveAccountBalance');assert.match(JSON.stringify(save),/"ops"/);assert.equal(await at(p),'cash|cash|ops|1');assert.match(await p.locator('.card-summary .metric-value').innerText(),/6,100,000/)
ok('update balance saves this account for the shown month and stays on it')
await p.click('#nextMonth');await p.click('#cashAll');await p.click('[data-edit="t2"]');await p.fill('[name=amount]','630000');assert.deepEqual((await sent(()=>p.click('#activityForm .btn-primary'))).map(r=>r.action),['updateTransaction']);assert.equal(await at(p),'cash|cash|ops|1');assert.match(await flat(p),/630,000/)
await p.click('[data-delete="t2"]');await p.waitForFunction(()=>!S.busy&&!S.data.transactions.some(t=>t.transaction_id==='t2')&&!q('[data-delete="t2"]'));assert.equal(await at(p),'cash|cash|ops|1');ok('edit and delete stay on the account')
await p.evaluate(()=>{maps().accounts.ops.include_in_liquid_cash=false;renderApp()});assert.equal(await at(p),'cash|||1');assert.match(await title(p),/Cash accounts/);ok('an account that is no longer a cash account shows all of them instead')
// The missing wallet cash is calculated, so it is a line of the summary and not a transaction.
await p.evaluate(()=>navigateToPage('home'));await p.waitForTimeout(100);await p.evaluate(()=>openCashAccount('wallet'));await p.click('#prevMonth');await p.click('[data-balance="wallet"]');await p.fill('[name=actual_balance]','390000');await sent(()=>p.click('#balanceForm .btn-primary'));assert.match(await flat(p),/Unaccounted Counted as spending/);assert.equal(await p.locator('#page [data-edit^="balance-check"]').count(),0);assert.doesNotMatch(await flat(p,'.txn-feed-list'),/Cash shortfall/);ok('missing wallet cash shows as unaccounted, counted as spending')
// Spending and income of each account follow the same rules as the totals of the month.
{
  const d=await w.open(390),view=async(id,month='2027-05')=>{await d.evaluate(()=>navigateToPage('home'));await d.waitForTimeout(100);await d.evaluate(([id,month])=>{openCashAccount(id);S.month=month;renderApp()},[id,month]);return flat(d)}
  const push=rows=>d.evaluate(rows=>S.data.transactions.push(...rows.map((r,i)=>({transaction_id:'x'+S.data.transactions.length+i,transaction_date:r.reporting_month+'-10',note:'Demo',...r}))),rows)
  const adds=month=>d.evaluate(month=>{const cash=['ops','bank','wallet'].map(id=>accountFlows(month,id)),add=k=>cash.reduce((s,x)=>s+x[k],0),cards=transactions(month).filter(t=>key(t.account_id).startsWith('cc_')).reduce((s,t)=>s+consumptionExpense(t),0);return{spent:add('spent')+add('cardPayments')+cards-reportExpenseData(month).total,income:add('income')-actualCashIncome(month)}},month)
  const base=await d.evaluate(()=>['ops','bank','wallet'].map(id=>accountFlows('2027-05',id).spent))
  assert.match(await view('ops'),new RegExp(`Spent this month Only your share of shared bills Rp ${base[0].toLocaleString('en-US')} Income this month Rp 12,000,000`))
  let s=await view('bank');assert.match(s,/Money out Rp 5,300,000/);assert.match(s,/Spent this month Rp 3,800,000/);assert.doesNotMatch(s,/Income this month/)
  assert.match(await view('bank','2027-07'),/Spent this month Rp 0/);assert.deepEqual(await adds('2027-05'),{spent:0,income:0});ok('spending without transfers and investments, own share of a shared bill, income only when there is some')
  await d.evaluate(()=>{S.data.config.categories.push({category_id:'gold',display_name:'Demo Gold',transaction_type:'expense',active:true,allow_transaction_entry:true,cost_centre:'committed_investment',include_in_spending_composition:true},{category_id:'growth',display_name:'Demo Growth',transaction_type:'income',active:true,allow_transaction_entry:false,include_in_investment_earnings:true})})
  const m='2027-05';await push([{reporting_month:m,transaction_type:'expense',category_id:'gold',account_id:'bank',amount:700000},{reporting_month:m,transaction_type:'expense',category_id:'credit_card',account_id:'bank',amount:900000},{reporting_month:m,transaction_type:'transfer',from_account_id:'bank',to_account_id:'cc_one',amount:300000},{reporting_month:m,transaction_type:'income',category_id:'growth',account_id:'bank',amount:50000},{reporting_month:m,transaction_type:'receivable_settlement',account_id:'bank',amount:60000}])
  s=await view('bank');assert.match(s,/Spent this month Without Rp 900,000 in old card payments Rp 3,800,000/);assert.doesNotMatch(s,/Income this month/);assert.deepEqual(await adds(m),{spent:0,income:0});ok('gold instalments, card payments, valuation income and repaid loans are left out')
  // Cash missing at a check is spending of the wallet. A difference in a bank account is not.
  await d.evaluate(()=>S.data.accountBalances.push(...[['wallet',-110000],['bank',20000000]].map(([account_id,actual_balance])=>({reporting_month:'2027-05',account_id,actual_balance,balance_observed_date:'2027-06-01',status:'confirmed'}))))
  const missing=await d.evaluate(()=>cashShortfall('2027-05'));assert.ok(missing>0);s=await view('wallet');assert.match(s,new RegExp(`Spent this month With Rp ${missing.toLocaleString('en-US')} missing cash Rp ${(base[2]+missing).toLocaleString('en-US')}`));assert.match(await view('bank'),/Unaccounted.*Spent this month Without Rp 900,000 in old card payments Rp 3,800,000/);assert.deepEqual(await adds(m),{spent:0,income:0})
  ok('missing wallet cash is in Spent this month and named, a bank difference is not')
  // The amount named has both the calculated part and what earlier versions posted. All three notes keep their order.
  const total=()=>d.evaluate(()=>accountFlows('2027-05','wallet')),whole=await total();await push([{reporting_month:m,transaction_type:'expense',category_id:'cash_unaccounted',account_id:'wallet',amount:5000,note:'Wallet reconciliation 2027-05'}]);const both=await total();assert.equal(await d.evaluate(()=>cashShortfall('2027-05')),missing-5000);assert.equal(both.missing,missing);assert.equal(both.spent,whole.spent)
  await push([{reporting_month:m,transaction_type:'split_bill',category_id:'food',account_id:'wallet',amount:30000,my_share:0,reimbursable_amount:30000,reimbursement_status:'pending'}]);assert.doesNotMatch(await view('wallet'),/Only your share/)
  await push([{reporting_month:m,transaction_type:'split_bill',category_id:'food',account_id:'wallet',amount:30000,my_share:10000,reimbursable_amount:20000,reimbursement_status:'reimbursed',reimbursement_date:'2027-05-12',reimbursement_account_id:'bank',reimbursement_amount:20000},{reporting_month:m,transaction_type:'expense',category_id:'credit_card',account_id:'wallet',amount:1000}])
  assert.match(await view('wallet'),/Spent this month With Rp [\d,]+ missing cash\. Only your share of shared bills\. Without Rp 1,000 in old card payments Rp/);assert.doesNotMatch(await view('bank'),/Income this month/);assert.deepEqual(await adds(m),{spent:0,income:0});ok('calculated and posted missing cash together, three notes in order, money paid back is not income')
  // Loans: lending and repaying are not spending, money received in the loan category is income as in the monthly figures. The month switch changes the lines.
  await d.evaluate(()=>S.data.config.categories.push({category_id:'loan_received',display_name:'Demo Loan',transaction_type:'income',active:true,allow_transaction_entry:true},{category_id:'loan_repayment',display_name:'Demo Repayment',transaction_type:'expense',active:true,allow_transaction_entry:true,cost_centre:'shared',include_in_spending_composition:false}))
  await push([{reporting_month:'2027-04',transaction_type:'receivable_out',account_id:'bank',amount:40000},{reporting_month:'2027-04',transaction_type:'expense',category_id:'loan_repayment',account_id:'bank',amount:50000},{reporting_month:'2027-04',transaction_type:'income',category_id:'loan_received',account_id:'bank',amount:60000}])
  await view('bank');await d.click('#prevMonth');assert.match(await flat(d),/Spent this month Rp 0 Income this month Rp 60,000/);assert.deepEqual(await adds('2027-04'),{spent:0,income:0});ok('loans, and the lines follow the month switch')
  await d.evaluate(()=>{S.masked=true;renderApp()});assert.doesNotMatch(await view('wallet'),/Rp [\d−-]/);ok('hidden values hide the new amounts, also in the notes');await d.context().close()
}
// Without the card menu, on an older script.
await p.evaluate(()=>{cardMenuAvailable=()=>false;navigateToPage('home')});await p.waitForTimeout(100);await p.evaluate(()=>openCashAccount('bank'));assert.equal(await at(p),'cash|cash|bank|1');ok('works without the card menu')
assert.deepEqual(w.problems,[]);await w.close();console.log(count,'checks passed')
