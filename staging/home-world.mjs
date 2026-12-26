// A page of PortOS in Chromium against apps-script.gs on a simulated Google Sheet. Every name and amount is invented.
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {backend,demoSheet} from './fake-google.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')

export const TODAY='2027-05-15'
const M=1e6,BILLS=['bill_id','account_id','bill_date','due_date','total_amount','minimum_due','kind','last_updated_timestamp','notes'],BASE=['base_item_id','account_id','kind','display_name','amount','usual_day','start_month','end_month','category_id','amount_status','active','notes']
export function homeSheet(){
  const t=demoSheet(),add=(name,row)=>t.Workbook.push(t.Workbook[0].map(h=>({transaction_id:name,created_timestamp:`${row.transaction_date}T10:00:00Z`,reporting_month:row.transaction_date.slice(0,7),source:'demo',...row})[h]??''))
  t.Workbook[0].push('amount_status','base_item_id','card_posting_date')
  t.Config_Accounts=[['account_id','display_name','institution','account_type','active','include_in_liquid_cash','include_in_actual_bni_sum','allow_receivable_transactions','display_order'],
    ['ops','Demo Daily','BSI','cash',true,true,false,true,10],['bank','Demo Saving','BNI','cash',true,true,true,true,20],['wallet','Demo Wallet','Cash','cash',true,true,false,true,30],
    ['cc_one','BNI Demo Gold','BNI','credit_card',true,false,false,false,40],['cc_two','BNI Demo Titanium Plus','BNI','credit_card',true,false,false,false,50],['cc_three','BSI Demo Green','BSI','credit_card',true,false,false,false,60]]
  t.Config_Instruments=[['instrument_id','display_name','active','institution','asset_group','valuation_method','required_for_month_close','include_in_total_portfolio','plan_category_id','track_reconciliation_value','allow_update_value'],
    ['luna','Demo Luna Fund',true,'BNI','market','manual_market_value',true,true,'luna',true,true],['orbit','Demo Orbit',true,'Mandiri','market','manual_market_value',true,true,'orbit',true,true],['pension','Demo Pension',true,'BRI','retirement','manual_market_value',true,true,'pension',false,true]]
  t.Config_Categories=[['category_id','display_name','active','allow_transaction_entry','transaction_type','cost_centre','include_in_spending_composition','include_in_budget_analysis','include_in_expense_filter','include_in_spending_rate','display_order'],
    ['salary','Demo Pay',true,true,'income','',false,true,false,false,1],['food','Demo Food',true,true,'expense','core',true,true,true,true,2],['phone','Demo Phone',true,true,'expense','core',true,true,true,true,3],['fun','Demo Fun',true,true,'expense','discretionary',true,true,true,true,4],
    ['house','Demo House',true,true,'expense','home_base',true,true,true,false,5],['trip','Demo Trip',true,true,'expense','intercity',true,true,true,false,6],['fees','Demo Fees',true,true,'expense','shared',true,true,true,false,7],
    ['credit_card','Demo Card Payment',true,false,'expense','core',true,true,true,false,8],['cash_unaccounted','Demo Gap',true,false,'expense','shared',true,true,true,false,9],['cash_withdrawal','Demo Withdrawal',true,true,'expense','shared',true,true,true,false,10]]
  t.Settings=[['key','value'],['forecast_end_period','2028-12'],['card_extras_limit',1.5*M],['card_minimum_rate',.05],['card_late_rate',.01],['card_late_cap',100000],['cc_three_payment_mode','minimum'],['cc_three_fee_method','interest'],['cc_three_interest_rate',.21]]
  t.Monthly_Plan=[['reporting_month','section','category_id','planned_amount','plan_classification','active'],...['2026-09','2027-03','2027-04','2027-05','2027-06','2027-07','2027-08'].flatMap(m=>[['income','salary',12*M,'fixed'],['expenses','food',2*M,'regular'],['expenses','phone',.5*M,'regular'],['expenses','fun',.6*M,'regular'],['expenses','house',3*M,'regular'],['expenses','credit_card',1*M,'regular'],['investments','luna',1*M,'regular']].map(r=>[m,...r,true]))]
  t.AccountBalances=[['reporting_month','account_id','actual_balance','balance_observed_date','source','status','notes'],['2027-03','ops',5*M,'2027-04-01','banking_app','confirmed',''],['2027-03','bank',30*M,'2027-04-01','banking_app','confirmed',''],['2027-03','wallet',.4*M,'2027-04-01','banking_app','confirmed',''],
    ['2027-04','ops',6*M,'2027-05-01','banking_app','confirmed',''],['2027-04','bank',31*M,'2027-05-01','banking_app','confirmed','']]
  t.Portfolio_Snapshots=[['snapshot_id','reporting_month','instrument_id','amount','value_basis','status','source_reference','notes'],...['2026-12','2027-04'].flatMap((m,i)=>[['bank',30*M],['ops',6*M],['wallet',.4*M],['luna',(50+i)*M],['orbit',20*M],['pension',35*M]].map(([id,a])=>[m+id,m,id,a,'demo','confirmed_closed','','']))]
  t.Card_Bills=[BILLS,['b1','cc_one','2027-05-08','2027-05-20',.78*M,'','opening','',''],['b2','cc_two','2027-05-09','2027-05-29',.35*M,'','opening','',''],['b3','cc_three','2027-05-02','2027-05-18',3.2*M,.16*M,'opening','','']]
  t.Card_Base=[BASE,['i1','cc_one','subscription','Demo Music',.065*M,24,'2027-01','','phone','',true,''],['i2','cc_three','subscription','Demo Cloud',.045*M,28,'2027-01','','phone','estimated',true,'']]
  add('t1',{transaction_date:'2027-05-01',transaction_type:'income',category_id:'salary',amount:12*M,account_id:'ops'})
  add('t2',{transaction_date:'2027-05-02',transaction_type:'expense',category_id:'food',amount:.62*M,account_id:'ops',note:'Weekly shop'})
  add('t3',{transaction_date:'2027-05-03',transaction_type:'expense',category_id:'phone',amount:.46*M,account_id:'ops',note:'Internet'})
  add('t4',{transaction_date:'2027-05-04',transaction_type:'expense',category_id:'fun',amount:.71*M,account_id:'wallet',note:'Concert'})
  add('t5',{transaction_date:'2027-05-05',transaction_type:'expense',category_id:'house',amount:1.4*M,account_id:'bank',note:'Electricity'})
  add('t6',{transaction_date:'2027-05-06',transaction_type:'expense',category_id:'trip',amount:2.4*M,account_id:'bank',note:'Car shipping'})
  add('t7',{transaction_date:'2027-05-10',transaction_type:'expense',category_id:'food',amount:.24*M,account_id:'cc_one',note:'Dinner'})
  add('t8',{transaction_date:'2027-05-11',transaction_type:'expense',category_id:'fun',amount:.18*M,account_id:'cc_two',note:'Shoes'})
  add('t9',{transaction_date:'2027-05-12',transaction_type:'split_bill',category_id:'food',amount:.3*M,my_share:.1*M,reimbursable_amount:.2*M,reimbursement_status:'pending',account_id:'ops',note:'Shared lunch'})
  add('t10',{transaction_date:'2027-05-13',transaction_type:'transfer',amount:.5*M,from_account_id:'bank',to_account_id:'wallet'})
  add('t11',{transaction_date:'2027-05-13',transaction_type:'investment',instrument_id:'luna',amount:1*M,account_id:'bank'})
  add('t12',{transaction_date:'2027-04-20',transaction_type:'expense',category_id:'food',amount:.9*M,account_id:'ops',note:'April shop'})
  for(let i=1;i<=4;i++)add('s'+i,{transaction_date:'2027-05-14',transaction_type:'expense',category_id:'food',amount:20000*i,account_id:'wallet',note:'Snack '+i})
  return t
}
// How much of the way round a control its keyboard outline is visible: points that change by at least 3 to 1.
export async function focusShare(d,s){
  const e=d.locator(s).first();await e.scrollIntoViewIfNeeded();await d.evaluate(()=>document.activeElement.blur());const b=await e.boundingBox(),clip={x:Math.max(0,b.x-6),y:Math.max(0,b.y-6),width:b.width+12,height:b.height+12},off=(await d.screenshot({clip})).toString('base64');await d.keyboard.press('Shift');await e.focus()
  if(!await e.evaluate(x=>x===document.activeElement&&x.matches(':focus-visible')))return 0;await d.waitForTimeout(200);const on=(await d.screenshot({clip})).toString('base64')
  // Points that change by at least 3 to 1: the outline has to go round most of the control.
  return d.evaluate(async([a,b])=>{const px=async x=>{const i=new Image();i.src='data:image/png;base64,'+x;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return[g.getImageData(0,0,i.width,i.height).data,i.width,i.height]},l=(d,i)=>[0,1,2].reduce((s,k)=>{const v=d[i+k]/255;return s+[.2126,.7152,.0722][k]*(v<=.03928?v/12.92:((v+.055)/1.055)**2.4)},0);const [p,w,h]=await px(a),[q]=await px(b);let n=0;for(let i=0;i<p.length;i+=4){const x=l(p,i),y=l(q,i);if((Math.max(x,y)+.05)/(Math.min(x,y)+.05)>=3)n++}return n/(2*2*(w+h-24))},[off,on]);
}
const types={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',png:'image/png',svg:'image/svg+xml'}
export async function world({tables=homeSheet(),root='.',day=TODAY}={}){
  const sheet=backend(join(root,'apps-script.gs'),tables),requests=[],problems=[];let files=root
  const server=createServer(async(q,r)=>{
    if(q.method==='POST'){let body='';for await(const c of q)body+=c;const {client_request_id,...request}=JSON.parse(new URLSearchParams(body).get('payload'));requests.push(request);r.setHeader('content-type','application/json');return r.end(JSON.stringify(sheet.call(request.action,request)))}
    const path=new URL(q.url,'http://x').pathname,file=join(files,path==='/'?'index.html':path);if(!existsSync(file)){r.statusCode=404;return r.end()}
    r.setHeader('content-type',types[file.split('.').pop()]||'text/plain');r.end(readFileSync(file))
  }).listen(0);await new Promise(r=>server.once('listening',r))
  const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch()
  const open=async(width=390,{scheme='light',height=850,scale=1,touch=false,change='',noChart=false,...context}={})=>{
    const c=await browser.newContext({viewport:{width,height},colorScheme:scheme,serviceWorkers:'block',deviceScaleFactor:scale,hasTouch:touch,...context});await c.route('**/*',x=>x.request().url().startsWith(origin)?x.continue():x.abort());if(noChart)await c.route('**/chart.umd.js*',x=>x.abort())
    const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>problems.push(e.message));p.on('dialog',d=>{p.said=d.message();d.accept()});await p.clock.setFixedTime(new Date(day+'T12:00:00'))
    await p.addInitScript(o=>{localStorage.setItem('pt13_endpoint',o+'/api');localStorage.setItem('pt13_token','demo');localStorage.setItem('pt13_pin_hash','x');sessionStorage.setItem('pt13_unlocked_until','9999999999999')},origin)
    await p.goto(origin+'/index.html');await p.evaluate(async code=>{window.said=[];const show=toast;toast=m=>{said.push(m);show(m)};ensurePrivateDataset(await post('getAll'));await syncData(false);if(code){(0,eval)(code);renderApp()}},change);await p.waitForFunction(()=>document.querySelector('#page').children.length>0);return p
  }
  return{serve:folder=>{files=folder},sheet,requests,problems,open,origin,browser,close:async()=>{await browser.close();server.close()}}
}
