// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/dashboard-browser.test.mjs
// The bar in "Total portfolio value" and the squares in "By institution" belong together.
import assert from 'node:assert/strict'
import {world} from './home-world.mjs'
const w=await world()
for(const [width,scheme] of [[360,'light'],[390,'dark'],[1280,'light'],[1280,'dark']]){
  const p=await w.open(width,{scheme});await p.evaluate(()=>navigateToPage('dashboard'))
  const read=()=>p.evaluate(()=>{const look=e=>{const c=getComputedStyle(e);return [c.backgroundColor,c.filter].join()},page=document.getElementById('page');return {
    groups:dashboardInstitutionSummaryData(S.month).groups.map(g=>[g.name,g.subtotal>0]),
    bar:[...page.querySelectorAll('.share-bar span')].map(e=>[e.title,look(e)]),
    rows:[...page.querySelectorAll('.dashboard-institution-row')].map(r=>{const k=r.querySelector('.share-key'),b=k.getBoundingClientRect();return {name:r.querySelector('.dashboard-institution-name').textContent,shown:getComputedStyle(k).visibility==='visible',look:look(k),size:[b.width,b.height],left:r.querySelector('.dashboard-institution-name').lastChild&&(()=>{const g=document.createRange();g.selectNodeContents(r.querySelector('.dashboard-institution-name').lastChild);return g.getBoundingClientRect().left})()}}),
    card:page.querySelector('.dashboard-portfolio-summary').textContent,wide:document.documentElement.scrollWidth-innerWidth}})
  const d=await read(),names=d.groups.filter(g=>g[1]).map(g=>g[0])
  assert(names.length>2);assert.deepEqual(d.bar.map(x=>x[0]),names)
  for(const name of names)assert(!d.card.includes(name),name+' is still in the total card')
  assert.deepEqual(d.rows.filter(r=>r.shown).map(r=>[r.name,r.look]),d.bar)
  assert.equal(new Set(d.bar.map(x=>x[1])).size,d.bar.length)
  assert(d.rows.some(r=>!r.shown),'the data has an institution below zero')
  assert.equal(new Set(d.rows.map(r=>r.left)).size,1);assert(d.rows.every(r=>r.size[0]===10&&r.size[1]===10));assert(d.wide<=0)
  await p.click('.dashboard-institution-row summary');assert(await p.isVisible('.dashboard-holding-row'))
  await p.evaluate(()=>{S.masked=true;renderApp()});const m=await read();assert.deepEqual(m.rows.map(r=>r.look),d.rows.map(r=>r.look))
  console.log('ok',width,scheme,'every part of the bar has its square, and only those')
  await p.context().close()
}
// Six institutions, so the bar uses its faintest color, and none at all.
const groups=(...values)=>`{const real=dashboardInstitutionSummaryData;dashboardInstitutionSummaryData=m=>{const d=real(m),g=d.groups[0];return {...d,groups:${JSON.stringify(values)}.map((v,i)=>({...g,name:'Bank '+(i+1),subtotal:v}))}}}`
for(const scheme of ['light','dark']){
  const p=await w.open(390,{scheme,change:groups(60e6,30e6,20e6,10e6,5e6,1e6)});await p.evaluate(()=>navigateToPage('dashboard'))
  assert.equal(await p.locator('.share-bar span').count(),6)
  assert.deepEqual(await p.$$eval('.share-key',l=>l.map(e=>[e.getAttribute('aria-hidden'),getComputedStyle(e).visibility])),Array(6).fill(['true','visible']))
  // The last square, as drawn, against the card just left of it.
  await p.locator('.share-key').last().scrollIntoViewIfNeeded();await p.evaluate(()=>scrollBy(0,200))
  const box=await p.locator('.share-key').last().boundingBox(),shot=(await p.screenshot({clip:{x:box.x-6,y:box.y+4,width:12,height:2}})).toString('base64')
  const contrast=await p.evaluate(async shot=>{const i=new Image();i.src='data:image/png;base64,'+shot;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0)
    const light=x=>{const [r,gr,b]=[...g.getImageData(x,0,1,1).data].map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*gr+.0722*b},a=light(1);return Math.max(...[5,6,7].map(x=>{const b=light(x);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}))},shot)
  assert(contrast>=1.8,'the faintest square can be seen: '+contrast);console.log('ok',scheme,'six institutions, faintest square',contrast.toFixed(2)+' to 1');await p.context().close()
}
{
  const p=await w.open(390,{change:groups(0,-5e3)});await p.evaluate(()=>navigateToPage('dashboard'))
  assert.equal(await p.locator('.share-bar').count(),0);assert.equal(await p.locator('.dashboard-institution-row').count(),2);assert(await p.$$eval('.share-key',l=>l.every(e=>getComputedStyle(e).visibility==='hidden')))
  assert(await p.isVisible('.dashboard-portfolio-value'));console.log('ok no bar and no squares when nothing is above zero');await p.context().close()
}
// The total card is as tall as the two cards beside it only where they stand side by side.
for(const width of [979,980,1280]){
  const p=await w.open(width);await p.evaluate(()=>navigateToPage('dashboard'))
  const [card,side,bar]=await Promise.all(['.dashboard-portfolio-summary','.dashboard-ytd-grid','.share-bar'].map(s=>p.locator(s).boundingBox())),foot=b=>b.y+b.height
  if(width<980)assert(side.y>=foot(card));else assert(Math.abs(foot(card)-foot(side))<=1&&Math.abs(card.y-side.y)<=1)
  const gap=foot(card)-foot(bar);assert(gap>=12&&gap<=24,'bar at the foot: '+gap);console.log('ok',width,'height of the total card');await p.context().close()
}
assert.deepEqual(w.problems,[]);await w.close()
