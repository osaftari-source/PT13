"""Run from PT13 root after build. Only loopback output is served."""
import hashlib
import os
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path('staging/dist')
baseline = '4ae3f2b9e07f6d453609ea27349391c6e0b29f85'
files = subprocess.check_output(['git','ls-tree','-r','--name-only',baseline]).decode().splitlines()
for path in files:
    assert Path(path).read_bytes() == subprocess.check_output(['git','show',baseline+':'+path]), path
assert len(files)==75
print('Baseline files identical',len(files))
head = subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
for branch,sha in [('',head),('infra/portos-staging',''),('main',head),('fork/topic',head),
                   ('infra/portos-staging','0'*40),('infra/portos-staging',head)]:
    run = subprocess.run(['node','staging/build.mjs'], capture_output=True,
        env=dict(os.environ,CF_PAGES='1',CF_PAGES_BRANCH=branch,CF_PAGES_COMMIT_SHA=sha))
    print(branch,sha[:8],run.returncode)
    if branch=='infra/portos-staging' and sha==head:
        assert run.returncode==0,run.stderr
    else:
        assert b'Unverified staging source' in run.stderr
subprocess.run(['node','staging/guards.test.mjs'],check=True)
for file in [*root.rglob('*'),*Path('staging').glob('*.*')]:
    if file.is_file() and file.suffix!='.png' and file.name!='test.py':
        source=file.read_text()
        assert not any(marker in source for marker in ['script.google.com','docs.google.com',
            'BEGIN PRIVATE KEY','AIza','ghp_','github_pat_','AKIA','pt13_token']),file
assert hashlib.sha256((root/'_headers').read_bytes()).hexdigest() == (
    'c5e7e0524ae96d56d85e307117be9d8eebd3bee908540b18f168966e3a3b32b0')
headers = (root/'_headers').read_text().splitlines()[1:]


violations = []
console_log = []


def monitor(context):
    # Persist across navigations, including reset and failure injection.
    def capture(message):
        console_log.append((message.type, message.location, message.text))
        if any(s in message.text.lower() for s in (
                'content security policy', 'content-security-policy', 'csp-event',
                'violates the following', 'inline-dom')):
            violations.append(console_log[-1])

    context.on('console', capture)
    context.add_init_script("""(() => {
      document.addEventListener('securitypolicyviolation', e => console.error('CSP-EVENT',
        JSON.stringify([location.origin,e.sourceFile,e.blockedURI,e.effectiveDirective,e.lineNumber])))
      function inspect(el) {
        for (const a of el.attributes)
          if (/^on/i.test(a.name) || /^javascript:/i.test(a.value.replace(/\\s/g,'')))
            console.error('INLINE-DOM',location.origin,el.tagName,a.name)
      }
      new MutationObserver(records => {
        for(const r of records) {
          if(r.type==='attributes') inspect(r.target)
          for(const el of r.addedNodes) if(el.nodeType===1){
            inspect(el)
            el.querySelectorAll('*').forEach(inspect)
          }
        }
      }).observe(document,{subtree:true,childList:true,attributes:true})
    })()""")


