// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/cards-browser.test.mjs [folder for screenshots]
// The real pages and forms in Chromium, against apps-script.gs on a simulated Google Sheet. Invented amounts.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {backend,demoSheet} from './fake-google.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const shots=process.argv[2]

const month='2027-05',tables=demoSheet()
tables.AccountBalances=[['reporting_month','account_id','actual_balance','balance_observed_date','source','status','notes'],['2027-04','bank',9000000,'2027-05-01','banking_app','confirmed',''],['2027-04','wallet',300000,'2027-05-01','banking_app','confirmed','']]
tables.Config_Accounts[0].push('institution');tables.Config_Accounts.slice(1).forEach(r=>r.push(r[0]==='wallet'?'Cash':'BNI'))
tables.Config_Categories[0].push('include_in_budget_analysis','include_in_expense_filter');tables.Config_Categories.slice(1).forEach(r=>r.push(true,r[4]==='expense'))
tables.Monthly_Plan=[['reporting_month','section','category_id','planned_amount','plan_classification','active'],...['2027-04','2027-05','2027-06','2027-07'].flatMap(m=>[[m,'income','salary',8000000,'fixed',true],[m,'expenses','food',2000000,'regular',true],[m,'expenses','credit_card',1000000,'regular',true]])]
tables.Settings.push(['card_minimum_rate',.05],['card_late_rate',.01],['card_late_cap',100000],['cc_one_payment_mode','minimum'],['cc_one_fee_method','interest'],['cc_one_interest_rate',.21])
const sheet=backend('apps-script.gs',tables)
const types={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',png:'image/png'}
const server=createServer(async(q,r)=>{
  if(q.method==='POST'){let body='';for await(const c of q)body+=c;const request=JSON.parse(new URLSearchParams(body).get('payload'));r.setHeader('content-type','application/json');return r.end(JSON.stringify(sheet.call(request.action,request)))}
  const file=join('.',new URL(q.url,'http://x').pathname==='/'?'index.html':new URL(q.url,'http://x').pathname);if(!existsSync(file)){r.statusCode=404;return r.end()}
  r.setHeader('content-type',types[file.split('.').pop()]||'text/plain');r.end(readFileSync(file))
}).listen(0);await new Promise(r=>server.once('listening',r))
const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch(),problems=[]
const open=async(width,scheme='light')=>{
  const c=await browser.newContext({viewport:{width,height:850},colorScheme:scheme,serviceWorkers:'block',deviceScaleFactor:shots?2:1});await c.route('**/*',x=>x.request().url().startsWith(origin)?x.continue():x.abort())
  const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>problems.push(e.message));p.on('dialog',d=>{p.said=d.message();d.accept()});await p.clock.setFixedTime(new Date('2027-05-15T12:00:00'))
  await p.addInitScript(o=>{localStorage.setItem('pt13_endpoint',o+'/api');localStorage.setItem('pt13_token','demo');localStorage.setItem('pt13_pin_hash','x');sessionStorage.setItem('pt13_unlocked_until','9999999999999')},origin)
  await p.goto(origin+'/index.html');await p.evaluate(async()=>{window.said=[];const show=toast;toast=m=>{said.push(m);show(m)};ensurePrivateDataset(await post('getAll'));await syncData(false);navigateToPage('dashboard')});await p.waitForSelector('.card-open');return p
}
const p=await open(390),text=s=>p.locator(s).innerText(),flat=async s=>(await text(s)).replace(/\s+/g,' ')
// Every message is kept, because a short-lived one can disappear before it is read.
const toast=async want=>{await p.waitForFunction(w=>said.some(m=>m.replace(/\s+/g,' ').includes(w)),want).catch(async()=>{throw new Error(`expected "${want}", got ${JSON.stringify(await p.evaluate(()=>said))}`)});await p.evaluate(()=>{said.length=0})}
const type=async(name,value)=>{await p.fill(`#cardForm [name=${name}]`,'');await p.locator(`#cardForm [name=${name}]`).pressSequentially(String(value))}
const pick=(name,value)=>p.selectOption(`#cardForm [name=${name}]`,value),day=(name,value)=>p.fill(`#cardForm [name=${name}]`,value),save=()=>p.click('#cardForm [type=submit]')
let count=0;const test=async(name,run)=>{await run();count++;console.log('ok',name)}
const snap=async name=>{if(shots)await p.screenshot({path:join(shots,name+'.png'),fullPage:true})}

