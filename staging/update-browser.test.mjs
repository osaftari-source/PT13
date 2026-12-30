// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/update-browser.test.mjs [folder for pictures]
// Monthly update, "What you own" and the planned costs on Portfolio, in Chromium against apps-script.gs on a simulated Google Sheet. Invented amounts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {world,homeSheet} from './home-world.mjs'
const M=1e6,shots=process.argv[2];let count=0
const test=async(name,run)=>{try{await run()}catch(e){console.log('FAIL',name);throw e}count++;console.log('ok',name)}
const go=(p,page)=>p.evaluate(page=>{closeModal();navigateToPage(page)},page)
const text=async(p,s='#page')=>(await p.locator(s).first().innerText()).replace(/\s+/g,' ')
const field=name=>`[name="${name}"]`,fill=async(p,o)=>{for(const [k,v] of Object.entries(o))await p.fill(field(k),String(v))}
// Presses Save values and gives the changes that were sent, with the last message.
const save=async(w,p)=>{const from=w.requests.length;await p.evaluate(()=>{said.length=0});await p.click('#updateForm [type=submit]');await p.waitForFunction(()=>said.length&&!S.syncing&&!S.busy);return{sent:w.requests.slice(from).filter(r=>!/^get/.test(r.action)),said:await p.evaluate(()=>said.at(-1))}}
const row=(sheet,month,id)=>sheet.rows('Portfolio_Snapshots').filter(r=>r.reporting_month===month&&r.instrument_id===id).map(r=>Number(r.amount))
const sheet=(change=()=>{})=>{const t=homeSheet();change(t);return t}
const ALL={'cash:ops':9*M,'cash:bank':28*M,'cash:wallet':.3*M,'market_value:luna':53*M,'market_value:orbit':21*M,'market_value:pension':36*M}

await Promise.all([390,1280].map(width=>test(`${width}: all values of a finished month on one page, and the month is saved with the last one`,async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(width)
  assert.match(await text(p,'.alert[data-open=update]'),/May 2027/);await p.click('.alert[data-open=update]');assert.equal(await p.evaluate(()=>S.page),'update')
  assert.equal(await p.inputValue('#updateMonth'),'2027-05');assert.equal(await p.inputValue('#updateDate'),'2027-06-01')
  assert.deepEqual(await p.$$eval('.update-row input',l=>l.map(i=>i.name)),Object.keys(ALL));assert.match(await text(p,'.update-head'),/6 of 6 values still needed/)
  const {'cash:bank':bank,...rest}=ALL
  await fill(p,rest);if(shots)await p.screenshot({path:join(shots,`update-${width}.png`),fullPage:true})
  assert.match(await text(p,'[data-note="cash:ops"]'),/Rp 9,000,000, not saved yet/)
  // One value is still missing: the others are saved, the month is not.
  let r=await save(w,p);assert.equal(r.said,'5 values saved.');assert.deepEqual(r.sent.map(x=>x.action),['saveAccountBalance','saveAccountBalance','saveValuation','saveValuation','saveValuation']);assert.match(await text(p,'.update-head'),/1 of 6 values still needed/)
  assert.deepEqual(row(w.sheet,'2027-05','luna'),[]);assert.equal(await p.inputValue(field('cash:ops')),'9000000')
  r=await save(w,p);assert.equal(r.said,'Nothing new to save.');assert.equal(r.sent.length,0)
  await fill(p,{'cash:bank':bank});r=await save(w,p);assert.equal(r.said,'May 2027 is complete and saved.');assert.deepEqual(r.sent.map(x=>x.action),['saveAccountBalance','saveMonthSnapshot'])
  for(const [k,v] of Object.entries(ALL))assert.deepEqual(row(w.sheet,'2027-05',k.split(':')[1]),[v],k)
  assert.equal(w.sheet.rows('Portfolio_Snapshots').filter(r=>r.reporting_month==='2027-05').length,await p.evaluate(()=>rawRowsAt('2027-05').length));assert.match(await text(p,'.update-head'),/May 2027 is saved/)
  // A correction in a saved month changes the saved month too, and only that line.
  await fill(p,{'market_value:orbit':22*M});r=await save(w,p);assert.deepEqual(r.sent.map(x=>x.action),['saveValuation','saveMonthSnapshot']);assert.deepEqual(row(w.sheet,'2027-05','orbit'),[22*M]);assert.deepEqual(row(w.sheet,'2027-05','luna'),[53*M]);assert.equal(await p.evaluate(()=>snapshotTotal('2027-05')),Object.values(ALL).reduce((a,b)=>a+b)+1*M)
  await go(p,'home');assert.equal(await p.locator('.alert[data-open=update]').count(),0);assert.ok((await text(p)).includes(await p.evaluate(()=>compact(snapshotTotal('2027-05')))));assert.deepEqual(w.problems,[]);await w.close()
})))