def test_visible(browser, width):
    ctx = browser.new_context(viewport={'width':width,'height':915})
    monitor(ctx)
    requests, errors, dialogs = [], [], []
    ctx.on('request',lambda r: requests.append(r.url))
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page = ctx.new_page()
    page.set_default_timeout(4500)
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
    response = page.goto(origin+'/')
    policy = response.headers['content-security-policy']
    assert policy == page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content') + "; frame-ancestors 'none'"
    page.wait_for_selector('#app:visible')
    # Count even redundant clears of an already empty modal, without
    # invoking the handler or changing its behavior.
    page.evaluate("""() => {
      const host=document.querySelector('#modalHost')
      const desc=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML')
      window.writes=[]
      Object.defineProperty(host,'innerHTML',{get:desc.get,set(value){
        writes.push(value ? 'open' : 'clear')
        desc.set.call(this,value)
      }})
    }""")
    record = page.locator('#desktopRecord' if width==1440 else '#fab')
    nav = '#sidebar' if width==1440 else '#mobileNav'
    modal = page.locator('#modalHost .modal')
    original = page.evaluate('S.data.transactions')
    for method in ['click','Enter','Space']:
        for target in ('monthly','settings','dashboard'):
            page.click(f'{nav} [data-page="{target}"]')
            assert page.evaluate('S.page') == target
        page.evaluate('writes.length=0')
        record.click()
        assert modal.count()==1 and modal.locator('h2').inner_text()=='Record activity'
        cancel = modal.get_by_role('button',name='Cancel')
        if method=='click':
            cancel.click()
        else:
            cancel.press(method)
        assert modal.count()==0 and page.evaluate('writes')==['open','clear']
        assert page.evaluate('S.data.transactions')==original
    record.click()
    modal.locator('[data-act=expense]').click()
    modal.locator('#cancelModal').click()
    assert modal.count()==0 and page.evaluate('S.data.transactions')==original
    record.click()
    modal.locator('[data-act=expense]').click()
    form = modal.locator('#activityForm')
    form.locator('[name=category_id]').select_option('food')
    form.locator('[name=amount]').fill('71231')
    form.locator('[name=note]').fill('Synthetic CSP check')
    form.get_by_role('button',name='Save').click()
    created = page.evaluate('S.data.transactions')
    assert len(created)==len(original)+1 and created[-1]['amount']==71231
    tid = created[-1]['transaction_id']
    page.click(f'{nav} [data-page="monthly"]')
    page.click(f'[data-edit="{tid}"]:visible')
    form.locator('[name=amount]').fill('71232')
    form.get_by_role('button',name='Save').click()
    assert page.evaluate('S.data.transactions.length')==len(created)
    assert page.evaluate('S.data.transactions.at(-1).amount')==71232
    page.click(f'[data-delete="{tid}"]:visible')
    assert dialogs==['Delete this transaction?'] and page.evaluate('S.data.transactions')==original
    with page.expect_navigation():
        page.click('#resetStage')
    page.wait_for_selector('#app:visible')
    assert page.evaluate('S.data.transactions')==original
    assert not errors and not violations, (errors,violations)
    assert all(url.startswith(origin+'/') for url in requests),requests
    print(width,'click, Enter, Space each 1 open / 1 clear; transaction counts',
          len(original),len(created),len(created),len(original),'local requests',len(requests))
    ctx.close()


def test_hosts(browser):
    # Fulfill every request from disk, including requests on lookalike origins.
    # Worker registration is tested separately on the real loopback server.
    from urllib.parse import urlsplit
    import mimetypes

    allowed = ['portos-staging.pages.dev', '257b9b5f.portos-staging.pages.dev',
               'infra-portos-staging.portos-staging.pages.dev', 'localhost', '127.0.0.1',
               'PORTOS-STAGING.pages.dev:8443']
    denied = ['pages.dev', 'other.pages.dev', 'evilportos-staging.pages.dev',
              'portos-staging.pages.dev.example.org', 'localhost.example.org',
              '127.0.0.2', 'osaftari-source.github.io', 'xportos-staging.pages.dev',
              'portos-staging.pages.dev.evil.example', 'portos-staging-pages.dev',
              'portos-staging.pages.dev.', '[::1]']
    for host in allowed + denied:
        ctx = browser.new_context(service_workers='block')
        monitor(ctx)
        errors, unexpected = [], []

        def serve(route):
            url = urlsplit(route.request.url)
            path = url.path[1:] or 'index.html'
            if url.netloc != host.lower() or path not in {
                'index.html', 'styles.css', 'app.js', 'chart.js', 'manifest.json',
                'icons/icon-192.png', 'icons/icon-512.png'
            }:
                unexpected.append(route.request.url)
                return route.abort()
            route.fulfill(body=(root/path).read_bytes(),
                          content_type=mimetypes.guess_type(path)[0],
                          headers=dict(line.strip().split(': ',1) for line in headers))

        ctx.route('**/*', serve)
        page = ctx.new_page()
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.add_init_script("""window.reads=[]
            const get=Storage.prototype.getItem
            Storage.prototype.getItem=function(k){reads.push(k);return get.call(this,k)}""")
        page.goto('https://'+host+'/')
        if host in allowed:
            page.wait_for_function("document.querySelector('#stageStatus').textContent==='Synthetic data'",
                                   timeout=4000)
            assert page.locator('#app').is_visible() and not errors, (host,errors)
            assert page.evaluate("Chart.version==='4.4.1' && S.data.privateData && S.page==='dashboard'")
        else:
            assert page.inner_text('#stageStatus') == 'Synthetic data unavailable'
            assert errors == ['Invalid staging host'], (host,errors)
            assert not page.locator('#app').is_visible()
            assert page.evaluate('reads.length===0 && localStorage.length===0')
        assert not unexpected, unexpected
        print('initialized' if host in allowed else 'blocked',host)
        ctx.close()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args):
        super().__init__(*args,directory=str(root))

    def log_message(self,*args):
        pass

    def end_headers(self):
        for line in headers:
            self.send_header(*line.strip().split(': ',1))
        super().end_headers()


