// Run from the PT13 root: node staging/balances.test.mjs
// Exercises the balance functions in app.js with invented amounts. No network or stored data.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const lines=readFileSync(process.argv[2]||'app.js','utf8').split('\n')
const from=lines.findIndex(l=>l.startsWith('function isPostedCashGap'))
const to=lines.findIndex(l=>l.startsWith('function outstandingReceivables'))-1
assert(from>0&&to>from,'balance functions not found')
const accounts=Object.fromEntries(['bank','wallet'].map(id=>[id,{account_id:id,include_in_liquid_cash:true}]))
const number=x=>Number(String(x??'').replace(/,/g,''))||0
const balances=new Function('S','maps','n','key','bool',
  lines.slice(from,to+1).join('\n')+'\nreturn {monthlyLiquidBalances,unaccountedFor}')
const at=(accountBalances,transactions,month)=>balances({data:{accountBalances,transactions}},()=>({accounts}),
  number,x=>String(x??'').trim().toLowerCase(),Boolean).monthlyLiquidBalances(month)
const gaps=(accountBalances,transactions,month)=>balances({data:{accountBalances,transactions}},()=>({accounts}),
  number,x=>String(x??'').trim().toLowerCase(),Boolean).unaccountedFor(month)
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
  for(const text of ['-','n/a',' '])
    test(`balance of "${text}" is ignored`,[nov,check(id,text,'2026-12-20')],[spend(id,'2026-12-05',100)],{'2026-12':900})
  test('balance stored as text',[check(id,'1,000','2026-11-30')],[spend(id,'2026-12-05',100)],{'2026-12':900})
  const split=(paid,back)=>spend(id,paid,90,{transaction_type:'split_bill',reimbursable_amount:40,
    reimbursement_status:'reimbursed',reimbursement_date:back,reimbursement_amount:40})
  test('repayment after an early check',[dec],[split('2026-12-10','2026-12-28')],{'2026-12':920,'2027-01':920})
  test('repayment before an early check',[dec],[split('2026-12-10','2026-12-15')],{'2026-12':880,'2027-01':880})
  test('repayment on the day of the check',[dec],[split('2026-12-10','2026-12-20')],{'2026-12':880,'2027-01':880})
  test('repayment in a later month',[dec],[split('2026-12-22','2027-01-05')],{'2026-12':790,'2027-01':830})
  test('income after an early check',[dec],[spend(id,'2026-12-24',70,{transaction_type:'income'})],{'2026-12':950,'2027-01':950,'2027-02':950})
  const swap=extra=>spend('','2026-12-26',60,{transaction_type:'reallocation',...extra})
  test('money moved into an investment after an early check',[dec],[swap({from_account_id:id,to_instrument_id:'fund'})],{'2026-12':820,'2027-01':820})
  test('investment sold into the account after an early check',[dec],[swap({from_instrument_id:'fund',to_account_id:id})],{'2026-12':940,'2027-01':940})
  // The early check stops mattering once a later month is checked.
  test('later check replaces an early one',[dec,check(id,500,'2027-02-01','2027-01')],
    [spend(id,'2026-12-25',50),spend(id,'2027-01-10',40),spend(id,'2027-02-03',10)],{'2026-12':830,'2027-01':500,'2027-02':490,'2027-03':490})
}
// Unaccounted = checked balance minus the balance calculated from the previous check.
for(const id of ['bank','wallet']){
  const gap=(name,rows,tx,month,expected)=>{assert.equal(gaps(rows,tx,month)[id],expected,`${id}: ${name}`);console.log('ok',id,name)}
  const nov=check(id,1000,'2026-12-01','2026-11'),dec=amount=>check(id,amount,'2027-01-01','2026-12')
  const tx=[spend(id,'2026-12-05',100),spend(id,'2027-01-01',20)]
  gap('money missing',[nov,dec(700)],tx,'2026-12',-200)
  gap('money left over',[nov,dec(950)],tx,'2026-12',50)
  gap('no difference',[nov,dec(900)],tx,'2026-12',0)
  gap('month not checked',[nov],tx,'2026-12',undefined)
  gap('first check ever',[dec(700)],tx,'2026-12',undefined)
  gap('early check, spending after it',[nov,check(id,850,'2026-12-20')],[spend(id,'2026-12-05',100),spend(id,'2026-12-25',30)],'2026-12',-50)
  gap('next month starts from the checked balance',[nov,dec(700),check(id,680,'2027-02-01','2027-01')],tx,'2027-01',0)
  gap('checked again: measured from the earlier month',[nov,dec(800),dec(950)],tx,'2026-12',50)
  gap('checked again: the last one is the base',[nov,dec(800),dec(950),check(id,930,'2027-02-01','2027-01')],tx,'2027-01',0)
  gap('unchecked months in between',[nov,check(id,820,'2027-03-01','2027-02')],[...tx,spend(id,'2027-02-10',10)],'2027-02',-50)
  // A shortfall an earlier version posted on the 1st must not lower the new month as well.
  const posted=spend(id,'2027-01-01',200,{category_id:'cash_unaccounted',note:'Wallet reconciliation December 2026'})
  gap('shortfall posted earlier, month checked',[nov,dec(700)],[...tx,posted],'2026-12',-200)
  assert.equal(at([nov,dec(700)],[...tx,posted],'2027-01')[id].amount,680)
}
const move={transaction_type:'transfer',from_account_id:'bank',to_account_id:'wallet',transaction_date:'2026-12-25',reporting_month:'2026-12',amount:200}
for(const month of ['2026-12','2027-01']){
  const both=at([check('bank',880,'2026-12-20'),check('wallet',100,'2026-12-20')],[move],month)
  assert.deepEqual([both.bank.amount,both.wallet.amount],[680,300],`transfer after an early check, ${month}`)
}
console.log('ok transfer after an early check')

