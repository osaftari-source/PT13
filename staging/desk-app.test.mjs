// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/desk-app.test.mjs
// The forecast, the cash table, what others owe and the analysis on wide screens. Every name and amount is invented.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'
import {backend} from './fake-google.mjs'
import {homeSheet} from './home-world.mjs'
const M=1e6,near=(a,b,m)=>assert.ok(Math.abs(a-b)<=1,`${m||''} ${a} is not ${b}`)
const app=(change=()=>{},today='2027-05-15')=>{const t=homeSheet();change(t);const r=backend('apps-script.gs',t).call('getAll',{});const w=appContext(r.data||r,{today});return code=>JSON.parse(w(`JSON.stringify(${code})`)??'null')}
const add=(t,row)=>t.Workbook.push(t.Workbook[0].map(h=>({transaction_id:`x${t.Workbook.length}`,created_timestamp:`${row.transaction_date}T10:00:00Z`,reporting_month:row.transaction_date.slice(0,7),...row})[h]??''))
const addOne=(w,m)=>w(`addMonths('${m}',-1)`)
let count=0;const test=(name,run)=>{run();count++;console.log('ok',name)}
const plan=(t,months)=>{t.Monthly_Plan=[t.Monthly_Plan[0],...months.flatMap((m,i)=>[['income','salary',(12+i)*M,'fixed'],['income','bonus',(i%3)*M,'variable'],['expenses','food',(2+i/10)*M,'regular'],['investments','luna',1*M,'regular'],['valuation','luna',.1*M,'regular']].map(r=>[m,...r,true]))]}
const year=['2027-04','2027-05','2027-06','2027-07','2027-08','2027-09','2027-10','2027-11','2027-12','2028-01','2028-02']

