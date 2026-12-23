// Loads cards.js, home.js, desk.js and app.js without a browser, so their calculations can be tested with invented data.
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
export function appContext(data,{today='2027-05-15',files=['cards.js','home.js','desk.js','app.js']}={}){
  const none=()=>{},store={getItem:()=>null,setItem:none,removeItem:none},real=Date
  class Clock extends real{constructor(...a){super(...(a.length?a:[`${today}T12:00:00`]))}static now(){return +new real(`${today}T12:00:00`)}}
  const world={console,Date:Clock,localStorage:store,sessionStorage:store,crypto:globalThis.crypto,TextEncoder,URLSearchParams,setTimeout,navigator:{},history:{pushState:none,go:none},
    document:{addEventListener:none,getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],documentElement:{dataset:{}}},addEventListener:none}
  world.window=world;vm.createContext(world)
  for(const f of files)vm.runInContext(readFileSync(f,'utf8'),world,{filename:f})
  world.__data=data;vm.runInContext('S.data=__data;S.month=thisMonth()',world)
  return code=>typeof code==='string'?vm.runInContext(code,world):(world.__f=code,vm.runInContext('__f(globalThis)',world))
}
