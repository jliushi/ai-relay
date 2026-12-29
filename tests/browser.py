"""Optional browser regression checks. Requires Python Playwright + Chromium.
Run `python -m http.server 8767` in this repo, then `python tests/browser.py`.
Screenshots are written to the ignored .claude/screenshots directory.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parents[1]
URL = os.environ.get("AI_RELAY_URL", "http://127.0.0.1:8767").rstrip("/")
SHOTS = BASE / ".claude" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)

PAGES = [
    "index.html", "index-en.html", "index-ru.html",
    "guide.html", "guide-en.html", "guide-ru.html",
    "what-is-ai-relay.html", "what-is-ai-relay-en.html", "what-is-ai-relay-ru.html",
    "troubleshooting.html", "troubleshooting-en.html", "troubleshooting-ru.html",
]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH"))
    page = browser.new_page(viewport={"width": 1440, "height": 1000})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(URL + "/", wait_until="networkidle")
    assert page.locator(".card:visible").count() == 5
    assert page.locator(".pick-row").count() == 5
    assert page.locator(".comparison-table").count() == 1
    assert page.locator("dialog").count() == 0
    assert page.locator("html.dark").count() == 0

    page.locator("#search").fill("GitHub")
    assert page.locator(".card:visible").count() >= 1
    page.locator("#model-filter").select_option("GPT-6.3 Astra")
    page.locator("#search").fill("")
    assert page.locator(".card:visible").count() == 4
    page.locator("#search").fill("not-a-station")
    assert page.locator("#empty-state").is_visible()
    page.locator("#clear-filters").click()
    page.wait_for_timeout(30)
    assert page.locator(".card:visible").count() == 5
    assert page.locator("#search").evaluate("el => el === document.activeElement")

    page.locator("#search").fill("nomatch")
    page.locator('.pick a[href="#relay-openminds"]').click()
    page.wait_for_timeout(30)
    assert page.locator("#relay-openminds").is_visible()
    assert page.locator(".card:visible").count() == 5

    page.locator("#relay-agentrouter .card-details summary").focus()
    page.keyboard.press("Enter")
    assert page.locator("#relay-agentrouter .card-details").get_attribute("open") is not None
    page.locator(".faq-item summary").first.focus()
    page.keyboard.press("Enter")
    assert page.locator(".faq-item").first.get_attribute("open") is not None

    page.locator("#theme-toggle").click()
    assert page.locator("html.dark").count() == 1
    page.reload()
    assert page.locator("html.dark").count() == 1
    page.locator("#theme-toggle").click()

    for width in [320, 375, 768, 1440]:
        page.set_viewport_size({"width": width, "height": 900})
        for subpage in PAGES:
            page.goto(URL + "/" + subpage, wait_until="networkidle")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"overflow {subpage} {width}"
            assert page.locator("h1").count() == 1

    nojs = browser.new_context(java_script_enabled=False, viewport={"width": 375, "height": 900})
    static = nojs.new_page()
    static.goto(URL + "/")
    assert static.locator(".card:visible").count() == 5
    assert static.locator("#filters").is_hidden()
    assert static.locator("#generator #gen-title").is_visible()
    assert "免费" in static.locator("#generator .gen-note").inner_text()
    assert static.locator("#generator .gen-controls").is_hidden()
    assert static.locator("#generator .gen-out-grid").is_hidden()
    assert static.locator("#risk .rd-list").is_visible()
    assert static.locator("#relay-openminds .restrictions").is_visible()

    # Interactive config generator checks
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(URL + "/", wait_until="networkidle")
    assert page.locator("#generator").is_visible()
    page.locator("#gen-station").select_option("openminds")
    page.locator("#gen-client").select_option("codex")
    page.locator("#gen-os").select_option("win")
    assert "https://openminds.one/v1" in page.locator("#gen-config").inner_text()
    assert "$env:RELAY_API_KEY" in page.locator("#gen-config").inner_text()
    assert "curl.exe" in page.locator("#gen-curl").inner_text()
    for extra in ["relay-openminds.html", "relay-agentrouter-en.html", "client-cline-ru.html", "model-gpt-6-1-sol.html"]:
        page.goto(URL + "/" + extra, wait_until="networkidle")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"overflow {extra}"
        assert page.locator("h1").count() == 1

    aged = browser.new_context()
    aged.add_init_script('Date.now = () => new Date("2027-02-01T00:00:00Z").getTime()')
    stale = aged.new_page()
    stale.goto(URL + "/")
    assert stale.locator(".stale").count() == 1
    assert not errors, errors
    browser.close()
print("PASS: 12 multilingual pages, filtering/reset, anchor recovery, keyboard details, theme persistence, no-JS, stale dates, zero overflow, zero JS errors.")
