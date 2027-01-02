"""Exercise Veda Lab tools, personal profile and recovery paths in Chrome."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from site_server import serve

REPO = "https://huggingface.co/vibhansh/Veda-8B-v1-Cognitive"
BUILDS = {"Q3_K_M": "4.02 GB", "IQ4_XS": "4.48 GB", "Q4_K_M": "4.92 GB", "Q8_0": "8.54 GB"}
CMD = "llama cli -hf vibhansh/Veda-8B-v1-Cognitive:"


def check_profile(page, base):
    page.goto(base + "/about/")
    items = page.locator('script[type="application/ld+json"]').all_text_contents()
    profile = next(x for x in map(json.loads, items) if x["@type"] == "ProfilePage")
    assert profile["mainEntity"]["name"] == "Vibhansh Bamnia"
    assert "co-founder" in profile["description"].lower()
    for name in ["2025", "Zoology", "Geology", "Microbiology", "GUI grounding"]:
        assert name in page.locator("main").inner_text()
    for href in ("/veda-8b/", "/campusone/", "https://orcid.org/0009-0004-3986-9755"):
        assert page.locator(f'main a[href="{href}"]').first.is_visible()
    assert page.goto(base + "/unlikely/missing/page/").status == 404
    assert "noindex" in page.locator('meta[name="robots"]').get_attribute("content")
    assert page.locator("#ga4-preferences, script[src*='ga4-consent']").count() == 0
    for href in ("/", "/veda-8b/", "/campusone/"):
        assert page.locator(f'main a[href="{href}"]').first.is_visible()
    assert page.locator("a[href='mailto:vvibhansh@gmail.com']").is_visible()


def check_static(browser, base):
    page = browser.new_page(java_script_enabled=False, viewport={"width": 320, "height": 640})
    page.goto(base + "/veda-8b/#builds")
    for name, size in BUILDS.items():
        link = page.locator(f'#builds a[href="{REPO}/blob/main/Veda-8B-v1-{name}.gguf"]')
        assert link.is_visible() and size in link.inner_text()
    assert page.locator("button:visible").count() == 0
    page.goto(base + "/campusone/#planner")
    assert "JavaScript" in page.locator("#planner").inner_text()
    assert not page.locator("#attended").is_visible()
    assert page.locator('a[href="https://campusonehnbgu.pages.dev/"]').first.is_visible()
    page.close()


def check_choice(page, name):
    selected = page.locator('#builds button[aria-pressed="true"]')
    assert selected.count() == 1 and selected.get_attribute("data-id") == name
    assert page.locator("#command").inner_text() == CMD + name
    assert page.locator(".file").get_attribute("href") == f"{REPO}/blob/main/Veda-8B-v1-{name}.gguf"


def check_model(page, base):
    page.goto(base + "/veda-8b/")
    check_choice(page, "Q4_K_M")
    page.locator('a[href="#builds"]').click()
    for name, size in BUILDS.items():
        option = page.locator(f'button.option[data-id="{name}"]')
        assert size in option.inner_text()
        option.focus()
        page.keyboard.press("Space")
        check_choice(page, name)
        page.locator("#copy-command").click()
        page.wait_for_function("document.querySelector('#copied').textContent.includes('copied')")
        assert page.evaluate("window.written") == CMD + name
        assert page.evaluate("sessionStorage.getItem('veda:gguf')") == name
    page.reload()
    check_choice(page, "Q8_0")
    page.evaluate("""() => {
        navigator.clipboard.writeText = () => new Promise(resolve => { window.finish = resolve; });
    }""")
    page.locator("#copy-command").click()
    page.locator('[data-id="IQ4_XS"]').click()
    page.evaluate("window.finish()")
    assert not page.locator("#copied").inner_text()
    check_choice(page, "IQ4_XS")
    page.evaluate("sessionStorage.setItem('veda:gguf', 'bogus')")
    page.reload()
    check_choice(page, "Q4_K_M")
    page.locator("#copy-email").click()
    page.wait_for_function("window.written === 'vvibhansh@gmail.com'")
    assert "copied" in page.locator("#confirmation").inner_text()
    page.evaluate("""() => {
        navigator.clipboard.writeText = async () => {throw new DOMException("Denied", "NotAllowedError")};
    }""")
    page.locator("#copy-command").click()
    assert page.evaluate("getSelection().toString()") == CMD + "Q4_K_M"
    assert "selected" in page.locator("#copied").inner_text()


def check_restrictions(browser, base):
    page = browser.new_page(viewport={"width": 375, "height": 812})
    page.add_init_script("""
        Object.defineProperty(window, 'sessionStorage', {get() {throw new DOMException('Blocked')}});
        Object.defineProperty(navigator, 'clipboard', {value: undefined});
    """)
    page.goto(base + "/veda-8b/")
    check_choice(page, "Q4_K_M")
    page.locator('[data-id="Q3_K_M"]').click()
    check_choice(page, "Q3_K_M")
    page.locator("#copy-command").click()
    assert page.evaluate("getSelection().toString()") == CMD + "Q3_K_M"
    assert "selected" in page.locator("#copied").inner_text()
    page.reload()
    check_choice(page, "Q4_K_M")
    page.close()


def check_manual_copy(browser, base):
    """A browser with neither permission nor a Selection still gives instructions."""
    page = browser.new_page(viewport={"width": 320, "height": 640})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        Object.defineProperty(navigator, 'clipboard', {value: undefined});
        window.getSelection = () => null;
    """)
    page.goto(base + "/veda-8b/")
    for button, status, subject in [("#copy-email", "#confirmation", "email"),
                                    ("#copy-command", "#copied", "command")]:
        page.locator(button).click()
        message = page.locator(status).inner_text().lower()
        assert subject in message and "copy" in message and "selected" not in message, (button, message, errors)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()


