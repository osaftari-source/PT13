// Run from the PT13 root: node staging/home-app.test.mjs
// Left to spend and the card alerts, with invented amounts.
import assert from 'node:assert/strict'
import {appContext} from './app-context.mjs'
const cat=(category_id,cost_centre,counts=true,entry=true)=>({category_id,display_name:'Demo '+category_id,active:true,allow_transaction_entry:entry,transaction_type:'expense',cost_centre,include_in_spending_composition:counts})
const accounts=[{account_id:'bank',display_name:'Demo Bank',active:true,include_in_liquid_cash:true,account_type:'cash',institution:'BNI'},...['one','two'].map(i=>({account_id:'cc_'+i,display_name:'BNI Card '+i,active:true,account_type:'credit_card',institution:'BNI'}))]
const categories=[cat('food','core'),cat('phone','core'),cat('move','intercity'),cat('travel','work',false),cat('credit_card','core',true,false)]
const plan=(month,rows)=>Object.entries(rows).map(([category_id,planned_amount])=>({reporting_month:month,section:'expenses',category_id,planned_amount,active:true}))
let id=0;const tx=(transaction_type,category_id,amount,more={})=>({transaction_id:'t'+ ++id,transaction_type,category_id,amount,account_id:'bank',transaction_date:'2027-05-04',reporting_month:'2027-05',...more})
const app=({plans=plan('2027-05',{food:1000,phone:200}),rows=[],bills=[],settings={},day='2027-05-15',cards=true}={})=>appContext({config:{accounts,categories,instruments:[]},settings,monthlyPlan:plans,transactions:rows,accountBalances:[],assetValuations:[],receivables:[],portfolioSnapshots:[],...(cards?{cardBills:bills,cardBase:[]}:{})},{today:day})
const spend=(o,month='2027-05')=>{
  const w=app(o),b=w(`leftToSpend('${month}')`),f=w(`budgetFrameworkData('${month}')`)
  assert.equal(b.left-b.outside,f.consumptionPlan-f.consumption,'left − outside = plan − consumption');assert.equal(b.plan-b.spent,b.left)
  return JSON.parse(JSON.stringify({plan:b.plan,spent:b.spent,left:b.left,outside:b.outside,others:b.others.map(r=>r.id),by:Object.fromEntries(b.budgets.map(r=>[r.id,r.left])),comparison:b.comparison}))
}
let count=0;const test=(name,run)=>{run();count++;console.log('ok',name)}

test('normal month',()=>assert.deepEqual(spend({rows:[tx('expense','food',300),tx('expense','phone',50)]}),{plan:1200,spent:350,left:850,outside:0,others:[],by:{food:700,phone:150},comparison:true}))
test('over in one category lowers the total',()=>{const b=spend({rows:[tx('expense','phone',260)]});assert.equal(b.by.phone,-60);assert.equal(b.left,940)})
test('no plan at all',()=>{const b=spend({plans:[],rows:[tx('expense','food',300)]});assert.deepEqual([b.plan,b.left,b.outside,b.others.join()],[0,0,300,'food'])})
test('a one-off is listed outside and not subtracted',()=>{const b=spend({rows:[tx('expense','move',5000),tx('expense','food',100)]});assert.deepEqual([b.left,b.outside,b.others.join()],[1100,5000,'move'])})
test('a refund gives room back, also outside the budgets',()=>{const b=spend({rows:[tx('expense','food',300,{account_id:'cc_one'}),tx('card_refund','food',100,{account_id:'cc_one'}),tx('card_refund','move',70,{account_id:'cc_one'})]});assert.equal(b.by.food,800);assert.equal(b.outside,-70)})
test('a split bill counts the own share',()=>assert.equal(spend({rows:[tx('split_bill','food',900,{my_share:300,reimbursable_amount:600})]}).by.food,700))
test('a card purchase counts in its own category, its payment does not count again',()=>{const b=spend({plans:plan('2027-05',{food:1000,credit_card:500}),rows:[tx('expense','food',250,{account_id:'cc_one'}),tx('transfer','',400,{account_id:'',from_account_id:'bank',to_account_id:'cc_one'})]});assert.deepEqual(b.by,{food:750,credit_card:500})})
test('an old card payment still uses the credit card budget',()=>assert.equal(spend({plans:plan('2027-05',{credit_card:500}),rows:[tx('expense','credit_card',500)]}).left,0))
test('spending that is not consumption is not listed',()=>assert.deepEqual(spend({rows:[tx('expense','travel',900)]}).others,[]))
test('another month does not count',()=>assert.equal(spend({rows:[tx('expense','food',300,{reporting_month:'2027-04',transaction_date:'2027-04-30'})]}).spent,0))
test('before October 2026 there is no comparison',()=>assert.equal(spend({plans:plan('2026-09',{food:1000})},'2026-09').comparison,false))
test('nearly used from 85%, over above 100%',()=>{const w=app();assert.deepEqual([84.9,85,100,100.1].map(v=>w(`budgetLevel(${v},100)`)),['ok','near','near','over'])})

