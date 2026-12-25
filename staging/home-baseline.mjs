// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/home-baseline.mjs <folder with v13.4.0>
// v13.5.0 renames two groups, Home and Spouse, and adds the household items. The data here has no such items, so with the same group names nothing may look different: apart from the listed functions, app.js and cards.js must be the same text as before,
// and so must apps-script.gs and styles.css.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const [,,base]=process.argv;assert(base,'give the folder with v13.4.0')
const read=(dir,file)=>readFileSync(join(dir,file),'utf8')
for(const file of ['apps-script.gs','styles.css'])assert.equal(read('.',file),read(base,file),file)
// Top-level statements, by name. A statement runs until the next line that starts a new one.
const parts=text=>{const out={};let name='start';for(const line of text.split('\n')){if(line.startsWith('//'))continue;const m=line.match(/^(?:async )?(?:function|const|let) ([\w$]+)/);if(m)name=m[1];out[name]=(out[name]||'')+line+'\n'}return out}
const allowed={'app.js':['start','APP_VERSION','COST_CENTRE_ORDER','HOUSEHOLD_START','HOUSEHOLD_ITEMS','HOUSEHOLD_EARLIER','householdItemsReady','categoryOpenOn','displayCat','categoryShortName','activeExpenseCategories','defaultCategoryForType','categoryOptionsHtml','selectableCategoriesForType','SPEND_KIND_CATEGORY_FALLBACK','recentFilterConfig','fieldsFor','followCategoryDate','openTransactionForm','openShortfall'],'cards.js':['cardCategories','cardCategoryOptions','cardCategoryField','bindCardCategories','openCardEntry'],'home.js':['budgetRow'],'desk.js':['budgetTableRows','transactionTableHtml','renderAnalysis']}
let same=0
for(const [file,names] of Object.entries(allowed)){
  const [old,now]=[base,'.'].map(dir=>parts(read(dir,file)))
  const changed=[...new Set([...Object.keys(old),...Object.keys(now)])].filter(name=>old[name]!==now[name])
  console.log(file,'changed:',changed.join(', '));assert.deepEqual(changed.filter(name=>!names.includes(name)),[],file)
  same+=Object.keys(old).length-changed.filter(name=>name in old).length
}
console.log('ok',same,'functions and constants are the same text as in v13.4.0')