await test('the month saved here is the month the single forms and the old button saved',async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(390);await go(p,'update');await fill(p,ALL);await save(w,p)
  const want=await p.evaluate(()=>estimateHoldingRows('2027-05').map(r=>[r.instrument_id,Math.round(r.amount)]).sort()),got=await p.evaluate(()=>rawRowsAt('2027-05').map(r=>[r.instrument_id,Math.round(r.amount)]).sort());assert.deepEqual(got,want)
  const b=w.sheet.rows('AccountBalances').filter(r=>r.reporting_month==='2027-05');assert.equal(b.length,3);assert.ok(b.every(r=>new Date(r.balance_observed_date).getTime()===Date.UTC(2027,5,1)));const v=w.sheet.rows('Asset_Valuations').filter(r=>r.reporting_month==='2027-05');assert.deepEqual(v.map(r=>[r.instrument_id,r.value_type,r.status]),[['luna','market_value','provisional'],['orbit','market_value','provisional'],['pension','market_value','provisional']]);await w.close()
})

await test('wrong amounts are not sent; a bank account below zero is allowed; a zero counts',async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(390);await go(p,'update');await fill(p,{'cash:ops':1*M,'market_value:luna':-5});let r=await save(w,p);assert.equal(r.said,'Check the amount of Demo Luna Fund.');assert.equal(r.sent.length,0);assert.equal(await p.inputValue(field('cash:ops')),'1000000')
  await fill(p,{'cash:ops':-2000,'cash:wallet':0,'market_value:luna':''});await p.fill('#updateDate','');r=await save(w,p);assert.equal(r.said,'Enter the date you checked the values.');await p.fill('#updateDate','2027-06-01');r=await save(w,p);assert.equal(r.said,'2 values saved.');assert.deepEqual(r.sent.map(x=>Number(x.balance.actual_balance)),[-2000,0]);
  const {'cash:ops':ops,'cash:wallet':wallet,...rest}=ALL;await fill(p,rest);r=await save(w,p);assert.equal(r.said,'4 values saved.');assert.match(await text(p,'.update-head'),/cannot be saved while a cash account is below zero/);await fill(p,{'cash:ops':ops});assert.equal((await save(w,p)).said,'May 2027 is complete and saved.');await w.close()
})

