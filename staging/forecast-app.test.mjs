// Run from the PT13 root: node staging/forecast-app.test.mjs
// Costs held back, gold instalments, card debt, unplanned spending and the market price on Home. Invented amounts.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'
const category=(category_id,cost_centre,more={})=>({category_id,display_name:category_id,transaction_type:'expense',active:true,allow_transaction_entry:true,cost_centre,include_in_spending_composition:true,...more})
const categories=[category('food','core'),category('fun','core'),category('trip','intercity'),category('car','vehicle',{behaviour:'fixed'}),category('treats','discretionary',{behaviour:'one_off'}),category('credit_card','core'),category('gold_instalment','committed_investment',{include_in_spending_composition:false}),{category_id:'salary',transaction_type:'income',active:true,allow_transaction_entry:true}]
const accounts=[{account_id:'bni_saving',display_name:'BNI Saving',institution:'BNI',account_type:'cash',active:true,include_in_liquid_cash:true},{account_id:'card',display_name:'Demo Card',institution:'BNI',account_type:'credit_card',active:true}]
const instruments=[{instrument_id:'gold',display_name:'Demo Gold',institution:'BSI',asset_group:'gold',active:true,include_in_total_portfolio:true,valuation_method:'manual_gold_gross_with_financing'},{instrument_id:'bond',display_name:'Demo Bond',institution:'BNI',asset_group:'fixed_income',active:true,include_in_total_portfolio:true,valuation_method:'manual_market_value'}]
const plan=(reporting_month,section,category_id,planned_amount,plan_classification='regular')=>({reporting_month,section,category_id,planned_amount,plan_classification,active:true})
const monthly=['2027-12','2028-01','2028-02','2028-03'].flatMap(m=>[plan(m,'income','salary',1000),plan(m,'expenses','food',200),plan(m,'expenses','fun',100),plan(m,'investments','gold_instalment',30)])
const snaps=[['bni_saving',5000],['gold',700],['bond',400]].map(([instrument_id,amount])=>({reporting_month:'2027-12',instrument_id,amount,status:'provisional_closed'}))
let id=0
const row=(transaction_date,transaction_type,category_id,amount,more={})=>({transaction_id:'t'+id++,transaction_date,reporting_month:transaction_date.slice(0,7),transaction_type,category_id,amount,account_id:'bni_saving',...more})
const pay=(date,amount)=>row(date,'transfer','',amount,{account_id:'',from_account_id:'bni_saving',to_account_id:'card'})
const bill=(bill_date,total_amount,kind='bill')=>({bill_id:'b'+bill_date,account_id:'card',bill_date,due_date:'',total_amount,minimum_due:0,kind})
const app=({tx=[],rows=[],bills=null,today='2028-01-20',closed=snaps}={})=>appContext({config:{accounts,instruments,categories},settings:{emergency_reserve_target:1000},monthlyPlan:[...monthly,...rows],transactions:tx,accountBalances:[{reporting_month:'2027-12',account_id:'bni_saving',actual_balance:5000,balance_observed_date:'2028-01-01'}],assetValuations:[],receivables:[],portfolioSnapshots:closed,...(bills?{cardBills:bills,cardBase:[]}:{})},{today})
const json=(w,code)=>JSON.parse(w(`JSON.stringify(${code})`))
const ends=w=>json(w,'forecastSeries().current.map(x=>x.value)')
const held=w=>json(w,"plannedCostsAhead(thisMonth()).map(c=>[c.month,c.label,c.amount])")
const draw=(m,c,amount)=>plan(m,'sinking',c,-amount,'draw')
let count=0;const test=(name,run)=>{run();count++;console.log('ok',name)}

// Held back in You can invest now
const service=[draw('2027-12','car',80)]
test('a fixed cost that was not paid stays held back after its month, for three months',()=>{
  for(const [today,want] of [['2027-12-31',1],['2028-01-01',1],['2028-03-31',1],['2028-04-01',0]])assert.equal(held(app({rows:service,today})).length,want,today)
  assert.equal(app({rows:service})("availableToDeployData('2028-01').available"),5000-1000-80)
})
test('paid in its month, or later, it is let go',()=>{for(const date of ['2027-12-20','2028-01-10'])assert.deepEqual(held(app({rows:service,tx:[row(date,'expense','car',80)]})),[],date)})
test('paid for less than planned: the rest is held until the month ends, then the cost is done',()=>{
  const tx=[row('2027-12-20','expense','car',70)];assert.deepEqual(held(app({rows:service,tx,today:'2027-12-31'})),[['2027-12','car',10]]);assert.deepEqual(held(app({rows:service,tx})),[])
  assert.deepEqual(held(app({rows:service,tx:[row('2028-01-10','expense','car',70)]})),[])
})
test('one payment settles the oldest cost first',()=>assert.deepEqual(held(app({rows:[...service,draw('2028-01','car',50)],tx:[row('2028-01-10','expense','car',80)]})),[['2028-01','car',50]]))
test('what is left of an allowance ends with its month',()=>{const rows=[draw('2027-12','treats',60)];assert.equal(held(app({rows,today:'2027-12-31'})).length,1);assert.deepEqual(held(app({rows})),[])})
test('a cost that is switched off is not held back',()=>assert.deepEqual(held(app({rows:[{...service[0],active:false}]})),[]))

