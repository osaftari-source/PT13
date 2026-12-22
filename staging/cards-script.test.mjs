// Run from the PT13 root: node staging/cards-script.test.mjs
// Credit card rules in apps-script.gs, on a simulated Google Sheet with invented amounts.
import assert from 'node:assert/strict'
import {backend,demoSheet} from './fake-google.mjs'

let count=0
const test=(name,run)=>{run();count++;console.log('ok',name)}
const start=(cards=['cc_one'])=>{
  const b=backend(process.argv[2]||'apps-script.gs',demoSheet())
  b.ok=(action,body)=>{const r=b.call(action,body);assert(r.ok,`${action}: ${r.error}`);assert(!b.lock.held,'lock released');return r}
  b.no=(action,body,message)=>{const before=JSON.stringify(b.sheets.Workbook.grid);const r=b.call(action,body);assert(!r.ok,`${action} should be refused`);assert.match(r.error,message);assert.equal(JSON.stringify(b.sheets.Workbook.grid),before,'nothing written');assert(!b.lock.held)}
  b.add=t=>b.ok('addTransaction',{transaction:t}).transaction
  b.refuse=(t,message)=>b.no('addTransaction',{transaction:t},message)
  b.edit=(id,t)=>b.ok('updateTransaction',{transaction_id:id,transaction:t}).transaction
  b.tx=id=>b.ok('getAll').transactions.find(t=>t.transaction_id===id)
  b.ok('getAll')
  for(const id of cards)b.ok('saveCardBill',{bill:opening(id)})
  return b
}
const opening=(account_id,extra)=>({account_id,kind:'opening',bill_date:'2027-05-10',due_date:'2027-05-28',total_amount:500,minimum_due:50,...extra})
const buy=(transaction_date,amount,extra)=>({transaction_type:'expense',transaction_date,amount,account_id:'cc_one',category_id:'food',...extra})
const base=extra=>({account_id:'cc_one',kind:'subscription',display_name:'Demo Music',amount:100,usual_day:5,start_month:'2027-01',end_month:'',category_id:'fun',...extra})

