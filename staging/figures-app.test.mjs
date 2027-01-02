// Run from the PT13 root: node staging/figures-app.test.mjs
// Growth, the fund forecast and investment earnings across the turn of the year. Invented amounts.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'
const fund={instrument_id:'fund',display_name:'Demo Fund',institution:'BNI',asset_group:'market',active:true,include_in_total_portfolio:true,valuation_method:'manual_market_value_confirmable',plan_category_id:'fund'}
const bank={account_id:'bank',display_name:'Demo Bank',institution:'BNI',account_type:'cash',active:true,include_in_liquid_cash:true}
const categories=[{category_id:'fund_return',transaction_type:'income',active:true,allow_transaction_entry:false,include_in_investment_earnings:true},{category_id:'food',transaction_type:'expense',active:true,allow_transaction_entry:true,cost_centre:'core',include_in_spending_composition:true}]
const value=(reporting_month,amount)=>({valuation_id:'v'+reporting_month,reporting_month,instrument_id:'fund',value_type:'market_value',amount,status:'provisional'})
const put=(month,amount)=>({transaction_id:'p'+month,transaction_type:'investment',instrument_id:'fund',account_id:'bank',amount,transaction_date:month+'-10',reporting_month:month})
const spend={transaction_id:'s',transaction_type:'expense',category_id:'food',account_id:'bank',amount:10,transaction_date:'2028-01-02',reporting_month:'2028-01'}
const lend={transaction_id:'l',transaction_type:'receivable_out',receivable_id:'r',account_id:'bank',amount:30,transaction_date:'2027-07-30',reporting_month:'2027-07'}
const loan={receivable_id:'r',short_reference:'Demo loan',origination_date:'2027-07-30',original_amount:30}
const plan=['2028-01','2028-02','2028-03'].map(reporting_month=>({reporting_month,section:'income',category_id:'fund_return',planned_amount:5,active:true}))
const snaps=[['bank',1000],['fund',500]].map(([instrument_id,amount])=>({reporting_month:'2027-12',instrument_id,amount,status:'provisional_closed'}))
const app=({values=[value('OPENING',100),value('2027-11',480),value('2027-12',500)],tx=[put('2027-11',300),spend],loans=false,closed=snaps}={})=>appContext({config:{accounts:[bank],instruments:[fund],categories},settings:{},monthlyPlan:plan,transactions:[...tx,...(loans?[lend]:[])],accountBalances:[{reporting_month:'2027-12',account_id:'bank',actual_balance:1000,balance_observed_date:'2028-01-01'}],assetValuations:values,receivables:loans?[loan]:[],portfolioSnapshots:closed},{today:'2028-01-02'})
const growth=w=>w("dashboardInstitutionSummaryData('2028-01').principalTotal-ytdStartValue('2028')")
let count=0;const test=(name,run)=>{run();count++;console.log('ok',name)}

test('growth is the same with and without an open loan',()=>assert.deepEqual([growth(app()),growth(app({loans:true}))],[-10,-10]))
test('a loan from last year that is repaid raises growth by what came back',()=>assert.equal(growth(app({loans:true,tx:[put('2027-11',300),spend,{transaction_id:'b',transaction_type:'receivable_settlement',receivable_id:'r',account_id:'bank',amount:30,transaction_date:'2028-01-02',reporting_month:'2028-01'}]})),20))
test('a past month that is not closed: the fund uses the value before it, and cash stays what it was',()=>{const w=app({values:[value('OPENING',100),value('2027-11',480)],closed:snaps.map(r=>({...r,reporting_month:'2027-11',amount:r.instrument_id==='fund'?480:1000}))});assert.deepEqual(JSON.parse(w("JSON.stringify(portfolioRowsForSelectedMonth('2027-12').map(r=>[r.instrument_id,r.amount]))")),[['bank',1000],['fund',480]])})
test('the fund forecast starts from the latest value, whatever order the rows are in',()=>{
  for(const values of [[value('OPENING',100),value('2027-12',500)],[value('2027-12',500),value('OPENING',100)]]){const w=app({values});assert.deepEqual(['2028-01','2028-02','2028-03'].map(m=>w(`portfolioRowsForSelectedMonth('${m}').find(r=>r.instrument_id==='fund').amount`)),[505,510,515])}
})
test('with only the opening value, the forecast still starts there',()=>assert.equal(app({values:[value('OPENING',100)]})("activeValuationOnOrBefore('fund','2028-01','market_value').amount"),100))
test('no value at all gives none',()=>assert.equal(app({values:[]})("activeValuationOnOrBefore('fund','2028-01','market_value')"),null))
const earned=(values,tx=[],year='2028')=>app({values,tx})(`investmentEarningsYtd('${year}')`)
test('January is compared with December',()=>assert.equal(earned([value('OPENING',100),value('2027-12',500),value('2028-01',560)],[put('2028-01',50)]),10))
test('the very first January is compared with the opening value',()=>assert.equal(earned([value('OPENING',100),value('2027-01',170)],[put('2027-01',50)],'2027'),20))
test('a first value later in the year is compared with the opening value',()=>assert.equal(earned([value('OPENING',100),value('2027-03',170)],[put('2027-02',50)],'2027'),20))
test('money put in during a month without a value is not a gain',()=>assert.equal(earned([value('2027-12',500),value('2028-01',510),value('2028-03',620)],[put('2028-02',100)]),20))
test('a move into the fund is not a gain',()=>assert.equal(earned([value('2027-12',500),value('2028-01',610)],[{transaction_id:'m',transaction_type:'reallocation',from_account_id:'bank',to_instrument_id:'fund',amount:100,transaction_date:'2028-01-05',reporting_month:'2028-01'}]),10))
test('a year without a value has no fund gain',()=>assert.equal(earned([value('OPENING',100),value('2027-12',500)]),0))
console.log(count,'figure tests passed')
