// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/home-baseline.mjs <folder with v13.11.1>
// v13.11.2 corrects four figures. Apart from the listed functions, app.js, cards.js, home.js and desk.js must be the same text as before, and so must apps-script.gs and styles.css.
// Pages without a forecast must have the same content. Home, Monthly and Portfolio must too when no card is started, nothing is over its budget, nothing without a budget is refunded, no planned cost is late, and there are no gold instalments or market prices, and the single forms must send the same requests. forecast-app.test.mjs covers the corrected figures.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const [,,base]=process.argv;assert(base,'give the folder with v13.11.1')
const read=(dir,file)=>readFileSync(join(dir,file),'utf8')
for(const file of ['apps-script.gs','styles.css'])assert.equal(read('.',file),read(base,file),file)
// Top-level statements, by name. A statement runs until the next line that starts a new one.
const parts=text=>{const out={};let name='start';for(const line of text.split('\n')){if(line.startsWith('//'))continue;const m=line.match(/^(?:async )?(?:function|const|let) ([\w$]+)/);if(m)name=m[1];out[name]=(out[name]||'')+line+'\n'}return out}
const allowed={'app.js':'start, APP_VERSION, baselineForecastValue, planExpenseUpdated, expectedExpenses, plannedInstalments, expectedInstalments, expectedInvesting, cardDebtToPay, forecastCardDebt, forecastSeries, renderPortfolio, COSTS_AHEAD, plannedCosts, plannedCostsAhead'.split(', '),'cards.js':[],'home.js':['renderHome','holdingsHtml','plannedInCashNote','marketGap','cardDebtBy','marketNote','forecastNotes'],'desk.js':['investingInCash','forecastChange','forecastSideHtml','cashForecast']}
let same=0,all='';const removed=[]
for(const file of Object.keys(allowed))all+=read('.',file)
for(const [file,names] of Object.entries(allowed)){
  const [old,now]=[base,'.'].map(dir=>parts(read(dir,file))),differ=Object.keys(now).filter(name=>old[name]!==now[name]);removed.push(...Object.keys(old).filter(name=>!(name in now)))
  console.log(file,'changed or new:',differ.map(name=>name in old?name:name+' (new)').join(', '));assert.deepEqual(differ.filter(name=>!names.includes(name)),[],file)
  same+=Object.keys(now).length-differ.length
}
// Nothing may still use what was removed.
for(const name of removed)assert.ok(!new RegExp('(?<![\\w$.-])'+name.replace(/\$/g,'\\$')+'(?![\\w$-])').test(all),name+' is still used')
console.log('ok',same,'functions and constants are the same text as in v13.11.1,',removed.length,'are gone and not used anywhere')

// Both versions are drawn without the chart code. home-browser and desk-browser cover the charts.
const {world,homeSheet}=await import('./home-world.mjs'),old=await world({root:base}),now=await world()
// The same Sheet without started cards and without spending above a budget: there the forecast must be the same too.
const quietSheet=()=>{const t=homeSheet(),id=t.Workbook[0].indexOf('transaction_id');t.Card_Bills.length=1;t.Workbook=t.Workbook.filter(r=>!['t4','t6','t7','t8'].includes(r[id]));return t}
const quiet=await Promise.all([world({root:base,tables:quietSheet()}),world({tables:quietSheet()})])
for(const [name,worlds,list] of [['with cards',[old,now],['transactions','update','budgets','cards','owed','investments']],['without card debt or overspending',quiet,['home','monthly','portfolio','transactions','budgets']]])await Promise.all([390,1280].map(async width=>{
  const pages=await Promise.all(worlds.map(w=>w.open(width,{change:'',noChart:true})))
  for(const page of list)for(const masked of [false,true]){
    const [a,b]=await Promise.all(pages.map(p=>p.evaluate(([page,masked])=>{S.masked=masked;S.data.lastSync='';navigateToPage(page);return document.getElementById('page').innerHTML},[page,masked])))
    assert.ok(b===a,`${name}: ${page}, ${width}, masked ${masked}`)
  }
  // The numbers behind the pages. Only the forecast may differ, and only with cards.
  const numbers=await Promise.all(pages.map(p=>p.evaluate(all=>JSON.stringify(['2027-04','2027-05','2027-06','2027-08'].map(m=>[all&&monthlyForecast(m),all&&forecastSeries().current,monthlyLiquidBalances(m),leftToSpend(m),cashMovement(m),accountFlows(m,'ops'),cardSpending(m),Math.round(estimateHoldingRows(m).reduce((s,r)=>s+n(r.amount),0)),snapshotTotal(m),unaccountedFor(m)])),worlds===quiet)))
  assert.ok(numbers[1]===numbers[0],name);console.log('ok',name,width,'the pages have the same content, and the numbers behind them are the same')
}))
for(const w of quiet)await w.close()
const sent=[]
for(const w of [old,now]){
  const p=await w.open(390),from=w.requests.length,submit=()=>p.click('.modal [type=submit],.modal .btn-primary'),closed=()=>p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)
  await p.evaluate(()=>openTransactionForm('expense'));await p.fill('[name=amount]','70000');await p.selectOption('[name=category_id]','food');await submit();await closed()
  await p.evaluate(()=>openTransactionForm('transfer'));await p.fill('[name=amount]','80000');await p.selectOption('[name=from_account_id]','ops');await p.selectOption('[name=to_account_id]','wallet');await submit();await closed()
  await p.evaluate(()=>openEditTransaction('t9'));await p.fill('[name=note]','Changed');await submit();await closed()
  await p.evaluate(()=>{S.month='2027-04';openBalance('wallet')});await p.fill('[name=actual_balance]','390000');await submit();await closed()
  await p.evaluate(()=>openMarketReconciliation('luna','2027-05'));await p.fill('[name=amount]','53000000');await submit();await closed()
  await p.evaluate(()=>deleteTransaction('s1',document.createElement('button')));await p.waitForFunction(()=>!S.busy&&!S.data.transactions.some(t=>t.transaction_id==='s1'))
  sent.push(w.requests.slice(from).filter(r=>r.action!=='getAll'))
}
assert(sent[0].length>=6);assert.deepEqual(sent[1],sent[0]);console.log('ok',sent[0].length,'changes send the same requests:',sent[0].map(r=>r.action).join(', '))
for(const w of [old,now]){assert.deepEqual(w.problems,[]);await w.close()}