await test('text that is not an amount stops the save, also typed with the keyboard; dots and commas are read as thousands',async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(390);await go(p,'update');const type=async(name,t)=>{await p.fill(field(name),'');await p.locator(field(name)).pressSequentially(t)}
  for(const bad of ['1e','--5','5-3','53.00.000','abc','1.500,000.5']){await fill(p,{'cash:ops':1*M});await type('market_value:luna',bad);assert.equal(await text(p,'[data-note="market_value:luna"]'),'This is not an amount.');const r=await save(w,p);assert.equal(r.said,'Check the amount of Demo Luna Fund.',bad);assert.equal(r.sent.length,0);assert.equal(await p.inputValue(field('market_value:luna')),bad)}
  // Also when every value is in, so that Save alone would close the month.
  await w.close();const v=await world(),d=await v.open(390),retype=async(name,t)=>{await d.fill(field(name),'');await d.locator(field(name)).pressSequentially(t)};await go(d,'update');await d.selectOption('#updateMonth','2027-05');await fill(d,ALL);await save(v,d);await d.clock.setFixedTime(new Date('2027-06-01T12:00:00'));await d.evaluate(()=>unlock());await go(d,'update')
  await retype('market_value:orbit','1e');let r=await save(v,d);assert.equal(r.said,'Check the amount of Demo Orbit.');assert.equal(r.sent.length,0)
  await retype('market_value:luna','53.500.000');assert.match(await text(d,'[data-note="market_value:luna"]'),/Rp 53,500,000, not saved yet/);await retype('market_value:orbit','21,000,000');await retype('cash:wallet','Rp 300.500,75');r=await save(v,d);assert.deepEqual(r.sent.map(x=>[x.action,Number(x.balance?.actual_balance??x.valuation?.amount??0)]),[['saveAccountBalance',300500.75],['saveValuation',53.5*M],['saveMonthSnapshot',0]])
  await v.close()
})

await test('typed values stay with their month, and the alert opens the month it names',async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(390);await go(p,'update');await fill(p,{'cash:ops':9*M});await p.selectOption('#updateMonth','2027-04');assert.notEqual(await p.inputValue(field('cash:ops')),'9000000');await p.selectOption('#updateMonth','2027-05');assert.equal(await p.inputValue(field('cash:ops')),'9000000')
  await p.selectOption('#updateMonth','2027-04');await go(p,'home');await p.click('.alert[data-open=update]');assert.equal(await p.inputValue('#updateMonth'),'2027-05');await w.close()
})

await test('the running month: any value on any day, and the month is not saved',async()=>{
  const w=await world(),p=await w.open(390);assert.equal(await p.locator('.alert[data-open=update]').count(),0);await go(p,'update');assert.equal(await p.inputValue('#updateMonth'),'2027-04');await p.selectOption('#updateMonth','2027-05');assert.match(await text(p,'.update-head'),/May 2027 is not over/)
  await fill(p,ALL);const r=await save(w,p);assert.equal(r.said,'6 values saved.');assert.ok(r.sent.every(x=>x.action!=='saveMonthSnapshot'));assert.equal(await p.evaluate(()=>S.updateMonth),'2027-05');assert.equal(await p.evaluate(()=>snapshotStatus('2027-05')||''),'');await w.close()
})

await test('a failure on the way: what was saved stays, the rest can be sent again',async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(390);await go(p,'update');await fill(p,ALL)
  await p.evaluate(()=>{const real=post;let n=0;window.realPost=real;post=(action,x)=>action==='saveValuation'&&++n===2?Promise.reject(new Error('No connection.')):real(action,x)})
  const r=await save(w,p);assert.equal(r.said,'4 of 6 saved. No connection.');assert.equal(w.sheet.rows('Portfolio_Snapshots').filter(x=>x.reporting_month==='2027-05').length,0);assert.equal(await p.inputValue(field('market_value:orbit')),'21000000')
  await p.evaluate(()=>{post=realPost});const again=await save(w,p);assert.equal(again.said,'May 2027 is complete and saved.');assert.deepEqual(again.sent.map(x=>x.action),['saveValuation','saveValuation','saveMonthSnapshot']);for(const [k,v] of Object.entries(ALL))assert.deepEqual(row(w.sheet,'2027-05',k.split(':')[1]),[v],k);await w.close()
})