await test('start a card with its opening bill',async()=>{
  assert.match(await text('.card-open'),/No card started yet/);await p.click('.card-open');assert.match(await flat('#page'),/Demo Card 1 Not started/);await p.click('[data-card-open=cc_one]');await p.click('#cardStart')
  await day('bill_date','2027-05-10');await type('total_amount','1500000');assert.equal(await p.inputValue('[name=total_amount]'),'1.500.000');await save();await toast('minimum payment is needed')
  await type('minimum_due','75000');await day('due_date','2027-05-28');await save();await toast('Opening bill saved');assert.match(await flat('#page'),/Still owed.*Rp 1,500,000/)
})
await test('add base charges and a limit',async()=>{
  await p.click('#cardBaseAdd');await type('amount','100000');await type('display_name','Demo Music');await pick('category_id','fun');await type('usual_day','5');await save();await toast('Base charge saved')
  await p.click('#cardBaseAdd');await pick('kind','fee');assert(!await p.isVisible('#cardBaseAmount'));await type('display_name','Demo Interest');await pick('category_id','fees');await save();await toast('Base charge saved')
  await p.click('#backBtn');await p.click('#cardLimitEdit');await type('amount','1000000');await save();await toast('Limit saved')
})
await test('add a purchase: amount first, category empty, base match only after a tap',async()=>{
  await p.click('[data-card-open=cc_one]');await p.click('#cardBuy');assert.equal(await p.locator('#cardForm input').first().getAttribute('name'),'amount');assert.equal(await p.inputValue('[name=category_id]'),'')
  await type('amount','450000');await save();await toast('Category is needed');assert.equal(await p.locator('#cardUseBase').count(),0);await pick('category_id','food');assert.match(await p.locator('[name=category_id] option:checked').innerText(),/Demo Food, Core/);await type('note','Demo Shop');await save();await toast('Purchase saved')
  await p.click('#cardBuy');await type('amount','100500');assert.equal(await p.inputValue('[name=base_item_id]'),'');await p.click('#cardUseBase');assert.notEqual(await p.inputValue('[name=base_item_id]'),'');assert.equal(await p.inputValue('[name=category_id]'),'fun');await p.click('#cancelModal')
  assert.equal(sheet.rows('Workbook').length,1)
})
await test('shared purchase, refund and payment',async()=>{
  await p.click('#cardBuy');await type('amount','300000');await p.click('[data-card-category=food]');await p.check('[name=shared]');await type('my_share','400000');await save();await toast('Your share must');await type('my_share','100000');await save();await toast('Purchase saved')
  await p.click('#cardRefund');await type('amount','50000');await pick('category_id','food');await save();await toast('Refund saved')
  await p.click('#cardPay');await p.locator('[data-card-quick]').nth(1).click();assert.equal(await p.inputValue('[name=amount]'),'75.000');await save();await toast('Paid from is needed');await pick('from_account_id','bank');assert.equal(await p.locator('#card-from option[value^=cc_]').count(),0);await save();await toast('Payment saved')
  const page=await flat('#page');assert.match(page,/Spent this month · May 2027 Rp 500,000/);assert.match(page,/Still owed.*Rp 1,425,000/);assert.match(page,/New charges.*Rp 700,000/);assert.match(page,/Base still to come.*Demo Music.*Rp 100,000/)
  await snap('card')
})
await test('the same amount on every page, cash falls by the payment only',async()=>{
  await p.click('#backBtn');assert.match(await flat('.card-summary'),/Rp 500,000.*Rp 500,000 left/);await snap('cards');await p.click('#backBtn');assert.match(await flat('.card-open'),/Rp 500,000/);await snap('dashboard')
  assert.equal(await p.evaluate(()=>monthlyLiquidBalances('2027-05').bank.amount),8925000);assert.equal(await p.evaluate(()=>expenseComposition('2027-05').total),500000)
})
await test('back returns to the same place, also with the phone\'s back button',async()=>{
  await p.locator('.card-open').scrollIntoViewIfNeeded();await p.evaluate(()=>window.scrollTo(0,200));const y=await p.evaluate(()=>scrollY);await p.evaluate(()=>document.querySelector('.card-open').click());assert.equal(await p.evaluate(()=>scrollY),0);await p.goBack();assert.equal(await p.evaluate(()=>scrollY),y);assert.equal(await text('.topbar h1'),'Dashboard')
  await p.evaluate(()=>document.querySelector('.card-open').click());await p.click('[data-card-open=cc_one]');await p.click('.mobile-nav [data-page=all]');await p.waitForTimeout(50);assert.equal(await p.evaluate(()=>[S.page,S.cardView,S.cardStack.length].join()),'all,,0');await p.click('[data-open=monthly]')
})
await test('Monthly: list, filter, edit and delete',async()=>{
  assert.match(await flat('#mfc-transactions'),/Card payment, not spending/);await p.selectOption('#txnType','card_refund');assert.match(await flat('.txn-feed-list'),/Refund/);await snap('monthly');await p.selectOption('#txnType','expense')
  await p.click('.txn-feed-list [data-edit]');assert.equal(await p.inputValue('[name=amount]'),'450.000');await type('amount','460000');await p.check('[name=estimated]');await save();await toast('Purchase saved');assert.equal(sheet.rows('Workbook').find(t=>t.amount===460000).amount_status,'estimated')
  await p.selectOption('#txnType','split_bill');await p.click('[data-reimburse]');assert.deepEqual(await p.locator('[name=reimbursement_account_id] option').allInnerTexts(),['Choose an account','Demo Bank','Demo Wallet']);await p.selectOption('[name=reimbursement_account_id]','bank');await p.click('#reimburseForm .btn-primary');await toast('Reimbursement recorded')
  await p.click('.txn-feed-list [data-edit]');await type('note','Demo dinner');await save();await toast('Purchase saved');const t=sheet.rows('Workbook').find(x=>x.transaction_type==='split_bill');assert.deepEqual([t.reimbursement_status,t.reimbursement_amount,t.reimbursement_account_id,t.note],['reimbursed',200000,'bank','Demo dinner'])
})
await test('the usual forms: a card in Expense, a payment in Transfer',async()=>{
  await p.click('#fab');assert.match(await flat('.activity-menu'),/Credit card purchase Credit card refund/);await p.click('[data-act=expense]');assert.equal(await p.inputValue('[name=account_id]'),'bank');await p.click('#cancelModal')
  await p.click('#fab');await p.click('[data-act=transfer]');assert.equal(await p.locator('[name=from_account_id] option[value^=cc_]').count(),0);assert.equal(await p.locator('[name=to_account_id] option[value^=cc_]').count(),1);await p.click('#cancelModal')
})
await test('Check the bill: ticks, interest, a missed purchase on the way, and the difference',async()=>{
  await p.clock.setFixedTime(new Date('2027-06-15T12:00:00'));await p.evaluate(()=>unlock());await p.click('.mobile-nav [data-page=all]');await p.click('[data-open=dashboard]');await p.click('.card-open');await p.click('[data-card-open=cc_one]');assert.match(await flat('#page'),/Bill not entered yet/);assert.match(await flat('#page'),/Base still to come/)
  await p.click('#cardCheck');assert.equal(await p.inputValue('[name=bill_date]'),'2027-06-10');assert(await p.isChecked('[data-card-tick]'));await type('total_amount','2300000');await type('fee','25000')
  assert.match(await flat('#cardResult'),/previous bill.*Rp 1,425,000.*fees Rp 125,000.*Extras in this period Rp 710,000.*Calculated total Rp 2,260,000 Unaccounted \+Rp 40.000/);await snap('check')
  await p.click('#cardMissed');await type('amount','30000');await pick('category_id','food');await day('transaction_date','2027-06-02');await save();await toast('Purchase saved');await p.waitForSelector('#cardMissed');assert.equal(await p.inputValue('[name=total_amount]'),'2.300.000');assert.equal(await p.inputValue('[name=fee]'),'25.000');assert.match(await flat('#cardResult'),/Unaccounted \+Rp 10.000/)
  await save();await toast('Bill saved. Unaccounted +Rp 10.000');const rows=sheet.rows('Workbook');assert.equal(rows.filter(t=>t.transaction_id.startsWith('tx_bill_')).length,2)
  const page=await flat('#page');assert.match(page,/Unaccounted, included in extras.*\+Rp 10.000/);assert.match(page,/10 Jun 2027 Unaccounted \+Rp 10.000/)
})
await test('correct the bill, twice, without adding anything twice',async()=>{
  for(const total of ['2295000','2290000']){await p.locator('[data-card-bill]').first().click();assert.equal(await p.locator('[data-card-tick]').count(),0);assert.equal(await p.inputValue('[name=fee]'),'25.000');await type('total_amount',total);await save();await toast(total==='2290000'?'Bill saved. No difference':'Bill saved. Unaccounted +Rp 5.000')}
  assert.equal(sheet.rows('Workbook').filter(t=>t.transaction_id.startsWith('tx_bill_')).length,2);assert.equal(sheet.rows('Card_Bills').length,2)
})
await test('refused by the script: the message is shown and nothing is lost',async()=>{
  await p.click('#cardBuy');await type('amount','5000');await pick('category_id','food');await day('transaction_date','2027-05-10');await save();await toast('already in the opening bill');assert.equal(await p.inputValue('[name=amount]'),'5.000');await p.click('#cancelModal')
})
await test('report: the payment has its own line',async()=>{
  await p.evaluate(()=>{S.month='2027-05';navigateToPage('monthly');launchMonthlyReport({type:'full',title:'Full',sections:['summary','income','expense','cash','investment','growth','receivables','readiness']})});await p.waitForSelector('.monthly-report');assert.match(await flat('#page'),/PAID TO CREDIT CARDS|Paid to credit cards/i);assert.match(await flat('#page'),/of which for bills from before the start Rp 75,000/)
})
await test('phone sizes, light and dark, hidden amounts',async()=>{
  for(const [width,scheme] of [[360,'light'],[412,'dark'],[1100,'light']]){
    const q=await open(width,scheme);await q.clock.setFixedTime(new Date('2027-06-15T12:00:00'));await q.evaluate(()=>unlock())
    for(const masked of [false,true])for(const view of [null,{type:'cards'},{type:'card',id:'cc_one'},{type:'card',id:'cc_two'}]){
      const r=await q.evaluate(([v,m])=>{S.masked=m;S.page='dashboard';S.cardView=v;renderApp();const box=document.getElementById('page');const small=[...box.querySelectorAll('.card-open,.card-tap,.card-back,.card-row-button,#cardBuy,#cardRefund,#cardPay,#cardCheck,#cardStart')].filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.innerText);return{over:document.documentElement.scrollWidth-innerWidth,small,bad:/NaN|undefined|null|Infinity/.test(box.innerText),leak:m&&v?/Rp\s?\d|\d[.,]\d{3}/.test(box.innerText):false}},[view,masked])
      assert.deepEqual(r,{over:0,small:[],bad:false,leak:false},`${width} ${scheme} ${JSON.stringify(view)} masked ${masked}`)
    }
    for(const f of [`openCardEntry('expense',null,{account_id:'cc_one'})`,`openBillCheck('cc_one')`,`openCardBase('cc_one')`,`openCardPayment('cc_one')`,`openOpeningBill('cc_two')`,`openCardLimit()`]){const over=await q.evaluate(f=>{S.masked=false;eval(f);const m=document.querySelector('.modal');return m.scrollWidth-m.clientWidth},f);assert.equal(over,0,`${width} ${f}`)}
    if(shots&&width===412){await q.evaluate(()=>{closeModal();S.cardView={type:'card',id:'cc_one'};renderApp()});await q.screenshot({path:join(shots,'dark.png'),fullPage:true});await q.evaluate(()=>openCardEntry('expense',null,{account_id:'cc_one'}));await q.screenshot({path:join(shots,'form.png')})}
  }
})
assert.deepEqual(problems,[]);console.log(`${count} browser tests passed`);await browser.close();server.close()
