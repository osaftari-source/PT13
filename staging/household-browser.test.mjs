// Run from the PT13 root: NODE_PATH=$(npm root -g) node staging/household-browser.test.mjs
// The household items on a phone and on a wide screen, saved through apps-script.gs on a simulated Sheet. Invented amounts.
import assert from 'node:assert/strict'
import {world,homeSheet} from './home-world.mjs'
const sheet=homeSheet(),M=1e6,row=(id,name,centre,order)=>[id,name,true,true,'expense',centre,true,true,true,true,order]
sheet.Config_Categories.push(row('home_recurring','Demo Earlier','home_base',20),...[['home_meals','Demo Meals'],['home_other','Demo Other']].map(([a,b],i)=>row(a,b,'home_base',30+i)),...[['spouse_meals','Demo Meals'],['spouse_kids','Demo Kids']].map(([a,b],i)=>row(a,b,'spouse_base',40+i)))
for(const [id,x] of [['home_meals',1],['home_other',.25],['spouse_meals',.6],['spouse_kids',1.2]])sheet.Monthly_Plan.push(['2027-05','expenses',id,x*M,'regular',true])
const w=await world({tables:sheet});let count=0
const test=async(name,run)=>{await run();count++;console.log('ok',name)}
const names=p=>p.evaluate(()=>[...document.querySelector('.modal [name=category_id]').options].map(o=>o.value)),setDate=(p,d)=>p.locator('.modal [name=transaction_date]').fill(d).then(()=>p.locator('.modal [name=transaction_date]').dispatchEvent('change'))
const submit=async p=>{await p.click('.modal [type=submit],.modal .btn-primary');await p.waitForFunction(()=>!document.querySelector('.modal')&&!S.busy)}
for(const width of [360,1280]){
  const p=await w.open(width)
  await test(`${width}: Budgets shows Home and Spouse with their items`,async()=>{await p.evaluate(()=>navigateToPage('budgets'));const text=(await p.locator('#page').innerText()).replace(/\s+/g,' ');for(const x of ['Home','Spouse','Demo Kids'])assert(text.includes(x),x);assert(!text.includes('Meals, Home'));assert.equal(text.split('Demo Meals').length-1,2);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/budgets-${width}.png`,fullPage:true})})
  await test(`${width}: an entry in Spouse meals is saved and lowers only that item`,async()=>{
    const left=()=>p.evaluate(()=>Object.fromEntries(leftToSpend('2027-05').budgets.map(r=>[r.id,r.left]))),before=await left()
    await p.evaluate(()=>openTransactionForm('expense'));assert(!(await names(p)).includes('home_recurring'));await p.fill('[name=amount]','70000');await p.selectOption('[name=category_id]',{label:'Demo Meals, Spouse'});if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/form-${width}.png`});await submit(p)
    assert.equal(w.requests.filter(r=>r.action==='addTransaction').at(-1).transaction.category_id,'spouse_meals');assert.deepEqual(await left(),{...before,spouse_meals:before.spouse_meals-70000})
    assert.equal(w.sheet.sheets.Workbook.grid.at(-1)[w.sheet.sheets.Workbook.grid[0].indexOf('cost_centre')],'spouse_base')})
  await test(`${width}: another date changes the list, and never picks another item by itself`,async()=>{
    await p.evaluate(()=>openTransactionForm('expense'));await p.selectOption('[name=category_id]','spouse_kids');await setDate(p,'2026-12-20');assert.equal(await p.inputValue('[name=category_id]'),'');const old=await names(p);assert(old.includes('home_recurring')&&!old.includes('spouse_kids'))
    await p.fill('[name=amount]','5');await p.click('.modal .btn-primary');assert(await p.locator('.modal').count());await p.selectOption('[name=category_id]','food');await setDate(p,'2027-01-01');assert.equal(await p.inputValue('[name=category_id]'),'food');assert((await names(p)).includes('spouse_kids'));await p.click('#cancelModal')})
  await test(`${width}: a card purchase follows the same dates`,async()=>{
    await p.evaluate(()=>openCardEntry('expense',null,{account_id:'cc_one'}));await p.selectOption('[name=category_id]','home_meals');await setDate(p,'2026-12-20');assert.equal(await p.inputValue('[name=category_id]'),'');assert((await names(p)).includes('home_recurring'));await setDate(p,'2027-05-15');assert((await names(p)).includes('home_meals'));await p.click('#cancelModal')})
  await test(`${width}: an earlier entry can be edited without losing its category`,async()=>{
    await p.evaluate(()=>{S.data.transactions.push({transaction_id:'e1',transaction_type:'expense',category_id:'home_recurring',account_id:'ops',amount:9,transaction_date:'2026-12-30',reporting_month:'2026-12',note:'x'});openEditTransaction('e1')});assert.equal(await p.inputValue('[name=category_id]'),'home_recurring');await setDate(p,'2027-01-02');assert.equal(await p.inputValue('[name=category_id]'),'home_recurring');await p.click('#cancelModal')})
  await test(`${width}: Set category for a shortfall offers the items of the month checked`,async()=>{
    for(const [month,yes,no] of [['2026-12','home_recurring','home_meals'],['2027-01','home_meals','home_recurring']]){await p.evaluate(m=>{const real=cashShortfallRows;cashShortfallRows=x=>x===m?[{transaction_date:m+'-31',amount:50}]:real(x);openShortfall(m);cashShortfallRows=real},month);const list=await names(p);assert(list.includes(yes)&&!list.includes(no),month);await p.click('#cancelModal')}})
}
assert.deepEqual(w.problems,[]);await w.close();console.log(count,'tests passed')
