// A small stand-in for the Google services used by apps-script.gs. Invented data only, nothing leaves this process.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import vm from 'node:vm'

// Google Sheets turns "2027-01" into a date unless the cell is formatted as text first. It reads text that starts with = or + as a
// formula, and takes a leading apostrophe as the sign to keep the text as it is.
export const FORMULA='#FORMULA '
const typed=(value,isText)=>{
  if(typeof value!=='string')return value
  if(value.startsWith("'"))return value.slice(1)
  if(/^\s*[=+]/.test(value))return FORMULA+value
  return !isText&&/^\d{4}-\d{2}(-\d{2})?$/.test(value)?new Date(`${value.length===7?value+'-01':value}T00:00:00Z`):value
}
function sheet(grid){
  const text=new Set()
  return {grid,
    getLastColumn(){return Math.max(0,...grid.map(r=>r.length))},getLastRow(){return grid.length},
    getDataRange(){const w=this.getLastColumn();return{getValues:()=>grid.map(r=>Array.from({length:w},(_,i)=>r[i]??''))}},
    getRange(r,c,h=1,w=1){
      const put=(row,col,x)=>{(grid[row]??=[])[col]=typed(x,text.has(`${row}:${col}`))}
      return{getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>grid[r-1+i]?.[c-1+j]??'')),
        setValues(v){v.forEach((row,i)=>row.forEach((x,j)=>put(r-1+i,c-1+j,x)));return this},
        setNumberFormat(){text.add(`${r-1}:${c-1}`);return this},setValue(x){put(r-1,c-1,x);return this}}
    },
    deleteRow(r){grid.splice(r-1,1);text.clear()}}
}
export function backend(path,tables){
  const sheets=Object.fromEntries(Object.entries(tables).map(([name,grid])=>[name,sheet(structuredClone(grid))]))
  const lock={held:false,taken:0,flushed:0}
  const google={console,Date,
    SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,insertSheet:n=>sheets[n]=sheet([])}),flush(){assert(lock.held,'written before the lock is released');lock.flushed++}},
    Utilities:{getUuid:randomUUID,formatDate:(d,_,f)=>d.toISOString().slice(0,f==='yyyy-MM'?7:10)},
    Session:{getScriptTimeZone:()=>'UTC'},
    LockService:{getScriptLock:()=>({waitLock(){if(lock.held)throw new Error('lock taken twice');lock.held=true;lock.taken++},releaseLock(){lock.held=false}})},
    PropertiesService:{getScriptProperties:()=>({getProperty:()=>'demo'})},
    ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType:()=>t})}}
  vm.createContext(google);vm.runInContext(readFileSync(path,'utf8'),google)
  const call=(action,body={})=>JSON.parse(google.doPost({postData:{contents:JSON.stringify({action,token:'demo',...body})}}))
  const rows=name=>{const [head,...rest]=sheets[name].grid;return rest.map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??''])))}
  return{call,rows,sheets,lock}
}
const WORKBOOK=['transaction_id','created_timestamp','transaction_date','reporting_month','transaction_type','category_id','amount','account_id','from_account_id','to_account_id','instrument_id','receivable_id','note','source','my_share','reimbursable_amount','reimbursement_status','reimbursement_date','reimbursement_account_id','reimbursement_amount','legacy_type','legacy_instrument','migration_notes','last_updated_timestamp','cost_centre','behaviour','from_instrument_id','to_instrument_id']
// The Sheet as it is before the card menu, plus three demo cards.
export const demoSheet=()=>({
  Config_Accounts:[['account_id','display_name','active','include_in_liquid_cash','include_in_actual_bni_sum','allow_receivable_transactions','account_type'],
    ['bank','Demo Bank',true,true,true,true,'cash'],['wallet','Demo Wallet',true,true,false,true,'cash'],
    ...['cc_one','cc_two','cc_three'].map((id,i)=>[id,'Demo Card '+(i+1),true,false,false,false,'credit_card'])],
  Config_Instruments:[['instrument_id','display_name','active'],['luna','Demo Luna',true],['orbit','Demo Orbit',true]],
  Config_Categories:[['category_id','display_name','active','allow_transaction_entry','transaction_type','cost_centre','include_in_spending_composition'],
    ['salary','Demo Pay',true,true,'income','',false],['food','Demo Food',true,true,'expense','core',true],['fun','Demo Fun',true,true,'expense','discretionary',true],
    ['fees','Demo Fees',true,true,'expense','shared',true],['credit_card','Demo Card Payment',true,false,'expense','core',true],['cash_unaccounted','Demo Gap',true,false,'expense','shared',true]],
  Settings:[['key','value'],['forecast_end_period','2028-12']],
  Monthly_Plan:[['reporting_month','section','category_id','planned_amount']],
  Workbook:[[...WORKBOOK]]
})
