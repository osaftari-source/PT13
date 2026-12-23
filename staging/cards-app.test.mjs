// Run from the PT13 root: node staging/cards-app.test.mjs
// Card calculations and the monthly report, with invented amounts.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'

let count=0
const test=(name,run)=>{run();count++;console.log('ok',name)}
const same=(actual,expected,text)=>assert.deepEqual(JSON.parse(JSON.stringify(actual)),expected,text)
const accounts=[['bank','cash'],['wallet','cash'],['cc_one','credit_card'],['cc_two','credit_card']].map(([account_id,account_type])=>({account_id,display_name:'Demo '+account_id,account_type,active:true,include_in_liquid_cash:account_type==='cash'}))
const categories=[['salary','income'],['food','expense'],['fun','expense'],['fees','expense'],['credit_card','expense',false]].map(([category_id,transaction_type,entry=true])=>({category_id,display_name:'Demo '+category_id,transaction_type,active:true,allow_transaction_entry:entry,cost_centre:'core',include_in_spending_composition:transaction_type==='expense',include_in_budget_analysis:true,include_in_spending_rate:true}))
let serial=0
const tx=(transaction_type,transaction_date,amount,extra)=>({transaction_id:`t${++serial}`,transaction_type,transaction_date,reporting_month:transaction_date.slice(0,7),amount,account_id:'cc_one',category_id:'food',...extra})
const buy=(date,amount,extra)=>tx('expense',date,amount,extra), refund=(date,amount,extra)=>tx('card_refund',date,amount,extra)
const split=(date,amount,my_share,extra)=>tx('split_bill',date,amount,{my_share,reimbursable_amount:amount-my_share,reimbursement_status:'pending',reimbursement_account_id:'',...extra})
const pay=(date,amount,to='cc_one')=>tx('transfer',date,amount,{account_id:'',category_id:'',from_account_id:'bank',to_account_id:to})
const bill=(bill_date,total_amount,extra)=>({bill_id:`b${bill_date}`,account_id:'cc_one',bill_date,due_date:'',total_amount,minimum_due:'',kind:'bill',...extra})
const open=(date,total,extra)=>bill(date,total,{kind:'opening',minimum_due:0,...extra})
const item=(base_item_id,amount,usual_day,extra)=>({base_item_id,account_id:'cc_one',kind:'subscription',display_name:'Demo '+base_item_id,amount,usual_day,start_month:'2027-01',end_month:'',category_id:'fun',amount_status:'',active:true,...extra})
const app=(o={},day='2027-05-15')=>{const w=appContext({config:{accounts,categories,instruments:[]},settings:o.settings||{},monthlyPlan:o.plan||[],transactions:o.tx||[],accountBalances:o.balances||[],assetValuations:[],receivables:[],portfolioSnapshots:o.snapshots||[],...(o.old?{}:{cardBills:o.bills||[],cardBase:o.base||[]})},{today:day});w('globalThis.state=cardState;');return w}
const state=(o,day)=>app(o,day)(`cardState('cc_one')`)
const check=(o,b,ticked=0,day)=>app(o,day)(`cardBillCheck('cc_one',${JSON.stringify(b)},${ticked})`)

