// Run from the PT13 root: node staging/shortfall-app.test.mjs
// Missing wallet cash counts as spending, once. Invented amounts.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'
const cat=(category_id,entry=true)=>({category_id,display_name:'Demo '+category_id,active:true,allow_transaction_entry:entry,transaction_type:'expense',cost_centre:'shared',include_in_spending_composition:true,include_in_budget_analysis:true,include_in_expense_filter:true})
const accounts=['bank','wallet'].map(account_id=>({account_id,display_name:'Demo '+account_id,active:true,include_in_liquid_cash:true,account_type:'cash'}))
const check=(reporting_month,actual_balance,balance_observed_date,account_id='wallet')=>({reporting_month,account_id,actual_balance,balance_observed_date})
let id=0;const spend=(transaction_date,amount,more={})=>({transaction_id:'t'+ ++id,transaction_type:'expense',category_id:'food',account_id:'wallet',amount,transaction_date,reporting_month:transaction_date.slice(0,7),note:'Shop',...more})
const posted=(date,amount,month)=>spend(date,amount,{category_id:'cash_unaccounted',note:'Wallet reconciliation '+month})
const app=(rows,balances,day='2027-02-15')=>appContext({config:{accounts,categories:[cat('food'),cat('fuel'),cat('cash_unaccounted',false)],instruments:[]},settings:{},monthlyPlan:[{reporting_month:'2026-12',section:'expenses',category_id:'food',planned_amount:1000,active:true}],transactions:rows,accountBalances:balances,assetValuations:[],receivables:[],portfolioSnapshots:[]},{today:day})
// Every place that adds up spending has to give the same total.
const total=(w,month)=>{const all=w(`[budgetFrameworkData('${month}').consumption,budgetFrameworkData('${month}').cashOutflow,expenseComposition('${month}').total,reportExpenseData('${month}').total,transactions('${month}').reduce((s,t)=>s+personalExpense(t),0)]`);assert.equal(new Set(all).size,1,`${month}: ${all}`);return all[0]}
const balance=(w,month)=>w(`monthlyLiquidBalances('${month}').wallet.amount`)
let count=0;const test=(name,run)=>{run();count++;console.log('ok',name)}
const nov=check('2026-11',1000,'2026-12-01'),dec=x=>check('2026-12',x,'2027-01-01'),shop=spend('2026-12-05',100)

test('missing cash is an expense of the month checked, not of the day of the check',()=>{const w=app([shop,spend('2027-01-01',20)],[nov,dec(700)]);assert.deepEqual([total(w,'2026-12'),total(w,'2027-01'),balance(w,'2026-12'),balance(w,'2027-01')],[300,20,700,680]);assert.equal(w("transactions('2026-12').at(-1).transaction_date"),'2026-12-31')})
test('money left over, no difference and no check add nothing',()=>{for(const b of [[nov,dec(950)],[nov,dec(900)],[nov],[dec(5)]])assert.equal(total(app([shop],b),'2026-12'),100)})
test('a bank difference is not spending',()=>assert.equal(total(app([{...shop,account_id:'bank'}],[check('2026-11',1000,'2026-12-01','bank'),check('2026-12',10,'2027-01-01','bank')]),'2026-12'),100))
test('before December 2026 nothing changes',()=>assert.equal(total(app([],[check('2026-10',1000,'2026-11-01'),check('2026-11',400,'2026-12-01')]),'2026-11'),0))
test('a check in the middle of the month, with spending after it',()=>{const w=app([shop,spend('2026-12-24',50)],[nov,check('2026-12',700,'2026-12-20')],'2026-12-25');assert.deepEqual([total(w,'2026-12'),balance(w,'2026-12')],[350,650]);assert.equal(w("transactions('2026-12').at(-1).transaction_date"),'2026-12-20')})
test('unchecked months in between',()=>{const w=app([shop,spend('2027-01-10',10)],[nov,check('2027-02',800,'2027-02-14')]);assert.deepEqual(['2026-12','2027-01','2027-02'].map(m=>total(w,m)),[100,10,90])})
test('a correction of the balance replaces the shortfall',()=>assert.equal(total(app([shop],[nov,dec(850)]),'2026-12'),150))
test('a purchase remembered later lowers the shortfall, the total stays',()=>{const w=app([shop,spend('2026-12-20',150,{category_id:'fuel'})],[nov,dec(700)]);assert.deepEqual([total(w,'2026-12'),w("cashShortfall('2026-12')")],[300,50])})

