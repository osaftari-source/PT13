// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/desk-browser.test.mjs [menu|forecast|pages|edge]
// The wide pages, the side menu and the forecast chart in Chromium. Invented amounts. Without a part, everything runs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {world,homeSheet} from './home-world.mjs'
const only=process.argv[2],part=async(name,run)=>{if(!only||only===name)await run()}
let count=0;const test=async(name,run)=>{try{await run()}catch(e){console.log('FAIL',name);throw e}count++;console.log('ok',name)}
const go=(p,page)=>p.evaluate(page=>{closeModal();navigateToPage(page)},page),text=p=>p.evaluate(()=>$('page').innerText.replace(/\s+/g,' ')),at=p=>p.evaluate(()=>[S.page,S.cardView?.id||S.cardView?.type||'',S.cardStack?.length||0].join('|'))
const WIDE=['home','transactions','cash','budgets','cards','investments','owed','portfolio','deploy','monthly','analysis'],library=readFileSync('staging/node_modules/chart.js/dist/chart.umd.js','utf8')
const chart=p=>p.addScriptTag({content:library}),M=1e6
const loans=t=>{t.Settings.push(['emergency_reserve_target',45*M]);t.Receivables=[['receivable_id','short_reference','origination_date','original_amount','source_account_id','due_date','status','notes','created_source'],['r1','Demo Neighbour','2027-04-02',2*M,'bank','','open','','demo']];const h=t.Workbook[0];t.Workbook.push(h.map(k=>({transaction_id:'lend',created_timestamp:'2027-04-02T10:00:00Z',transaction_date:'2027-04-02',reporting_month:'2027-04',transaction_type:'receivable_out',receivable_id:'r1',amount:2*M,account_id:'bank'})[k]??''))
  for(let i=1;i<=30;i++)t.Workbook.push(h.map(k=>({transaction_id:'m'+i,created_timestamp:`2027-05-0${1+i%9}T10:00:00Z`,transaction_date:`2027-05-0${1+i%9}`,reporting_month:'2027-05',transaction_type:'expense',category_id:'fees',amount:1000*i,account_id:'ops',note:i%5?'Fee '+i:''})[k]??''))}

await part('menu',async()=>{
  const w=await world(),p=await w.open(1280),groups=()=>p.evaluate(()=>qa('.side-group').map(b=>b.getAttribute('aria-expanded')).join()),click=name=>p.click(`[data-side-group="${name}"]`)
  await test('menu: groups close and open, also with the keyboard, and stay that way after a reload',async()=>{
    assert.equal(await groups(),'true,true,true');await click('Forecasts');assert.equal(await groups(),'true,false,true');assert.equal(await p.locator('#sidebar [data-page="portfolio"]').isVisible(),false)
    await p.focus('[data-side-group="Records"]');await p.keyboard.press('Enter');assert.equal(await groups(),'true,false,false');assert.equal(await p.evaluate(()=>document.activeElement.dataset.sideGroup),'Records');await p.keyboard.press('Space');assert.equal(await groups(),'true,false,true')
    await p.reload();await p.evaluate(async()=>{ensurePrivateDataset(await post('getAll'));await syncData(false)});assert.equal(await groups(),'true,false,true')
  })
  await test('menu: a closed group names the page inside it that is open',async()=>{
    await go(p,'portfolio');assert.match(await p.locator('[data-side-group="Forecasts"]').innerText(),/Total and cash/);await click('Forecasts');assert.doesNotMatch(await p.locator('[data-side-group="Forecasts"]').innerText(),/Total and cash/)
  })
  await test('menu: with every group closed the five entries are evenly spaced, in the same font',async()=>{
    for(const g of ['Ongoing','Forecasts','Records'])await click(g);await go(p,'home');const r=await p.evaluate(()=>qa('.side-list>button').map(b=>{const s=getComputedStyle(b);return[b.getBoundingClientRect().y,s.fontSize+s.fontWeight+s.fontFamily+s.color]}))
    assert.equal(r.length,5);const gaps=r.slice(1).map((x,i)=>x[0]-r[i][0]);assert.ok(gaps.every(g=>Math.abs(g-gaps[0])<.5),gaps.join());assert.equal(new Set(r.slice(1).map(x=>x[1])).size,1)
  })
  await test('menu: a saved value it cannot read opens every group',async()=>{
    for(const saved of ['oops','{"a":1}','[1,null]']){await p.evaluate(v=>{localStorage.setItem(K.menu,v);renderNav()},saved);assert.equal(await groups(),'true,true,true')}
  })
  await test('menu: on a low window the list scrolls and Settings stays in view',async()=>{
    await p.setViewportSize({width:1280,height:420});const r=await p.evaluate(()=>{const s=$('sidebar').getBoundingClientRect(),b=q('#sidebar [data-page="settings"]').getBoundingClientRect(),l=$('sideList');return{inside:b.bottom<=s.bottom&&s.bottom<=innerHeight,scrolls:l.scrollHeight>l.clientHeight}});assert.deepEqual(r,{inside:true,scrolls:true})
    await p.evaluate(()=>{$('sideList').scrollTop=90});await p.waitForTimeout(60);await p.click('#sidebar [data-page="analysis"]');assert.equal(await p.evaluate(()=>$('sideList').scrollTop),90);await p.setViewportSize({width:1280,height:850})
  })
  await test('menu: without the card menu there is no Credit cards entry, and no card part on Home',async()=>{
    const d=await w.open(1280,{change:'delete S.data.cardBills;delete S.data.cardBase'});assert.equal(await d.locator('#sidebar [data-page="cards"]').count(),0);assert.doesNotMatch(await text(d),/Credit cards/);await d.context().close()
  })
  assert.deepEqual(w.problems,[]);await w.close()
})

