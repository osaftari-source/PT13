// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/home-baseline.mjs <folder with v13.11.0>
// v13.11.1 corrects three figures. Apart from the listed functions, app.js, cards.js, home.js and desk.js must be the same text as before, and so must apps-script.gs and styles.css.
// The demo data has no loan at the start of the year and no fund with statements, so every page must have the same content, and the single forms must send the same requests. figures-app.test.mjs covers the corrected figures.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const [,,base]=process.argv;assert(base,'give the folder with v13.11.0')
const read=(dir,file)=>readFileSync(join(dir,file),'utf8')
for(const file of ['apps-script.gs','styles.css'])assert.equal(read('.',file),read(base,file),file)
// Top-level statements, by name. A statement runs until the next line that starts a new one.
const parts=text=>{const out={};let name='start';for(const line of text.split('\n')){if(line.startsWith('//'))continue;const m=line.match(/^(?:async )?(?:function|const|let) ([\w$]+)/);if(m)name=m[1];out[name]=(out[name]||'')+line+'\n'}return out}
const allowed={'app.js':['start','APP_VERSION','activeValuationOnOrBefore','ytdStartValue','investmentEarningsYtd'],'cards.js':[],'home.js':[],'desk.js':[]}
let same=0,all='';const removed=[]
for(const file of Object.keys(allowed))all+=read('.',file)
for(const [file,names] of Object.entries(allowed)){
  const [old,now]=[base,'.'].map(dir=>parts(read(dir,file))),differ=Object.keys(now).filter(name=>old[name]!==now[name]);removed.push(...Object.keys(old).filter(name=>!(name in now)))
  console.log(file,'changed or new:',differ.map(name=>name in old?name:name+' (new)').join(', '));assert.deepEqual(differ.filter(name=>!names.includes(name)),[],file)
  same+=Object.keys(now).length-differ.length
}
// Nothing may still use what was removed.
for(const name of removed)assert.ok(!new RegExp('(?<![\\w$.-])'+name.replace(/\$/g,'\\$')+'(?![\\w$-])').test(all),name+' is still used')
console.log('ok',same,'functions and constants are the same text as in v13.11.0,',removed.length,'are gone and not used anywhere')

// Both versions are drawn without the chart code. home-browser and desk-browser cover the charts.
const {world}=await import('./home-world.mjs'),old=await world({root:base}),now=await world()
await Promise.all([[390,'light'],[1280,'light']].map(async([width,scheme])=>{
  const pages=await Promise.all([old,now].map(w=>w.open(width,{scheme,change:'',noChart:true})))
  for(const page of ['home','transactions','update','budgets','cards','owed','investments','monthly','portfolio'])for(const masked of [false,true]){
    const [a,b]=await Promise.all(pages.map(p=>p.evaluate(([page,masked])=>{S.masked=masked;S.data.lastSync='';navigateToPage(page);document.querySelector('.daily-allowance')?.remove();return document.getElementById('page').innerHTML},[page,masked])))
    assert.ok(b===a,`${page}, ${width}, masked ${masked}`)
  }
  // The numbers behind the pages.
  const numbers=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(['2027-04','2027-05','2027-06','2027-08'].map(m=>[monthlyLiquidBalances(m),monthlyForecast(m),leftToSpend(m),cashMovement(m),accountFlows(m,'ops'),cardSpending(m),Math.round(estimateHoldingRows(m).reduce((s,r)=>s+n(r.amount),0)),snapshotTotal(m),unaccountedFor(m)])))))
  assert.ok(numbers[1]===numbers[0]);console.log('ok',width,'the pages have the same content, and the numbers behind them are the same')
}))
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
