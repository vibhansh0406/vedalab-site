"""First view, keyboard access, scenic motion and homepage examples."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from site_server import serve

SCREENSHOTS = Path("_visual-check")
SIZES = [(320, 640), (375, 812), (568, 320), (844, 390), (768, 1024),
         (1280, 720), (1440, 900), (1920, 955)]
LAYERS = """() => [...document.querySelectorAll('[data-horizon] img')]
    .map(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)"""


def check_summit(page):
    # The summit is at (1727, 351) in the 2400 × 1200 relief. A valid image
    # can still be cropped off the screen by a narrow or short layout.
    peaks = page.locator(".peaks")
    assert peaks.is_visible() and peaks.evaluate("""image => {
        const r = image.getBoundingClientRect();
        const x = r.left + .72 * r.width, y = r.top + .293 * r.height;
        const sun = document.querySelector('.sun').getBoundingClientRect();
        return 0 < x && x < innerWidth && 0 < y && y < innerHeight &&
            sun.left < x && x < sun.right && sun.top < y && y < sun.bottom;
    }"""), ("Summit outside the rising sun", page.viewport_size, peaks.bounding_box())


def inspect_home(browser, base, width, height):
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=width < 500, has_touch=width < 500,
                            reduced_motion="no-preference")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("requestfailed", lambda req: errors.append((req.url, req.failure)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async () => {throw new DOMException('Denied', 'NotAllowedError')}}
    })""")
    page.goto(base + "/", wait_until="load")
    page.evaluate("document.fonts.ready")
    assert not errors, errors
    assert page.locator("[data-horizon]").count() == 1, "Missing opening landscape"
    assert page.locator("h1").inner_text().strip() == "Veda Lab"
    for href in ("/veda-8b/", "/campusone/"):
        link = page.locator(f'[data-horizon] a[href="{href}"]')
        assert link.is_visible() and link.evaluate("""a => {
            const r = a.getBoundingClientRect();
            const title = a.querySelector('strong');
            return title.offsetHeight < 1.5 * parseFloat(getComputedStyle(title).fontSize) &&
                r.top >= 0 && r.bottom <= innerHeight + 1 && r.height >= 44 &&
                a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }"""), (width, href, link.bounding_box())
    assert page.locator("[data-horizon] img").evaluate_all(
        "imgs => imgs.length === 3 && imgs.every(i => i.naturalWidth === 2400)")
    sun = page.locator(".sun").bounding_box()
    assert sun["width"] >= .14 * min(width, height), (width, "Missing solar disc", sun)
    assert abs(sun["width"] - sun["height"]) < 1 and 0 <= sun["x"] < width - sun["width"]
    check_summit(page)
    forest = page.locator(".forest").bounding_box()
    assert forest["x"] <= 1 and forest["x"] + forest["width"] >= width - 1, forest
    assert page.locator(".sun").evaluate("""sun => {
        const rect = sun.getBoundingClientRect();
        for (let p = sun.parentElement; p; p = p.parentElement) {
            if (['clip', 'hidden'].includes(getComputedStyle(p).overflowY) &&
                p.getBoundingClientRect().top > rect.top + 1) return false;
        }
        return true;
    }"""), (width, "Sun clipped by a parent")
    for route in ("veda-8b", "campusone"):
        assert page.locator(f'a[href="/{route}/#notes"]').is_visible(), (route, "Project notes")
    for text in ("4.02 GB", "4.48 GB", "4.92 GB", "8.54 GB", "Zoology", "Geology", "Microbiology"):
        assert text in page.locator("main").inner_text()
    assert page.locator('#about-title').inner_text().startswith('Vibhansh')
    page.screenshot(path=SCREENSHOTS / f"opening-{width}.png", animations="disabled")
    page.screenshot(path=SCREENSHOTS / f"home-{width}.png", full_page=True, animations="disabled")

    page.keyboard.press("Tab")
    assert page.locator('a[href="#main"]').evaluate('a => document.activeElement === a')
    page.keyboard.press("Enter")
    assert page.evaluate('document.activeElement.id') == 'main'
    page.evaluate("scrollTo(0, 0)")
    page.wait_for_function(f"() => ({LAYERS})().every(y => y === 0)")
    page.evaluate("scrollTo(0, Math.floor(innerHeight * .45))")
    page.wait_for_function(f"() => new Set(({LAYERS})()).size === 3", timeout=4000)
    depths = page.evaluate(LAYERS)
    assert max(map(abs, depths)) < .25 * height, depths
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_function(f"() => ({LAYERS})().every(y => y === 0)")
    page.evaluate("scrollBy(0, 30)")
    assert page.evaluate(LAYERS) == [0, 0, 0]
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_function(f"() => new Set(({LAYERS})()).size === 3", timeout=4000)

    assemble = page.locator("[data-assemble]")
    status = page.locator("[data-rig-status]")
    initial = status.inner_text()
    assemble.focus()
    page.keyboard.press("Space")
    assert assemble.get_attribute("aria-pressed") == "true"
    assert status.inner_text() and status.inner_text() != initial
    page.emulate_media(reduced_motion="reduce")
    page.keyboard.press("Enter")
    assert assemble.get_attribute("aria-pressed") == "false"
    assert status.inner_text() == initial
    for panel, other in [("notice", "attendance"), ("attendance", "notice")]:
        toggle = page.locator(f'[data-device-toggle="{panel}"]')
        toggle.click()
        assert toggle.get_attribute("aria-pressed") == "true"
        assert page.locator(f'[data-device-view="{panel}"]').is_visible()
        assert page.locator(f'[data-device-view="{other}"]').is_hidden()
    assert not page.evaluate("document.getAnimations().filter(a => a.playState === 'running').length")
    page.locator("#copy-email").click()
    page.wait_for_function("getSelection().toString() === 'vvibhansh@gmail.com'")
    assert "select" in page.locator("#confirmation").inner_text().lower()
    if width in (320, 375):
        page.evaluate("""() => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync("html {font-size:200% !important}");
            document.adoptedStyleSheets = [sheet];
        }""")
        for mode in ("notice", "attendance"):
            page.locator(f'[data-device-toggle="{mode}"]').click()
            assert page.locator(".device").evaluate("el => el.scrollWidth <= el.clientWidth + 1"), mode
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator(".sun").is_visible()
        assert page.locator(".sun").bounding_box()["y"] >= page.locator(".valley").bounding_box()["y"]
    assert not errors, errors
    print(f"PASS {width}x{height}: projects, keyboard, scroll {depths}, reduced motion, demos, copy.")
    page.close()


def main():
    SCREENSHOTS.mkdir(exist_ok=True)
    with serve(os.getenv("SITE_ROOT", "_dist")) as base, sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        for width, height in SIZES:
            inspect_home(browser, base, width, height)
        static = browser.new_page(java_script_enabled=False)
        static.goto(base)
        for href in ("/veda-8b/#builds", "/campusone/#planner", "mailto:vvibhansh@gmail.com"):
            assert static.locator(f'a[href="{href}"]').first.is_visible()
        assert static.locator("button:visible").count() == 0
        assert static.locator('[data-device-view="attendance"]').is_visible()
        browser.close()
    print("Home checks passed with and without JavaScript.")


if __name__ == "__main__":
    main()