// The same shape as a month with four shortfalls posted by earlier versions, one of them for the month before.
const old=()=>[posted('2026-12-01',70,'Nov 2026'),posted('2026-12-08',380,'Dec 2026'),posted('2026-12-13',300,'Dec 2026'),posted('2026-12-19',700,'Dec 2026')]
const top=[{transaction_id:'m1',transaction_type:'transfer',from_account_id:'bank',to_account_id:'wallet',amount:900,transaction_date:'2026-12-09',reporting_month:'2026-12'},spend('2026-12-09',250)],checks=[check('2026-11',800,'2026-12-01'),check('2026-12',0,'2026-12-19')]
test('posted shortfalls count once, before, while and after they are edited',()=>{
  const start=old();assert.equal(total(app([...top,...start],checks),'2026-12'),1700)
  // Every combination of entries moved to another category, or with another note.
  for(const change of [{category_id:'fuel',note:'Fuel'},{category_id:'fuel'},{note:'Coffee'}])for(let bits=0;bits<16;bits++){const w=app([...top,...start.map((t,i)=>bits>>i&1?{...t,...change}:t)],checks);assert.deepEqual([total(w,'2026-12'),balance(w,'2026-12'),w("cashShortfall('2026-12')")],[1700,0,0],`${JSON.stringify(change)} ${bits}`)}
})
test('a posted shortfall that is deleted or made smaller still counts as missing',()=>{const [a,b,...rest]=old();assert.equal(total(app([...top,a,...rest],checks),'2026-12'),1700);assert.equal(total(app([...top,a,{...b,amount:200,category_id:'fuel',note:'Fuel'},...rest],checks),'2026-12'),1700)})
test('posted entries above the shortfall count in full, and nothing is added',()=>{const rows=[shop,posted('2026-12-10',200,'Dec 2026'),posted('2026-12-11',50,'Dec 2026')],b=[nov,dec(800)];assert.equal(total(app(rows,b),'2026-12'),350);assert.equal(total(app([shop,rows[2]],b),'2026-12'),200)})
test('any date that Set category allows keeps the total, also after an early previous check',()=>{for(const b of [[nov,dec(700)],[check('2026-11',1000,'2026-11-10'),dec(700)],[nov,check('2026-12',700,'2026-12-20')]]){const w=app([shop],b),last=w("cashShortfallRows('2026-12')[0].transaction_date"),before=total(w,'2026-12');for(const day of ['2026-12-01','2026-12-15',last]){const x=app([shop,spend(day,200,{category_id:'fuel'})],b);assert.deepEqual([total(x,'2026-12'),x("cashShortfall('2026-12')")],[before,0],day)}}})
test('December checked on 1 December has one allowed day; a check dated before its month adds nothing and says nothing',()=>{
  const day=app([],[nov,check('2026-12',800,'2026-12-01')]);assert.deepEqual([total(day,'2026-12'),day("cashShortfallRows('2026-12')[0].transaction_date")],[200,'2026-12-01']);const set=app([spend('2026-12-01',200)],[nov,check('2026-12',800,'2026-12-01')]);assert.deepEqual([total(set,'2026-12'),balance(set,'2026-12')],[200,800])
  const early=app([shop],[nov,check('2026-12',700,'2026-11-30')]);assert.deepEqual([total(early,'2026-12'),early("shortfallCounts('wallet','2026-12',-300)")],[100,false])
})
test('December checked again on 1 January: only the new part is added',()=>{const w=app([...top,...old(),{...top[0],transaction_id:'m2',amount:500,transaction_date:'2026-12-23'},spend('2026-12-23',120)],[checks[0],check('2026-12',300,'2027-01-01')]);assert.deepEqual([total(w,'2026-12'),w("cashShortfall('2026-12')")],[1900,80])})
test('everything the app adds up is the same as with a posted shortfall',()=>{
  const all=w=>w(`JSON.stringify([monthlyForecast('2026-12'),budgetFrameworkData('2026-12'),leftToSpend('2026-12'),reportCashRows('2026-12'),spendKindData('2026-12').rows,monthlyLiquidBalances('2027-02'),unaccountedFor('2026-12')])`)
  assert.equal(all(app([shop],[nov,dec(700)])),all(app([shop,posted('2026-12-31',200,'Dec 2026')],[nov,dec(700)])))
})
test('the shortfall is never in the saved transactions',()=>assert.equal(app([shop],[nov,dec(700)])("transactions('2026-12').length-S.data.transactions.length"),1))
console.log(count,'shortfall tests passed')