def check_email_order(browser, base):
    """Late permission responses must not override the newest feedback or selection."""
    page = browser.new_page()
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: () => new Promise((resolve, reject) => {
            window.requests.push({resolve, reject});
        })}
    }); window.requests = [];""")
    page.goto(base + "/#contact")
    button = page.locator("#copy-email")
    output = page.locator("#confirmation")
    button.click()
    button.click()
    page.evaluate("window.requests[1].resolve()")
    assert "copied" in output.inner_text().lower()
    page.evaluate("window.requests[0].reject(new DOMException('Denied'))")
    assert "copied" in output.inner_text().lower(), output.inner_text()
    assert not page.evaluate("getSelection().toString()")
    button.click()
    button.click()
    page.evaluate("window.requests[3].reject(new DOMException('Denied'))")
    page.evaluate("window.requests[2].resolve()")
    assert "selected" in output.inner_text().lower(), output.inner_text()
    assert "copied" not in button.inner_text().lower()
    assert page.evaluate("getSelection().toString()") == "vvibhansh@gmail.com"
    page.close()


def check_planner(page, base):
    page.goto(base + "/campusone/")
    page.locator('a[href="#planner"]').click()
    fields = [page.locator("#" + name) for name in ("attended", "total", "goal")]
    result = page.locator("#insight")
    prompt = result.inner_text()
    assert fields[2].input_value() == "75"
    for attended, total, goal, message in [
        ("15", "20", "75", "75% attendance. You’re on target"),
        ("15", "20", "100", "100% target isn’t reachable"),
        ("10", "20", "75", "next 20 classes"),
        ("20", "20", "75", "miss 6 more classes"),
        ("3", "3", "75", "miss 1 more class "),
        ("0", "1", "50", "next 1 class "),
        ("0", "9999", "1", "next 101 classes"),
        ("9999", "9999", "100", "100% attendance"),
    ]:
        for field, value in zip(fields, (attended, total, goal)):
            field.fill(value)
        assert message in result.inner_text(), (attended, total, goal, result.inner_text())
        meter = page.locator("meter")
        assert meter.is_visible()
        assert abs(meter.evaluate("el => el.value") - 100 * int(attended) / int(total)) < .001
        assert f"target {goal}%" in (meter.get_attribute("aria-valuetext") or "").lower()
    for index, invalid in [(0, "-1"), (0, "3.2"), (0, "21"), (1, "0"), (1, "10000"),
                           (1, "2.5"), (2, "0"), (2, "101"), (2, "75.5")]:
        for field, valid in zip(fields, ("15", "20", "75")):
            field.fill(valid)
        fields[index].fill(invalid)
        assert fields[index].get_attribute("aria-invalid") == "true", (index, invalid)
        assert result.inner_text() != prompt and "% attendance" not in result.inner_text()
        assert page.locator("meter:visible").count() == 0
    for index in range(3):
        for field, valid in zip(fields, ("15", "20", "75")):
            field.fill(valid)
        fields[index].fill("")
        assert "% attendance" not in result.inner_text()
        assert result.inner_text()
    page.locator("#clear").click()
    assert [f.input_value() for f in fields] == ["", "", "75"]
    assert result.inner_text() == prompt
    assert fields[0].evaluate("e => e === document.activeElement")
    assert page.locator('[aria-invalid=true]').count() == 0


def main():
    Path("_visual-check").mkdir(exist_ok=True)
    with serve(os.getenv("SITE_ROOT", "_dist")) as base, sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        for width, height in [(320, 640), (390, 844), (1440, 900)]:
            page = browser.new_page(viewport={"width": width, "height": height}, has_touch=width < 500)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
                value: {writeText: async text => { window.written = text; }}
            })""")
            check_profile(page, base)
            check_model(page, base)
            check_planner(page, base)
            for path in ("about/", "veda-8b/", "campusone/", "missing/"):
                page.goto(base + "/" + path)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, path)
                page.screenshot(path=f"_visual-check/{path[:-1]}-{width}.png",
                                full_page=True, animations="disabled")
            assert not errors, errors
            print(f"PASS {width}: profile, 404, builds, clipboard and class counts.")
            page.close()
        check_restrictions(browser, base)
        check_manual_copy(browser, base)
        check_email_order(browser, base)
        check_static(browser, base)
        browser.close()
    print("Page checks passed, including blocked storage and no JavaScript.")


if __name__ == "__main__":
    main()