test('an open cost is held back whatever happens to a later one',()=>{
  const rows=[...service,draw('2028-02','car',50)];assert.deepEqual(held(app({rows})),[['2027-12','car',80],['2028-02','car',50]])
  assert.deepEqual(held(app({rows,today:'2028-02-20',tx:[row('2028-02-10','expense','car',130)]})),[])
})
test('a payment that only covers a late cost leaves that month\'s own cost late in turn',()=>{const rows=[draw('2027-12','car',500),draw('2028-01','car',500)],tx=[row('2028-01-10','expense','car',500)];assert.deepEqual(held(app({rows,tx,today:'2028-02-20'})),[['2028-01','car',500]]);assert.deepEqual(held(app({rows,tx:[row('2028-01-10','expense','car',600)],today:'2028-02-20'})),[])})
// What a late cost does to the forecast. December is closed.
const car=(months,tx,more={})=>ends(app({rows:months.map(m=>draw(m,'car',500)),tx,...more})),two=['2028-01','2028-02']
test('a late cost of a closed month lowers the forecast when it is paid',()=>{assert.deepEqual(car(['2027-12'],[]),[6770,7440,8110]);assert.deepEqual(car(['2027-12'],[row('2028-01-10','expense','car',500)]),[6270,6940,7610])})
test('a late payment in a month with its own cost: both count',()=>assert.deepEqual(car(['2027-12','2028-01'],[row('2028-01-10','expense','car',500)]),[5770,6440,7110]))
test('a late cost of a month that is over but not closed counts once: planned, and then in the month it is paid',()=>{
  const today='2028-02-20';assert.deepEqual(car(['2028-01'],[],{today}),[6270,6940,7610]);assert.deepEqual(car(['2028-01'],[row('2028-02-10','expense','car',500)],{today}),[6770,6940,7610])
  assert.deepEqual(car(two,[row('2028-02-10','expense','car',500)],{today}),[6770,6440,7110]);assert.deepEqual(car(two,[row('2028-02-10','expense','car',1000)],{today}),[6770,6440,7110]);assert.deepEqual(car(two,[row('2028-02-10','expense','car',1100)],{today}),[6770,6340,7010])
})
test('paid later for less than planned: the amount that was paid counts',()=>assert.deepEqual(car(two,[row('2028-02-10','expense','car',450)],{today:'2028-02-20'}),[6770,6490,7160]))
test('a payment after the three months is ordinary spending',()=>assert.deepEqual(held(app({rows:service,today:'2028-04-20',tx:[row('2028-04-10','expense','car',80)]})),[]))

// Gold
test('gold instalments lower the forecast every month, and the plan line too',()=>{
  assert.deepEqual(ends(app()),[6100+670,6100+1340,6100+2010]);assert.deepEqual(json(app(),'forecastSeries().baseline.map(x=>x.value)'),[6770,7440,8110])
})
test('paying the instalment changes nothing in the forecast; paying more does',()=>{
  assert.deepEqual(ends(app({tx:[row('2028-01-05','expense','gold_instalment',30)]})),ends(app()));assert.equal(ends(app({tx:[row('2028-01-05','expense','gold_instalment',45)]}))[0],6770-15)
})
test('gold instalments are not shown as money still to invest',()=>{for(const tx of [[],[row('2028-01-05','expense','gold_instalment',30)]])assert.deepEqual(json(app({tx}),"investingInCash(['2028-01','2028-02','2028-03'])"),[0,0,0])})

test('paying more gold than planned does not hide other money still to invest',()=>{
  const rows=[plan('2028-01','investments','tier_1',100)];for(const amount of [30,45]){const w=app({rows,tx:[row('2028-01-05','expense','gold_instalment',amount)]});assert.deepEqual(json(w,"investingInCash(['2028-01'])"),[100]);assert.equal(json(w,"forecastChange('2028-01')").invest,100+amount)}
})

