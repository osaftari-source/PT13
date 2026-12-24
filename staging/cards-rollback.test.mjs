// Run from the PT13 root: node staging/cards-rollback.test.mjs <previous app.js> <previous apps-script.gs>
// Without cards nothing changes. With cards, the previous app and script still work. Invented amounts.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'
import {backend,demoSheet} from './fake-google.mjs'
import {synthetic} from './fixture.mjs'

const [,,oldApp,oldScript]=process.argv;assert(oldApp&&oldScript,'give the previous app.js and apps-script.gs')
let count=0
const test=(name,run)=>{run();count++;console.log('ok',name)}
const day='2027-05-15'

test('without cards every number and page part is the same as before',()=>{
  const data=()=>{const d=synthetic('2027-05');d.config.categories.push({category_id:'credit_card',display_name:'Demo card payment',active:true,transaction_type:'expense',cost_centre:'core',allow_transaction_entry:true,include_in_spending_composition:true,include_in_budget_analysis:true});d.config.categories.forEach(c=>{if(c.transaction_type==='expense')c.include_in_spending_composition=true})
    d.monthlyPlan.push({reporting_month:'2027-05',section:'expenses',category_id:'credit_card',planned_amount:400,active:true})
    for(const m of ['2027-04','2027-05'])d.transactions.push({transaction_id:'old-pay-'+m,transaction_type:'expense',transaction_date:m+'-12',reporting_month:m,amount:400,account_id:'bni_saving',category_id:'credit_card',note:'CC - Demo'});return d}
  const before=appContext(data(),{today:day,files:[oldApp]})
  for(const [name,extra] of [['with the current script',{}],['with the new script',{cardBase:[],cardBills:[]}]]){
    const after=appContext({...data(),...extra},{today:day})
    // Since v13.4.0 missing wallet cash is spending as well. Apart from that nothing may differ.
    assert(after(`cashShortfall('2027-03')`)>0);after('cashShortfallRows=()=>[];shortfallCounts=()=>false')
    for(const m of ['2027-03','2027-04','2027-05','2027-06'])for(const code of ['expenseComposition','budgetFrameworkData','monthlyForecast','monthlyLiquidBalances','unaccountedFor','reportCashRows','reportExpenseData','estimateHoldingRows','projectedHoldingRows','spendKindData','dashboardInstitutionSummaryData','availableToDeployData','reportReceivableData','reportGrowthHtml(monthlyReportData','reportCashHtml(monthlyReportData','reportExpenseHtml(monthlyReportData','reportSummaryHtml(monthlyReportData','reportIncomeHtml(monthlyReportData','reportReadinessHtml(monthlyReportData','compositionBarsHtml(expenseComposition','envelopeWatchHtml(budgetFrameworkData']){
      const run=`JSON.stringify(${code}('${m}')${code.includes('(')?')':''})`;assert.equal(after(run),before(run),`${name}: ${code} ${m}`)}
    for(const code of ['JSON.stringify(forecastSeries())','recentTransactionsHtml()','snapshotTotal(latestClosed())',`fieldsFor('expense')`,`fieldsFor('split_bill')`,`fieldsFor('income')`,`fieldsFor('transfer')`,`fieldsFor('investment')`,'reallocationAssetOptions()',`dashboardCashPositionHtml('2027-05')`,`JSON.stringify(portfolioChartSeries())`])assert.equal(after(code),before(code),`${name}: ${code}`)
    assert.equal(after(`cardsDashboardHtml('2027-05')`),'')
  }
})