// The monthly report must end on the same balance, with no variance from spending after an early check.
const reportAt=lines.findIndex(l=>l.startsWith('function reportCashRows'))
const reportEnd=lines.findIndex((l,i)=>i>reportAt&&l==='}')
const S={data:{accountBalances:[check('bank',1000,'2026-11-30'),check('bank',880,'2026-12-20')],
  transactions:[spend('bank','2026-12-05',100),spend('bank','2026-12-25',50)]}}
const reportFor=(S,previous)=>new Function('S','maps','n','key','bool','beforeMonth','transactions','isValuationIncomeCategory','personalExpense','isCommittedInvestmentExpense','monthHasEnded',
  [...lines.slice(from,to+1),...lines.slice(reportAt,reportEnd+1)].join('\n')+'\nreturn reportCashRows')(
  S,()=>({accounts:{bank:accounts.bank}}),number,x=>String(x??'').trim().toLowerCase(),Boolean,()=>previous,
  month=>S.data.transactions.filter(t=>t.reporting_month===month),()=>false,t=>t.transaction_type==='expense'?t.amount:0,()=>false,()=>false)
const report=reportFor(S,'2026-11')
const [row]=report('2026-12')
assert.deepEqual([row.opening,row.calculated,row.ending,row.variance],[1000,850,830,-20],'report after an early check')
console.log('ok report after an early check')

// The report's state for one account and month, for bank and cash, with the month over.
const reportRow=(id,rows,tx,month,previous)=>new Function('S','maps','n','key','bool','beforeMonth','transactions','isValuationIncomeCategory','personalExpense','isCommittedInvestmentExpense','monthHasEnded',
  [...lines.slice(from,to+1),...lines.slice(reportAt,reportEnd+1)].join('\n')+'\nreturn reportCashRows')(
  {data:{accountBalances:rows,transactions:tx}},()=>({accounts:{[id]:accounts[id]}}),number,x=>String(x??'').trim().toLowerCase(),Boolean,()=>previous,
  m=>tx.filter(t=>t.reporting_month===m),()=>false,t=>t.transaction_type==='expense'?t.amount:0,()=>false,()=>true)(month)[0]
for(const id of ['bank','wallet']){
  const nov=check(id,1000,'2026-11-30'),tx=[spend(id,'2026-12-05',100),spend(id,'2026-12-25',50)]
  for(const text of ['-','n/a',' ','']){
    const r=reportRow(id,[nov,check(id,text,'2026-12-20')],tx,'2026-12','2026-11')
    assert.deepEqual([r.ending,r.variance,r.status],[850,0,'Pending Confirmation'],`${id}: report ignores "${text}"`)
  }
  console.log('ok',id,'report ignores a balance that is not a number')
  assert.equal(reportRow(id,[nov,check(id,0,'2026-12-31')],tx,'2026-12','2026-11').ending,0)
  console.log('ok',id,'report accepts a checked balance of zero')
  assert.equal(reportRow(id,[nov,check(id,880,'2026-12-20')],tx,'2027-01','2026-12').opening,830)
  console.log('ok',id,'next month opens after an early check')
}

// Shortfalls posted by earlier versions stay out of the report's cash table, as they do everywhere else.
const posted=date=>spend('bank',date,200,{category_id:'cash_unaccounted',note:'Wallet reconciliation December 2026'})
const nov=check('bank',1000,'2026-12-01','2026-11'),dec=check('bank',700,'2027-01-01','2026-12')
const row2=(rows,tx,month,previous)=>{const [r]=reportFor({data:{accountBalances:rows,transactions:tx}},previous)(month);return [r.calculated,r.ending,r.variance,r.status]}
const history=[spend('bank','2026-12-05',100),posted('2027-01-01'),spend('bank','2027-01-03',20)]
assert.deepEqual(row2([nov,dec],history,'2027-01','2026-12'),[680,680,0,'Current Position'])
assert.deepEqual(row2([nov,dec,check('bank',680,'2027-02-01','2027-01')],history,'2027-01','2026-12'),[680,680,0,'Reconciled'])
assert.deepEqual(row2([nov,check('bank',700,'2026-12-20')],[spend('bank','2026-12-05',100),posted('2026-12-20')],'2026-12','2026-11'),[900,700,-200,'Unaccounted'])
assert.equal(row2([dec],[spend('bank','2026-12-05',100)],'2026-12','2026-11')[3],'First check')
console.log('ok report with shortfalls posted earlier')
