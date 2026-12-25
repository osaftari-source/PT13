// Run from the PT13 root: node staging/split-app.test.mjs
// Free to spend and still to be charged, with invented amounts.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'
const cat=(category_id,display_name,behaviour,cost_centre)=>({category_id,display_name,behaviour,cost_centre,active:true,allow_transaction_entry:true,transaction_type:'expense',include_in_spending_composition:true})
const categories=[cat('loan','Demo Loan','fixed','core'),cat('family','Demo Family','fixed','core'),cat('home_meals','Meals','recurring','home_base'),cat('home_phone','Phone','fixed','home_base'),cat('home_subscriptions','Subscriptions','fixed','home_base'),cat('spouse_meals','Meals','recurring','spouse_base'),cat('spouse_phone','Phone','fixed','spouse_base'),cat('trip','Demo Trip','one_off','intercity')]
const PLAN={loan:500,family:100,home_meals:300,home_phone:60,home_subscriptions:140,spouse_meals:200,spouse_phone:20}
let id=0;const spend=(category_id,amount,day='2027-01-04')=>({transaction_id:'t'+ ++id,transaction_type:'expense',category_id,amount,account_id:'bank',transaction_date:day,reporting_month:day.slice(0,7)})
const app=({plan=PLAN,month='2027-01',rows=[],day='2027-01-10',cats=categories}={})=>appContext({config:{categories:cats,instruments:[],accounts:[{account_id:'bank',display_name:'Demo Bank',active:true,include_in_liquid_cash:true,account_type:'cash'}]},settings:{},monthlyPlan:Object.entries(plan).map(([category_id,planned_amount])=>({reporting_month:month,section:'expenses',category_id,planned_amount,active:true})),transactions:rows,accountBalances:[],assetValuations:[],receivables:[],portfolioSnapshots:[]},{today:day})
const split=(o={},month=o.month||'2027-01')=>{const w=app(o),b=JSON.parse(w(`JSON.stringify(leftToSpend('${month}'))`)),s=JSON.parse(w(`JSON.stringify(budgetSplit(leftToSpend('${month}')))`));if(s)assert.equal(s.free+s.toCome,b.left,'free + still to be charged = left');return s}
const pick=s=>[s.free,s.toCome,s.over,s.plan,s.used,s.waiting.map(r=>r.id).join()]
let count=0;const test=(name,run)=>{run();count++;console.log('ok',name)}

test('nothing recorded yet: every bill still has to be charged',()=>assert.deepEqual(pick(split()),[500,820,0,500,0,'loan,home_subscriptions,family,home_phone,spouse_phone']))
test('daily spending lowers only what is free',()=>assert.deepEqual(pick(split({rows:[spend('home_meals',120)]})).slice(0,5),[380,820,0,500,120]))
test('paying a bill lowers only what is still to be charged',()=>assert.deepEqual(pick(split({rows:[spend('loan',500),spend('home_subscriptions',90)]})),[500,230,0,500,0,'family,home_phone,home_subscriptions,spouse_phone']))
test('a bill that went over takes from the free part',()=>assert.deepEqual(pick(split({rows:[spend('home_subscriptions',170)]})).slice(0,5),[470,680,30,500,30]))
test('daily budgets that went over do not touch the bills',()=>assert.deepEqual(pick(split({rows:[spend('home_meals',900)]})).slice(0,5),[-400,820,0,500,900]))
test('spending outside the budgets changes neither',()=>assert.deepEqual(pick(split({rows:[spend('trip',999)]})).slice(0,2),[500,820]))
test('no split: a month that is over, before 2027, no bills, only bills, or no plan',()=>{
  assert.equal(split({day:'2027-02-01'}),null);assert.equal(split({month:'2026-12',day:'2026-12-20'}),null)
  assert.equal(split({plan:{home_meals:300}}),null);assert.equal(split({plan:{loan:500}}),null);assert.equal(split({plan:{}}),null)
  assert.equal(split({cats:categories.map(({behaviour,...c})=>c)}),null)
})
test('a later month in the plan has a split',()=>assert.equal(split({month:'2027-03'}).free,500))
test('Home and Budgets show the same two amounts, and each bill says what is to come',()=>{
  const w=app({rows:[spend('home_meals',120),spend('loan',500)]}),home=w("homeBudgetHtml('2027-01')"),page=w("budgetSummaryHtml(leftToSpend('2027-01'),'2027-01')"),free=w('compact(380)'),come=w('compact(320)')
  for(const html of [home,page]){assert(html.includes(free));assert(html.includes('Still to be charged')&&html.includes(`<b>${come}</b>`));assert(html.includes('Subscriptions, Demo Family, Phone<'))}
  assert.equal(w("budgetTitle('2027-01')"),'Free to spend');assert.equal(w("budgetTitle('2026-12')"),'Left to spend')
  const tag=c=>w(`(()=>{const b=leftToSpend('2027-01');return billTag(b.budgets.find(r=>r.id==='${c}'),budgetSplit(b))})()`)
  assert.equal(tag('home_phone'),`${w('compact(60)')} to come`);assert.equal(tag('home_meals'),`${w('compact(180)')} left`);assert.equal(tag('loan'),w('leftText(0)'))
})
test('all bills paid says so, and a bill over budget is named in words',()=>{const rows=['loan','family','home_phone','spouse_phone'].map(c=>spend(c,PLAN[c]));rows.push(spend('home_subscriptions',170));const html=app({rows})("homeBudgetHtml('2027-01')");assert(html.includes('Every bill of this month is paid'));assert(html.includes('that bills went over'))})
test('hidden values stay hidden',()=>{const w=app({rows:[spend('home_subscriptions',170)]});w('S.masked=true');for(const html of [w("homeBudgetHtml('2027-01')"),w("budgetSummaryHtml(leftToSpend('2027-01'),'2027-01')")])assert(!/Rp [\d.]/.test(html)&&!html.includes('went over'))})
console.log(count,'tests passed')
