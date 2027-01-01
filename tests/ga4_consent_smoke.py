from pathlib import Path
import functools, http.server, threading
from playwright.sync_api import sync_playwright

# Serve staged pages with the actual production security headers, but no external
# analytics endpoint is ever reached: the network request is intercepted.
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        for line in Path('_dist/_headers').read_text().splitlines():
            if line.startswith('  ') and ': ' in line:
                name, value = line.strip().split(': ', 1)
                if name != 'Cache-Control':
                    self.send_header(name, value)
        super().end_headers()

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory='_dist'))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
Path('_visual-check').mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    for label, width, height in [('mobile360',360,800), ('mobile390',390,844), ('desktop',1440,900)]:
        context = browser.new_context(viewport={'width':width,'height':height}, is_mobile=label.startswith('mobile'), has_touch=label.startswith('mobile'))
        requests = []
        def intercept(route):
            requests.append(route.request.url)
            route.fulfill(status=200, content_type='application/javascript', body='/* intercepted test only */', headers={'Access-Control-Allow-Origin':'*', 'Cross-Origin-Resource-Policy':'cross-origin'})
        context.route('https://www.googletagmanager.com/**', intercept)
        context.route('https://*.google-analytics.com/**', intercept)
        page = context.new_page()
        for path in ('/', '/about/', '/veda-8b/', '/campusone/'):
            page.goto(base+path, wait_until='load')
            assert len(requests)==0, (label,path,requests)
            assert page.evaluate('window["ga-disable-G-G26GW8KC9R"]') is True
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.goto(base+'/?private_test_value=redact', wait_until='load')
        page.locator('#ga4-preferences summary').click()
        assert page.locator('[data-ga4-allow]').is_visible()
        assert page.locator('[data-ga4-deny]').is_visible()
        page.screenshot(path=f'_visual-check/ga4-{label}.png',full_page=True,animations='disabled')
        page.locator('[data-ga4-deny]').click()
        assert len(requests)==0
        assert page.evaluate('localStorage.getItem("vedalab.ga4.consent.v1")')=='no'
        with page.expect_response('https://www.googletagmanager.com/**'):
            page.locator('[data-ga4-allow]').click()
        page.locator('script[src*="googletagmanager.com/gtag/js"]').wait_for(state='attached')
        assert len(requests)==1, (label,requests)
        assert page.evaluate('window["ga-disable-G-G26GW8KC9R"]') is False
        event = page.evaluate('Array.from(window.dataLayer).map(x => Array.from(x)).find(x => x[0]==="event")')
        assert event[2]['page_location']==base+'/'
        assert event[2]['page_referrer']==''
        page.goto(base+'/about/', wait_until='load')
        assert len(requests)==2, (label,requests)
        page.locator('#ga4-preferences summary').click()
        with page.expect_navigation(wait_until='load'):
            page.locator('[data-ga4-deny]').click()
        assert len(requests)==2, (label,requests)
        assert page.evaluate('localStorage.getItem("vedalab.ga4.consent.v1")')=='no'
        assert page.evaluate('window["ga-disable-G-G26GW8KC9R"]') is True
        context.close()
    browser.close()
server.shutdown()
print('GA4 consent checks passed on 360px, 390px and 1440px.')
