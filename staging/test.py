"""Run from PT13 root after build. Only loopback output is served."""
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
headers = (root/'_headers').read_text().splitlines()[1:]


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
    p.goto(origin+'/')
    print(browser.version,p.inner_text('body')[:260],errors)
    assert ev("S.data.privateData && S.page==='dashboard' && !!window.Chart")
    ev('navigator.serviceWorker.ready.then(()=>true)')
    assert ev("caches.keys()")==['another-app']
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
    p.reload()
    assert last()['category_id']=='cash_unaccounted'
    with p.expect_navigation():
        p.click('#resetStage')
    assert ev('S.data.transactions')==original
    assert ev("localStorage.pt13_cache==='dummy' && sessionStorage.pt13_away_at==='dummy'")
    assert not errors,errors
    ev("localStorage.setItem(K.cache,'{}')")
    p.reload()
    assert not p.locator('#app').count() and 'unavailable' in p.inner_text('#stage')
    print('requests',sorted(requests))
    assert all(url.startswith(origin+'/') for url in requests)
    browser.close()
server.shutdown()