// The pages of v13.4.0, the report, its print version and the requests, drawn by both versions from the same data.
const {world}=await import('./home-world.mjs'),old=await world({root:base}),now=await world()
// The previous version with the new group names.
const names="for(const [id,label] of [['home_base','Home'],['spouse_base','Spouse']]){COST_CENTRE_LABELS[id]=label;COST_CENTRE_ORDER.find(x=>x[0]===id)[1]=label}"
for(const [width,scheme] of [[390,'light'],[390,'dark'],[1280,'light']]){
  const pages=await Promise.all([old,now].map(w=>w.open(width,{scheme,change:w===old?names:''})))
  for(const page of ['home','transactions','budgets','cash','investments','cards','owed','deploy','analysis','dashboard','monthly','portfolio','settings'])for(const masked of [false,true]){
    const [a,b]=await Promise.all(pages.map(p=>p.evaluate(([page,masked])=>{S.masked=masked;S.data.lastSync='';navigateToPage(page);return document.getElementById('page').innerHTML.replace(/13\.\d\.\d/g,'version').replace(/127\.0\.0\.1:\d+|[\d.]*:\d+\/api/g,'')},[page,masked])))
    assert.equal(b,a,`${page}, ${width}, masked ${masked}`)
  }
  console.log('ok',width,scheme,'the pages of v13.4.0 have the same content')
  for(const media of ['screen','print']){
    // On a wide screen the report gets a fixed width here.
    const shots=await Promise.all(pages.map(async p=>{
      await p.evaluate(()=>{S.masked=false;S.month='2027-05';navigateToPage('monthly');launchMonthlyReport({type:'full',title:'Full',sections:REPORT_SECTIONS.map(x=>x[0])})})
      await p.emulateMedia({media,colorScheme:scheme});await p.addStyleTag({content:'.topbar,.mobile-dock,.sidebar,#toastHost{display:none!important}.monthly-report{border-radius:0!important}@media(min-width:980px){.workspace{margin-left:0!important}.monthly-report{position:absolute;left:0;top:0;width:900px!important}}'})
      const shot=await p.locator('.monthly-report').screenshot(),styles=await p.evaluate(()=>[...document.querySelectorAll('.monthly-report,.monthly-report *')].map(e=>{const s=getComputedStyle(e);return [e.className,s.color,s.backgroundColor,s.fontSize,s.padding,s.boxShadow,s.borderColor,e.getBoundingClientRect().width].join('|')}).concat(['--accent','--ink-2','--ink-3','--line','--surface','--pos','--neg','--warn','--teal'].map(name=>name+cssToken(name))))
      await p.emulateMedia({media:'screen',colorScheme:scheme});return{shot,styles}
    }))
    assert.deepEqual(shots[1].styles,shots[0].styles,`report styles, ${width} ${scheme} ${media}`);assert(shots[0].shot.equals(shots[1].shot),`report picture, ${width} ${scheme} ${media}`)
  }
  console.log('ok',width,scheme,'the report looks the same, on screen and in print')
}
// Chromium draws blurred glass with differences of up to 3 of 255 between two pictures of one and the same page, so 4 is allowed.
// The tall side menu differs by up to 10 in the same way, so the wide pages are compared without blur.
const reader=await now.browser.newPage(),apart=(a,b)=>a.equals(b)?0:reader.evaluate(async list=>{const [a,b]=await Promise.all(list.map(async x=>{const i=new Image();i.src='data:image/png;base64,'+x;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return g.getImageData(0,0,i.width,i.height)}));if(a.width!==b.width||a.height!==b.height)return 255;let most=0;for(let i=0;i<a.data.length;i++)most=Math.max(most,Math.abs(a.data[i]-b.data[i]));return most},[a,b].map(x=>x.toString('base64')))
// On a phone and on a wide screen the same pages are also the same pictures. Settings and the side menu show the version.
for(const widths of [[360,390,412],[1280]])await Promise.all(widths.map(async width=>{
  const pages=await Promise.all([old,now].map(w=>w.open(width,{change:w===old?names:''})))
  for(const p of pages)await p.addStyleTag({content:'.sidebar .version{visibility:hidden}'+(width>=980?'*{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}':'')})
  for(const page of ['home','transactions','budgets','cash','investments','cards','owed','analysis','all','dashboard','monthly','portfolio']){
    const [a,b]=await Promise.all(pages.map(async p=>{await p.evaluate(page=>{S.data.lastSync='';navigateToPage(page);document.getElementById('toastHost').innerHTML='';window.scrollTo(0,0)},page);await p.waitForTimeout(350);await p.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{}))));return p.screenshot({fullPage:true})}))
    const most=await apart(a,b);assert(most<=4,`${page} at ${width} looks different, by ${most}`)
  }
  console.log('ok',width,'the pages are the same pictures')
}))
const sent=[]
for(const w of [old,now]){
  const p=await w.open(390),from=w.requests.length,submit=()=>p.click('.modal [type=submit],.modal .btn-primary'),closed=()=>p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)
  await p.evaluate(()=>openTransactionForm('expense'));await p.fill('[name=amount]','70000');await p.selectOption('[name=category_id]','food');await submit();await closed()
  await p.evaluate(()=>openTransactionForm('transfer'));await p.fill('[name=amount]','80000');await p.selectOption('[name=from_account_id]','ops');await p.selectOption('[name=to_account_id]','wallet');await submit();await closed()
  await p.evaluate(()=>openEditTransaction('t9'));await p.fill('[name=note]','Changed');await submit();await closed()
  await p.evaluate(()=>{S.month='2027-04';navigateToPage('monthly')});await p.click('[data-balance=wallet]');await p.fill('[name=actual_balance]','390000');await submit();await closed()
  await p.evaluate(()=>openMarketReconciliation('luna','2027-05'));await p.fill('[name=amount]','53000000');await submit();await closed()
  await p.evaluate(()=>deleteTransaction('s1',document.createElement('button')));await p.waitForFunction(()=>!S.busy&&!S.data.transactions.some(t=>t.transaction_id==='s1'))
  sent.push(w.requests.slice(from).filter(r=>r.action!=='getAll'))
}
assert(sent[0].length>=6);assert.deepEqual(sent[1],sent[0]);console.log('ok',sent[0].length,'changes send the same requests:',sent[0].map(r=>r.action).join(', '))
for(const w of [old,now]){assert.deepEqual(w.problems,[]);await w.close()}