await part('forecast',async()=>{
  const tables=homeSheet();loans(tables);const w=await world({tables}),p=await w.open(1440);await chart(p);const side=()=>p.evaluate(()=>$('deskSide').innerText.replace(/\s+/g,' ')),slider=()=>p.evaluate(()=>[$('deskChart').getAttribute('aria-valuenow'),$('deskChart').getAttribute('aria-valuetext')])
  await test('forecast on Home: three months ahead at first, then by mouse and by keys, without moving the page',async()=>{
    await go(p,'home');assert.match(await side(),/end of Aug 2027/);assert.equal(await p.locator('#deskChart').getAttribute('role'),'slider');await p.focus('#deskChart');await p.keyboard.press('ArrowLeft');assert.match(await side(),/end of Jul 2027/);assert.match((await slider())[1],/^Jul 2027, Rp /)
    await p.keyboard.press('Home');assert.equal((await slider())[0],'0');await p.keyboard.press('ArrowLeft');assert.equal((await slider())[0],'0');await p.keyboard.press('End');assert.match(await side(),/end of Aug 2027/)
    const b=await p.locator('#deskCanvas').boundingBox();await p.mouse.click(b.x+b.width*.62,b.y+b.height/2);assert.doesNotMatch(await side(),/end of Aug 2027/);assert.equal(await p.evaluate(()=>scrollY),0);assert.equal(await p.evaluate(()=>S.month),'2027-05')
  })
  await test('forecast: the amounts are those of the calculation, for Total and for Cash',async()=>{
    for(const kind of ['total','cash']){await p.click(`[data-forecast="${kind}"]`);await p.focus('#deskChart');await p.keyboard.press('End');const want=await p.evaluate(kind=>{const rows=portfolioRowsForSelectedMonth('2027-08');return compact(kind==='total'?forecastValue('2027-08','current'):rows.filter(r=>['ops','bank','wallet'].includes(r.instrument_id)).reduce((s,r)=>s+n(r.amount),0))},kind);assert.ok((await side()).includes(want),want);assert.match(await side(),kind==='cash'?/To invest/:/Valuation return/)}
    assert.match(await text(p),/cash accounts together/)
  })
  await test('Total and cash: a month chosen in the table or in the chart is the month of the page',async()=>{
    await go(p,'portfolio');await p.click('[data-month="2027-07"]');assert.equal(await p.evaluate(()=>S.month),'2027-07');assert.match(await p.locator('.month-pill').first().innerText(),/Jul/);assert.equal(await p.locator('[data-month="2027-07"]').getAttribute('aria-pressed'),'true')
    await p.focus('#deskChart');await p.keyboard.press('ArrowLeft');assert.equal(await p.evaluate(()=>S.month),'2027-06');assert.equal(await p.evaluate(()=>document.activeElement.id),'deskChart')
    const n=await p.locator('[data-month]').count();await p.click('#deskAllMonths');assert.ok(await p.locator('[data-month]').count()>n);await p.click('[data-month="2027-04"]');assert.match(await side(),/end of Apr 2027/);assert.doesNotMatch(await side(),/During/);await p.click('#nextMonth');assert.equal(await p.evaluate(()=>S.month),'2027-05')
  })
  await test('Total and cash: everything Portfolio had is there, and works',async()=>{
    const wide=await p.evaluate(()=>[qa('.kpi-grid .metric,.mobile-kpi-grid .metric-label').length,qa('.portfolio-holding-group').length,qa('[data-value]').length,!!q('.portfolio-readiness-card'),!!q('.basis-card')]);await p.setViewportSize({width:700,height:850});await p.waitForFunction(()=>!q('.desk-hero'));assert.deepEqual(await p.evaluate(()=>[qa('.kpi-grid .metric,.mobile-kpi-grid .metric-label').length,qa('.portfolio-holding-group').length,qa('[data-value]').length,!!q('.portfolio-readiness-card'),!!q('.basis-card')]),wide)
    await p.setViewportSize({width:1440,height:850});await p.waitForFunction(()=>!!q('.desk-hero'));assert.match(await text(p),/Variance vs plan.*Emergency fund/)
    await p.click('[data-plan-scenario="guaranteed_only"]');assert.equal(await p.evaluate(()=>S.planScenario),'guaranteed_only');assert.equal(await p.locator('.scenario-banner').count(),1);await p.click('.plan-scenario-block [data-plan-scenario="base"]');assert.equal(await p.locator('.scenario-banner').count(),0)
    await p.evaluate(()=>q('[data-portfolio-basis="projected"]').click());assert.equal(await p.locator('[data-portfolio-basis="projected"]').getAttribute('class'),'small-btn primary')
    await p.evaluate(()=>q('[data-value]').click());assert.ok(await p.locator('.modal').isVisible());await p.evaluate(()=>closeModal())
  })
  await test('hidden values: no chart, no amounts and no words that tell them',async()=>{
    await p.evaluate(()=>{S.masked=true});for(const page of WIDE){await go(p,page);const r=await p.evaluate(()=>({text:$('page').innerText+qa('[aria-label],[aria-valuetext]').map(e=>e.getAttribute('aria-label')+e.getAttribute('aria-valuetext')).join(' '),canvas:qa('#page canvas').length,bars:qa('#page .budget-bar,#page .pair').length}));assert.doesNotMatch(r.text,/Rp [\d−-]|Over by|Almost used|\bUp Rp|drop below|are below|stay above|\d+(\.\d+)?%/,page);assert.deepEqual([r.canvas,r.bars],[0,0],page)}
    await p.evaluate(()=>{S.masked=false})
  })
  await test('keyboard focus is visible on the new controls, light and dark',async()=>{
    const where={home:['.side-group','.side-pages .nav-btn','.desk-own','[data-forecast="cash"]','#deskChart','.tile[data-open="cash"]','.tile[data-card-open]','[data-market-value]'],transactions:['[data-pick]'],cash:['[data-edit]','[data-balance]'],cards:['[data-card-tile]'],portfolio:['[data-month]','#deskAllMonths','#deskChart'],deploy:['#deskChart'],owed:['[data-settle]','[data-reimburse]']}
    for(const scheme of ['light','dark']){const d=await w.open(1280,{scheme});await chart(d)
      for(const [page,list] of Object.entries(where)){await go(d,page);for(const s of list){
        const e=d.locator(s).first();await e.scrollIntoViewIfNeeded();await d.evaluate(()=>document.activeElement.blur());const b=await e.boundingBox(),clip={x:Math.max(0,b.x-6),y:Math.max(0,b.y-6),width:b.width+12,height:b.height+12},off=(await d.screenshot({clip})).toString('base64');await d.keyboard.press('Shift');await e.focus()
        assert.equal(await e.evaluate(x=>x===document.activeElement&&x.matches(':focus-visible')),true,s);await d.waitForTimeout(200);const on=(await d.screenshot({clip})).toString('base64')
        // Points that change by at least 3 to 1: the outline has to go round most of the control.
        const share=await d.evaluate(async([a,b])=>{const px=async x=>{const i=new Image();i.src='data:image/png;base64,'+x;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return[g.getImageData(0,0,i.width,i.height).data,i.width,i.height]},l=(d,i)=>[0,1,2].reduce((s,k)=>{const v=d[i+k]/255;return s+[.2126,.7152,.0722][k]*(v<=.03928?v/12.92:((v+.055)/1.055)**2.4)},0);const [p,w,h]=await px(a),[q]=await px(b);let n=0;for(let i=0;i<p.length;i+=4){const x=l(p,i),y=l(q,i);if((Math.max(x,y)+.05)/(Math.min(x,y)+.05)>=3)n++}return n/(2*2*(w+h-24))},[off,on]);assert.ok(share>.6,`${s} ${scheme} ${share.toFixed(2)}`)
      }}await d.context().close()}
  })
  await test('without the chart library the months are still there as text',async()=>{
    const d=await w.open(1280);assert.equal(await d.evaluate(()=>!!window.Chart),false);for(const page of ['home','deploy','portfolio']){await go(d,page);assert.match(await text(d),/could not be loaded/);assert.equal(await d.locator('canvas').count(),0)}assert.equal(await d.locator('[data-month]').count(),4);await d.click('[data-month="2027-06"]');assert.match(await d.evaluate(()=>$('deskSide').innerText),/Jun 2027/);await d.context().close()
  })
  assert.deepEqual(w.problems,[]);await w.close()
})

