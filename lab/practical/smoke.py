"""Run with Python Playwright and Chromium. Set CAPTURES to keep review images."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


class Files(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parent), **kwargs)

    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Files) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    url = f"http://127.0.0.1:{server.server_port}/"
    for width in [320, 360, 768, 1280]:
        page = browser.new_page(viewport={"width": width, "height": 840})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(url)
        picker = page.get_by_role("combobox", name="Test query")
        expect(picker).to_be_enabled()
        expect(page.locator("#summary")).to_contain_text("baseline got 8 right and the candidate got 13 right")
        expect(page.locator("strong")).to_have_text(["Reed Centre", "Bay House"])
        page.keyboard.press("Tab")
        expect(picker).to_be_focused()
        assert picker.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'")
        if os.getenv("CAPTURES"):
            dest = Path(os.environ["CAPTURES"])
            dest.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=dest / f"search-{width}.png", full_page=True)
        page.keyboard.press("ArrowDown")
        expect(page.locator("strong")).to_have_text(["Oak Hall", "Oak Hall"])
        page.context.set_offline(True)
        picker.select_option(label="North grief chat")
        expect(page.locator("strong")).to_have_text(["Reed Centre", "No result"])
        expect(page.locator("article").last).to_contain_text("Correct")
        picker.select_option(label="grief in West")
        expect(page.locator("article").last).to_contain_text("Missed service")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if width == 768:
            page.evaluate("document.body.style.zoom = '200%'")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.context.set_offline(False)
        page.reload()
        expect(picker).to_be_enabled()
        assert not errors, errors
        page.close()
        print(width, "passed")
    page = browser.new_page()
    page.route("**/search.mjs", lambda route: route.abort())
    page.goto(url)
    expect(page.get_by_role("combobox")).to_be_disabled()
    expect(page.locator("#summary")).to_contain_text("reload")
    page.unroute("**/search.mjs")
    page.reload()
    expect(page.get_by_role("combobox")).to_be_enabled()
    browser.close()
    server.shutdown()