// A Sheet as the new version leaves it.
const used=()=>{
  const b=backend('apps-script.gs',demoSheet()),ok=(a,x)=>{const r=b.call(a,x);assert(r.ok,r.error);return r},add=t=>ok('addTransaction',{transaction:t}).transaction
  ok('getAll');ok('saveCardBill',{bill:{account_id:'cc_one',kind:'opening',bill_date:'2027-05-10',due_date:'2027-05-28',total_amount:500,minimum_due:50}})
  const base=ok('saveCardBase',{item:{account_id:'cc_one',kind:'subscription',display_name:'Demo Music',amount:100,usual_day:12,start_month:'2027-01',category_id:'fun'}}).item.base_item_id
  const card={account_id:'cc_one',category_id:'food'}
  add({transaction_type:'income',transaction_date:'2027-05-01',amount:5000,account_id:'bank',category_id:'salary'})
  const buy=add({...card,transaction_type:'expense',transaction_date:'2027-05-12',amount:100,base_item_id:base,amount_status:'estimated',card_posting_date:'2027-05-13'})
  add({...card,transaction_type:'split_bill',transaction_date:'2027-05-12',amount:300,my_share:100})
  const refund=add({...card,transaction_type:'card_refund',transaction_date:'2027-05-13',amount:40})
  add({transaction_type:'transfer',transaction_date:'2027-05-14',amount:200,from_account_id:'bank',to_account_id:'cc_one'})
  return{sheet:Object.fromEntries(Object.entries(b.sheets).map(([k,s])=>[k,s.grid])),buy,refund}
}
test('the previous script reads the new Sheet and keeps the new columns',()=>{
  const {sheet,buy,refund}=used(),b=backend(oldScript,sheet),ok=(a,x)=>{const r=b.call(a,x);assert(r.ok,`${a}: ${r.error}`);return r}
  assert.equal(ok('getAll').transactions.length,5)
  ok('addTransaction',{transaction:{transaction_type:'expense',transaction_date:'2027-05-15',amount:10,account_id:'cc_one',category_id:'food'}})
  ok('addTransaction',{transaction:{transaction_type:'transfer',transaction_date:'2027-05-15',amount:10,from_account_id:'bank',to_account_id:'cc_one'}})
  ok('addTransaction',{transaction:{transaction_type:'reallocation',transaction_date:'2027-05-15',amount:10,from_instrument_id:'luna',to_instrument_id:'orbit'}})
  ok('updateTransaction',{transaction_id:buy.transaction_id,transaction:{transaction_type:'expense',transaction_date:'2027-05-12',amount:120,account_id:'cc_one',category_id:'food'}})
  const row=b.sheets.Workbook.grid.find(r=>r[0]===buy.transaction_id);assert.equal(row[28],'estimated');assert.equal(row[29],buy.base_item_id);assert(row[30])
  assert(!b.call('updateTransaction',{transaction_id:refund.transaction_id,transaction:{transaction_type:'card_refund',transaction_date:'2027-05-13',amount:41,account_id:'cc_one',category_id:'food'}}).ok,'a refund cannot be edited there')
  ok('deleteTransaction',{transaction_id:refund.transaction_id});ok('saveAccountBalance',{balance:{reporting_month:'2027-05',account_id:'bank',actual_balance:4790}})
  // Forward again: the new script reads what the previous one wrote.
  const again=backend('apps-script.gs',Object.fromEntries(Object.entries(b.sheets).map(([k,s])=>[k,s.grid]))).call('getAll');assert(again.ok,again.error);assert.equal(again.cardBills.length,1);assert.equal(again.cardBase.length,1)
})
test('the previous app shows the new data: cash and purchases right, only refunds are left out',()=>{
  const {sheet}=used(),data=backend('apps-script.gs',sheet).call('getAll'),old=appContext(data,{today:day,files:[oldApp]}),now=appContext(data,{today:day})
  for(const w of [old,now])assert.equal(w(`monthlyLiquidBalances('2027-05').bank.amount`),4800)
  assert.equal(old(`expenseComposition('2027-05').total`),200);assert.equal(now(`expenseComposition('2027-05').total`),160)
  assert.match(old('recentTransactionsHtml()'),/card refund/);old(`monthlyReportData('2027-05')`)
})
console.log(`${count} rollback tests passed`)