await part('pages',async()=>{
  const tables=homeSheet();loans(tables);const w=await world({tables}),p=await w.open(1440),phone=await w.open(390);await chart(p)
  const sent=async run=>{const n=w.requests.length;await run();await p.waitForFunction(()=>!q('.modal')&&!S.syncing&&!S.busy);return w.requests.slice(n).filter(r=>!/^get/.test(r.action)).map(r=>r.action)}
  await test('the wide pages show the same totals as the phone pages',async()=>{
    const totals={cash:'.metric-value',budgets:'.metric-value',investments:'.metric-value'}
    for(const [page,s] of Object.entries(totals)){await go(phone,page);await go(p,page);const amount=(await phone.locator(s).first().innerText()).trim();const number=await text(p);assert.ok(number.includes(amount)||number.includes(await p.evaluate(()=>money(cashStackItems(S.month).reduce((s,x)=>s+x.amount,0)))),`${page} ${amount}`)}
    await go(phone,'home');await go(p,'home');const own=await phone.locator('.home-hero .hero-value').innerText();assert.equal(await p.locator('.desk-own .hero-value').innerText(),own);assert.equal(await p.locator('.budget-card[data-open="budgets"] b').first().innerText(),await phone.locator('.budget-card[data-open="budgets"] b').first().innerText())
    const wide=await text(p);for(const v of await phone.evaluate(()=>qa('.stack-card b').map(e=>e.firstChild.data)))assert.ok(wide.includes(v),v)
  })
  await test('What I own on Home opens Dashboard; Full forecast opens Total and cash',async()=>{
    for(const [button,page] of [['.desk-own','dashboard'],['.desk-hero .link-btn','portfolio']]){await go(p,'home');await p.click(button);assert.equal(await at(p),page+'||1');await p.goBack();assert.equal(await at(p),'home||0')}
  })
  await test('table rows add up to their totals',async()=>{
    const r=await p.evaluate(()=>{const b=leftToSpend(S.month),d=dashboardInstitutionSummaryData(S.month),sum=(l,f)=>l.reduce((s,x)=>s+f(x),0);return[[sum(b.budgets,x=>x.left),b.left],[sum(d.groups,g=>n(g.subtotal)),d.total],[sum(cashMovement(S.month),x=>x.balance),sum(cashStackItems(S.month),x=>x.amount)]]});for(const [a,b] of r)assert.ok(Math.abs(a-b)<1,`${a} ${b}`)
    await go(p,'budgets');assert.equal(await p.locator('.budget-table tbody tr:not(.group)').count(),await p.evaluate(()=>leftToSpend(S.month).budgets.length))
  })
  await test('transactions: 25 rows a page, every filter, sort, needs-note, search and clear',async()=>{
    await go(p,'transactions');const rows=()=>p.locator('.transaction-table tbody tr').count(),total=await p.evaluate(()=>transactions(S.month).length);assert.ok(total>25);assert.equal(await rows(),25);await p.click('#txnOlder');assert.equal(await rows(),total-25);await p.click('#txnNewer');assert.equal(await rows(),25)
    await p.selectOption('#txnType','expense');await p.selectOption('#txnCategory','fees');assert.equal(await rows(),25);await p.selectOption('#txnAccount','bank');assert.equal(await rows(),0);await p.click('#clearTxnFilters');assert.equal(await rows(),25);await p.selectOption('#txnCostCentre','shared');assert.equal(await rows(),25);await p.click('#clearTxnFilters')
    await p.click('#txnNeedsNote');const need=await rows();assert.equal(need,await p.evaluate(()=>recentTransactionsFiltered().length));await p.click('#clearTxnFilters');await p.selectOption('#txnSort','input');assert.equal(await p.evaluate(()=>S.sort),'input');await p.selectOption('#txnSort','date');await p.fill('#txnSearch','Weekly shop');await p.press('#txnSearch','Enter');assert.equal(await rows(),1)
  })
  await test('transactions: a row opens in the panel; reimbursement, edit and delete from there',async()=>{
    await p.click('.transaction-table tbody tr td:nth-child(2)');assert.match(await p.locator('#txnPanel').innerText(),/Weekly shop/);await p.click('#txnPanel [data-edit]');await p.fill('[name=amount]','640000');assert.deepEqual(await sent(()=>p.click('#activityForm .btn-primary')),['updateTransaction']);assert.match(await p.locator('#txnPanel').innerText(),/640,000/)
    const n=w.requests.length;await p.click('#txnPanel [data-delete]');await p.waitForFunction(()=>!S.busy&&!S.data.transactions.some(t=>t.transaction_id==='t2'));assert.ok(w.requests.slice(n).some(r=>r.action==='deleteTransaction'));assert.match(await p.locator('#txnPanel').innerText(),/Choose a transaction/)
    await p.click('#clearTxnFilters');await p.fill('#txnSearch','Shared lunch');await p.press('#txnSearch','Enter');await p.click('[data-pick="t9"]');await p.locator('#txnPanel button',{hasText:'Reimbursement'}).click();assert.ok(await p.locator('.modal').isVisible());await p.evaluate(()=>closeModal());await p.fill('#txnSearch','nothing like this');await p.press('#txnSearch','Enter');assert.match(await p.locator('#txnPanel').innerText(),/Choose a transaction/);await p.click('#clearTxnFilters')
  })
  await test('the page number starts again on another page',async()=>{await go(p,'transactions');await p.click('#txnOlder');assert.equal(await p.evaluate(()=>S.txnPage),1);await p.click('#sidebar [data-page="monthly"]');assert.equal(await p.evaluate(()=>S.txnPage),0)})
  await test('cash accounts: update a balance for the shown month, and open a movement',async()=>{
    await go(p,'cash');await p.click('#prevMonth');await p.click('[data-balance="wallet"]');assert.equal(await p.inputValue('[name=reporting_month]'),'2027-04');await p.fill('[name=actual_balance]','390000');assert.deepEqual(await sent(()=>p.click('#balanceForm .btn-primary')),['saveAccountBalance']);await p.click('#nextMonth');await p.locator('tr[data-row]').first().click();assert.ok(await p.locator('#activityForm').isVisible());await p.evaluate(()=>closeModal())
  })
  await test('credit cards: tiles choose a card, one step deep, with every action of the card pages',async()=>{
    await go(p,'home');await go(p,'cards');assert.equal(await p.locator('.card-choice .tile').count(),3);const start=await at(p);await p.click('[data-card-tile="cc_two"]');const one=await at(p);assert.notEqual(one,start);await p.click('[data-card-tile="cc_three"]');assert.equal((await at(p)).split('|')[2],one.split('|')[2]);assert.equal(await p.locator('[data-card-tile="cc_three"]').getAttribute('aria-pressed'),'true');await p.goBack();assert.equal(await at(p),start)
    for(const id of ['cc_one','cc_three']){const labels=async x=>x.evaluate(id=>{navigateToPage('cards');openCardView({type:'card',id});const l=qa('#page button:not([data-card-tile])').map(b=>b.innerText.trim()).filter(Boolean).sort();return l},id);assert.deepEqual(await labels(p),await labels(phone),id)}
  })
  await test('people who owe you: record a repayment and a reimbursement, on both widths',async()=>{
    for(const x of [p,phone]){await go(x,'owed');assert.match(await text(x),/Demo Neighbour/);assert.match(await text(x),/Shared lunch/);await x.click('[data-settle="r1"]');assert.ok(await x.locator('.modal').isVisible());await x.evaluate(()=>closeModal());await x.click('[data-reimburse="t9"]');assert.ok(await x.locator('.modal').isVisible());await x.evaluate(()=>closeModal())}
  })
  await test('monthly figures and analysis: links, report and the closed future',async()=>{
    await go(p,'monthly');await p.click('.desk-links [data-open="analysis"]');assert.equal(await at(p),'analysis||1');await p.goBack();await p.click('[data-mfc-target]');assert.equal(await at(p),'analysis||1');await p.goBack();await p.evaluate(()=>{q('[data-mfc-target]').dataset.mfcTarget='mfc-figures';q('[data-mfc-target]').click()});assert.equal(await at(p),'monthly||0');await p.click('#generateReport');assert.ok(await p.locator('#fullReport').isVisible());await p.evaluate(()=>closeModal());await p.click('#nextMonth');assert.equal(await p.locator('#generateReport').isDisabled(),true);await p.click('#prevMonth')
    const sums=await p.evaluate(()=>{const f=monthlyForecast(S.month);return [compact(f.actualExpense),compact(f.expense-f.actualExpense),compact(f.expense)]}),row=await p.locator('.desk-table tbody tr').nth(1).innerText();for(const v of sums)assert.ok(row.includes(v),v)
  })
  await test('every action of v13.2.0 can be reached on wide screens',async()=>{
    const want={home:['#homeSpend','#homeTransfer','#homeReport','[data-open="portfolio"]','[data-open="budgets"]','[data-open="cash"]','[data-open="cards"]','[data-open="investments"]','[data-card-open]','[data-market-value]'],
      transactions:['#txnSearch','#txnSort','#txnType','#txnAccount','#txnCostCentre','#txnCategory','#txnNeedsNote','#prevMonth'],cash:['[data-balance="ops"]','[data-balance="bank"]','[data-balance="wallet"]','[data-edit]','#prevMonth'],investments:['[data-market-value="luna"]','[data-market-value="orbit"]','[data-open="portfolio"]'],
      portfolio:['[data-plan-scenario]','.portfolio-summary-toolbar button','[data-value]','.portfolio-readiness-card button','#prevMonth'],monthly:['#generateReport','[data-open="cash"]','[data-open="transactions"]','[data-open="analysis"]','[data-mfc-target]'],analysis:['#mfc-expense','#mfc-spending'],settings:['#settingsSync','#editConnection'],dashboard:['.dashboard-institution-row']}
    for(const [page,list] of Object.entries(want)){await go(p,page);for(const s of list)assert.ok(await p.locator(s).count(),`${page} ${s}`)}for(const s of ['#desktopRecord','#maskBtn','#syncBtn','#lockBtn'])assert.ok(await p.locator(s).isVisible(),s)
    // The labels of the settings page and of the phone's Monthly sections are the same on both.
    const buttons=x=>x.evaluate(()=>{navigateToPage('settings');return qa('#page button').map(b=>b.innerText.trim())});assert.deepEqual(await buttons(p),await buttons(phone))
  })
  await test('crossing 980 px on every page keeps the page, the month, the steps and an open form',async()=>{
    for(const page of [...WIDE,'dashboard','settings']){await go(p,page);await p.evaluate(()=>{S.month='2027-04';renderApp()});const before=await at(p);await p.evaluate(()=>openTransactionForm('expense'));await p.fill('[name=amount]','4321');for(const width of [700,1440]){await p.setViewportSize({width,height:850});await p.waitForTimeout(60);assert.equal(await at(p),before,page);assert.equal(await p.inputValue('[name=amount]'),'4321');assert.equal(await p.evaluate(()=>S.month),'2027-04');assert.ok((await text(p)).length>40)}}
    await go(p,'transactions');await p.fill('#txnSearch','half a wo');await p.setViewportSize({width:700,height:850});await p.waitForFunction(()=>!q('.transaction-table'));assert.equal(await p.inputValue('#txnSearch'),'half a wo')
  })
  assert.deepEqual(w.problems,[]);await w.close()
})

