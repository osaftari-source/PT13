"""Run from PT13 root after build. Only loopback output is served."""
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
headers = (root/'_headers').read_text().splitlines()[1:]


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
    context = browser.new_context(viewport={'width':412,'height':915})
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
    assert last()['category_id']=='cash_unaccounted'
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
    assert ev("S.data.transactions.some(t=>t.category_id==='cash_unaccounted')")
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
    browser.close()
server.shutdown()
