// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/subscriptions-browser.test.mjs
// The subscriptions line and list under Credit cards, in Chromium. Invented names and amounts.
import assert from 'node:assert/strict'
import {world,homeSheet} from './home-world.mjs'
const tables=homeSheet(),add=(id,card,kind,name,amount,start='2027-01',end='',active=true)=>tables.Card_Base.push([id,card,kind,name,amount,5,start,end,'phone','',active,''])
add('i3','cc_one','yearly','Demo Office',1200000,'2026-11');add('i4','cc_one','yearly','Annual card fee',500000);add('i5','cc_one','instalment','Demo Phone Plan',300000)
add('i6','cc_two','subscription','Demo Ended',70000,'2027-01','2027-04');add('i7','cc_two','subscription','Demo Later',80000,'2027-07');add('i8','cc_two','subscription','Demo Stopped',90000,'2027-01','',false);add('i9','cc_two','fee','Bank fees',15000)
add('i10','cc_two','subscription','<i>Demo</i> Last Month',10000,'2027-01','2027-05')
// Names decide only for yearly charges: a word that merely contains "fee" is still a subscription.
add('i11','cc_two','yearly','Annual fees',1);add('i12','cc_two','yearly','Iuran tahunan',1);add('i13','cc_two','yearly','Demo Coffee Club',240000);add('i14','cc_old','subscription','Demo Old Card',50000)
tables.Config_Accounts.push(['cc_old','BNI Demo Old','BNI','credit_card',false,false,false,false,70])
const w=await world({tables});let count=0;const ok=name=>{count++;console.log('ok',name)}
for(const width of [360,390,1280]){
  const p=await w.open(width),flat=async s=>(await p.locator(s).innerText()).replace(/\s+/g,' ')
  await p.evaluate(()=>navigateToPage('cards'))
  // 65,000 + 45,000 + 10,000. The later, ended and stopped ones, the instalment and the fees are not in it.
  assert.match(await flat('#cardSubscriptions'),/Subscriptions 3 monthly, 2 yearly Rp 120,000 a month/)
  // An earlier month chosen elsewhere does not change it.
  await p.evaluate(()=>{S.month='2027-04';renderApp()});assert.match(await flat('#cardSubscriptions'),/Rp 120,000/);await p.evaluate(()=>{S.month='2027-05';renderApp()})
  if(width===1280){const [line,sum]=await Promise.all(['#cardSubscriptions','.card-summary'].map(x=>p.locator(x).boundingBox()));assert(line.x>=sum.x+sum.width&&Math.abs(line.y-sum.y)<12,'beside the summary')}
  await p.click('#cardSubscriptions');assert.equal(await p.locator('[data-card-tile],.card-tiles').count(),0);assert.match(await flat('.topbar h1'),/^Subscriptions$/)
  const page=await flat('#page')
  assert.match(page,/all cards Rp 120,000 In a full year .* Rp 2,880,000/)
  assert.deepEqual(await p.locator('[data-card-base]').evaluateAll(x=>x.map(e=>e.dataset.cardBase)),['i7','i1','i2','i10','i3','i13'])
  assert.match(page,/Demo Later BNI Demo Titanium Plus · from Jul 2027/);assert.match(page,/Demo Office BNI Demo Gold · every November Rp 1,200,000/);assert.match(page,/<i>Demo<\/i> Last Month .* until May 2027/);assert.match(page,/Demo Cloud BSI Demo Green · around day 28 · estimated/)
  assert.doesNotMatch(page,/\bfees?\b|iuran|Ended|Stopped|Phone Plan|Old Card/i)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await p.evaluate(()=>{S.masked=true;renderApp()});assert.doesNotMatch(await flat('#page'),/120,000|2,880,000|65,000/);await p.evaluate(()=>{S.masked=false;renderApp()})
  if(width===390){
    await p.click('[data-card-base=i1]');await p.fill('#card-amount','75000');await p.click('#cardForm [type=submit]');await p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)
    assert.match(await flat('#page'),/all cards Rp 130,000/)
    await p.click('[data-card-base=i1]');await p.fill('#card-amount','65000');await p.click('#cardForm [type=submit]');await p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy);ok('changing one from the list updates the total')
    await p.click('[data-card-base=i10]');await p.click('#cardBaseStop');await p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)
    assert.match(await flat('#page'),/all cards Rp 110,000/);assert.equal(await p.locator('[data-card-base=i10]').count(),0);ok('stopping one from the list takes it off')
    await p.evaluate(()=>{S.data.cardBase.find(i=>i.base_item_id==='i10').active=true;renderApp()});w.sheet.sheets.Card_Base.grid.find(x=>x[0]==='i10')[10]=true
  }
  await p.click('#backBtn');await p.waitForSelector('#cardSubscriptions');assert.equal(await p.locator('.topbar h1').innerText(),'Credit cards')
  await p.evaluate(()=>{S.kept=S.data.cardBase;S.data.cardBase=S.kept.filter(i=>i.base_item_id==='i7');renderApp()});assert.match(await flat('#cardSubscriptions'),/Subscriptions Starting later Rp 0 a month/);await p.evaluate(()=>{S.data.cardBase=S.kept})
  await p.evaluate(()=>{S.data.cardBase=S.data.cardBase.filter(i=>!['subscription','yearly'].includes(i.kind));renderApp()});assert.equal(await p.locator('#cardSubscriptions').count(),0)
  ok(`${width}: line, list, totals, hidden values, back, and no line without subscriptions`)
}
assert.deepEqual(w.problems,[]);await w.close();console.log(count,'tests passed')
