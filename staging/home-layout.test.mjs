// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/home-layout.test.mjs <width> <light|dark>
// Every page and form at one width: sideways overflow, tap areas and text contrast on the drawn background. Invented amounts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {world} from './home-world.mjs'
const [,,width='390',scheme='light']=process.argv,w=await world(),p=await w.open(+width,{scheme}),reader=await w.browser.newPage()
await p.addScriptTag({content:readFileSync('staging/node_modules/chart.js/dist/chart.umd.js','utf8')})
const pages=['home','transactions','all','budgets','cash','cash:ops','cash:wallet','investments','cards','card:cc_one','card:cc_three','owed','deploy','analysis','dashboard','monthly','portfolio','settings']
const forms=['openTransactionMenu()',"openTransactionForm('expense')","openTransactionForm('split_bill')","openTransactionForm('transfer')","openReallocationForm()","openReceivableChoice()","openBalance('ops')","openMarketReconciliation('luna','2027-05')","openCardEntry('expense',null,{account_id:'cc_one'})","openCardPayment('cc_one')","openBillCheck('cc_one')","openCardLimit()","openReportSetup();document.getElementById('focusedReport').click()","openChangePin()","openConnectionEdit()","openEditTransaction('t9')","openReimbursement('t9')"]
const seen=only=>{
  const out={over:document.documentElement.scrollWidth-innerWidth,small:[],texts:[],bad:/NaN|undefined|Infinity/.test(document.getElementById('page').innerText)},modal=document.querySelector('.modal'),root=modal||document.getElementById('app')
  if(modal)out.over=Math.max(out.over,modal.scrollWidth-modal.clientWidth)
  const visible=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getClientRects().length
  for(const e of root.querySelectorAll('button,select,input:not([type=checkbox]),summary')){
    if(!visible(e)||e.classList.contains('stack-card')&&!e.classList.contains('front'))continue
    const r=e.getBoundingClientRect(),a=getComputedStyle(e,'::after'),grown=a.content!=='none'&&a.position==='absolute',h=grown?Math.max(r.height,parseFloat(a.height)):r.height,x=grown?Math.max(r.width,parseFloat(a.width)):r.width
    // The side menu is compact on purpose; it is used with a pointer.
    const least=e.closest('#sidebar')?30:43.5
    if(h<least||x<least)out.small.push(`${(e.innerText||e.id||e.name||e.className).slice(0,30)} ${Math.round(x)}x${Math.round(h)}`)
  }
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  while(walk.nextNode()){
    const node=walk.currentNode,e=node.parentElement;if(!node.data.trim()||!visible(e)||e.closest('button:disabled,select,option,script,style')||e.closest('.stack-card:not(.front) .stack-lines')||!modal&&!!e.closest('.mobile-dock')!==(only==='dock'))continue
    const range=document.createRange();range.selectNodeContents(node)
    for(const r of range.getClientRects())if(r.width>2&&r.height>2)out.texts.push({text:node.data.trim().slice(0,30),x:r.x,y:r.y+(modal||only==='dock'?0:scrollY),w:r.width,h:r.height,color:getComputedStyle(e).color})
  }
  return out
}
// The same picture without its text gives the background each text is drawn on.
const contrast=async(texts,full)=>{
  const style=await p.addStyleTag({content:'*{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important}'+(full?'.mobile-dock{display:none!important}':'')})
  const shot=(await p.screenshot({fullPage:full})).toString('base64');await style.evaluate(e=>e.remove())
  return reader.evaluate(async([src,texts])=>{
    const img=new Image();img.src='data:image/png;base64,'+src;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0)
    const lum=([r,g,b])=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(r)+.7152*f(g)+.0722*f(b)},low=[]
    for(const t of texts){
      if(t.y+t.h>img.height||t.x<0||t.x+t.w>img.width||t.y<0)continue
      const d=g.getImageData(t.x,t.y,Math.max(1,t.w),Math.max(1,t.h)).data,px=[];for(let i=0;i<d.length;i+=4*7)px.push([d[i],d[i+1],d[i+2]])
      g.fillStyle='#000';g.fillStyle=t.color;const m=t.color.match(/[\d.]+/g).map(Number),ink=t.color.startsWith('color(')?m.slice(0,3).map(v=>v*255):m.slice(0,3),alpha=m[3]??1
      // The least favourable tenth is left out: rules, icons and rounded corners that touch the text box.
      const ratios=px.map(b=>{const a=lum(ink.map((v,i)=>v*alpha+b[i]*(1-alpha))),y=lum(b);return (Math.max(a,y)+.05)/(Math.min(a,y)+.05)}).sort((a,b)=>a-b)
      const ratio=ratios[Math.floor(ratios.length*.1)];if(ratio<4.5)low.push(`${t.text} ${ratio.toFixed(2)}`)
    }
    return low
  },[shot,texts])
}
let failed=0;const report=(name,r,low)=>{const issues={...(r.over>0?{over:r.over}:{}),...(r.small.length?{small:r.small}:{}),...(r.bad?{bad:true}:{}),...(low.length?{low}:{})};if(Object.keys(issues).length){failed++;console.log('FAIL',width,scheme,name,JSON.stringify(issues))}}
for(const page of pages){
  await p.evaluate(page=>{closeModal();document.getElementById('toastHost').innerHTML='';const [name,id]=page.split(':');navigateToPage(id&&name==='card'?'cards':name);if(id)openStep(S.page,{view:{type:name,id}});document.querySelectorAll('details').forEach(d=>d.open=true);window.scrollTo(0,0)},page)
  await p.waitForTimeout(320);const r=await p.evaluate(seen);const low=await contrast(r.texts,true)
  // The menu floats over the page, so it is measured where it lies, at the top and at the end of the page.
  for(const end of [false,true]){await p.evaluate(end=>window.scrollTo(0,end?1e6:0),end);await p.waitForTimeout(60);low.push(...await contrast((await p.evaluate(seen,'dock')).texts,false))}
  report(page,r,low)
}
await p.evaluate(()=>navigateToPage('home'))
for(const form of forms){await p.evaluate(f=>{closeModal();(0,eval)(f)},form);await p.waitForTimeout(280);const r=await p.evaluate(seen);report(form,r,await contrast(r.texts,false))}
await p.evaluate(()=>{closeModal();lock()});await p.waitForTimeout(100)
assert.deepEqual(w.problems,[]);await w.close();assert.equal(failed,0,`${failed} pages or forms with problems`)
console.log(`ok ${width} ${scheme}: ${pages.length} pages and ${forms.length} forms`)