test('the first sync adds the columns and tabs, and keeps the rows',()=>{
  const tables=demoSheet();tables.Workbook.push(['old-1','2027-04-01T00:00:00Z','2027-04-01','2027-04','expense','food',10,'bank'])
  const b=backend('apps-script.gs',tables),all=b.call('getAll')
  assert(all.ok);assert.deepEqual([all.cardBase,all.cardBills],[[],[]])
  assert.deepEqual(b.sheets.Workbook.grid[0].slice(28),['amount_status','base_item_id','card_posting_date'])
  assert.equal(all.transactions[0].amount,10);assert.equal(all.transactions[0].amount_status,'')
  assert.equal(b.sheets.Card_Base.grid.length,1);assert.equal(b.sheets.Card_Bills.grid.length,1)
})
test('an unexpected 29th column stops the sync instead of being overwritten',()=>{
  const tables=demoSheet();tables.Workbook[0].push('something_else')
  const r=backend('apps-script.gs',tables).call('getAll');assert(!r.ok);assert.match(r.error,/headers do not match/)
})
test('purchase, shared purchase, refund and payment are accepted',()=>{
  const b=start()
  assert.equal(b.add(buy('2027-05-12',300)).account_id,'cc_one')
  const split=b.add(buy('2027-05-12',300,{transaction_type:'split_bill',my_share:100}))
  assert.equal(split.reimbursement_account_id,'');assert.equal(split.reimbursable_amount,200)
  assert.equal(b.add(buy('2027-05-13',40,{transaction_type:'card_refund'})).transaction_type,'card_refund')
  b.add({transaction_type:'transfer',transaction_date:'2027-05-14',amount:200,from_account_id:'bank',to_account_id:'cc_one'})
  assert.equal(b.add(buy('2027-05-12',30,{transaction_type:'split_bill',my_share:10,account_id:'bank'})).reimbursement_account_id,'bank')
})
test('a card is refused everywhere else',()=>{
  const b=start(),d='2027-05-20'
  b.refuse({transaction_type:'income',transaction_date:d,amount:5,account_id:'cc_one',category_id:'salary'},/only be used for purchases/)
  b.refuse({transaction_type:'investment',transaction_date:d,amount:5,account_id:'cc_one',instrument_id:'luna'},/only be used for purchases/)
  b.refuse({transaction_type:'transfer',transaction_date:d,amount:5,from_account_id:'cc_one',to_account_id:'bank'},/out of a credit card/)
  b.refuse({transaction_type:'reallocation',transaction_date:d,amount:5,from_instrument_id:'luna',to_account_id:'cc_one'},/with a transfer/)
  b.refuse({transaction_type:'reallocation',transaction_date:d,amount:5,from_account_id:'cc_one',to_instrument_id:'luna'},/out of a credit card/)
  b.refuse(buy(d,5,{transaction_type:'card_refund',account_id:'bank'}),/needs a credit card/)
  b.refuse(buy(d,30,{transaction_type:'split_bill',my_share:10,reimbursement_account_id:'cc_two'}),/bank or cash account/)
  b.refuse(buy(d,30,{transaction_type:'split_bill',my_share:10,account_id:'bank',reimbursement_account_id:'cc_one'}),/bank or cash account/)
  b.refuse({transaction_type:'receivable_settlement',transaction_date:d,amount:5,account_id:'cc_one',receivable_id:'x'},/only be used for purchases/)
  b.no('createReceivable',{receivable:{short_reference:'x',amount:5,source_account_id:'cc_one',origination_date:d}},/not enabled/)
  b.no('saveAccountBalance',{balance:{reporting_month:'2027-05',account_id:'cc_one',actual_balance:5}},/not a balance/)
  b.refuse(buy(d,-5),/greater than zero/);b.refuse(buy(d,0),/greater than zero/);b.refuse(buy(d,5,{category_id:''}),/valid category/)
  b.refuse(buy(d,-5,{transaction_type:'card_refund'}),/greater than zero/);b.refuse(buy(d,5,{transaction_type:'card_refund',category_id:''}),/valid category/)
})
test('a repayment goes into a bank account, never a card',()=>{
  const b=start(),t=b.add(buy('2027-05-12',300,{transaction_type:'split_bill',my_share:100})),id=t.transaction_id
  b.no('recordReimbursement',{transaction_id:id,reimbursement:{reimbursement_amount:200}},/bank or cash account/)
  b.no('recordReimbursement',{transaction_id:id,reimbursement:{reimbursement_amount:200,reimbursement_account_id:'cc_one'}},/bank or cash account/)
  const paid=b.ok('recordReimbursement',{transaction_id:id,reimbursement:{reimbursement_amount:200,reimbursement_account_id:'bank',reimbursement_date:'2027-06-02'}}).transaction
  assert.equal(paid.reimbursement_account_id,'bank');assert.equal(paid.reimbursement_amount,200)
})
test('purchases already in the opening bill are refused, unless posted later',()=>{
  const b=start()
  for(const d of ['2027-05-09','2027-05-10'])b.refuse(buy(d,80),/already in the opening bill/)
  b.refuse(buy('2027-05-09',80,{card_posting_date:'2027-05-10'}),/already in the opening bill/)
  b.refuse(buy('2027-05-09',80,{transaction_type:'card_refund'}),/already in the opening bill/)
  const t=b.add(buy('2027-05-09',80,{card_posting_date:'2027-05-11'}))
  assert.equal(b.tx(t.transaction_id).reporting_month,'2027-05')
  b.no('updateTransaction',{transaction_id:t.transaction_id,transaction:buy('2027-05-09',80,{card_posting_date:''})},/already in the opening bill/)
  b.refuse(buy('2027-05-20',80,{account_id:'cc_two'}),/not started/)
  b.refuse(buy('2027-05-20',80,{card_posting_date:'soon'}),/not a valid date/)
  b.refuse(buy('2027-05-20',80,{card_posting_date:'2027-06-31'}),/not a valid date/)
})
test('card fields: kept when not sent, cleared when blank',()=>{
  const b=start(),item=b.ok('saveCardBase',{item:base()}).item
  const id=b.add(buy('2027-05-12',100,{amount_status:'estimated',base_item_id:item.base_item_id,card_posting_date:'2027-05-13'})).transaction_id
  const kept=()=>{const t=b.tx(id);return[t.amount_status,t.base_item_id,t.card_posting_date]}
  b.edit(id,buy('2027-05-12',110));assert.deepEqual(kept(),['estimated',item.base_item_id,'2027-05-13'])
  b.edit(id,buy('2027-05-12',110,{amount_status:''}));assert.deepEqual(kept(),['',item.base_item_id,'2027-05-13'])
  b.edit(id,buy('2027-05-12',110,{base_item_id:'',card_posting_date:''}));assert.deepEqual(kept(),['','',''])
  b.refuse(buy('2027-05-12',5,{amount_status:'maybe'}),/estimated or blank/)
  b.refuse(buy('2027-05-12',5,{base_item_id:'nope'}),/does not belong/)
})
test('a base charge does not follow a purchase to another card or account',()=>{
  const b=start(['cc_one','cc_two']),item=b.ok('saveCardBase',{item:base()}).item
  b.refuse(buy('2027-05-12',100,{account_id:'cc_two',base_item_id:item.base_item_id}),/does not belong/)
  const id=b.add(buy('2027-05-12',100,{base_item_id:item.base_item_id,amount_status:'estimated'})).transaction_id
  b.edit(id,buy('2027-05-12',100,{account_id:'cc_two'}));assert.equal(b.tx(id).base_item_id,'')
  b.edit(id,buy('2027-05-12',100,{account_id:'bank'}));assert.equal(b.tx(id).amount_status,'')
})
test('a repeated id is refused, under one lock',()=>{
  const b=start();b.add(buy('2027-05-12',5,{transaction_id:'tx-demo'}));const taken=b.lock.taken
  b.refuse(buy('2027-05-12',5,{transaction_id:'tx-demo'}),/already recorded/);assert.equal(b.lock.taken,taken+1)
  assert.equal(b.rows('Workbook').filter(t=>t.transaction_id==='tx-demo').length,1)
})
test('lending money still works, with the lock taken once',()=>{
  const b=start(),taken=b.lock.taken
  const r=b.ok('createReceivable',{receivable:{short_reference:'Demo Kite',amount:90,source_account_id:'bank',origination_date:'2027-05-20'}}).result
  assert.equal(b.lock.taken,taken+1)
  b.ok('recordReceivableSettlement',{settlement:{receivable_id:r.receivable.receivable_id,amount:40,account_id:'bank',transaction_date:'2027-05-25'}})
  assert.equal(b.ok('getAll').receivables[0].status,'Partially Paid')
})
test('old card payments can be edited, repaid and deleted, but not added',()=>{
  const b=start(),row=(id,type,extra)=>{const r=Array(31).fill('');Object.entries({0:id,2:'2027-04-20',3:'2027-04',4:type,5:'credit_card',6:400,7:'bank',12:'Demo payment',...extra}).forEach(([i,v])=>r[i]=v);b.sheets.Workbook.grid.push(r)}
  row('old-pay','expense');row('old-split','split_bill',{14:100,15:300,16:'pending',18:'bank'})
  const pay=(extra)=>({transaction_type:'expense',transaction_date:'2027-04-20',amount:400,account_id:'bank',category_id:'credit_card',...extra})
  assert.equal(b.edit('old-pay',pay({amount:390})).amount,390)
  b.edit('old-split',pay({transaction_type:'split_bill',my_share:120}))
  b.ok('recordReimbursement',{transaction_id:'old-split',reimbursement:{reimbursement_amount:280}})
  assert.equal(b.tx('old-split').reimbursement_account_id,'bank')
  b.refuse(pay(),/with a transfer/);b.refuse(pay({transaction_date:'2026-01-05'}),/with a transfer/);b.refuse(pay({transaction_type:'split_bill',my_share:5}),/with a transfer/)
  b.refuse(buy('2027-05-12',5,{category_id:'credit_card'}),/what the purchase was for/)
  const food=b.add(buy('2027-05-12',5,{account_id:'bank'})).transaction_id
  b.no('updateTransaction',{transaction_id:food,transaction:pay()},/with a transfer/)
  b.no('updateTransaction',{transaction_id:'old-pay',transaction:pay({account_id:'cc_one',transaction_date:'2027-05-12'})},/what the purchase was for/)
  b.add({...pay(),category_id:'cash_unaccounted'})
  b.ok('deleteTransaction',{transaction_id:'old-pay'});b.ok('deleteTransaction',{transaction_id:'old-split'})
})
test('card payments as an expense stay possible until the category is closed',()=>{
  const tables=demoSheet();tables.Config_Categories.find(r=>r[0]==='credit_card')[3]=true
  const b=backend('apps-script.gs',tables)
  assert(b.call('addTransaction',{transaction:{transaction_type:'expense',transaction_date:'2027-04-20',amount:400,account_id:'bank',category_id:'credit_card'}}).ok)
})
test('opening bill rules',()=>{
  const b=start([]),bill=x=>({bill:opening('cc_one',x)})
  b.no('saveCardBill',bill({minimum_due:''}),/left of the minimum/);b.no('saveCardBill',bill({total_amount:-5}),/cannot be negative/)
  b.no('saveCardBill',bill({total_amount:''}),/total is required/);b.no('saveCardBill',bill({total_amount:'abc'}),/total is required/)
  b.no('saveCardBill',bill({due_date:'2027-05-01'}),/before the bill date/);b.no('saveCardBill',bill({bill_date:'2027-02-30'}),/Bill date/)
  b.no('saveCardBill',bill({kind:'bill'}),/not started/);b.no('saveCardBill',{bill:opening('bank')},/valid credit card/)
  const id=b.ok('saveCardBill',bill({total_amount:0,minimum_due:0})).result.bill.bill_id
  b.no('saveCardBill',bill({bill_date:'2027-05-11'}),/already has an opening bill/)
  b.add(buy('2027-05-12',5))
  b.no('saveCardBill',bill({bill_id:id,bill_date:'2027-05-12'}),/count twice/)
  assert.equal(b.ok('saveCardBill',bill({bill_id:id,bill_date:'2027-05-11',total_amount:7})).result.bill.kind,'opening')
  assert.equal(b.rows('Card_Bills').length,1)
})
test('bill dates stay in order and unique per card',()=>{
  const b=start(['cc_one','cc_two']),bill=(bill_date,x)=>({bill:{account_id:'cc_one',bill_date,due_date:'2027-12-28',total_amount:5,...x}})
  b.no('saveCardBill',bill('2027-05-09'),/later than the opening/);b.no('saveCardBill',bill('2027-05-10'),/already has a bill/)
  const june=b.ok('saveCardBill',bill('2027-06-10')).result.bill.bill_id
  b.no('saveCardBill',bill('2027-06-10'),/already has a bill/);b.ok('saveCardBill',bill('2027-06-10',{account_id:'cc_two'}))
  b.ok('saveCardBill',bill('2027-07-10'))
  b.no('saveCardBill',bill('2027-07-11',{bill_id:june}),/between the bills/);b.no('saveCardBill',bill('2027-07-10',{bill_id:june}),/already has a bill/)
  b.no('saveCardBill',bill('2027-06-11',{bill_id:june,account_id:'cc_two'}),/not found/);b.no('saveCardBill',bill('2027-06-11',{bill_id:'nope'}),/not found/)
  b.ok('saveCardBill',bill('2027-06-11',{bill_id:june}));assert.equal(b.rows('Card_Bills').length,5)
})
test('charges on a bill: added once, corrected, and moved with the bill date',()=>{
  const b=start(),music=b.ok('saveCardBase',{item:base()}).item.base_item_id,fee=b.ok('saveCardBase',{item:base({kind:'fee',display_name:'Demo Fee',amount:'',usual_day:'',category_id:'fees'})}).item.base_item_id
  const bill=x=>({bill:{account_id:'cc_one',bill_date:'2027-06-10',due_date:'2027-06-28',total_amount:430,...x}})
  const saved=b.ok('saveCardBill',bill({charges:[{base_item_id:music,amount:100},{base_item_id:fee,amount:30}]})).result,id=saved.bill.bill_id
  const at=()=>b.rows('Workbook').filter(t=>t.transaction_id.startsWith(`tx_${id}_`))
  assert.equal(at().length,2);const m=b.tx(`tx_${id}_${music}`);assert.deepEqual([m.transaction_date,m.reporting_month,m.category_id,m.base_item_id,m.note],['2027-06-10','2027-06','fun',music,'Demo Music'])
  b.ok('saveCardBill',bill({bill_id:id,charges:[{base_item_id:fee,amount:45}]}));assert.equal(at().length,2);assert.equal(b.tx(`tx_${id}_${fee}`).amount,45)
  b.ok('saveCardBill',bill({bill_id:id,bill_date:'2027-07-01',due_date:'2027-07-20'}))
  for(const x of [music,fee]){const t=b.tx(`tx_${id}_${x}`);assert.deepEqual([t.transaction_date,t.reporting_month],['2027-07-01','2027-07'])}
  b.no('saveCardBill',bill({bill_date:'2027-08-01',due_date:'2027-08-20',charges:[{base_item_id:music,amount:1},{base_item_id:music,amount:1}]}),/once per bill/)
  b.no('saveCardBill',bill({bill_date:'2027-08-01',due_date:'2027-08-20',charges:[{base_item_id:music,amount:1},{base_item_id:'nope',amount:1}]}),/does not belong/)
  b.no('saveCardBill',bill({bill_date:'2027-08-01',due_date:'2027-08-20',charges:[{base_item_id:music,amount:0}]}),/greater than zero/)
  assert.equal(b.rows('Card_Bills').length,2,'a refused bill is not saved')
})
test('a charge that got its own date does not move with the bill',()=>{
  const b=start(),music=b.ok('saveCardBase',{item:base()}).item.base_item_id,bill=x=>({bill:{account_id:'cc_one',bill_date:'2027-06-10',due_date:'2027-06-28',total_amount:430,...x}})
  const id=b.ok('saveCardBill',bill({charges:[{base_item_id:music,amount:100}]})).result.bill.bill_id,tx=`tx_${id}_${music}`
  b.edit(tx,buy('2027-06-05',100,{category_id:'fun'}));b.ok('saveCardBill',bill({bill_id:id,bill_date:'2027-06-12'}))
  assert.equal(b.tx(tx).transaction_date,'2027-06-05')
})
test('base charges: checked, corrected and stopped',()=>{
  const b=start(['cc_one','cc_two'])
  for(const [x,message] of [[{account_id:'bank'},/valid credit card/],[{kind:'gift'},/what kind/],[{display_name:' '},/name/],[{amount:0},/greater than zero/],[{amount:-1},/greater than zero/],[{amount:''},/amount/],
    [{usual_day:32},/1 to 31/],[{usual_day:1.5},/1 to 31/],[{start_month:''},/First month/],[{start_month:'2027-13'},/First month/],[{end_month:'2026-12'},/before the first/],[{kind:'instalment'},/needs a last month/],[{category_id:'salary'},/category/],[{category_id:'credit_card'},/category/]])
    b.no('saveCardBase',{item:base(x)},message)
  const id=b.ok('saveCardBase',{item:base({kind:'instalment',end_month:'2027-09'})}).item.base_item_id
  let item=b.ok('getAll').cardBase[0];assert.deepEqual([item.start_month,item.end_month,item.active],['2027-01','2027-09',true])
  b.ok('saveCardBase',{item:base({base_item_id:id,amount:120})});assert.equal(b.ok('getAll').cardBase.length,1);assert.equal(b.ok('getAll').cardBase[0].amount,120)
  b.no('saveCardBase',{item:base({base_item_id:id,account_id:'cc_two'})},/another card/);b.no('saveCardBase',{item:base({base_item_id:'nope'})},/not found/)
  b.ok('deactivateCardBase',{base_item_id:id});assert.equal(b.ok('getAll').cardBase[0].active,false);b.no('deactivateCardBase',{base_item_id:''},/not found/)
})
test('the limit is one settings row',()=>{
  const b=start();b.ok('saveCardLimit',{amount:1000});b.ok('saveCardLimit',{amount:'1,200'})
  assert.deepEqual(b.rows('Settings').filter(r=>r.key==='card_extras_limit').map(r=>r.value),[1200]);assert.equal(b.ok('getAll').settings.card_extras_limit,1200)
  b.no('saveCardLimit',{amount:0},/greater than zero/);b.no('saveCardLimit',{amount:''},/Enter a limit/)
})
console.log(`${count} script tests passed`)
