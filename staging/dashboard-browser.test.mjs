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
assert.deepEqual(w.problems,[]);await w.close()