const bill=(o={})=>({bill_id:'b',account_id:'cc_one',kind:'opening',bill_date:'2027-05-10',due_date:'2027-05-22',total_amount:1000,minimum_due:50,...o})
const pay=(amount,date='2027-05-12')=>tx('transfer','',amount,{account_id:'',from_account_id:'bank',to_account_id:'cc_one',transaction_date:date,reporting_month:date.slice(0,7)})
const alerts=(day,{mode='full',b={},rows=[]}={})=>JSON.parse(app({day,bills:[bill(b)],rows,settings:{cc_one_payment_mode:mode}})('JSON.stringify(cardAlerts().map(a=>[a.id,a.level,a.text]))'))
const one=(day,o)=>{const list=alerts(day,o);assert(list.length<=1);return list[0]?.[2].replace('BNI Card one: ','')||''}
test('due in 8 days: nothing. In 7 days and today: pay',()=>{assert.equal(one('2027-05-14'),'');for(const day of ['2027-05-15','2027-05-22'])assert.equal(one(day),'Pay Rp 1.00K by 22 May 2027')})
test('minimum and full payment ask for their own amount',()=>{assert.equal(one('2027-05-20',{mode:'minimum'}),'Pay Rp 0.05K by 22 May 2027');assert.equal(one('2027-05-20',{mode:'minimum',rows:[pay(50)]}),'');assert.equal(one('2027-05-20',{rows:[pay(50)]}),'Pay Rp 0.95K by 22 May 2027')})
test('paid in full, or in the owner\'s favour: nothing',()=>{assert.equal(one('2027-05-20',{rows:[pay(1000)]}),'');assert.equal(one('2027-05-20',{rows:[pay(1200)]}),'')})
test('late once the due date has passed without the minimum',()=>{assert.equal(one('2027-05-23'),'The minimum of the 10 May 2027 bill is not fully paid');assert.equal(alerts('2027-05-23')[0][1],'bad')})
test('after the due date, with the minimum paid, a card paid in full gives no alert',()=>assert.equal(one('2027-05-23',{rows:[pay(50)]}),''))
test('the next bill is missing, and late comes first',()=>{assert.equal(one('2027-06-11',{rows:[pay(1000)]}),'The 10 Jun 2027 bill is not entered yet');assert.equal(one('2027-06-11'),'The minimum of the 10 May 2027 bill is not fully paid')})
test('month and year change',()=>{const b={bill_date:'2027-12-18',due_date:'2028-01-03'};assert.equal(one('2027-12-26',{b}),'');assert.equal(one('2027-12-27',{b}),'Pay Rp 1.00K by 3 Jan 2028')})
test('a bill without a due date gives no date',()=>assert.equal(one('2027-05-20',{b:{due_date:''}}),''))
test('no card menu and no cards started: no alerts',()=>{assert.equal(app({cards:false})('cardAlerts().length'),0);assert.equal(app()('cardAlerts().length'),0)})
test('hidden values hide the amount and the words about it',()=>{const w=app({day:'2027-05-20',bills:[bill()]});w('S.masked=true');assert.equal(w('cardAlerts()[0].text'),'BNI Card one: Pay Rp •••••• by 22 May 2027');assert.equal(w('leftText(-5)'),w('leftText(5)'));assert.equal(w('levelTag(90,100)+budgetBar(90,100,"2027-05")'),'')})
test('the bank\'s name is left out of the visible card name only',()=>{const w=app();assert.equal(w("cardShortName('cc_one')"),'Card one');assert.equal(w("cardStackItems('2027-05')[0].full"),'BNI Card one')})
test('the stack keeps its order when an account is added or removed',()=>{const w=app();w("stackOrder('x',['a','b','c']);S.stacks.x=['b','c','a']");assert.equal(w("stackOrder('x',['a','b','c','d']).join('')"),'bcad');assert.equal(w("stackOrder('x',['a','c']).join('')"),'ca')})
test('tabs and side menu: what counts as current',()=>{const w=app();const at=(page,stack=[])=>{w(`S.page='${page}';S.cardStack=${JSON.stringify(stack)}`);return w('currentTab()')};assert.deepEqual([at('home'),at('all'),at('monthly'),at('budgets',[{page:'home'}]),at('cards',[{page:'monthly'}])],['home','all','all','home','all'])})
console.log(`${count} home app tests passed`)