await test('a correction of a saved month that fails on the way reaches the saved month when it is sent again',async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(390);await go(p,'update');await fill(p,ALL);await save(w,p)
  const fail=action=>p.evaluate(action=>{window.realPost=window.realPost||post;let n=0;post=(a,x)=>a===action&&++n===1?Promise.reject(new Error('No connection.')):realPost(a,x)},action)
  await fail('saveMonthSnapshot');await fill(p,{'market_value:orbit':22*M});assert.equal((await save(w,p)).said,'1 of 1 saved. No connection.');assert.deepEqual(row(w.sheet,'2027-05','orbit'),[21*M])
  assert.deepEqual((await save(w,p)).sent.map(x=>x.action),['saveValuation','saveMonthSnapshot']);assert.deepEqual(row(w.sheet,'2027-05','orbit'),[22*M]);assert.equal((await save(w,p)).said,'Nothing new to save.')
  await fail('saveValuation');await fill(p,{'cash:ops':8*M,'market_value:orbit':23*M});assert.equal((await save(w,p)).said,'1 of 2 saved. No connection.');await save(w,p);assert.deepEqual([row(w.sheet,'2027-05','ops'),row(w.sheet,'2027-05','orbit')],[[8*M],[23*M]]);await w.close()
})

await test('a finished month with every value already saved closes with Save alone',async()=>{
  // Typed while the month was running.
  let w=await world(),p=await w.open(390);await go(p,'update');await p.selectOption('#updateMonth','2027-05');await fill(p,ALL);await save(w,p);await p.clock.setFixedTime(new Date('2027-06-01T12:00:00'));await p.evaluate(()=>unlock());await go(p,'home');await p.click('.alert[data-open=update]')
  assert.match(await text(p,'.update-head'),/Every value is in. Save to finish May 2027/);let r=await save(w,p);assert.deepEqual(r.sent.map(x=>x.action),['saveMonthSnapshot']);assert.equal(r.said,'May 2027 is complete and saved.');for(const [k,v] of Object.entries(ALL))assert.deepEqual(row(w.sheet,'2027-05',k.split(':')[1]),[v],k);await w.close()
  // The last value was saved, saving the month failed, and the app was opened again.
  w=await world({day:'2027-06-01'});p=await w.open(390);await go(p,'update');await fill(p,ALL);await p.evaluate(()=>{const real=post;post=(a,x)=>a==='saveMonthSnapshot'?Promise.reject(new Error('No connection.')):real(a,x)});r=await save(w,p);assert.equal(r.said,'6 of 6 saved. No connection.')
  p=await w.open(390);await p.click('.alert[data-open=update]');r=await save(w,p);assert.deepEqual(r.sent.map(x=>x.action),['saveMonthSnapshot']);assert.equal(await p.evaluate(()=>!!snapshotStatus('2027-05')),true)
  // The same for a correction: the value typed again reaches the saved month.
  await p.evaluate(()=>{const real=post;post=(a,x)=>a==='saveMonthSnapshot'?Promise.reject(new Error('No connection.')):real(a,x)});await fill(p,{'market_value:orbit':22*M});await save(w,p);p=await w.open(390);await go(p,'update');await fill(p,{'market_value:orbit':''});await fill(p,{'market_value:orbit':22*M});await save(w,p);assert.deepEqual(row(w.sheet,'2027-05','orbit'),[22*M]);assert.equal((await save(w,p)).said,'Nothing new to save.');await w.close()
})

await test('hidden values: no amounts, and nothing can be typed',async()=>{
  const w=await world({day:'2027-06-01'}),p=await w.open(390);await go(p,'update');await fill(p,{'cash:ops':9*M});await p.evaluate(()=>{S.masked=true;renderApp()});assert.doesNotMatch(await text(p),/\d[.,]\d{3}|Rp [\d−-]/);assert.ok(await p.$$eval('.update-row input',l=>l.every(i=>i.disabled&&!i.value)));assert.ok(await p.isDisabled('#updateForm [type=submit]'))
  await go(p,'portfolio');assert.doesNotMatch(await text(p),/Rp [\d−-]/);await w.close()
})

