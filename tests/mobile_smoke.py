"""Check the staged site in Chrome across phone, tablet and desktop viewports."""
from pathlib import Path

from playwright.sync_api import sync_playwright

from site_server import serve

SHOTS = Path("_visual-check")
SIZES = [(320, 640), (360, 800), (390, 844), (640, 400), (768, 1024),
         (1440, 900), (1920, 1080), (2560, 1440)]
ROUTES = ("/", "/veda-8b/", "/campusone/", "/about/", "/missing/example/")
MODEL = "https://huggingface.co/vibhansh/Veda-8B-v1-Cognitive"
APP = "https://github.com/vibhansh0406/HNBGU_app"
PROFILES = {
    "https://www.linkedin.com/in/vibhansh-x/", "https://github.com/vibhansh0406",
    "https://huggingface.co/vibhansh", "https://x.com/vibhansh_x",
    "https://www.instagram.com/vibhansh.x/", "mailto:vvibhansh@gmail.com",
}
ACADEMIC = {
    "https://orcid.org/0009-0004-3986-9755",
    "https://huggingface.co/spaces/vibhansh/research-portfolio",
    "https://huggingface.co/collections/vibhansh/veda-lab-selected-projects",
}
ANDROID = {APP, APP + "/releases/latest", "https://campusonehnbgu.pages.dev/"}
LINKS = {
    "/": ACADEMIC | ANDROID | {MODEL, "/veda-8b/#builds", "/campusone/#planner", "/about/"},
    "/veda-8b/": {MODEL, MODEL + "/tree/main", "#builds", "/campusone/"},
    "/campusone/": ANDROID | {"#planner", "/veda-8b/"},
    "/about/": ACADEMIC | {"/veda-8b/", "/campusone/"},
    "/missing/example/": {"/", "/veda-8b/", "/campusone/"},
}


def interact(page, route):
    if route == "/":
        assert page.locator("[data-horizon] img").count() == 3
        assert page.locator(".mast .status-dot").is_visible()
        assert page.locator(".sun").is_visible()
        assert page.locator("#about-title").inner_text().startswith("Vibhansh")
        for subject in ("Zoology", "Geology", "Microbiology"):
            assert subject in page.locator("#about").inner_text()
        page.locator('[href="/#work"]').click()
        assert page.evaluate("window.scrollY > 0")
        page.locator("[data-assemble]").click()
        assert page.locator("[data-assemble]").get_attribute("aria-pressed") == "true"
        page.locator('[data-device-toggle="notice"]').click()
        assert page.locator('[data-device-view="notice"]').is_visible()
        assert page.locator('[data-device-view="attendance"]').is_hidden()
    elif route == "/veda-8b/":
        page.locator('button[data-id="Q3_K_M"]').click()
        assert page.locator("#command").inner_text().endswith("Veda-8B-v1-Cognitive:Q3_K_M")
        assert page.locator(".file").get_attribute("href") == MODEL + "/blob/main/Veda-8B-v1-Q3_K_M.gguf"
    elif route == "/campusone/":
        page.locator("#attended").fill("15")
        page.locator("#total").fill("20")
        assert "75% attendance" in page.locator("#insight").inner_text()
        page.locator("#clear").click()
        assert "Enter your attendance" in page.locator("#insight").inner_text()


def check_width(browser, base, width, height):
    mobile = width <= 640
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=mobile,
                            has_touch=mobile, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("requestfailed", lambda req: errors.append((req.url, req.failure)))
    page.on("response", lambda r: errors.append((r.url, r.status)) if
            r.status >= 400 and r.url != base + "/missing/example/" else None)
    for route in ROUTES:
        response = page.goto(base + route, wait_until="load")
        assert response.status == (404 if route == "/missing/example/" else 200), route
        page.evaluate("document.fonts.ready")
        assert page.evaluate("document.fonts.check('1rem Geist')")
        assert page.locator("h1").count() == 1 and page.locator("h1").is_visible()
        assert page.evaluate("""[...document.images].every(img =>
            img.complete && img.naturalWidth && img.naturalHeight)"""), (route, errors)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, route)
        assert page.locator("canvas").count() == 0
        links = set(page.locator("a:visible").evaluate_all("all => all.map(a => a.getAttribute('href'))"))
        missing = (PROFILES | LINKS[route]) - links
        assert not missing, (route, missing)
        name = route.strip("/").split("/")[0] or "home"
        page.screenshot(path=SHOTS / f"{name}-{width}x{height}.jpg", quality=86, full_page=True)
        interact(page, route)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, route)
        assert not page.evaluate("document.getAnimations().some(a => a.playState === 'running')")
        assert not errors, (width, route, errors)
    page.close()
    print(f"PASS {width}×{height}: five pages, links, assets, reflow and tools with reduced motion.")


def main():
    SHOTS.mkdir(exist_ok=True)
    with serve("_dist") as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for width, height in SIZES:
            check_width(browser, base, width, height)
        browser.close()
    print(f"Responsive checks passed for {len(SIZES) * len(ROUTES)} screens.")


if __name__ == "__main__":
    main()
