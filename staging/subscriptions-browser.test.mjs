// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/subscriptions-browser.test.mjs
// The subscriptions line and list under Credit cards, in Chromium. Invented names and amounts.
import assert from 'node:assert/strict'
import {world,homeSheet} from './home-world.mjs'
const tables=homeSheet(),add=(id,card,kind,name,amount,start='2027-01',end='',active=true)=>tables.Card_Base.push([id,card,kind,name,amount,5,start,end,'phone','',active,''])
add('i3','cc_one','yearly','Demo Office',1200000,'2026-11');add('i4','cc_one','yearly','Annual card fee',500000);add('i5','cc_one','instalment','Demo Phone Plan',300000)
add('i6','cc_two','subscription','Demo Ended',70000,'2027-01','2027-04');add('i7','cc_two','subscription','Demo Later',80000,'2027-07');add('i8','cc_two','subscription','Demo Stopped',90000,'2027-01','',false);add('i9','cc_two','fee','Bank fees',15000)
add('i10','cc_two','subscription','<i>Demo</i> Last Month',10000,'2027-01','2027-05')
const w=await world({tables});let count=0;const ok=name=>{count++;console.log('ok',name)}
for(const width of [360,390,1280]){
  const p=await w.open(width),flat=async s=>(await p.locator(s).innerText()).replace(/\s+/g,' ')
  await p.evaluate(()=>navigateToPage('cards'))
  // 65,000 + 45,000 + 10,000. The later, ended and stopped ones, the instalment and the fees are not in it.
  assert.match(await flat('#cardSubscriptions'),/Subscriptions 3 monthly, 1 yearly Rp 120,000 a month/)
  await p.click('#cardSubscriptions');assert.match(await flat('.topbar h1'),/^Subscriptions$/)
  const page=await flat('#page')
  assert.match(page,/all cards Rp 120,000 In a full year .* Rp 2,640,000/)
  assert.deepEqual(await p.locator('[data-card-base]').evaluateAll(x=>x.map(e=>e.dataset.cardBase)),['i7','i1','i2','i10','i3'])
  assert.match(page,/Demo Later BNI Demo Titanium Plus · from Jul 2027/);assert.match(page,/Demo Office BNI Demo Gold · every November Rp 1,200,000/);assert.match(page,/<i>Demo<\/i> Last Month/)
  assert.doesNotMatch(page,/fee|Ended|Stopped|Phone Plan/i)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await p.evaluate(()=>{S.masked=true;renderApp()});assert.doesNotMatch(await flat('#page'),/120,000|2,640,000|65,000/);await p.evaluate(()=>{S.masked=false;renderApp()})
  if(width===390){
    await p.click('[data-card-base=i1]');await p.fill('#card-amount','75000');await p.click('#cardForm [type=submit]');await p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)
    assert.match(await flat('#page'),/all cards Rp 130,000/)
    await p.click('[data-card-base=i1]');await p.fill('#card-amount','65000');await p.click('#cardForm [type=submit]');await p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy);ok('changing one from the list updates the total')
  }
  await p.click('#backBtn');await p.waitForSelector('#cardSubscriptions');assert.equal(await p.locator('.topbar h1').innerText(),'Credit cards')
  await p.evaluate(()=>{S.data.cardBase=S.data.cardBase.filter(i=>!['subscription','yearly'].includes(i.kind));renderApp()});assert.equal(await p.locator('#cardSubscriptions').count(),0)
  ok(`${width}: line, list, totals, hidden values, back, and no line without subscriptions`)
}
assert.deepEqual(w.problems,[]);await w.close();console.log(count,'tests passed')