test('1-3 a purchase and its payment count once, and cash falls only when paid',()=>{
  const o={bills:[open('2027-05-01',0)],balances:[{account_id:'bank',reporting_month:'2027-04',actual_balance:1000}],tx:[buy('2027-05-05',300),pay('2027-05-12',300)]}
  const all=app(o),bought=app({...o,tx:o.tx.slice(0,1)})
  assert.equal(bought(`monthlyLiquidBalances('2027-05').bank.amount`),1000);assert.equal(all(`monthlyLiquidBalances('2027-05').bank.amount`),700)
  for(const w of [bought,all])for(const code of [`expenseComposition('2027-05').total`,`budgetFrameworkData('2027-05').consumption`,`reportExpenseData('2027-05').total`,`monthlyForecast('2027-05').actualExpense`,`cardSpending('2027-05').spent`])assert.equal(w(code),300,code)
  same(all(`unaccountedFor('2027-05')`),{});assert.equal(all(`cardState('cc_one').owed`),-300);assert.equal(all(`cardState('cc_one').estimate`),0)
})
test('4 a refund lowers its category, the extras and the next bill, not income',()=>{
  const w=app({bills:[open('2027-05-01',0)],tx:[buy('2027-05-05',300),buy('2027-05-05',50,{category_id:'fun'}),refund('2027-05-09',120)]})
  same(w(`expenseComposition('2027-05').items`),{food:180,fun:50});assert.equal(w(`cardSpending('2027-05').extras`),230);assert.equal(w(`cardState('cc_one').estimate`),230)
  assert.equal(w(`actualCashIncome('2027-05')`),0);assert.equal(w(`budgetFrameworkData('2027-05').byCategory.food.actual`),180);assert.equal(w(`reportExpenseData('2027-05').total`),230)
})
test('4 a refund in a month without purchases leaves a negative category',()=>{
  const w=app({bills:[open('2027-05-01',0)],tx:[refund('2027-05-09',120)]})
  assert.equal(w(`expenseComposition('2027-05').total`),-120);assert.equal(w(`cardSpending('2027-05').spent`),-120)
  same(w(`[S.data.settings.card_extras_limit=100,cardLimit('2027-05').used]`),[100,0]);assert(!/NaN|undefined|-\d+(\.\d+)?%/.test(w(`compositionBarsHtml(expenseComposition('2027-05'))`).replace(/share">[^<]*/g,'')))
})
test('5 a shared purchase: own share is spending, the full amount is on the card, repayment goes to the bank',()=>{
  const back={reimbursement_status:'reimbursed',reimbursement_date:'2027-05-20',reimbursement_account_id:'bank',reimbursement_amount:200}
  const w=app({bills:[open('2027-05-01',0)],balances:[{account_id:'bank',reporting_month:'2027-04',actual_balance:1000}],tx:[split('2027-05-05',300,100,back)]},'2027-05-25')
  assert.equal(w(`cardSpending('2027-05').spent`),100);assert.equal(w(`cardState('cc_one').newCharges`),300);assert.equal(w(`monthlyLiquidBalances('2027-05').bank.amount`),1200)
})
const late={bills:[open('2027-05-10',500)],base:[item('music',100,5)],tx:[pay('2027-05-20',500),buy('2027-06-02',300),buy('2027-06-12',80),pay('2027-06-13',200)]}
test('7 the late example in section 6, with exactly its numbers',()=>{
  const c=check(late,{bill_date:'2027-06-10',total_amount:430},100,'2027-06-15')
  assert.equal(c.calculated,400);assert.equal(c.unaccounted,30);same(c.expected.map(i=>i.base_item_id),['music'])
  const s=state({...late,bills:[...late.bills,bill('2027-06-10',430)],tx:[...late.tx,buy('2027-06-10',100,{base_item_id:'music',transaction_id:'tx_b2027-06-10_music'})]},'2027-06-15')
  assert.equal(s.owed,230);assert.equal(s.newCharges,80);same(s.expected.map(i=>i.base_item_id),['music'],'expected again, for July only');assert.equal(s.next,'2027-07-10')
})
test('7 match, higher, lower, and a posting date that removes the difference',()=>{
  const o={bills:[open('2027-05-10',0)],tx:[buy('2027-06-02',300),buy('2027-06-10',40)]}
  assert.equal(check(o,{bill_date:'2027-06-10',total_amount:340}).unaccounted,0);assert.equal(check(o,{bill_date:'2027-06-10',total_amount:350}).unaccounted,10)
  assert.equal(check(o,{bill_date:'2027-06-10',total_amount:300}).unaccounted,-40)
  o.tx[1].card_posting_date='2027-06-11';assert.equal(check(o,{bill_date:'2027-06-10',total_amount:300}).unaccounted,0)
})
test('6-7 a correction after the bill lowers Unaccounted by the same amount, also in the limit',()=>{
  const o={settings:{card_extras_limit:1000},bills:[open('2027-05-10',0),bill('2027-06-10',350)],tx:[buy('2027-06-02',300,{amount_status:'estimated'})]},gap=()=>app(o,'2027-06-15')(`[cardUnaccountedIn('cc_one','2027-06'),cardSpending('2027-06').extras,cardLimit('2027-06').used]`)
  same(gap(),[50,350,350]);o.tx[0].amount=330;same(gap(),[20,350,350]);o.tx[0].amount=390;same(gap(),[-40,350,350])
  assert.equal(app(o,'2027-06-15')(`expenseComposition('2027-06').total`),390,'Unaccounted is not in Spending')
})
test('7 a changed bill date takes the charges recorded with the bill along',()=>{
  const o={bills:[open('2027-05-10',0),bill('2027-06-10',130)],base:[item('music',100,9)],tx:[buy('2027-06-10',100,{base_item_id:'music',transaction_id:'tx_b2027-06-10_music'}),buy('2027-06-09',30)]}
  assert.equal(check(o,{bill_id:'b2027-06-10',bill_date:'2027-06-09',total_amount:130}).unaccounted,0);assert.equal(check(o,{bill_id:'b2027-06-10',bill_date:'2027-06-11',total_amount:130}).unaccounted,0)
})
test('7 ended and out-of-month items are not listed, fees never, stopped ones neither',()=>{
  const base=[item('music',100,5),item('ended',10,5,{end_month:'2027-05'}),item('later',10,5,{start_month:'2027-07'}),item('year-june',10,6,{kind:'yearly',start_month:'2026-06'}),item('year-may',10,6,{kind:'yearly',start_month:'2026-05'}),item('fee','', '',{kind:'fee'}),item('blank',10,''),item('stopped',10,5,{active:false})]
  same(check({bills:[open('2027-05-10',0)],base},{bill_date:'2027-06-10',total_amount:0}).expected.map(i=>i.base_item_id),['music','year-june','blank'])
})
test('S1 a charge after the bill does not hide an item that is missing from it',()=>{
  const o={bills:[open('2027-05-10',0)],base:[item('music',100,5)],tx:[buy('2027-06-11',100,{base_item_id:'music'})]}
  assert.equal(check(o,{bill_date:'2027-06-10',total_amount:0},0,'2027-06-15').expected.length,1)
})
test('7 three bills chain: each starts from the printed total before it',()=>{
  const o={bills:[open('2027-05-10',500),bill('2027-06-10',700),bill('2027-07-10',250)],tx:[pay('2027-05-20',100),buy('2027-06-01',300),pay('2027-06-20',700),buy('2027-07-01',250)]},w=app(o,'2027-07-11')
  same(w(`cardBills('cc_one').slice(1).map(b=>cardBillCheck('cc_one',b).unaccounted)`),[0,0])
})
const interest={cc_one_payment_mode:'minimum',cc_one_fee_method:'interest',cc_one_interest_rate:.21}
test('8 interest: 1,000,000 unpaid at 21% for 31 days is 17,836',()=>{
  const s=state({settings:interest,bills:[open('2027-05-10',1000000)]},'2027-05-15');assert.equal(s.next,'2027-06-10');assert.equal(s.fee,17836);assert.equal(s.estimate,1017836)
  for(const rate of [21,'21%'])assert.equal(state({settings:{...interest,cc_one_interest_rate:rate},bills:[open('2027-05-10',1000000)]}).fee,17836)
})
test('8 fee less rebate: 63,000 in the example, and nothing when all is paid',()=>{
  const settings={cc_one_payment_mode:'minimum',cc_one_fee_method:'fee_rebate',cc_one_fee_base:10000000,cc_one_fee_rate:.0175,cc_one_rebate_rate:.014}
  assert.equal(state({settings,bills:[open('2027-05-10',2000000)]}).fee,63000);assert.equal(state({settings,bills:[open('2027-05-10',2000000)],tx:[pay('2027-05-12',2000000)]}).fee,0)
})
test('8 paid above the bill, in both modes: owed -500, estimate 0',()=>{
  for(const mode of ['full','minimum']){const s=state({settings:{...interest,cc_one_payment_mode:mode},bills:[open('2027-05-10',0)],tx:[pay('2027-05-12',500),buy('2027-05-13',500)]});same([s.owed,s.carried,s.fee,s.estimate],[-500,-500,0,0])}
  assert.equal(check({bills:[open('2027-05-10',0)],tx:[pay('2027-05-12',500),buy('2027-05-13',500)]},{bill_date:'2027-06-10',total_amount:0}).unaccounted,0)
})
test('8 full mode: nothing carried until a part payment or the pay-by date',()=>{
  const bills=[open('2027-05-10',900,{due_date:'2027-05-28'})]
  assert.equal(state({bills},'2027-05-28').carried,0);assert.equal(state({bills},'2027-05-29').carried,900);assert.equal(state({bills,tx:[pay('2027-05-20',400)]},'2027-05-21').carried,500)
  assert.equal(state({bills,tx:[pay('2027-05-20',900)]},'2027-05-29').carried,0)
})
test('8 minimum mode: the minimum paid before the start, after it, and not yet',()=>{
  const at=(minimum_due,paid)=>{const s=state({settings:interest,bills:[open('2027-05-10',1000,{minimum_due})],tx:paid?[pay('2027-05-20',paid)]:[]});return[s.minimumLeft,s.carried]}
  same(at(0),[0,1000]);same(at(50),[50,950]);same(at(50,50),[0,950]);same(at(50,20),[30,950]);same(at(50,1000),[0,0])
  const s=state({settings:{...interest,card_minimum_rate:.05},bills:[open('2027-04-10',0),bill('2027-05-10',1000)]});assert.equal(s.minimumLeft,50)
})
test('8 paying part of a bill never touches the extras, paying the rest removes the estimate',()=>{
  const o={settings:{...interest,card_extras_limit:500},bills:[open('2027-05-10',1000)],base:[item('fee','','',{kind:'fee',category_id:'fees'})],tx:[pay('2027-05-12',100),buy('2027-05-14',80),buy('2027-05-14',9,{base_item_id:'fee',category_id:'fees'})]},w=app(o)
  assert.equal(w(`cardLimit('2027-05').used`),80);assert(w(`cardState('cc_one').fee`)>0);o.tx.push(pay('2027-05-15',900));assert.equal(state(o).fee,0)
})
test('8 late: a warning with the capped fee, only after the pay-by date and below the minimum',()=>{
  const o={settings:{card_late_rate:.01,card_late_cap:100},bills:[open('2027-04-10',0),bill('2027-05-10',20000,{due_date:'2027-05-28',minimum_due:1000})]}
  assert.equal(state(o,'2027-05-28').late,false);same([state(o,'2027-05-29').late,state(o,'2027-05-29').lateFee],[true,100]);o.tx=[pay('2027-05-20',1000)];assert.equal(state(o,'2027-05-29').late,false)
})
test('8 a bill on the 31st, then 28 February, then the 31st again',()=>{
  const next=(...d)=>state({bills:d.map((x,i)=>i?bill(x,0):open(x,0))},d.at(-1)).next
  assert.equal(next('2027-01-31'),'2027-02-28');assert.equal(next('2027-01-31','2027-02-28'),'2027-03-31');assert.equal(next('2027-12-10'),'2028-01-10')
})
test('8 a yearly item counts only in its own month',()=>{
  const at=d=>state({bills:[open(d,0)],base:[item('club',90,20,{kind:'yearly',start_month:'2026-06'})]},d).expected.length;assert.equal(at('2027-05-25'),1);assert.equal(at('2027-05-10'),0);assert.equal(at('2027-06-25'),0)
})
test('the bill is late to be entered: same estimate, base only up to the bill date, and a flag',()=>{
  const s=state({bills:[open('2027-05-10',0)],base:[item('music',100,5)],tx:[buy('2027-06-20',40)]},'2027-07-20');assert.equal(s.billMissing,true);assert.equal(s.expected.length,1);assert.equal(s.estimate,140);assert.equal(state({bills:[open('2027-05-10',0)]},'2027-06-10').billMissing,false)
})
test('9 month and bill boundaries',()=>{
  const o={bills:[open('2027-05-31',0)],tx:[buy('2027-06-01',10),buy('2027-05-31',5,{card_posting_date:'2027-06-01'}),pay('2027-05-31',99)]},w=app(o,'2027-06-02')
  assert.equal(w(`cardSpending('2027-05').spent`),5);assert.equal(w(`cardSpending('2027-06').spent`),10);assert.equal(w(`cardState('cc_one').newCharges`),15);assert.equal(w(`cardState('cc_one').owed`),0)
})
test('11 different starts work together, and the unpaid opening part is never spending',()=>{
  const o={bills:[open('2027-05-10',0),open('2027-05-03',600,{account_id:'cc_two',bill_id:'two'})],tx:[tx('expense','2027-05-04',400,{account_id:'bank',category_id:'credit_card'}),buy('2027-05-12',30),buy('2027-05-04',20,{account_id:'cc_two'}),pay('2027-06-02',600,'cc_two')]},w=app(o,'2027-06-05')
  assert.equal(w(`expenseComposition('2027-05').total`),450);assert.equal(w(`expenseComposition('2027-06').total`),0);assert.equal(w(`cardSpending('2027-05').spent`),50);assert.equal(w(`cardState('cc_two').owed`),0)
  same(w(`[cardReport('2027-06').paid,cardReport('2027-06').paidOld]`),[600,600])
})
test('12 an old payment keeps its category while it is edited, and new entries cannot choose it',()=>{
  const old=tx('expense','2027-04-20',400,{account_id:'bank',category_id:'credit_card'}),w=app({bills:[open('2027-04-10',0)],tx:[old]})
  assert.match(w(`fieldsFor('expense',S.data.transactions[0])`),/value="credit_card" selected/);assert.doesNotMatch(w(`fieldsFor('expense')`),/value="credit_card"/)
  assert.equal(w(`touchesCardOpening(S.data.transactions[0])`),true);assert.equal(w(`touchesCardOpening({...S.data.transactions[0],transaction_date:'2027-04-10'})`),false)
})
test('14 one amount for a card on every page',()=>{
  const w=app({bills:[open('2027-05-10',0),open('2027-05-10',0,{account_id:'cc_two',bill_id:'two'})],tx:[buy('2027-05-12',30),buy('2027-05-12',70,{account_id:'cc_two'})]})
  assert.equal(w(`cardSpending('2027-05').spent`),w(`cardSpending('2027-05',['cc_one']).spent+cardSpending('2027-05',['cc_two']).spent`));assert.match(w(`cardsDashboardHtml('2027-05')`),/Rp 100</)
})
test('15 with the current script there is no card menu',()=>{
  const w=app({old:true,tx:[buy('2027-05-12',30,{account_id:'bank'})]});assert.equal(w(`cardMenuAvailable()`),false);assert.equal(w(`cardsDashboardHtml('2027-05')`),'')
  assert.doesNotMatch(w(`fieldsFor('expense')+fieldsFor('transfer')+reallocationAssetOptions()`),/cc_one/);assert.equal(w(`cardReport('2027-05').paid`),0);assert.equal(w(`reportCardPaymentsHtml(monthlyReportData('2027-05'))`),'')
})
test('account pickers show started cards only where they are allowed',()=>{
  const w=app({bills:[open('2027-05-10',0)]}),names=t=>w(`fieldsFor('${t}')`)
  for(const t of ['expense','split_bill']){assert.match(names(t),/cc_one/);assert.doesNotMatch(names(t),/cc_two/);assert(names(t).indexOf('"bank"')<names(t).indexOf('"cc_one"'))}
  for(const t of ['income','investment'])assert.doesNotMatch(names(t),/cc_/)
  const [from,to]=names('transfer').split('To Account');assert.doesNotMatch(from,/cc_/);assert.match(to,/cc_one/);assert.doesNotMatch(w(`reallocationAssetOptions()`),/cc_/)
})
// Section 5: income 1,000, cash spending 300, card purchases 200, card payment 450 of which 400 for the opening bill.
const report=(kind,extra=[],o={})=>{
  const start=5000,cash=[tx('income','2027-05-02',1000,{account_id:'bank',category_id:'salary'}),tx('expense','2027-05-03',300,{account_id:'bank'}),buy('2027-05-12',200),pay('2027-05-20',450),...extra],end=start+1000-300-450+(o.cashExtra||0)
  const close=(m,amount,status)=>({reporting_month:m,instrument_id:'bank',amount,status}),running=kind==='interim'
  const w=app({plan:[{reporting_month:'2027-05',section:'expenses',category_id:'food',planned_amount:0,active:true}],bills:[open('2027-05-01',400)],tx:cash,snapshots:[close('2027-04',start,'confirmed_closed'),...(running?[]:[close('2027-05',end,kind==='final'?'confirmed_closed':'provisional_closed')])],balances:[{account_id:'bank',reporting_month:'2027-04',actual_balance:start},...(running?[]:[{account_id:'bank',reporting_month:'2027-05',actual_balance:end}])]},running?'2027-05-25':'2027-06-03')
  return{w,d:w(`monthlyReportData('2027-05')`)}
}
test('17 ended month: both lines, and no variance',()=>{
  for(const kind of ['provisional','final']){const {w,d}=report(kind);assert.equal(d.basis.type,kind);assert.equal(d.ending-d.opening,250);assert.equal(d.variance,0,kind);assert.equal(d.card.paid,450);assert.equal(d.card.paidOld,400)
    const html=w(`reportGrowthHtml(monthlyReportData('2027-05'))`);assert.match(html,/Bought on credit cards/);assert.match(html,/Paid to credit cards/)
    same(w(`reportCashRows('2027-05').filter(r=>r.id==='bank').map(r=>[r.expense,r.transferOut,r.variance])[0]`),[300,450,0])}
})
test('17 running month: no variance, the lines are left out of the calculation',()=>{
  const {w,d}=report('interim');assert.equal(d.basis.type,'interim');assert.equal(d.ending-d.opening,500);assert.equal(d.variance,0)
  assert.doesNotMatch(w(`reportGrowthHtml(monthlyReportData('2027-05'))`),/credit cards/);assert.match(w(`reportCashHtml(monthlyReportData('2027-05'))`),/Paid to credit cards/)
})
test('17 shared purchase: -200 until it is paid back, then +200',()=>{
  assert.equal(report('final',[split('2027-05-15',300,100)]).d.variance,-200)
  const back=split('2027-04-15',300,100,{reimbursement_status:'reimbursed',reimbursement_date:'2027-05-21',reimbursement_account_id:'bank',reimbursement_amount:200})
  assert.equal(report('final',[back],{cashExtra:200}).d.variance,200)
})
test('17 the part for old bills stops at the opening amount, over several months',()=>{
  const w=app({bills:[open('2027-05-10',400)],tx:[pay('2027-05-20',150),pay('2027-06-20',600),pay('2027-07-20',70)]},'2027-07-25');same(['05','06','07'].map(m=>w(`cardReport('2027-${m}')`)).map(r=>[r.paid,r.paidOld]),[[150,150],[600,250],[70,0]])
})
test('a card that is no longer used keeps its past months',()=>{
  const w=app({bills:[open('2027-05-10',0)],tx:[buy('2027-05-12',30)]});w(`S.data.config.accounts=S.data.config.accounts.map(a=>a.account_id==='cc_one'?{...a,active:false}:a)`)
  assert.equal(w(`cardSpending('2027-05').spent`),30);assert.equal(w(`cardReport('2027-05').bought`),30);assert.doesNotMatch(w(`fieldsFor('expense')`),/cc_one/)
})
console.log(`${count} app tests passed`)