// Unplanned spending
test('unplanned spending lowers the forecast right away',()=>assert.equal(ends(app({tx:[row('2028-01-05','expense','trip',50)]}))[0],6770-50))
test('spending inside a budget does not, and what goes over it does',()=>{
  assert.equal(ends(app({tx:[row('2028-01-05','expense','food',200)]}))[0],6770);assert.equal(ends(app({tx:[row('2028-01-05','expense','food',230)]}))[0],6770-30)
})
test('a refund without a budget raises it; a refund inside a budget does not',()=>{
  assert.equal(ends(app({tx:[row('2028-01-05','card_refund','trip',20)]}))[0],6790);assert.equal(ends(app({tx:[row('2028-01-05','card_refund','food',20)]}))[0],6770)
})
test('a planned one-off is counted once when it is paid',()=>{const rows=[draw('2028-01','treats',60)];for(const tx of [[],[row('2028-01-05','expense','treats',60)]])assert.equal(ends(app({rows,tx}))[0],6710)})

// Cards
const opening=[bill('2027-12-10',500,'opening')],december=row('2027-12-20','expense','food',40,{account_id:'card'})
test('card debt of the last saved month is taken out once',()=>{const w=app({bills:opening,tx:[december]});assert.equal(w('forecastCardDebt()'),540);assert.deepEqual(ends(w),[6230,6900,7570])})
test('paying the card does not change the forecast',()=>{for(const amount of [100,540])assert.deepEqual(ends(app({bills:opening,tx:[december,pay('2028-01-05',amount)]})),[6230,6900,7570])})
test('a purchase this month is spending, not old debt',()=>{const w=app({bills:opening,tx:[december,row('2028-01-06','expense','trip',25,{account_id:'card'})]});assert.equal(w('forecastCardDebt()'),540);assert.equal(ends(w)[0],6230-25)})
test('a new bill with the same charges changes nothing; interest on it counts',()=>{
  const tx=[december,pay('2028-01-05',100),row('2028-01-06','expense','food',25,{account_id:'card'})]
  for(const [total,want] of [[465,540],[475,550]])assert.equal(app({bills:[...opening,bill('2028-01-10',total)],tx})('forecastCardDebt()'),want)
})
test('a card payment still in the plan as spending is not taken out twice',()=>{
  const rows=['2028-01','2028-02'].map(m=>plan(m,'expenses','credit_card',100)),w=app({bills:opening,rows});assert.equal(w('forecastCardDebt()'),300);assert.deepEqual(ends(w),[6370,6940,7610])
})
test('a debt smaller than the planned card payments is not taken out, and the planned payments count as spending',()=>{const w=app({bills:[bill('2027-12-10',110,'opening')],rows:['2028-01','2028-02'].map(m=>plan(m,'expenses','credit_card',100))});assert.equal(w('forecastCardDebt()'),0);assert.deepEqual(ends(w),[6670,7240,7910])})
test('a balance in your favour does not raise the forecast, and a card that is owed still counts',()=>{
  const tx=[pay('2027-12-20',520)],w=app({bills:opening,tx});assert.equal(w("cardState('card').owed"),-20);assert.equal(w('forecastCardDebt()'),0);assert.deepEqual(ends(w),[6770,7440,8110]);assert.equal(w("cardDebtBy('2028-01')"),0)
})
test('the text about card debt is only for months with a forecast',()=>{
  const at=(month,more)=>app({bills:opening,tx:[december],...more})(`cardDebtBy('${month}')`);assert.deepEqual([at('2027-12'),at('2028-01'),at('2028-03'),at('2028-04',{today:'2028-04-10'})],[0,540,540,0])
  assert.equal(at('2028-01',{closed:[...snaps,...snaps.map(r=>({...r,reporting_month:'2028-01'}))]}),0)
})
test('no card menu, or no started card: nothing is taken out',()=>{assert.equal(app()('forecastCardDebt()'),0);assert.equal(app({bills:[]})('forecastCardDebt()'),0)})
test('the list of changes adds up to the forecast, with card debt only in the first month',()=>{
  const w=app({bills:opening,tx:[december,row('2028-01-06','expense','trip',25)]}),all=ends(w);let before=6100
  ;['2028-01','2028-02','2028-03'].forEach((m,i)=>{const c=json(w,`forecastChange('${m}')`);assert.equal(before+c.income-c.expense-c.instalments-c.cardDebt+c.valuationReturn,all[i]);assert.equal(c.cardDebt,i?0:540);before=all[i]})
})
console.log(count,'forecast tests passed')
