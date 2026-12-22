// Run from the PT13 root: node staging/balances.test.mjs
// Exercises the balance functions in app.js with invented amounts. No network or stored data.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const lines=readFileSync(process.argv[2]||'app.js','utf8').split('\n')
const from=lines.findIndex(l=>l.startsWith('function flowForAccount'))
const to=lines.findIndex(l=>l.startsWith('function monthlyLiquidBalances'))
assert(from>0&&to>from,'balance functions not found')
const accounts=Object.fromEntries(['bank','wallet'].map(id=>[id,{account_id:id,include_in_liquid_cash:true}]))
const balances=new Function('S','maps','n','key','bool',
  lines.slice(from,to+1).join('\n')+'\nreturn monthlyLiquidBalances')
const at=(accountBalances,transactions,month)=>balances({data:{accountBalances,transactions}},()=>({accounts}),
  x=>Number(x)||0,x=>String(x??'').trim().toLowerCase(),Boolean)(month)
const check=(account_id,actual_balance,balance_observed_date,reporting_month=balance_observed_date.slice(0,7))=>
  ({account_id,actual_balance,balance_observed_date,reporting_month})
const spend=(account_id,transaction_date,amount,extra)=>({transaction_type:'expense',account_id,transaction_date,
  reporting_month:transaction_date.slice(0,7),amount,...extra})

for(const id of ['bank','wallet']){
  const test=(name,rows,tx,expected)=>{
    for(const [month,amount] of Object.entries(expected))
      assert.equal(at(rows,tx,month)[id].amount,amount,`${id}: ${name}, ${month}`)
    console.log('ok',id,name)
  }
  const nov=check(id,1000,'2026-11-30'),dec=check(id,880,'2026-12-20')
  test('calculates from the last check',[nov],[spend(id,'2026-12-05',100)],{'2026-11':1000,'2026-12':900,'2027-01':900})
  test('counts spending after an early check',[nov,dec],
    [spend(id,'2026-12-05',100),spend(id,'2026-12-25',50),spend(id,'2027-01-03',30)],{'2026-12':830,'2027-01':800})
  test('leaves out spending on the day of the check',[dec],[spend(id,'2026-12-20',50)],{'2026-12':880,'2027-01':880})
  // The usual routine: December is checked on 1 January, so it already includes all of December.
  test('month-end check on the 1st',[check(id,700,'2027-01-01','2026-12')],
    [spend(id,'2026-12-31',50),spend(id,'2027-01-01',20)],{'2026-12':700,'2027-01':680})
  test('check on the last day',[check(id,700,'2026-12-31')],[spend(id,'2026-12-30',50),spend(id,'2027-01-02',20)],{'2026-12':700,'2027-01':680})
  test('check without a date covers its month',[{...dec,balance_observed_date:''}],[spend(id,'2026-12-25',50)],{'2026-12':880,'2027-01':880})
  test('a checked balance of zero counts',[nov,check(id,0,'2026-12-20')],[spend(id,'2026-12-05',100)],{'2026-12':0,'2027-01':0})
  test('blank balance is ignored',[nov,check(id,'','2026-12-20')],[spend(id,'2026-12-05',100)],{'2026-12':900})
  const split=(paid,back)=>spend(id,paid,90,{transaction_type:'split_bill',reimbursable_amount:40,
    reimbursement_status:'reimbursed',reimbursement_date:back,reimbursement_amount:40})
  test('repayment after an early check',[dec],[split('2026-12-10','2026-12-28')],{'2026-12':920,'2027-01':920})
  test('repayment before an early check',[dec],[split('2026-12-10','2026-12-15')],{'2026-12':880,'2027-01':880})
  test('repayment in a later month',[dec],[split('2026-12-22','2027-01-05')],{'2026-12':790,'2027-01':830})
}
const move={transaction_type:'transfer',from_account_id:'bank',to_account_id:'wallet',transaction_date:'2026-12-25',reporting_month:'2026-12',amount:200}
const both=at([check('bank',880,'2026-12-20'),check('wallet',100,'2026-12-20')],[move],'2027-01')
assert.deepEqual([both.bank.amount,both.wallet.amount],[680,300],'transfer after an early check')
console.log('ok transfer after an early check')