server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
origin = 'http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    test_hosts(browser)
    for width in (360,412,1440):
        test_visible(browser,width)
    context = browser.new_context(viewport={'width':412,'height':915})
    monitor(context)
    requests,errors = set(),[]
    context.on('request',lambda r: requests.add(r.url))
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    p=context.new_page()
    p.set_default_timeout(3500)
    p.on('dialog',lambda d:d.accept())
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('console',lambda m:print(m.text[:150]) if m.type=='error' else None)
    ev=p.evaluate
    # Seed only dummy canaries and caches before first worker registration.
    p.goto(origin+'/Chart-LICENSE.md')
    ev("""async()=>{localStorage.pt13_cache='dummy';sessionStorage.pt13_away_at='dummy'
      await caches.open('another-app');await caches.open('portos-stage:v1:old')}""")
    context.add_init_script("""const get=Storage.prototype.getItem
      Storage.prototype.getItem=function(key){
        if(!key.startsWith('portos-stage:'))throw Error('unscoped storage read')
        return get.call(this,key)
      }""")
    p.goto(origin+'/')
    assert head[:12] in p.inner_text('#stage')
    assert ev("portfolioRecordedRows(S.month).length>=4")
    print(browser.version,p.inner_text('body')[:260],errors)
    assert ev("S.data.privateData && S.page==='dashboard' && !!window.Chart")
    ev('navigator.serviceWorker.ready.then(()=>true)')
    assert ev("caches.keys()")==['another-app']
    assert ev("Object.keys(localStorage).every(k=>k==='pt13_cache'||k.startsWith('portos-stage:'))")
    original=ev('S.data.transactions')
    for page in ['monthly','portfolio','settings','dashboard']:
        p.click('#mobileNav [data-page='+page+']')
        assert ev('S.page')==page and len(p.inner_text('#page'))>150
        print(page,p.inner_text('#page')[:60])
        if page=='portfolio':
            p.click('[data-plan-scenario=guaranteed_only]')
            assert ev("currentPlanScenario()==='guaranteed_only' && !!document.querySelector('.scenario-banner')")
            p.click('[data-plan-scenario=base]')
        if page=='settings':
            assert not p.locator('#editConnection,input[type=password],[name=endpoint],[name=token]').count()
            for theme in ['dark','light']:
                p.select_option('#themeMode',theme)
                assert ev('document.documentElement.dataset.theme')==theme
            p.click('#settingsMask')
            assert ev('S.masked')
            p.click('#settingsMask')

    def submit(js,**fields):
        ev(js)
        form=p.locator('#modalHost form')
        for name,value in fields.items():
            control=form.locator('[name='+name+']')
            if control.evaluate('el=>el.tagName')=='SELECT':
                control.select_option(value)
            else:
                control.fill(value)
        form.locator('button.btn-primary').last.click()
        if form.count():
            raise AssertionError((form.inner_text(),errors))
        assert not errors,errors
        print('saved',js)

    def last():
        return ev('S.data.transactions.at(-1)')

    submit("openTransactionForm('expense')",amount='11223',category_id='food')
    assert last()['amount']==11223
    submit('openEditTransaction(S.data.transactions.at(-1).transaction_id)',amount='12345')
    assert last()['amount']==12345
    ev("deleteTransaction(S.data.transactions.at(-1).transaction_id,null)")
    assert ev('S.data.transactions')==original
    submit("openTransactionForm('split_bill')",amount='90000',my_share='50000',category_id='food')
    assert last()['reimbursable_amount']==40000
    submit('openReimbursement(S.data.transactions.at(-1).transaction_id)')
    assert last()['reimbursement_status']=='reimbursed'
    submit("openTransactionForm('investment')",amount='71234',instrument_id='orbit')
    assert last()['instrument_id']=='orbit'
    submit('openReallocationForm()',amount='11000',from_asset='instrument:luna',to_asset='instrument:orbit')
    assert last()['to_instrument_id']=='orbit'
    for account in ['bni_saving','wallet']:
        submit("openBalance('"+account+"')",actual_balance='11000')
        assert ev("S.data.accountBalances.some(b=>b.reporting_month===S.month && b.actual_balance===11000 && b.account_id==='"+account+"')")
    assert last()['to_instrument_id']=='orbit' # a balance check creates no transaction
    assert ev('typeof unaccountedFor(S.month).wallet')=='number'
    submit("openValuation('luna','confirm')",amount='7123456')
    assert ev("S.data.assetValuations.some(v=>v.status==='confirmed' && v.amount===7123456)")
    ev("navigateToPage('monthly');openReportSetup()")
    p.click('#fullReport')
    assert ev('!!S.report') and len(p.inner_text('#page'))>500
    print('report',p.inner_text('#page')[:90])
    assert ev("post('unknown').then(()=>false,e=>e.message.includes('Unsupported'))")
    ev("""async()=>{
        const {result}=await post('createReceivable',{receivable:{short_reference:'Test',original_amount:500,
          source_account_id:'wallet',origination_date:today()}})
        const receivable_id=result.receivable.receivable_id
        await post('updateReceivableMetadata',{receivable_id,updates:{notes:'test'}})
        await post('recordReceivableSettlement',{settlement:{transaction_date:today(),receivable_id,amount:500,account_id:'wallet'}})
        const rec=(await post('getAll')).receivables.at(-1)
        if(rec.status!=='Settled'||rec.notes!=='test')throw Error('receivable')
        await post('saveMonthSnapshot',{reporting_month:latestClosed(),status:'confirmed_closed',
          rows:[{instrument_id:'orbit',amount:100}]})
        if((await post('getAll')).portfolioSnapshots.at(-1).amount!==100)throw Error('snapshot')
    }""")
    p.reload()
    assert not ev("S.data.transactions.some(t=>t.category_id==='cash_unaccounted')")
    assert last()['transaction_type']=='receivable_settlement'
    with p.expect_navigation():
        p.click('#resetStage')
    assert ev('S.data.transactions')==original
    assert ev("localStorage.pt13_cache==='dummy' && sessionStorage.pt13_away_at==='dummy'")
    assert not errors,errors
    ev("localStorage.setItem(K.cache,'{}')")
    p.reload()
    assert not p.locator('#app').count() and 'unavailable' in p.inner_text('#stage')
    context.route('**/app.js*',lambda route:route.abort())
    p.reload()
    assert not p.locator('#app').is_visible() and 'unavailable' in p.inner_text('#stage')
    print('requests',sorted(requests))
    assert all(url.startswith(origin+'/') for url in requests)
    context.close()
    print('Console records',len(console_log),'CSP/inline violations',violations)
    assert not violations
    browser.close()
server.shutdown()
