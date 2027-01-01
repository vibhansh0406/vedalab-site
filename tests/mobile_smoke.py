from pathlib import Path
import functools, http.server, threading
from playwright.sync_api import sync_playwright

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory='_dist'))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
Path('_visual-check').mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for label,w,h in [('mobile-360',360,800),('mobile-390',390,844),('desktop',1440,900)]:
        page=browser.new_page(viewport={'width':w,'height':h}, device_scale_factor=1, is_mobile=label.startswith('mobile'), has_touch=label.startswith('mobile'))
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        for path in ['/','/veda-8b/','/campusone/','/about/']:
            page.goto(base+path,wait_until='load')
            page.locator('h1').wait_for()
            assert page.locator('h1').count()==1
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (label,path)
            assert page.locator('a[href="https://www.linkedin.com/in/vibhansh-x/"]').count()==1
            assert page.locator('canvas').count()==0
            assert page.locator('script[src$="workbench.mjs"],script[src$="studio.mjs"]').count()==0
            if path=='/veda-8b/':
                page.locator('button.option').filter(has_text='Q3_K_M').click()
                assert 'Q3_K_M' in page.locator('#command').inner_text()
            if path=='/campusone/':
                page.locator('#attended').fill('15')
                page.locator('#total').fill('20')
                assert '75% attendance' in page.locator('#insight').inner_text()
                page.locator('#clear').click()
                assert 'Enter your attendance' in page.locator('#insight').inner_text()
            if path=='/':
                assert page.locator('a[href="https://campusonehnbgu.pages.dev/"]').count()==1
                page.screenshot(path=f'_visual-check/{label}.png',full_page=True)
            print(f'PASS {label} {path}: no horizontal overflow, core links and tools available.')
        assert not errors, errors
        page.close()
    browser.close()
server.shutdown()