test('month before + income − spending + valuation return = the month\'s forecast, in both scenarios and over the new year',()=>{
  for(const scenario of ['base','guaranteed_only'])for(const today of ['2027-05-01','2027-05-15','2027-05-31']){
    const w=app(t=>plan(t,year),today);w(`(S.planScenario='${scenario}',0)`)
    const list=w('forecastSeries()'),byMonth=Object.fromEntries(list.current.map(x=>[x.month,x.value]));let checked=0,before=null
    for(const {month,value} of list.current){const c=w(`forecastChange('${month}')`);if(c&&before!==null){near(before+c.income-c.expense-c.instalments-c.cardDebt+c.valuationReturn,value,month);checked++}before=value}
    assert.ok(checked>=8,`${checked} months checked`);assert.ok('2028-01' in byMonth)
  }
})
test('the first month of the forecast starts from the closed month',()=>{
  const w=app(t=>plan(t,year)),c=w("forecastChange('2027-05')"),start=w("rowsTotal(portfolioRowsForSelectedMonth('2027-04'))"),end=w("forecastSeries().current.find(x=>x.month==='2027-05').value");near(start+c.income-c.expense-c.instalments-c.cardDebt+c.valuationReturn,end);assert.equal(c.cardDebt,4.33*M)
})
test('no list of changes for a closed or past month, after a gap in the plan, or without a closed month',()=>{
  const w=app(t=>plan(t,['2027-04','2027-05','2027-08','2027-09']));assert.equal(w("forecastChange('2027-04')"),null);assert.ok(w("forecastChange('2027-05')"));assert.equal(w("forecastChange('2027-08')"),null);assert.ok(w("forecastChange('2027-09')"))
  assert.equal(app(t=>{plan(t,year);t.Portfolio_Snapshots.length=1})("forecastChange('2027-05')"),null)
  const late=app(t=>plan(t,year),'2027-06-10');assert.equal(late("forecastChange('2027-05')"),null)
})
test('cash forecast: the cash part of Month value, and not more than the total',()=>{
  const w=app(t=>plan(t,year));for(const {month,value} of w('cashForecast()')){if(value===null)continue;const rows=w(`portfolioRowsForSelectedMonth('${month}').map(r=>[r.instrument_id,n(r.amount)])`),cash=rows.filter(r=>['ops','bank','wallet'].includes(r[0])).reduce((s,r)=>s+r[1],0);near(value,cash,month)}
})
test('cash forecast: income comes in; spending and investing go out',()=>{
  const w=app(t=>{plan(t,year);const c=t.Config_Instruments;c.find(r=>r[0]==='luna')[c[0].indexOf('valuation_method')]='manual_market_value_confirmable'}),withValue=w("S.data.assetValuations=[{instrument_id:'luna',reporting_month:'2027-04',value_type:'market_value',amount:51e6,status:'confirmed'}]"),cash=Object.fromEntries(w('cashForecast()').map(x=>[x.month,x.value]));let seen=0
  for(const m of year.slice(3)){const c=w(`forecastChange('${m}')`);near(cash[w(`addMonths('${m}',-1)`)]+c.income-c.expense-c.invest,cash[m],m);seen++}assert.equal(seen,8);assert.equal(w('forecastData().planned').at(-1),0)
})
test('investing without an investment of its own stays in the cash forecast, and the amount is shown',()=>{
  const w=app(t=>{plan(t,year);for(const r of t.Monthly_Plan)if(r[1]==='investments')r[2]='tier_1'}),data=w('forecastData()'),at=m=>data.months.indexOf(m)
  const paid=w("recordedInto('2027-05','luna')");assert.equal(paid,1*M)
  let sum=0;for(const m of year.slice(1)){const c=w(`forecastChange('${m}')`);sum+=c.invest;near(data.planned[at(m)],sum-paid,m);{const before=addOne(w,m);near(data.cash[at(before)]-data.planned[at(before)]+c.income-c.expense-c.invest-c.cardDebt,data.cash[at(m)]-data.planned[at(m)],m)}}
  assert.equal(data.planned[at('2027-04')],0);assert.ok(sum>=9*M)
})
test('cash after investing is the same before and after the payment, whatever takes it up',()=>{
  const at=(w,m)=>{const d=w('forecastData()'),i=d.months.indexOf(m);return[d.cash[i],d.planned[i]]}
  for(const [method,plannedFor] of [['manual_market_value','tier_1'],['manual_market_value','luna'],['manual_gold_gross_with_financing','gold_instalment'],['manual_market_value_confirmable','tier_1'],['manual_market_value_confirmable','luna'],['transaction_balance','tier_1']]){
    const run=(paid,month='2027-05')=>{const w=app(t=>{plan(t,year);for(const r of t.Monthly_Plan)if(r[1]==='investments')r[2]=plannedFor;const c=t.Config_Instruments;c.find(r=>r[0]==='luna')[c[0].indexOf('valuation_method')]=method;const k=t.Workbook[0].indexOf('transaction_type');t.Workbook=t.Workbook.filter(r=>r[k]!=='investment');if(paid)add(t,{transaction_date:month+'-13',transaction_type:'investment',instrument_id:'luna',amount:1*M,account_id:'bank'})});w("S.data.assetValuations=[{instrument_id:'luna',reporting_month:'2027-04',value_type:'market_value',amount:51e6,status:'confirmed'}]");return w}
    const before=run(false),after=run(true);for(const m of ['2027-05','2027-08','2028-01']){const [a,p]=at(before,m),[b,q]=at(after,m);near(a-p,b-q,`${method} ${plannedFor} ${m}`)}
  }
})
test('a paid amount counts in the investment from the month it was paid, and later amounts stay planned',()=>{
  const change=t=>{plan(t,['2027-04','2027-05','2027-06','2027-07']);for(const r of t.Monthly_Plan)if(r[1]==='investments')r[2]='tier_1'},w=app(change,'2027-06-10'),d=w('forecastData()'),at=m=>d.planned[d.months.indexOf(m)]
  assert.equal(at('2027-05'),0);near(at('2027-06'),1*M,'May paid, June planned');near(at('2027-07'),2*M)
  const typed=app(change);typed("S.data.assetValuations=[{instrument_id:'luna',reporting_month:'2027-05',value_type:'market_value',amount:52e6,status:'confirmed'}]");const e=typed('forecastData()');assert.equal(e.planned[e.months.indexOf('2027-05')],0)
})
test('cash accounts: opening + in − out = balance where they are shown',()=>{
  const w=app(t=>{t.Workbook=t.Workbook.filter(r=>r[t.Workbook[0].indexOf('transaction_type')]!=='split_bill');t.AccountBalances.push(['2027-04','wallet',.4*M,'2027-05-01','banking_app','confirmed',''])})
  const rows=w("cashMovement('2027-05')");assert.equal(rows.length,3);for(const r of rows){assert.notEqual(r.into,null,r.id);near(r.opening+r.into-r.out,r.balance,r.id)}
})
test('cash accounts: a shared bill gives a dash instead of amounts that do not add up; the balance stays',()=>{
  const w=app(),row=w("cashMovement('2027-05')").find(r=>r.id==='ops');assert.deepEqual([row.into,row.out],[null,null]);near(row.balance,w("n(monthlyLiquidBalances('2027-05').ops.amount)"))
})
test('cash accounts: the unaccounted difference explains the balance',()=>{
  const w=app(t=>{t.Workbook=[t.Workbook[0]];for(const r of t.Portfolio_Snapshots.filter(r=>r[1]==='2026-12'))t.Portfolio_Snapshots.push(r.map((v,i)=>i===0?'m'+v:i===1?'2027-03':r[2]==='ops'&&i===3?5*M:v));add(t,{transaction_date:'2027-04-20',transaction_type:'expense',category_id:'food',amount:.9*M,account_id:'ops'})}),row=w("cashMovement('2027-04')").find(r=>r.id==='ops')
  assert.equal(row.gap,w("unaccountedFor('2027-04').ops"));assert.ok(row.gap);near(row.opening+row.into-row.out+row.gap,row.balance)
})
test('cash accounts: no opening balance and no movements when the month before is not closed',()=>{
  for(const r of app(()=>{},'2027-07-15')("cashMovement('2027-07')"))assert.deepEqual([r.opening,r.into,r.out],[null,null,null])
})
test('shared bills: only what still has to come back, up to the month',()=>{
  const w=app(t=>{add(t,{transaction_date:'2027-04-02',transaction_type:'split_bill',category_id:'food',amount:900,my_share:300,reimbursable_amount:600,reimbursement_amount:250,reimbursement_status:'pending',account_id:'ops',note:'Part paid'});add(t,{transaction_date:'2027-04-03',transaction_type:'split_bill',category_id:'food',amount:900,my_share:300,reimbursable_amount:600,reimbursement_amount:600,reimbursement_status:'reimbursed',account_id:'ops',note:'Done'})})
  assert.deepEqual(w("openSplitBills('2027-05')").map(x=>[x.label,x.left]),[['Shared lunch',200000],['Part paid',350]]);assert.deepEqual(w("openSplitBills('2027-04')").map(x=>x.label),['Part paid']);assert.deepEqual(w("openSplitBills('2027-03')"),[])
})
test('analysis: totals equal the spending of both months, and a refund lowers its category',()=>{
  const w=app(t=>add(t,{transaction_date:'2027-05-14',transaction_type:'card_refund',category_id:'fees',amount:50000,account_id:'cc_one'})),rows=w("analysisRows('2027-05')"),sum=k=>rows.reduce((s,r)=>s+r[k],0)
  near(sum('now'),w("expenseComposition('2027-05').total"));near(sum('last'),w("expenseComposition('2027-04').total"));assert.equal(rows.find(r=>r.id==='fees').now,-50000)
})
test('reserve sentences: none set, already below, first month below, never below',()=>{
  const say=(reserve,values,planned=[0,0,0,0])=>{const w=app(t=>{if(reserve!==null)t.Settings.push(['emergency_reserve_target',reserve])});return w(`reserveSentence({months:['2027-04','2027-05','2027-06','2027-07'],planned:${JSON.stringify(planned)},cash:${JSON.stringify(values)}})`)}
  assert.match(say(null,[9,9,9,9]),/^Set an emergency reserve/);assert.match(say(5*M,[9*M,4*M,9*M,9*M]),/are below the Rp 5.00M reserve this month, at Rp 4.00M/);assert.match(say(5*M,[1,9*M,9*M,4*M]),/drop below .* in Jul 2027, to Rp 4.00M/);assert.match(say(5*M,[1,9*M,5*M,9*M]),/stay above .* until Jul 2027/);assert.match(say(5*M,[1,9*M,9*M,9*M],[0,0,0,5*M]),/^After investing, all .* in Jul 2027, to Rp 4.00M/)
})
test('the menu ignores a saved value it cannot read',()=>{
  const w=app();for(const [saved,want] of [['["Records",3]',['Records']],['{"a":1}',[]],['oops',[]],['null',[]]]){w(`(localStorage.getItem=()=>${JSON.stringify(saved)},0)`);assert.deepEqual(w('closedGroups()'),want)}
})
console.log(`${count} desk app tests passed`)
