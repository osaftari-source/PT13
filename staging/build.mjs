import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,cpSync,mkdirSync,readdirSync,lstatSync} from 'node:fs'
import {bindActivityCancel, checkUI, checkStorage, localChart} from './guards.mjs'
import {synthetic} from './fixture.mjs'

const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const read=file=>readFileSync(file,'utf8')
const local=process.argv[2]==='--local' && !Object.keys(process.env).some(k=>k.startsWith('CF_PAGES'))
const head=git('rev-parse','HEAD')
const ref=git('branch','--show-current')
const branch=local?ref:process.env.CF_PAGES_BRANCH
const sha=local?head:process.env.CF_PAGES_COMMIT_SHA
if(branch!=='infra/portos-staging'||sha!==head||(ref&&ref!==branch)||
   !/github\.com[:/]osaftari-source\/PT13(?:\.git)?$/i.test(git('remote','get-url','origin')) ||
   git('status','--porcelain') || git('ls-files','staging/dist'))
  throw Error('Unverified staging source or dirty checkout')

const gs=read('apps-script.gs')
if(createHash('sha256').update(gs).digest('hex')!=='b57a5b209d8c49621d1bd37bdfafa4c0a4fcc9900c0bd570ca39a902e1fe64f4')
  throw Error('Review action contract before updating staging')
const lines=(first,last)=>gs.split('\n').slice(first-1,last).join('\n')
// Only schemas, value helpers and row handlers. No entry points, auth or I/O.
const mock=read('staging/mock-api.txt')
  .replace('/* ROW_HANDLERS */',()=>[lines(15,34),lines(129,131),lines(137,137),lines(206,389)
    .replace('function normalizeTransaction','function normalizeStandard')].join('\n'))
  .replace('/* ACTIONS */',()=>lines(57,67))

let js=read('app.js')
const version=js.match(/const APP_VERSION='(OS v[\d.]+)'/)[1]
function replace(pattern,value=''){
  const next=js.replace(pattern,()=>value)
  if(next===js)throw Error('Review staging transform '+pattern)
  js=next
}
replace(/const K=.*\nconst SESSION_MS=.*/, "const K={mask:'portos-stage:mask',theme:'portos-stage:theme',cache:'portos-stage:data'}")
replace(/^function apiUrl.*$/m)
replace(/^function saveCache[^]*?(?=function updateSyncIndicator)/m,
  'function saveCache(d){S.data=ensurePrivateDataset(d)}\n'+synthetic+'\n'+mock+'\n')
replace(/^function backgroundSync.*$/m)
replace(/^function renderPublic[^]*?(?=function navigateToPage)/m)
replace(/if\(!S.data\)\{renderPublic.*?renderLock\(\);return\}/)
replace(/<button class="icon-btn" title="Lock".*?<\/button>/)
replace("if($('lockBtn'))$('lockBtn').onclick=lock")
replace(/Connection, local protection.*?(?=<h3>Appearance)/,
  'Synthetic data · saved in this browser</p></div></div><div class="settings-grid"><div class="card"><div class="card-head"><div>')