await test('gold on a loan is entered as its buyback value',async()=>{
  const w=await world({day:'2027-06-01',tables:sheet(t=>{t.Config_Instruments.push(['gold','Demo Gold',true,'BSI','market','manual_gold_gross_with_financing',true,true,'gold',true,true])})}),p=await w.open(390);await go(p,'update');assert.match(await text(p),/Demo Gold, buyback value/)
  await fill(p,{'gross_buyback_value:gold':12*M});const r=await save(w,p);assert.deepEqual(r.sent.map(x=>[x.action,x.valuation.value_type]),[['saveValuation','gross_buyback_value']]);await w.close()
})

const total=p=>p.evaluate(()=>{const own=dashboardInstitutionSummaryData(currentAnalysisMonth()).total;return['2027-04','2027-05','2027-06','2027-08'].map(m=>{S.month=m;const h=holdingsData(m);return[m,h.past,Math.round(h.total[0]-own),Math.round(h.total[1]-rowsTotal(portfolioRowsForSelectedMonth(m))),Math.round(h.list.reduce((s,g)=>s+g.amounts[1],0)-h.total[1]),Math.round(h.list.filter(g=>g.items.length).reduce((s,g)=>s+g.items.reduce((x,i)=>x+i.amounts[1],0)-g.amounts[1],0))]})})
await test('What you own: now is What I own, the end is Month value, and the lines add up',async()=>{
  const w=await world()
  for(const width of [390,1280]){const p=await w.open(width);for(const [m,past,now,end,lines,items] of await total(p)){assert.equal(past,m==='2027-04',m);if(!past)assert.equal(now,0,m);assert.deepEqual([end,lines,items],[0,0,0],m)}
    await p.evaluate(()=>{S.month=currentAnalysisMonth()});await go(p,'portfolio');const own=await text(p,'.holdings-table');for(const part of ['What you own','Now','Expected, end of May 2027','Cash accounts','Demo Luna Fund','Demo Orbit','Demo Pension','Total'])assert.ok(own.includes(part)||own.toUpperCase().includes(part.toUpperCase()),part);assert.doesNotMatch(await text(p),/sinking/i);if(shots)await p.screenshot({path:join(shots,`portfolio-${width}.png`),fullPage:true})
    await p.click('#monthValues');assert.deepEqual(await p.evaluate(()=>[S.page,$('updateMonth').value]),['update','2027-05'])}
  assert.deepEqual(w.problems,[]);await w.close()
})

await test('a recorded top-up counts in the investment until its next value, and the total does not change',async()=>{
  const read=async w=>{const p=await w.open(390);return p.evaluate(()=>{const rows=Object.fromEntries(estimateHoldingRows('2027-05').map(r=>[r.instrument_id,Math.round(r.amount)])),typed=S.data.assetValuations;return{rows,typed:(S.data.assetValuations=[...typed,{instrument_id:'luna',reporting_month:'2027-05',value_type:'market_value',amount:50e6,status:'provisional'}],Math.round(estimateHoldingRows('2027-05').find(r=>r.instrument_id==='luna').amount))}})}
  const a=await world(),b=await world({tables:sheet(t=>{t.Workbook=t.Workbook.filter(r=>r[0]!=='t11')})}),[now,without]=[await read(a),await read(b)],sum=x=>Object.values(x.rows).reduce((s,v)=>s+v,0)
  assert.equal(now.rows.luna,52*M);assert.equal(without.rows.luna,51*M);assert.equal(without.rows.bank-now.rows.bank,1*M);assert.equal(sum(now),sum(without));assert.equal(now.typed,50*M);await a.close();await b.close()
})

