// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/home-browser.test.mjs [folder with v13.11.1, for the update test]
// Home, the menu, the detail pages and the card stacks in Chromium, against apps-script.gs on a simulated Google Sheet. Invented amounts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {world,homeSheet,focusShare} from './home-world.mjs'
const old=process.argv[2]
let count=0;const test=async(name,run)=>{try{await run()}catch(e){console.log('FAIL',name);throw e}count++;console.log('ok',name)}
const text=async(p,s)=>(await p.locator(s).first().innerText()).replace(/\s+/g,' ').trim(),at=p=>p.evaluate(()=>[S.page,S.cardView?.id||S.cardView?.type||'','',S.cardStack?.length||0].join('|'))
const go=(p,page)=>p.evaluate(page=>{closeModal();navigateToPage(page)},page),front=(p,kind)=>p.evaluate(kind=>document.querySelector(`[data-stack="${kind}"] .front`).dataset.stackCard,kind)
const w=await world(),p=await w.open(390)

await test('Home shows the same amounts as Investments, Portfolio, Credit cards and the detail pages',async()=>{
  const home=await p.evaluate(()=>({own:q('.home-hero .hero-value').innerText,end:q('.home-forecast').innerText,cash:qa('.stack-total strong').map(e=>e.innerText),left:q('.budget-card b').innerText,invest:q('.home-own').innerText,cards:qa('[data-stack="cards"] b').map(e=>e.firstChild.data),accounts:qa('[data-stack="cash"] b').map(e=>e.innerText)}))
  await go(p,'portfolio');assert.ok(home.end.includes(await p.evaluate(()=>compact(rowsTotal(portfolioRowsForSelectedMonth(S.month))))))
  assert.deepEqual([home.own,home.cash[0]],await p.evaluate(()=>[compact(holdingsData(S.month).total[0]),compact(holdingsData(S.month).list.find(g=>g.name==='Cash accounts').amounts[0])]))
  await go(p,'investments');assert.ok(home.invest.includes(await text(p,'.metric-value')));assert.ok((await p.evaluate(()=>$('page').innerText)).includes(home.own))
  await go(p,'budgets');assert.ok(home.left.includes(await text(p,'.metric-value')))
  await go(p,'cards');const page=await p.evaluate(()=>$('page').innerText);for(const amount of await p.evaluate(()=>[cardSpending(S.month).spent,...cardAccounts().map(id=>cardSpending(S.month,[id]).spent)].map(v=>[compact(v),money(v)])))assert.ok(amount.some(v=>page.includes(v)),amount.join());assert.deepEqual([home.cash[1],...[...home.cards].sort()],await p.evaluate(()=>[compact(cardSpending(S.month).spent),...cardAccounts().map(id=>compact(cardSpending(S.month,[id]).spent)).sort()]))
  assert.ok(home.own.startsWith('Rp ')&&home.accounts.length===3&&home.cards.length===3)
})
await test('every entry under All opens, and Back returns to All at the same height',async()=>{
  await go(p,'all');const entries=await p.evaluate(()=>qa('.list-row').map(e=>e.dataset.open));assert.deepEqual(entries,['transactions','update','budgets','cards','investments','owed','portfolio','monthly','settings'])
  for(const id of entries){
    await p.evaluate(()=>window.scrollTo(0,120));const y=await p.evaluate(()=>scrollY);await p.evaluate(id=>q(`.list-row[data-open="${id}"]`).click(),id)
    assert.equal(await at(p),id==='cards'?'cards|cards||1':id+'|||1');assert.equal(await text(p,'.mobile-page-label'),await p.evaluate(id=>pageTitle(id),id));assert.equal(await p.evaluate(()=>scrollY),0)
    assert.equal(await p.locator('#mobileNav [aria-current]').innerText(),'All');await p.click('#backBtn');await p.waitForFunction(()=>S.page==='all'&&!S.cardStack.length);assert.equal(await p.evaluate(()=>scrollY),y,id)
  }
})
await test('What I own opens Investments, the forecast under it opens Portfolio, both at the current month, and Back returns',async()=>{
  for(const [button,page] of [['.home-own','investments'],['.home-forecast','portfolio']]){await p.evaluate(()=>{S.month='2027-04'});await go(p,'home');await p.click(button);assert.equal(await at(p),page+'|||1');assert.equal(await p.evaluate(()=>S.month),'2027-05');await p.goBack();await p.waitForFunction(()=>S.page==='home');assert.equal(await at(p),'home|||0')}
  await p.focus('.home-own');await p.keyboard.press('Enter');assert.equal(await at(p),'investments|||1');await p.goBack()
  const r=await p.evaluate(()=>{const [a,b]=['.home-own','.home-forecast'].map(s=>q(s).getBoundingClientRect());return[a.height>=44,b.height>=44,a.bottom<=b.top]});assert.deepEqual(r,[true,true,true])
})
await test('What I own and the forecast: visible focus, light and dark, and each announced with its own text',async()=>{
  for(const scheme of ['light','dark']){const d=await w.open(390,{scheme});for(const s of ['.home-own','.home-forecast']){const share=await focusShare(d,s);assert.ok(share>.6,`${s} ${scheme} ${share.toFixed(2)}`)}
    const names=await d.evaluate(()=>[q('.home-own'),q('.home-forecast')].map(b=>[b.getAttribute('aria-label'),b.textContent]));assert.deepEqual(names.map(x=>x[0]),[null,null]);assert.match(names[0][1],/^What I ownRp .* this yearRp .* in investments$/);assert.match(names[1][1],/^End of May 2027, forecast Rp [\d.]+M After paying your cards$/);await d.context().close()}
})
await test('a long total and a loss fit beside the arrow at 360 px',async()=>{
  const d=await w.open(360,{change:"for(const r of S.data.portfolioSnapshots)r.amount=n(r.amount)*(r.reporting_month==='2026-12'?99999:9999)"});const r=await d.evaluate(()=>{const a=q('.home-own .ui-svg').getBoundingClientRect(),range=document.createRange();range.selectNodeContents(q('.home-own .hero-value'));return{text:q('.home-own').innerText,clear:range.getBoundingClientRect().right<=a.left,over:document.documentElement.scrollWidth-innerWidth}});assert.match(r.text,/Down Rp/);assert.deepEqual([r.clear,r.over],[true,0],JSON.stringify(r));await d.context().close()
})
if(old)await test('What I own and Growth on Home are the same as in the version before, also with hidden values',async()=>{
  for(const [width,list] of [[390,['.home-hero .hero-value','.home-growth']],[1280,['.desk-own']]]){const pages=await Promise.all(['.',old].map(async root=>{const f=await world({root}),d=await f.open(width),out=[];for(const masked of [false,true])out.push(await d.evaluate(([masked,list])=>{S.masked=masked;renderApp();return list.map(s=>q(s).innerText)},[masked,list]));await f.close();return out}));assert.deepEqual(pages[0],pages[1]);assert.match(pages[0][0][0],/Rp \d/)}
})
await test('Home and Portfolio: bonds at market price, and a forecast after paying the cards',async()=>{
  for(const width of [390,1280]){
    const d=await w.open(width,{change:"S.data.assetValuations=[...(S.data.assetValuations||[]),{valuation_id:'mk',reporting_month:'2027-05',instrument_id:'luna',value_type:'reconciliation_value',amount:55e6,status:'confirmed'}]"}),c=await d.evaluate(()=>{S.deskMonth=S.month;renderApp();const own=dashboardInstitutionSummaryData(S.month);return{gap:own.unrealised,end:compact(rowsTotal(portfolioRowsForSelectedMonth(S.month))+own.unrealised),cards:compact(forecastCardDebt()),home:$('page').innerText}})
    assert.ok(c.gap>0);assert.ok(c.home.includes(width===390?`forecast ${c.end}`:`${c.end} with bonds at today's market price`),c.end)
    await d.evaluate(()=>navigateToPage('portfolio'));const text=await d.innerText('#page');assert.ok(text.includes(`after paying ${c.cards} owed on your cards at the end of Apr 2027`));assert.match(text,/both totals are Rp [\d.]+M higher/);assert.equal(await d.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
    await d.evaluate(()=>{S.masked=true;renderApp()});assert.doesNotMatch(await d.innerText('#page'),/both totals|after paying/);await d.context().close()
  }
})
await test('Transactions: search and filters are no larger than the list, light and dark; entry forms, Settings and the lock screen keep 16 px',async()=>{
  for(const [width,scheme] of [[360,'light'],[412,'dark'],[800,'light'],[1280,'dark']]){const d=await w.open(width,{scheme});await d.evaluate(()=>navigateToPage('transactions'));
    const r=await d.evaluate(()=>{const size=e=>parseFloat(getComputedStyle(e).fontSize),row=q('.txn-title')||q('#page td');return{row:size(row),fields:qa('#txnSearch,.txn-filters select').map(e=>[size(e),e.getBoundingClientRect().height]),over:document.documentElement.scrollWidth-innerWidth}});assert.equal(r.fields.length,6);assert.ok(r.fields.every(([f,h])=>f===13&&f<=r.row&&h>=44),JSON.stringify(r));assert.equal(r.over,0)
    const gap=()=>d.evaluate(()=>q('.txn-filters').getBoundingClientRect().top-Math.max(...[...q('.txn-feed-summary').children].map(e=>e.getBoundingClientRect().bottom)));assert.ok(await gap()>=8,`${width} gap ${await gap()}`)
    await d.fill('#txnSearch','Internet');await d.click('#txnSearchForm button');assert.match(await d.innerText('#page'),/Showing 1–1 of 1/);assert.ok(await gap()>=8,`${width} gap with Clear filters`);await d.click('#clearTxnFilters');await d.selectOption('#txnType','income');assert.match(await d.innerText('#page'),/Showing 1–1 of 1/)
    await d.evaluate(()=>openTransactionForm('expense'));assert.equal(await d.evaluate(()=>getComputedStyle(q('.modal [name=amount]')).fontSize),'16px')
    const other=await d.evaluate(()=>{const sizes=s=>qa(s).map(e=>parseFloat(getComputedStyle(e).fontSize));navigateToPage('settings');const settings=sizes('#page select');renderLock();return[settings,sizes('#lockHost input')]});assert.ok(other.every(list=>list.length&&list.every(x=>x>=16)),JSON.stringify(other));await d.context().close()}
})
await test('missing cash: counted after the check, moved to a category without changing the total, on the phone and wide',async()=>{
  for(const width of [390,1280]){const v=await world(),d=await v.open(width),spent=()=>d.evaluate(()=>budgetFrameworkData('2027-04').consumption),done=()=>d.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)
    const save=async amount=>{await d.evaluate(()=>{S.month='2027-04';openBalance('wallet')});await d.fill('[name=actual_balance]',String(amount));await d.fill('[name=balance_observed_date]','2027-05-01');await d.click('.modal .btn-primary');await done()}
    const before=await spent();await save(100000);assert.match((await d.evaluate(()=>said)).join(' '),/Unaccounted −Rp.300\.000, counted as spending\./);assert.equal(await spent(),before+300000)
    await d.evaluate(()=>{openCashAccount('wallet');setMonth(-1)});assert.match(await d.innerText('#page'),/Counted as spending\s+−Rp.300[.,]000/)
    await d.evaluate(()=>navigateToPage('transactions'));assert.match(await d.innerText('#page'),/Cash shortfall/);if(width>980)await d.click('[data-pick="balance-check-2027-04"]')
    assert.equal(await d.locator('[data-delete="balance-check-2027-04"]').count(),0);await d.click('[data-edit="balance-check-2027-04"]')
    assert.deepEqual(await d.evaluate(()=>{const f=$('activityForm').elements;return[f.transaction_date.value,f.amount.value,f.account_id.value,f.account_id.options.length]}),['2027-04-30','300000','wallet',1])
    await d.fill('[name=amount]','120000');await d.selectOption('[name=category_id]','fun');await d.fill('[name=note]','Parking');await d.click('.modal .btn-primary');await done()
    assert.deepEqual([await spent(),await d.evaluate(()=>cashShortfall('2027-04'))],[before+300000,180000]);assert.equal(v.requests.at(-2).action,'addTransaction')
    await d.evaluate(()=>{S.masked=true;renderApp()});assert.doesNotMatch(await d.innerText('#page'),/180.000/);await d.evaluate(()=>{S.masked=false})
    await save(400000);assert.deepEqual([await spent(),await d.evaluate(()=>cashShortfall('2027-04'))],[before+120000,0]);assert.deepEqual(v.problems,[]);await v.close()}
})
await test('Set category: no date outside the month checked or after the check, and no more than what is added',async()=>{
  // Checked on the 1st, in the middle of a month, after an early previous check, and with a part already posted.
  for(const [observed,previous,posted,last,most] of [['2027-05-01','2027-04-01',0,'2027-04-30',300000],['2027-04-20','2027-04-01',0,'2027-04-20',300000],['2027-05-01','2027-03-10',0,'2027-04-30',300000],['2027-05-01','2027-04-01',200000,'2027-04-30',100000]]){const v=await world(),d=await v.open(390)
    await d.evaluate(([observed,previous,posted])=>{S.data.accountBalances=S.data.accountBalances.filter(b=>b.account_id!=='wallet').concat([['2027-03',400000,previous],['2027-04',100000,observed]].map(([reporting_month,actual_balance,balance_observed_date])=>({reporting_month,account_id:'wallet',actual_balance,balance_observed_date})));if(posted)S.data.transactions.push({transaction_id:'p',transaction_type:'expense',category_id:'cash_unaccounted',account_id:'wallet',amount:posted,transaction_date:'2027-04-10',reporting_month:'2027-04',note:'Wallet reconciliation Apr 2027'});S.month='2027-04';navigateToPage('transactions')},[observed,previous,posted])
    await d.click('[data-edit="balance-check-2027-04"]');const next=x=>new Date(Date.parse(x)+864e5).toISOString().slice(0,10),from=v.requests.length
    for(const [name,wrong,right] of [['transaction_date','2027-03-31','2027-04-01'],['transaction_date',next(last),last],['amount',String(most+1),String(most)]]){await d.fill(`[name=${name}]`,wrong);await d.click('.modal .btn-primary');await d.waitForTimeout(50);assert.equal(await d.evaluate(()=>$('activityForm').checkValidity()),false,wrong);assert.equal(v.requests.length,from,wrong);await d.fill(`[name=${name}]`,right);assert.equal(await d.evaluate(()=>$('activityForm').checkValidity()),true,right)}
    await v.close()}
})
await test('Home, Credit cards, a card and back again; a tab clears the steps',async()=>{
  await go(p,'home');await p.click('.link-btn[data-open="cards"]');const last=p.locator('#page [data-card-open="cc_two"], #page [data-card-view="cc_two"]').first();await last.click();assert.equal(await at(p),'cards|cc_two||2')
  await p.goBack();assert.equal(await at(p),'cards|cards||1');await p.goBack();assert.equal(await at(p),'home|||0')
  await p.click('[data-stack="cash"] .front');await p.click('#mobileNav [data-page="transactions"]');await p.waitForTimeout(50);assert.equal(await at(p),'transactions|||0');assert.equal(await p.locator('#backBtn').count(),0)
})
await test('stacks: tap behind, buttons, swipe both ways, and the front card opens its page',async()=>{
  await go(p,'home');assert.equal(await front(p,'cash'),'ops');const behind=p.locator('[data-stack="cash"] [data-stack-card="wallet"]');await behind.click({position:{x:60,y:20}});assert.equal(await front(p,'cash'),'wallet');assert.equal(await at(p),'home|||0')
  const swipe=async(kind,dx,dy=0)=>{const b=await p.locator(`[data-stack="${kind}"] .front`).boundingBox();await p.mouse.move(b.x+170,b.y+60);await p.mouse.down();await p.mouse.move(b.x+170+dx/2,b.y+60+dy/2,{steps:4});await p.mouse.move(b.x+170+dx,b.y+60+dy,{steps:4});await p.mouse.up();await p.waitForTimeout(320)}
  await p.locator('[data-stack="cards"]').scrollIntoViewIfNeeded();const order=()=>p.evaluate(()=>S.stacks.cards.join())
  const first=await order();await swipe('cards',-120);const next=await order();assert.notEqual(next,first);await swipe('cards',120);assert.equal(await order(),first)
  await swipe('cards',30);assert.equal(await order(),first);assert.equal(await at(p),'home|||0');assert.equal(await p.evaluate(()=>q('[data-stack="cards"] .front').style.transform),'')
  const nav=p.locator('[data-stack-nav="cards"] button');await nav.nth(1).click();assert.equal(await order(),next);await nav.nth(0).click();assert.equal(await order(),first)
  assert.equal(await p.locator('[data-stack-nav="cards"] i.on').count(),1);assert.match(await p.locator('[data-stack="cards"] .front').getAttribute('aria-label'),/Open details$/)
  const id=await front(p,'cards');await p.click('[data-stack="cards"] .front');assert.equal(await at(p),`home|${id}||1`);await p.goBack();assert.equal(await order(),first);assert.equal(await front(p,'cash'),'wallet')
  await p.focus('[data-stack="cash"] .front');await p.keyboard.press('Enter');assert.equal(await at(p),'cash|wallet||1');await p.goBack()
})
await test('on a touch screen a vertical drag over a stack scrolls the page and opens nothing',async()=>{
  const t=await w.open(390,{touch:true,isMobile:true}),c=await t.context().newCDPSession(t),state=()=>t.evaluate(()=>[scrollY,S.stacks.cash.join()])
  const drag=async(dx,dy)=>{await t.evaluate(()=>window.scrollTo(0,200));await t.waitForTimeout(100);const b=await t.locator('[data-stack="cash"] .front').boundingBox(),touch=(type,i)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:i===undefined?[]:[{x:b.x+200+dx*i/10,y:b.y+60+dy*i/10}]});await touch('touchStart',0);for(let i=1;i<=10;i++){await touch('touchMove',i);await t.waitForTimeout(16)}await touch('touchEnd');await t.waitForTimeout(400)}
  const [,order]=await state();await drag(0,-160);let now=await state();assert.ok(now[0]>280,String(now[0]));assert.equal(now[1],order);assert.equal(await at(t),'home|||0')
  await drag(-120,0);now=await state();assert.equal(now[0],200);assert.notEqual(now[1],order);assert.equal(await at(t),'home|||0');await t.context().close()
})
const saved=async(p,run)=>{const n=w.requests.length;await run();await p.waitForFunction(()=>!q('.modal')&&!S.syncing);return w.requests.slice(n).filter(r=>!/^get/.test(r.action))}
await test('add spending from Home: saved once, and Home shows the new amount',async()=>{
  await go(p,'home');const before=await text(p,'.budget-card b');await p.click('#homeSpend');await p.fill('[name=amount]','100000');await p.selectOption('[name=category_id]','food');await p.selectOption('[name=account_id]','ops')
  const sent=await saved(p,()=>p.click('#activityForm .btn-primary'));assert.equal(sent.length,1);assert.equal(sent[0].amount??sent[0].transaction?.amount,'100000');assert.equal(await at(p),'home|||0');await p.waitForFunction(b=>q('.budget-card b').innerText!==b,before)
})
await test('update last month\'s balance from its account page: that month is sent, the page stays',async()=>{
  await p.evaluate(()=>openCashAccount('ops'));await p.click('#prevMonth');const month=await p.evaluate(()=>S.month);assert.equal(month,'2027-04');await p.click('[data-balance="ops"]');assert.equal(await p.inputValue('[name=reporting_month]'),month);await p.fill('[name=actual_balance]','6100000')
  const sent=await saved(p,()=>p.click('#balanceForm .btn-primary'));assert.equal(sent.length,1);assert.equal(JSON.stringify(sent[0]).includes('"2027-04"'),true);assert.match(await at(p),/\|ops\|/);assert.equal(await p.evaluate(()=>S.month),month)
  await p.goBack();assert.equal(await p.evaluate(()=>q('.home-forecast').innerText.includes('May 2027')),true)
})
await test('edit and delete from Transactions: saved, the page stays',async()=>{
  assert.equal(await p.evaluate(()=>S.month),'2027-04');await go(p,'transactions');assert.match(await text(p,'.month-pill'),/Apr/);await p.click('#nextMonth');await p.fill('#txnSearch','Weekly shop');await p.press('#txnSearch','Enter');await p.click('[data-edit="t2"]');await p.fill('[name=amount]','630000')
  let sent=await saved(p,()=>p.click('#activityForm .btn-primary'));assert.deepEqual(sent.map(r=>r.action),['updateTransaction']);assert.equal(await at(p),'transactions|||0')
  const n=w.requests.length;await p.click('[data-delete="t2"]');await p.waitForFunction(()=>said.some(m=>/deleted/i.test(m)));sent=w.requests.slice(n).filter(r=>!/^get/.test(r.action));assert.deepEqual(sent.map(r=>r.action),['deleteTransaction']);assert.equal(await at(p),'transactions|||0')
})
await test('hidden values: no amounts, no bars and no words about them, on every new page',async()=>{
  await p.evaluate(()=>{S.masked=true});for(const page of ['home','update','budgets','investments','cards','owed','portfolio','monthly']){await go(p,page);const r=await p.evaluate(()=>({text:$('page').innerText+qa('[aria-label]').map(e=>e.getAttribute('aria-label')).join(' '),bars:qa('.budget-bar').length}));assert.equal(r.bars,0);assert.doesNotMatch(r.text,/Rp \d|Almost used|Over by|\bUp\b|\bDown\b|\d%/,page)}
  await p.evaluate(()=>{S.masked=false});await go(p,'home')
})
await test('side menu: every entry opens and is the only one marked',async()=>{
  const d=await w.open(1280),ids=await d.evaluate(()=>qa('#sidebar [data-page]').map(b=>b.dataset.page));assert.equal(ids.length,10)
  for(const id of ids){await d.click(`#sidebar [data-page="${id}"]`);assert.deepEqual(await d.evaluate(()=>qa('#sidebar [aria-current]').map(b=>b.dataset.page)),[id]);assert.ok((await d.evaluate(()=>$('page').innerText.length))>40)}
  await go(d,'home');await d.click('.tile[data-card-open]');assert.deepEqual(await d.evaluate(()=>qa('#sidebar [aria-current]').map(b=>b.dataset.page)),['cards']);await d.context().close()
})
await test('the wide layout from 980 px; resizing keeps the page, the open form and what was typed',async()=>{
  const d=await w.open(1280);assert.equal(await d.locator('.desk-hero').count(),1);const names=()=>d.evaluate(()=>qa('#page .section-title').map(e=>e.firstChild.data)),wide=await names()
  await d.click('#homeSpend');await d.fill('[name=amount]','4321');await d.setViewportSize({width:700,height:850});await d.waitForFunction(()=>!q('.desk-hero'));assert.equal(await d.inputValue('[name=amount]'),'4321');assert.equal(await d.evaluate(()=>document.activeElement.name),'amount')
  assert.deepEqual(await names(),['Left to spend','Cash accounts','Credit cards','Alerts']);await d.setViewportSize({width:1280,height:850});await d.waitForFunction(()=>!!q('.desk-hero'));assert.equal(await d.inputValue('[name=amount]'),'4321');assert.deepEqual(await names(),wide);assert.equal(await at(d),'home|||0')
  await go(d,'investments');await d.setViewportSize({width:700,height:850});assert.equal(await d.locator('#backBtn').isVisible(),true);await d.click('#backBtn');assert.equal(await at(d),'all|||0');await d.context().close()
})
await test('text from the Sheet is shown as text on every new page',async()=>{
  const bad='<img src=x onerror=window.hacked=1>"\'&';const d=await w.open(390,{change:`const bad=${JSON.stringify(bad)};for(const a of S.data.accounts||S.data.config.accounts){a.display_name+=bad;a.institution=a.account_type==='credit_card'?a.institution+bad:a.institution}for(const list of [S.data.instruments||S.data.config.instruments,S.data.categories||S.data.config.categories])for(const x of list){x.display_name+=bad;if(x.institution)x.institution+=bad}`})
  let seen=0;for(const page of ['home','transactions','update','budgets','investments','cards','owed','portfolio','monthly','all']){await go(d,page);const r=await d.evaluate(()=>[document.querySelectorAll('img[src="x"]').length,window.hacked||0,$('page').innerText.includes('<img src=x')]);assert.deepEqual(r.slice(0,2),[0,0],page);seen+=r[2]}
  assert.ok(seen>=5);await d.context().close()
})
await test('no overflow with long names and very large amounts',async()=>{
  const d=await w.open(360,{change:"for(const x of [...(S.data.accounts||S.data.config.accounts),...(S.data.instruments||S.data.config.instruments),...(S.data.categories||S.data.config.categories)])x.display_name='Demo '+'Verylongnamewithoutspaces'.repeat(3);S.data.transactions.forEach(t=>t.amount=n(t.amount)*98765)"})
  for(const page of ['home','transactions','update','budgets','investments','cards','owed','portfolio','monthly']){await go(d,page);assert.equal(await d.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,page)}await d.context().close()
})
await test('reduced transparency and reduced motion; no color-mix and no blur',async()=>{
  const d=await w.open(390),c=await d.context().newCDPSession(d);await c.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'},{name:'prefers-reduced-motion',value:'reduce'}]});await d.waitForTimeout(300)
  const r=await d.evaluate(()=>{const s=(e,k)=>getComputedStyle(q(e))[k];return{media:matchMedia('(prefers-reduced-transparency:reduce)').matches,cards:[s('.stack-card','backdropFilter'),s('.budget-card','backdropFilter')],color:s('.budget-card','backgroundColor'),move:s('.stack-card','transitionDuration'),nav:s('.mobile-nav','backdropFilter')}})
  assert.equal(r.media,true);assert.deepEqual([...r.cards,r.nav],['none','none','none']);assert.doesNotMatch(r.color,/, 0?\.\d+\)|\/ 0?\.\d/);assert.match(r.move,/^0s/);await d.context().close()
  // A browser without either feature: the conditions are turned round, so their fallback applies, and the functions are made invalid.
  const css=readFileSync('look.css','utf8');assert.equal(css.match(/@supports not/g).length,2)
  const e=await w.open(390);await e.route('**/look.css*',x=>x.fulfill({contentType:'text/css',body:css.replace(/color-mix\(/g,'no-mix(').replace(/(-webkit-)?backdrop-filter:/g,'no-filter:')}));await e.reload();await e.evaluate(async()=>{ensurePrivateDataset(await post('getAll'));await syncData(false)});await e.waitForSelector('.stack-card')
  const plain=await e.evaluate(()=>['.stack-card.front','.hero','.budget-card','.mobile-nav'].map(s=>{const c=getComputedStyle(q(s));return[s,c.backgroundColor,c.backgroundImage]}));for(const [s,color,image] of plain)assert.ok(!/^rgba\(.*, 0\)$/.test(color)||image!=='none',`${s} has no background`)
  await e.context().close()
})
await test('one version everywhere, and every file it needs is kept for offline',async()=>{
  const html=readFileSync('index.html','utf8'),worker=readFileSync('service-worker.js','utf8');assert.match(worker,/CACHE = 'portos-os-v13-11-2'/);for(const file of ['styles.css','look.css','desk.css','cards.js','home.js','desk.js','app.js','chart.umd.js']){assert.ok(html.includes(`${file}?v=13.11.2`),file);assert.ok(worker.includes(`./${file}?v=13.11.2`),file)}
  assert.doesNotMatch(html+worker,/https?:\/\//);assert.equal(createHash('sha256').update(readFileSync('chart.umd.js')).digest('hex'),'74401d738dd3e03ee5dfb3b6841210fe2c4ead8a960c4011ca4ba0b78a9fd8f3')
  assert.equal([...(html+worker).matchAll(/\?v=([\d.]+)/g)].filter(m=>m[1]!=='13.11.2').length,0);assert.match(await p.evaluate(()=>APP_VERSION),/13\.11\.2/)
})
assert.deepEqual(w.problems,[]);await w.close()

const edge=async(name,change,run,width=390)=>test(name,async()=>{const tables=homeSheet();change(tables);const e=await world({tables}),d=await e.open(width);await run(d);for(const page of ['home','all','transactions','update','budgets','investments','owed','portfolio','monthly']){await go(d,page);assert.doesNotMatch(await d.evaluate(()=>$('page').innerText),/NaN|undefined|Infinity|null/,page);assert.ok(await d.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page)}assert.deepEqual(e.problems,[]);await e.close()})
const only=t=>{t.length=1}
await edge('no cards started',t=>{only(t.Card_Bills);only(t.Card_Base)},async d=>{assert.match(await d.evaluate(()=>$('page').innerText),/No card started yet/);assert.equal(await d.locator('[data-stack="cards"]').count(),0)})
await edge('no snapshot, no transactions and no plan yet',t=>{only(t.Portfolio_Snapshots);only(t.Workbook);only(t.Monthly_Plan)},async d=>{assert.match(await d.evaluate(()=>$('page').innerText),/Rp 0 of it in investments/);await go(d,'investments');assert.match(await d.evaluate(()=>$('page').innerText),/Waiting for the first month-end snapshot/)})
await edge('one cash account: no buttons, no swipe',t=>{t.Config_Accounts=t.Config_Accounts.filter(r=>!['bank','wallet'].includes(r[0]))},async d=>{assert.equal(await d.locator('[data-stack-nav="cash"]').count(),0);await d.click('[data-stack="cash"] .front');assert.equal(await at(d),'cash|ops||1')})
await edge('six cash accounts and an unknown bank',t=>{for(let i=1;i<4;i++)t.Config_Accounts.push([`more${i}`,`Demo Extra ${i}`,i>2?'':'Demo Bank','cash',true,true,false,true,30+i])},async d=>{assert.equal(await d.locator('[data-stack="cash"] .stack-card').count(),6);assert.equal(await d.locator('[data-stack-card="more1"] .bank-name').innerText(),'Demo Bank');await d.locator('[data-stack-card="more3"]').click({position:{x:60,y:20}});assert.equal(await front(d,'cash'),'more3')})
await test('an older script without the card menu: no card entries anywhere',async()=>{
  const e=await world(),d=await e.open(390,{change:'delete S.data.cardBills;delete S.data.cardBase'})
  assert.equal(await d.evaluate(()=>cardMenuAvailable()),false);assert.equal(await d.locator('[data-stack="cards"]').count(),0);await go(d,'all');assert.equal(await d.locator('[data-open="cards"]').count(),0);assert.deepEqual(e.problems,[]);await e.close()
})
await test('offline after one visit'+(old?', and the update from the version before':''),async()=>{
  const e=await world(),c=await e.browser.newContext({viewport:{width:390,height:850}});if(old)e.serve(old)
  const d=await c.newPage();await d.goto(e.origin+'/index.html');await d.waitForTimeout(2000);await d.waitForFunction(()=>document.readyState==='complete'&&!!navigator.serviceWorker.controller) // The first visit reloads itself once, as before.
  if(old){assert.match(await d.evaluate(()=>APP_VERSION),/13\.11\.1/);e.serve('.')
    // The same steps as in Settings: Check for updates, then Update now. The page then reloads itself.
    await d.evaluate(()=>{checkForAppUpdate()});await d.waitForFunction(()=>S.updateAvailable&&!!portosWaitingWorker);await d.evaluate(()=>applyPortosUpdate()).catch(()=>{})
    await d.waitForFunction(()=>typeof APP_VERSION==='string'&&APP_VERSION.includes('13.11.2'),null,{timeout:10000});await d.waitForTimeout(500)
  }
  assert.deepEqual(await d.evaluate(()=>caches.keys()),['portos-os-v13-11-2']);await c.setOffline(true);await d.reload();assert.match(await d.evaluate(()=>APP_VERSION),/13\.11\.2/);assert.equal(await d.evaluate(()=>window.Chart&&Chart.version),'4.4.1');assert.equal(await d.evaluate(async()=>typeof renderHome+(await fetch('icons/bank-bni.svg')).status),'function200');await e.close()
})
console.log(`${count} browser tests passed`)