await part('edge',async()=>{
  const none=/NaN|undefined|Infinity|\bnull\b/,check=async(d,widths=[980,1100,1280,1440])=>{for(const width of widths){await d.setViewportSize({width,height:850});for(const page of [...WIDE,'dashboard','settings']){await go(d,page);assert.doesNotMatch(await text(d),none,page);assert.equal(await d.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,`${page} ${width}`)}}}
  const edge=(name,change,opts={},run=async()=>{})=>test(name,async()=>{const t=homeSheet();change(t);const w=await world({tables:t}),d=await w.open(1280,opts);await chart(d);await check(d);await run(d);assert.deepEqual(w.problems,[]);await w.close()}),empty=t=>{t.length=1}
  await Promise.all([
    edge('no snapshot, no transactions and no plan yet',t=>{empty(t.Portfolio_Snapshots);empty(t.Workbook);empty(t.Monthly_Plan)}),
    edge('no cards started, one cash account',t=>{empty(t.Card_Bills);empty(t.Card_Base);t.Config_Accounts=t.Config_Accounts.filter(r=>!['bank','wallet'].includes(r[0]))}),
    edge('long names and very large amounts',()=>{},{change:"for(const x of [...S.data.config.accounts,...S.data.config.instruments,...S.data.config.categories])x.display_name='Demo '+'Verylongnamewithoutspaces'.repeat(3);S.data.transactions.forEach(t=>t.amount=n(t.amount)*98765)"}),
    edge('a loan, a reserve and many transactions',loans,{},async d=>{await go(d,'deploy');assert.match(await text(d),/BNI Saving only.*All your cash accounts together/)}),
    edge('no limit for the cards, and money back for a shared bill',t=>{t.Settings=t.Settings.filter(r=>r[0]!=='card_extras_limit');const h=t.Workbook[0],row=t.Workbook.find(r=>r[0]==='t9');for(const [k,v] of [['reimbursement_status','reimbursed'],['reimbursement_amount',.2*M],['reimbursement_date','2027-05-14'],['reimbursement_account_id','ops']])if(h.includes(k))row[h.indexOf(k)]=v},{},async d=>{await go(d,'home');assert.match(await text(d),/Extra purchases No limit set Rp 420.00K/);await go(d,'cash');assert.match(await text(d),/Money that came back for a shared bill/)})
  ])
  await test('text from the Sheet is shown as text on every wide page',async()=>{
    const bad='<img src=x onerror=window.hacked=1>"\'&',t=homeSheet();loans(t);t.Receivables[1][1]+=bad;for(const r of t.Workbook.slice(1)){const i=t.Workbook[0].indexOf('note');if(r[i])r[i]+=bad}
    const w=await world({tables:t}),d=await w.open(1280,{change:`const bad=${JSON.stringify(bad)};for(const list of [S.data.config.accounts,S.data.config.instruments,S.data.config.categories])for(const x of list){x.display_name+=bad;if(x.institution&&x.account_type!=='cash')x.institution+=bad;if(x.cost_centre)x.cost_centre+=bad};S.data.monthlyPlan.push({...S.data.monthlyPlan.at(-1),reporting_month:'2027-09"><img src=x onerror=window.hacked=1>'})`})
    let seen=0;for(const page of WIDE){await go(d,page);if(page==='transactions')await d.click('[data-pick]');const r=await d.evaluate(()=>[document.querySelectorAll('img[src="x"]').length,window.hacked||0,$('page').innerText.includes('<img src=x')]);assert.deepEqual(r.slice(0,2),[0,0],page);seen+=r[2]}assert.ok(seen>=8,String(seen))
    // A month typed wrongly in the plan: it is shown in the table of months and can be chosen, and stays text everywhere.
    await go(d,'portfolio');await d.locator('[data-month*="<img"]').click();assert.ok((await d.evaluate(()=>S.month)).includes('<img'));for(const page of [...WIDE,'dashboard','portfolio']){await go(d,page);assert.deepEqual(await d.evaluate(()=>[document.querySelectorAll('img[src="x"]').length,window.hacked||0]),[0,0],`${page}, wrong month`)}
    assert.deepEqual(w.problems,[]);await w.close()
  })
})
console.log(`${count} desk browser tests passed`)
