"""Run against the static root on port 5173 with Playwright and Chromium."""
from playwright.sync_api import sync_playwright
import time, tempfile, pathlib

with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader'])
    for mobile in [False, True]:
        page = browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1440,'height':900},
                                has_touch=mobile,reduced_motion='reduce' if mobile else 'no-preference')
        page.set_default_timeout(4000)
        errors=[]
        page.on('console',lambda msg:errors.append((msg.text,msg.location)) if msg.type=='error' else None)
        page.on('pageerror',lambda msg:errors.append(str(msg)))
        page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
        page.on('requestfailed',lambda r:errors.append(r.url))
        page.on('dialog',lambda d:d.accept())
        if mobile:
            page.add_init_script("const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl'?null:old.call(this,t,...a)}")
        start=time.monotonic()
        page.goto('http://127.0.0.1:5173/')
        page.wait_for_selector('.pin')
        print('mobile' if mobile else 'desktop','ms to markers',round(1000*(time.monotonic()-start)),flush=True)
        assert page.locator('.flat').count()==int(mobile)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if mobile:
            assert page.locator('#play').evaluate('el=>getComputedStyle(el).transitionDuration')=='0s'
        page.screenshot(path='/tmp/mobile.png' if mobile else '/tmp/desktop.png')
        def hit(s):
            if mobile:page.tap(s)
            else:page.click(s)
        assert page.locator('#metrics .trend').count()==4
        def overlay():
            return page.locator('#world .links').inner_html(), page.locator('#metrics').inner_html()
        original=overlay()
        if not mobile:
            assert page.locator('#world .links path').count()==6
        hit('#forward')
        advanced=overlay()
        assert advanced[1]!=original[1]
        if not mobile:
            assert advanced[0]!=original[0]
        hit('#back')
        assert overlay()==original
        hit('#atlas')
        assert page.locator('.connection').count()==6
        assert page.locator('.reserve').count()==5
        assert page.locator('.shipment').count()==3
        hit('.connection >> nth=0 >> button >> nth=0')
        assert page.locator('.series i').count()==5
        hit('#close')
        hit('#focus')
        hit('#focus')
        if not mobile:
            pin=page.locator('.pin').first
            before=pin.evaluate('el=>el.style.left')
            page.locator('#world').press('ArrowRight')
            page.wait_for_function("before=>document.querySelector('#world .pin')?.style.left !== before && !!document.querySelector('#world .pin')",arg=before)
            pin.focus()
            pin.press('ArrowLeft')
            assert pin.evaluate('el=>el === document.activeElement && el.style.left')==before
            hit('#more')
            hit('#less')
        hit('#library')
        hit('[data-start=rome]')
        page.fill('#name','Test Rome')
        page.locator('#p0').press('ArrowRight')
        hit('#config button')
        assert page.inner_text('#date')=='476 CE'
        hit('#info')
        assert '476' in page.inner_text('#body')
        hit('#close')
        hit('#layer')
        hit('dialog [data-place="0"]')
        assert page.locator('.series i').count()==1
        hit('#close')
        hit('#speed')
        hit('#speed')
        hit('#play')
        page.wait_for_function("document.querySelector('#date').textContent!=='476 CE'")
        hit('#play')
        hit('#events button:first-child')
        assert 'Fictional model' in page.inner_text('#body')
        hit('.drivers button:not(:disabled)')
        assert page.locator('#heading').inner_text().lower()=='causal inspector'
        hit('#close')
        hit('#branch')
        page.fill('#name','Trade shock')
        page.select_option('#closed','0')
        page.check('#manual')
        hit('#config button')
        hit('#forward')
        assert 'blockade' in page.inner_text('#events')
        hit('#atlas')
        assert 'Rome is isolated' in page.inner_text('#body')
        hit('.reserve[data-place="0"]')
        assert 'Imports' in page.inner_text('.ledger')
        hit('#close')
        hit('#tree')
        hit('[data-select="1"]')
        hit('#forward')
        assert 'blockade' not in page.inner_text('#events')
        hit('#tree')
        hit('[data-compare="2"]')
        assert 'First different snapshot' in page.inner_text('#body')
        assert page.locator('.compare .reserve').count()==10
        page.locator('#sync').press('ArrowRight')
        hit('#close')
        saved=overlay()
        hit('#save')
        page.reload()
        hit('#archive')
        hit('#saved button:first-child')
        assert overlay()[1]==saved[1]
        assert 'TEST ROME' in page.inner_text('#universe').upper()
        hit('#archive')
        with page.expect_download() as download:hit('#download')
        f=pathlib.Path(tmp)/'run.json'
        download.value.save_as(f)
        page.set_input_files('#file',f)
        page.wait_for_selector('dialog',state='hidden')
        hit('#library')
        hit('[data-start=net]')
        hit('#config button')
        hit('#forward')
        assert 'Backlog' in page.inner_text('#metrics')
        hit('#atlas')
        assert page.locator('.connection').count()==5
        hit('#close')
        page.locator('#scrub').press('Home')
        assert page.inner_text('#date')=='Day 0'
        hit('#library')
        hit('#close')
        hit('#tree')
        hit('[data-select="0"]')
        hit('#cities')
        assert page.locator('.vessel').count()==4
        assert page.locator('.cargo').count()==5
        assert page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth')
        page.screenshot(path='/tmp/port-'+str(mobile)+'.png')
        hit('.outlook summary')
        assert '536 CE' in page.inner_text('.forecast')
        page.locator('.forecast').scroll_into_view_if_needed()
        page.screenshot(path='/tmp/forecast-'+str(mobile)+'.png')
        hit('#city-fork')
        assert page.locator('.vessel').count()==0
        hit('#later')
        assert '536 CE' in page.inner_text('#heading')
        assert '2.2' in page.inner_text('.city-vitals')
        hit('#parent-city')
        assert page.locator('.twin svg.harbor').count()==2
        page.screenshot(path="/tmp/twin-"+str(mobile)+".png")
        assert page.locator('.twin section:first-child .vessel').count()>0
        assert page.locator('.twin section:last-child .vessel').count()==0
        page.locator('#city-sync').press('Home')
        assert '476 CE' in page.inner_text('#city-date')
        hit('[data-compare-city="1"]')
        hit('[data-compare-city="0"]')
        hit('#back-city')
        assert '536 CE' in page.inner_text('#heading')
        assert page.locator('.cargo').count()==0
        hit('#earlier')
        assert page.locator('.cargo').count()>0
        hit('#later')
        hit('#later')
        hit('#close')
        assert 'Rome runs short' in page.inner_text('#events')
        hit('#events button:first-child')
        assert 'Prior grain shortages' in page.inner_text('#body')
        hit('[data-city="0"]')
        assert '536 CE' in page.inner_text('#heading')
        hit('#city-fork')
        assert 'Routes open' in page.inner_text('.city-note')
        hit('#close')
        hit('#tree')
        hit('[data-select="0"]')
        assert page.inner_text('#date')=='516 CE'
        page.goto('http://127.0.0.1:5173/classic.html')
        assert page.locator('.scenario').count()==40
        hit('#run')
        hit('#results button:first-child')
        page.reload()
        assert 'Rome never falls' in page.inner_text('#archive')
        assert not errors,errors
        print('passed',flush=True)
        page.close()
    browser.close()
