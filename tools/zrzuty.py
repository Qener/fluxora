"""Zrzuty ekranu do README, robione z plików gotowego APK, więc zawsze pokazują wydaną wersję.

Użycie: python3 tools/zrzuty.py FLUXORA-x.y.z.n.apk
Wymaga pakietów playwright (z przeglądarką Chromium) i pillow. Zapisuje docs/img/*.webp oraz docs/img/wersja.txt.
"""
import asyncio, functools, http.server, io, math, pathlib, re, sys, tempfile, threading, zipfile
from PIL import Image
from playwright.async_api import async_playwright

apk = zipfile.ZipFile(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'img'
tmp = tempfile.TemporaryDirectory()
apk.extractall(tmp.name, [n for n in apk.namelist() if n.startswith('assets/public/')])


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(
    ('127.0.0.1', 0), functools.partial(Quiet, directory=tmp.name + '/assets/public')
)
threading.Thread(target=srv.serve_forever, daemon=True).start()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        cx = await b.new_context(viewport={'width': 360, 'height': 740}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = await cx.new_page()
        await pg.add_init_script(
            "localStorage.getItem('fluxora.settings')||localStorage.setItem('fluxora.settings',"
            "JSON.stringify({taught:true,preview:false,quality:'medium',welcomeAnim:false,uiv:2,panel:.58}))")

        async def shot(name):
            im = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')
            im.resize((540, 1110), Image.LANCZOS).save(out / f'{name}.webp', quality=82, method=6)

        await pg.goto(f'http://127.0.0.1:{srv.server_port}/')
        await pg.evaluate('document.fonts.ready')
        await pg.wait_for_timeout(1500)
        print('Sora:', await pg.evaluate("document.fonts.check('14px Sora')"))
        await shot('start')
        await pg.tap('#play')
        await pg.wait_for_timeout(700)
        cdp = await cx.new_cdp_session(pg)
        at = lambda k: [
            {'x': 360 * (.25 + i * .25 + .13 * math.cos(k / 6 + i * 2)), 'y': 740 * (.42 - .17 * math.sin(k / 5 + i * 2)), 'id': i}
            for i in range(3)]
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': at(0)})
        for k in range(1, 46):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': at(k)})
            await pg.wait_for_timeout(50)
        await shot('granie')
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        # dwie ścieżki pętli, zagrane na ekranie
        async def phrase(x, y, n):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 0}]})
            for k in range(1, n):
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [
                    {'x': x + k * 9, 'y': y + 60 * math.sin(k / 3), 'id': 0}]})
                await pg.wait_for_timeout(50)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

        await pg.tap('#loop')
        await phrase(60, 380, 26)
        await pg.tap('#loop')
        await pg.locator('#looprow button').nth(0).tap()
        await phrase(160, 300, 18)
        await pg.tap('#loop')
        await pg.locator('#looprow button').nth(2).tap()
        await pg.wait_for_timeout(700)
        await pg.locator('#head .del').last.tap()
        await pg.wait_for_timeout(700)
        await shot('looper')
        await pg.locator('#head .del').last.tap()
        await pg.tap('#loop')
        await pg.wait_for_timeout(500)

        async def module(page):
            await pg.tap('#menu')
            await pg.locator(f'#nav [data-tab={page}]').tap()
            await pg.wait_for_timeout(700)

        await module('easy')
        await pg.tap('.steps li:nth-child(2) button')
        await pg.wait_for_timeout(500)
        await shot('kreator')
        await pg.locator('#head .del').last.tap()
        await pg.wait_for_timeout(400)
        await pg.tap('#sound')
        await pg.wait_for_timeout(700)
        await shot('brzmienia')
        await pg.tap('#sound')
        await module('look')
        await shot('motywy')
        await pg.locator('#head .del').last.tap()
        await pg.wait_for_timeout(400)
        await pg.tap('#menu')
        await pg.wait_for_timeout(500)
        await shot('menu')
        # telewizor: ten sam plik, sterowanie pilotem
        tv = await (await b.new_context(viewport={'width': 960, 'height': 540}, device_scale_factor=1)).new_page()
        await tv.add_init_script(
            "localStorage.setItem('fluxora.settings',JSON.stringify({taught:true,uiv:2,preview:false,quality:'medium',welcomeAnim:false}))")
        await tv.goto(f'http://127.0.0.1:{srv.server_port}/?tv')
        await tv.wait_for_timeout(1200)
        await tv.keyboard.press('Enter')
        await tv.wait_for_timeout(3600)
        await tv.keyboard.press('Enter')
        for k in ['ArrowLeft'] * 5 + ['ArrowRight'] * 9:
            await tv.keyboard.press(k)
            await tv.wait_for_timeout(110)
        Image.open(io.BytesIO(await tv.screenshot())).convert('RGB').save(out / 'telewizor.webp', quality=82, method=6)
        js = ''.join(apk.read(n).decode('utf8', 'ignore') for n in apk.namelist() if re.search(r'public/.*\.js$', n))
        ver = re.search(r'FLUXORA [`",\s${}]*[^0-9]{0,20}(\d+\.\d+\.\d+)', js) or re.search(r'["`](\d+\.\d+\.\d+)\.\d+["`]', js)
        (out / 'wersja.txt').write_text(ver[1] + '\n')
        print('wersja:', ver[1])
        await b.close()


asyncio.run(main())