replace(/Privacy and device.*?(?=<span>Hide financial values)/,'Privacy</h3></div></div><div class="kv">')
replace(/<button class="small-btn" id="changePin".*?Lock now<\/button>/)
replace(/<div class="card danger-zone".*?(?=\$\('installAppBtn'\).onclick)/,'</div>`;')
replace(/\$\('settingsLock'\).onclick=.*$/m,'}')
replace(/^function openConnectionEdit[^]*?(?=function drawBalanceHistory)/m)
replace(/^document.addEventListener\('click',touchSession.*$/m)
replace(/^window.addEventListener\('load'.*$/m,`
window.addEventListener('load',async()=>{
  const status=document.getElementById('stageStatus')
  document.getElementById('resetStage').onclick=()=>{
    if(confirm('Restore synthetic data and discard staging edits?')){
      Object.values(K).forEach(k=>localStorage.removeItem(k))
      location.reload()
    }
  }
  try{
    if(!window.Chart)throw Error('Missing charts')
    saveCache(await post('getAll'))
    S.month=currentAnalysisMonth()
    renderApp()
    status.textContent='Synthetic data'
    registerPortosServiceWorker()
  }catch{
    document.getElementById('app').remove()
    status.textContent='Staging unavailable'
  }
})`)
js=js.replaceAll('&&isUnlocked()','').replaceAll('Google Sheets','staging storage')
  .replaceAll('Private authenticated sync','Local simulation').replaceAll('Private data synced','Synthetic data refreshed')
if(/fetch\s*\(|apiUrl|pt13_|script\.google|type="password"|isUnlocked/.test(js))
  throw Error('Unexpected connection path')
js = bindActivityCancel(js)
checkStorage(js)
// Keep the original classic-script directive in place. Stop before any
// application initialization, even if the host is a deceptive suffix match.
const directive = "'use strict';\n"
if (!js.startsWith(directive)) throw Error('Review application execution mode')
js = directive + `
if (!['localhost','127.0.0.1','portos-staging.pages.dev'].includes(location.hostname) &&
    !location.hostname.endsWith('.portos-staging.pages.dev'))
  throw Error('Invalid staging host')
` + js.slice(directive.length)
const chart = readFileSync('staging/node_modules/chart.js/dist/chart.umd.js')
const chartVersion = JSON.parse(read('staging/node_modules/chart.js/package.json')).version
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; manifest-src 'self'; worker-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"
if (JSON.parse(read('staging/package.json')).dependencies['chart.js'] !== chartVersion)
  throw Error('Review staging Chart.js pin')
const html=localChart(read('index.html'), chartVersion, chart).replace('<head>',`<head><meta http-equiv="Content-Security-Policy" content="${csp}">`)
  .replaceAll('PortOS','PortOS Staging')
  .replace('<body>',`<body><aside id="stage">STAGING · <span id="stageStatus">Synthetic data unavailable</span>
  · ${version} · ${branch} · <code title="${sha}">${sha.slice(0,12)}</code>
  <button id="resetStage">Reset Test Data</button></aside>`)
for (const source of [js, html, chart.toString()]) checkUI(source)
const css=read('styles.css')+`
#stage{position:fixed;inset:0 0 auto;background:#53216e;color:white;text-align:center;font:600 12px/20px system-ui;z-index:2147483647;padding:4px}
#stage button{color:#331344;background:white;border-radius:5px;padding:2px 8px;font:inherit}
body{padding-top:60px!important}
.topbar,.sidebar{top:60px!important}
.modal-backdrop{top:60px!important}
@media(min-width:760px){body{padding-top:34px!important}.topbar,.sidebar,.modal-backdrop{top:34px!important}}
`
const out='staging/dist/'
mkdirSync(out,{recursive:true})
// Never publish stale extras or follow output symlinks on a rebuild.
const icons=JSON.parse(read('manifest.json')).icons.map(i=>i.src)
const allowed=['index.html','styles.css','app.js','_headers','manifest.json','chart.js',
  'Chart-LICENSE.md','service-worker.js','icons',...icons]
if(lstatSync('staging/dist').isSymbolicLink() || readdirSync(out,{recursive:true})
  .some(path=>!allowed.includes(path)||lstatSync(out+path).isSymbolicLink()))
  throw Error('Unexpected output entry')
const write=(file,data)=>writeFileSync(out+file,data)
write('index.html',html)
write('styles.css',css)
write('app.js',js)
write('_headers',`/*
  Content-Security-Policy: ${csp}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Cache-Control: no-store
`)
write('manifest.json',JSON.stringify({...JSON.parse(read('manifest.json')),id:'portos-staging',
  name:'PortOS Staging',short_name:'Staging',description:'Synthetic PortOS preview'}))
for(const {src} of JSON.parse(read('manifest.json')).icons)cpSync(src,out+src)
write('chart.js',chart)
cpSync('staging/node_modules/chart.js/LICENSE.md',out+'Chart-LICENSE.md')
write('service-worker.js',`
const prefix='portos-stage:v1:'
const current=prefix+'${sha}'
self.oninstall=e=>e.waitUntil(self.skipWaiting())
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(k=>k.startsWith(prefix)&&k!==current).map(k=>caches.delete(k)))))
`)