const costs=t=>{const s=t.Settings;s.push(['emergency_reserve_target',10*M]);t.Config_Accounts.find(r=>r[0]==='bank')[1]='BNI Saving';t.Monthly_Plan.push(['2027-08','sinking','trip',-1.5*M,'draw',true],['2027-09','sinking','fees',-.4*M,'draw',true],['2027-08','sinking','trip',.2*M,'setaside',true])}
await test('You can invest now: planned costs of this month and the next three are held back until they are paid',async()=>{
  const w=await world({tables:sheet(costs)}),p=await w.open(390)
  const now=(month,paid)=>p.evaluate(([month,paid])=>{const t=S.data.transactions,x={transaction_id:'x1',transaction_type:'expense',transaction_date:'2027-08-10',reporting_month:'2027-08',category_id:'trip',account_id:'bank',amount:paid};if(paid)t.push(x);const d=availableToDeployData(month);if(paid)t.pop();return{left:Math.round(d.available),bank:Math.round(d.bni.amount),costs:d.costs.map(c=>[c.month,c.label,c.amount])}},[month,paid])
  assert.deepEqual((await now('2027-04')).costs,[]);assert.deepEqual((await now('2027-05')).costs,[['2027-08','Demo Trip',1.5*M]]);assert.deepEqual((await now('2027-06')).costs.map(c=>c[0]),['2027-08','2027-09'])
  const before=await now('2027-08'),paid=await now('2027-08',1.5*M),part=await now('2027-08',.5*M),more=await now('2027-08',2*M)
  assert.equal(before.left,before.bank-10*M-1.9*M);assert.equal(paid.left,before.left);assert.equal(part.left,before.left);assert.equal(part.costs[0][2],1*M);assert.equal(more.left,before.left-.5*M);assert.equal(more.costs.length,1)
  // Two rows for one category and month are one cost, so a payment counts once.
  await p.evaluate(()=>S.data.monthlyPlan.push({reporting_month:'2027-08',section:'sinking',category_id:'trip',planned_amount:-5e5,plan_classification:'draw',active:true}));assert.deepEqual((await now('2027-08',.5*M)).costs[0],['2027-08','Demo Trip',1.5*M]);await p.evaluate(()=>S.data.monthlyPlan.pop())
  await go(p,'portfolio');const card=await text(p,'.portfolio-deploy');assert.match(card,/Demo Trip/);assert.match(card,/Aug 2027/);
  // "Now" is the running month, also when the rest of the page shows another one, on the phone and wide.
  for(const width of [390,1280]){const d=await w.open(width);await go(d,'portfolio');const now=await text(d,'.portfolio-deploy');assert.ok(now.includes(await d.evaluate(()=>compact(availableToDeployData(currentAnalysisMonth()).available))));for(const by of [1,3,-1]){await d.evaluate(by=>setMonth(by),by);assert.equal(await text(d,'.portfolio-deploy'),now)}}
  assert.doesNotMatch(await p.evaluate(()=>budgetKpiHtml({...budgetFrameworkData('2027-05'),comparison:false})),/sinking|set-aside/i);const plan=await p.evaluate(()=>['2027-07','2027-08'].map(m=>budgetFrameworkData(m).postInvestmentSurplusPlan));assert.equal(plan[0]-plan[1],1.5*M);await w.close()
})
await test('Where the money went on Monthly and the amount a day on Budgets',async()=>{
  const w=await world()
  for(const width of [390,1280]){const p=await w.open(width);await go(p,'monthly');const want=await p.evaluate(()=>['2027-05','2027-04'].map(m=>expenseComposition(m).total));assert.deepEqual(await p.evaluate(()=>['now','last'].map(k=>analysisRows('2027-05').reduce((s,r)=>s+r[k],0))),want);const page=await text(p);assert.match(page,/Where the money went/i);assert.match(page,/Demo Trip/);assert.ok(page.includes(await p.evaluate(()=>compact(expenseComposition('2027-05').total))))
    // 15 May: 17 days are left, today included.
    await go(p,'budgets');assert.ok((await text(p,'.daily-allowance')).startsWith('About '+await p.evaluate(()=>compact(leftToSpend('2027-05').left/17))+' a day'));await p.evaluate(()=>setMonth(-1));assert.equal(await p.locator('.daily-allowance').count(),0);await p.evaluate(()=>{setMonth(1);S.masked=true;renderApp()});assert.doesNotMatch(await text(p),/Rp [\d−-]/)}
  await w.close()
})
console.log(count,'update browser tests passed')
