// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/split-browser.test.mjs
// Free to spend and still to be charged, on a phone and on a wide screen. Invented amounts.
import assert from 'node:assert/strict'
import {world,homeSheet} from './home-world.mjs'
const sheet=homeSheet(),M=1e6,C=sheet.Config_Categories;C[0].push('behaviour');C.slice(1).forEach(r=>r.push(['phone','house'].includes(r[0])?'fixed':''))
C.push(['subs','Demo Subscriptions and instalments',true,true,'expense','home_base',true,true,true,false,30,'fixed']);sheet.Monthly_Plan.push(['2027-05','expenses','subs',1.4*M,'regular',true])
const w=await world({tables:sheet});let count=0
const test=async(name,run)=>{await run();count++;console.log('ok',name)},shot=(p,name)=>process.env.SHOTS&&p.screenshot({path:`${process.env.SHOTS}/${name}.png`,fullPage:true})
const amounts=p=>p.evaluate(()=>{const s=budgetSplit(leftToSpend('2027-05'));return[s.free,s.toCome]}),shown=p=>p.evaluate(()=>({text:q('#page').innerText.replace(/\s+/g,' '),free:compact(budgetSplit(leftToSpend('2027-05')).free),come:compact(budgetSplit(leftToSpend('2027-05')).toCome)}))
const add=async(p,category,amount)=>{await p.evaluate(()=>openTransactionForm('expense'));await p.fill('[name=amount]',String(amount));await p.selectOption('[name=category_id]',category);await p.click('.modal .btn-primary');await p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)}
for(const [width,scheme] of [[360,'light'],[390,'dark'],[1280,'light']]){
  const p=await w.open(width,{scheme,scale:process.env.SHOTS?2:1})
  await test(`${width} ${scheme}: Home shows both amounts in one card, without overflow`,async()=>{
    const s=await shown(p);assert(s.text.includes('Free to spend')&&!s.text.includes('Left to spend'));const card=(await p.locator('.budget-card[data-open=budgets]').innerText()).replace(/\s+/g,' ');assert(card.includes(s.free)&&card.includes('Still to be charged')&&card.includes(s.come),card)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&qa('.budget-card *').every(e=>e.getBoundingClientRect().right<=e.closest('.budget-card').getBoundingClientRect().right)));await shot(p,`home-${width}`)})
  await test(`${width} ${scheme}: Budgets shows the same two amounts, and bills say what is to come`,async()=>{
    await p.click('.budget-card[data-open=budgets]');await p.waitForFunction(()=>S.page==='budgets');const s=await shown(p);for(const x of ['Free to spend',s.free,'Still to be charged',s.come,'to come'])assert(s.text.includes(x),x);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot(p,`budgets-${width}`)})
  await test(`${width} ${scheme}: a meal lowers the free amount, a subscription the other one`,async()=>{
    const [a,b]=await amounts(p);await add(p,'food',50000);assert.deepEqual(await amounts(p),[a-50000,b]);await add(p,'subs',100000);assert.deepEqual(await amounts(p),[a-50000,b-100000])})
  await test(`${width} ${scheme}: an earlier month keeps the single amount`,async()=>{const text=await p.evaluate(()=>{S.month='2027-04';renderApp();return q('#page').innerText});assert(/left to spend/i.test(text)&&!/free to spend|to come/i.test(text))})
  await test(`${width} ${scheme}: hidden values stay hidden`,async()=>{const text=await p.evaluate(()=>{S.masked=true;S.month='2027-05';navigateToPage('home');const t=q('.budget-card[data-open=budgets]').innerText;S.masked=false;return t});assert(!/\d[.,]\d/.test(text),text)})
}
await test('typing a year does not clear the category',async()=>{const p=await w.open(1280);await p.evaluate(()=>openTransactionForm('expense'));await p.selectOption('[name=category_id]','food');for(const d of ['0002-05-15','0202-05-15','2027-05-15']){await p.fill('.modal [name=transaction_date]',d);await p.locator('.modal [name=transaction_date]').dispatchEvent('change');assert.equal(await p.inputValue('[name=category_id]'),'food')}})
await test('the wide cash table says when a wallet shortfall counts, and only then',async()=>{const p=await w.open(1280),rows=balance=>p.evaluate(b=>{S.data.accountBalances=S.data.accountBalances.filter(r=>!(r.reporting_month==='2027-04'&&r.account_id==='wallet'));S.data.accountBalances.push({reporting_month:'2027-04',account_id:'wallet',actual_balance:b,balance_observed_date:'2027-05-01',source:'banking_app',status:'confirmed'});S.month='2027-04';navigateToPage('cash');S.month='2027-04';renderApp();return qa('.cash-table tbody tr').map(r=>r.innerText.replace(/\s+/g,' '))},balance)
  const short=await rows(100000);assert.deepEqual(short.map(t=>t.includes('Counted as spending')),short.map(t=>t.includes('Demo Wallet')),short.join('|'));assert(!(await rows(900000)).join().includes('Counted as spending'))})
assert.deepEqual(w.problems,[]);await w.close();console.log(count,'tests passed')
