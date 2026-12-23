// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/split-edit.test.mjs [path of app.js]
// Editing a split bill in the real form, against apps-script.gs on a simulated Google Sheet. Invented amounts.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {backend,demoSheet} from './fake-google.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const app=process.argv[2]||'app.js',tables=demoSheet()
tables.AccountBalances=[['reporting_month','account_id','actual_balance','balance_observed_date','source','status','notes'],['2027-04','bank',1000000,'2027-05-01','banking_app','confirmed',''],['2027-04','wallet',200000,'2027-05-01','banking_app','confirmed','']]
tables.Monthly_Plan=[['reporting_month','section','category_id','planned_amount','plan_classification','active'],['2027-05','income','salary',8000000,'fixed',true],['2027-05','expenses','food',2000000,'fixed',true]]
const sheet=backend('apps-script.gs',tables),call=(action,body)=>{const r=sheet.call(action,body);assert(r.ok,r.error);return r}
call('getAll')
const add=note=>call('addTransaction',{transaction:{transaction_type:'split_bill',transaction_date:'2027-05-05',amount:300000,my_share:100000,account_id:'bank',category_id:'food',note}}).transaction.transaction_id
const paid=add('Paid back'),open=add('Still open')
call('recordReimbursement',{transaction_id:paid,reimbursement:{reimbursement_amount:200000,reimbursement_account_id:'wallet',reimbursement_date:'2027-05-09'}})

const types={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json'}
const server=createServer(async(q,r)=>{
  if(q.method==='POST'){let body='';for await(const c of q)body+=c;const m=JSON.parse(new URLSearchParams(body).get('payload'));r.setHeader('content-type','application/json');return r.end(JSON.stringify(sheet.call(m.action,m)))}
  const name=new URL(q.url,'http://x').pathname.slice(1)||'index.html',file=name==='app.js'?app:name;if(!existsSync(file)){r.statusCode=404;return r.end()}
  r.setHeader('content-type',types[name.split('.').pop()]||'text/plain');r.end(readFileSync(file))
}).listen(0);await new Promise(r=>server.once('listening',r))
const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch(),problems=[]
const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});await c.route('**/*',x=>x.request().url().startsWith(origin)?x.continue():x.abort())
const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>problems.push(e.message));await p.clock.setFixedTime(new Date('2027-05-15T12:00:00'))
await p.addInitScript(o=>{localStorage.setItem('pt13_endpoint',o+'/api');localStorage.setItem('pt13_token','demo');localStorage.setItem('pt13_pin_hash','x');sessionStorage.setItem('pt13_unlocked_until','9999999999999')},origin)
await p.goto(origin+'/index.html');await p.evaluate(async()=>{ensurePrivateDataset(await post('getAll'));await syncData(false)})

const row=id=>sheet.rows('Workbook').find(r=>r.transaction_id===id),day=v=>v instanceof Date?v.toISOString().slice(0,10):v
const back=id=>{const r=row(id);return[r.reimbursement_status,day(r.reimbursement_date),r.reimbursement_account_id,r.reimbursement_amount]}
const balances=()=>p.evaluate(()=>{const b=monthlyLiquidBalances('2027-05');return[b.bank.amount,b.wallet.amount]})
const edit=async(id,values)=>{
  await p.evaluate(i=>openEditTransaction(i),id);for(const[k,v]of Object.entries(values))await (k.endsWith('_id')?p.selectOption(`#activityForm [name=${k}]`,v):p.fill(`#activityForm [name=${k}]`,String(v)))
  await p.click('#activityForm .btn-primary');await p.waitForSelector('#activityForm',{state:'detached'})
}
let count=0,failed=0;const test=async(name,run)=>{try{await run();count++;console.log('ok',name)}catch(e){failed++;console.log('FAILED',name,'|',e.message.split('\n')[0],JSON.stringify(e.actual),JSON.stringify(e.expected))}}
const kept=['reimbursed','2027-05-09','wallet',200000]

await test('start: both bills lower the bank, the repayment raises the wallet',async()=>assert.deepEqual(await balances(),[400000,400000]))
await test('changing the note keeps the repayment and both balances',async()=>{await edit(paid,{note:'New note'});assert.equal(row(paid).note,'New note');assert.deepEqual(back(paid),kept);assert.deepEqual(await balances(),[400000,400000])})
await test('changing date, amount and share keeps what was received',async()=>{
  await edit(paid,{transaction_date:'2027-05-06',amount:330000,my_share:130000});assert.deepEqual(back(paid),kept);assert.equal(row(paid).reimbursable_amount,200000);assert.deepEqual(await balances(),[370000,400000])
  await edit(paid,{my_share:150000});assert.deepEqual(back(paid),kept);assert.equal(row(paid).reimbursable_amount,180000)
})
await test('changing the paying account keeps the account that received the money',async()=>{await edit(paid,{account_id:'wallet'});assert.deepEqual(back(paid),kept);await edit(paid,{account_id:'bank'});assert.deepEqual(back(paid),kept)})
await test('a bill that is not paid back stays open, and can be paid back afterwards',async()=>{
  await edit(open,{note:'Edited'});assert.equal(back(open)[0],'pending');assert.equal(back(open)[3],0)
  call('recordReimbursement',{transaction_id:open,reimbursement:{reimbursement_amount:200000,reimbursement_account_id:'bank',reimbursement_date:'2027-05-10'}});assert.equal(back(open)[0],'reimbursed')
})
await test('a new split bill starts as not paid back',async()=>{
  await p.evaluate(()=>openTransactionForm('split_bill'));for(const[k,v]of[['amount','50000'],['my_share','20000'],['note','Fresh']])await p.fill(`#activityForm [name=${k}]`,v)
  await p.selectOption('#activityForm [name=account_id]','bank');await p.selectOption('#activityForm [name=category_id]','food');await p.click('#activityForm .btn-primary');await p.waitForSelector('#activityForm',{state:'detached'})
  assert.equal(sheet.rows('Workbook').find(r=>r.note==='Fresh').reimbursement_status,'pending')
})
await browser.close();server.close();assert.deepEqual(problems,[])
console.log(`${count} passed, ${failed} failed`);if(failed)process.exit(1)
