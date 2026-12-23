// Run from the PT13 root: node staging/baseline-equality.mjs <baseline app.js> [candidate app.js]
// With only month-end checks and no zero balance, every balance-based result must equal the baseline.
// The whole app.js is loaded with an inert page. Invented data, no network or stored data.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import vm from 'node:vm'
import {synthetic} from './fixture.mjs'

const [,,baseline,candidate='app.js']=process.argv
assert(baseline,'give the baseline app.js')
const inert=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>'':k==='length'?0:k===Symbol.iterator?[][Symbol.iterator].bind([]):inert,
  apply:()=>inert,construct:()=>inert,set:()=>true})
const names=['balancesForMonth','monthlyLiquidBalances','totalForMonth','monthlyForecast','forecastSeries','availableToDeployData',
  'dashboardCashPositionHtml','portfolioRecordedRows','reportCashRows']
const load=file=>{
  const store={getItem:()=>null,setItem(){},removeItem(){}}
  const page={document:inert,localStorage:store,sessionStorage:store,navigator:{onLine:false},location:{href:'http://localhost/',search:'',hash:''},
    addEventListener(){},matchMedia:()=>inert,setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},console,Intl,Date,URL,URLSearchParams}
  page.window=page.self=page.globalThis=page
  // app.js uses cards.js (since v13.1.0) and home.js (since v13.2.0) from the same folder.
  const helpers=['cards.js','home.js'].map(f=>join(dirname(file),f)).filter(f=>existsSync(f)).map(f=>readFileSync(f,'utf8')+'\n').join('')
  vm.runInNewContext(helpers+readFileSync(file,'utf8')+`\n;globalThis.api={S,${names.join(',')}}`,page)
  return page.api
}
const month='2026-12',months=['2026-10','2026-11','2026-12','2027-01','2027-02']
const data=synthetic(month)
const check=(account_id,reporting_month,balance_observed_date,actual_balance)=>({account_id,reporting_month,balance_observed_date,actual_balance})
const entry=(transaction_date,transaction_type,amount,extra)=>({transaction_id:transaction_date+transaction_type,transaction_date,
  reporting_month:transaction_date.slice(0,7),transaction_type,amount,category_id:'food',...extra})
data.accountBalances=[check('bni_saving','2026-10','2026-10-31',9000),check('wallet','2026-10','',400),
  check('bni_saving','2026-11','2026-12-01',8000),check('wallet','2026-11','2026-12-01',350)]
data.transactions=['2026-10','2026-11','2026-12','2027-01'].flatMap((m,i)=>[
  entry(m+'-02','income',5000,{account_id:'bni_saving',category_id:'salary'}),
  entry(m+'-08','expense',300+i,{account_id:'bni_saving'}),entry(m+'-28','expense',25,{account_id:'wallet'}),
  entry(m+'-15','transfer',100,{from_account_id:'bni_saving',to_account_id:'wallet'}),
  entry(m+'-20','split_bill',90,{account_id:'bni_saving',my_share:50,reimbursable_amount:40,reimbursement_status:'reimbursed',
    reimbursement_date:m+'-25',reimbursement_account_id:'wallet',reimbursement_amount:40})])
const old=load(baseline),now=load(candidate)
let compared=0
for(const app of [old,now]){app.S.data=structuredClone(data);app.S.month=month}
for(const name of names)for(const m of name==='forecastSeries'?[month]:months){
  // Variance and status in the report are replaced on purpose by the difference since the last check.
  const [a,b]=[old,now].map(app=>JSON.stringify(app[name](m),(k,v)=>name==='reportCashRows'&&['variance','status'].includes(k)?undefined:v))
  assert.equal(b,a,`${name}, ${m}`);assert(a&&a.length>2,`${name}, ${m}: empty`);compared++
}
console.log('ok',compared,'results equal the baseline')
// The comparison must be able to fail: an early check followed by spending has to differ.
for(const app of [old,now])app.S.data.accountBalances.push(check('bni_saving',month,month+'-05',7000))
assert.notEqual(JSON.stringify(now.balancesForMonth(month)),JSON.stringify(old.balancesForMonth(month)),'early check should differ')
console.log('ok an early check differs from the baseline')
