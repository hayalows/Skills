"""Optional local integration test. Requires built dist, Playwright and Chromium."""
import functools
import http.server
import os
import threading
from playwright.sync_api import sync_playwright

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory="dist")
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for width in [375, 1280]:
        page = browser.new_page(viewport={"width": width, "height": 800})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(4000)
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        page.wait_for_selector(".skill-card")
        assert page.locator(".skill-card").count() == 15
        assert page.get_by_role("link", name="professional installation").get_attribute("href").startswith("https://github.com/hayalows/Skills/")
        page.get_by_role("link", name="Master Craft", exact=True).click()
        page.wait_for_selector(".skill-document")
        assert page.locator("#skill-detail h1").inner_text() == "Master Craft"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        with page.expect_download() as event:
            page.locator("[data-download]").click()
        assert event.value.suggested_filename == "master-craft.md"
        page.locator(".back-link").click()
        page.locator("#search-input").fill("writing")
        page.locator('a[href="#/skill/writing"]').click()
        page.wait_for_selector("#skill-detail h1:text-is('Writing and editing')")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        print(width, "passed")
        page.close()
    browser.close()
    server.shutdown()
