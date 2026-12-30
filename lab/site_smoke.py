"""Test dist with Playwright. SITE_URL and EXPECTED_SHA enable live verification."""
import functools
import http.server
import hashlib
import re
import json
from pathlib import Path
import os
import threading
import traceback
from playwright.sync_api import sync_playwright, expect

url = os.getenv("SITE_URL", "").rstrip("/")
expected = os.getenv("EXPECTED_SHA", "")
if url and (not re.fullmatch(r"https://[a-zA-Z0-9.-]+", url) or not re.fullmatch("[0-9a-f]{40}", expected)):
    raise ValueError("Use an HTTPS origin and the approved full SHA")
manifest = json.loads(Path("dist/version.json").read_text())
assert manifest["version"] == json.loads(Path("package.json").read_text())["version"]
assert "bundles/product-design-os-full.md" in manifest["files"]
assert "bundles/product-design-os.md" in manifest["files"]
for name, digest in manifest["files"].items():
    assert hashlib.sha256((Path("dist") / name).read_bytes()).hexdigest() == digest, name
# The source catalogue is the contract. Compare identities, not just a stale count.
# Keep guide coverage independent of the generated guide index.
registered = json.loads(Path("lab/audit/map.json").read_text())
specialists = json.loads(Path("dist/specialist-index.json").read_text())
guides = json.loads(Path("dist/skill-index.json").read_text())
expected_specialists = set(registered)
expected_guides = set(registered.values()) | {"master-craft"}
for label, items, slugs in [
    ("specialists", specialists, expected_specialists),
    ("guides", guides, expected_guides),
]:
    actual = [item["slug"] for item in items]
    assert len(actual) == len(set(actual)), (label, "duplicate slugs", actual)
    assert set(actual) == slugs, (label, "missing", slugs - set(actual), "unexpected", set(actual) - slugs)

def assert_catalogue(page, slugs, specialist_mode=False):
    expected_links = {
        "#/specialist/" + slug if specialist_mode and slug != "master-craft"
        else "#/skill/" + slug
        for slug in slugs
    }
    cards = page.locator(".skill-card")
    expect(cards).to_have_count(len(expected_links))
    actual = cards.evaluate_all("cards => cards.map(card => card.getAttribute('href'))")
    assert len(actual) == len(set(actual)), ("duplicate cards", actual)
    assert set(actual) == expected_links, (
        "missing", expected_links - set(actual), "unexpected", set(actual) - expected_links
    )

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory="dist")
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    base = url or f"http://127.0.0.1:{server.server_port}"
    if url:
        client = pw.request.new_context()
        live = client.get(url + "/version.json", max_redirects=0).json()
        assert live["revision"] == expected and live["files"] == manifest["files"]
        assert live["version"] == manifest["version"]
        for name, digest in manifest["files"].items():
            response = client.get(url + ("/" if name == "index.html" else "/" + name), max_redirects=0)
            assert response.ok and hashlib.sha256(response.body()).hexdigest() == digest, name
        print("Verified", len(live["files"]), "live files at", expected)
        client.dispose()
    failures = []
    # Exercise both sides of the mobile breakpoint as well as common devices.
    for width in [320, 375, 760, 761, 768, 1280]:
        page = browser.new_page(viewport={"width": width, "height": 800})
        try:
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.set_default_timeout(15000 if url else 4000)
            page.goto(base + "/")
            page.wait_for_selector(".skill-card")
            assert_catalogue(page, expected_specialists, specialist_mode=True)
            assert page.locator("input[value=specialists]").is_checked()
            assert page.evaluate("document.querySelector('#search-input').getBoundingClientRect().top < 520")
            # DESIGN.md pilot: check actual rendered tokens and readable controls.
            assert page.locator("body").evaluate("(e) => getComputedStyle(e).backgroundColor") == "rgb(255, 255, 255)"
            assert page.locator(".card-title").first.evaluate("(e) => getComputedStyle(e).fontSize") == "20px"
            assert page.locator(".search-field").evaluate("(e) => e.getBoundingClientRect().height >= 44")
            assert page.locator(".filter").first.evaluate("(e) => e.getBoundingClientRect().height >= 44")
            assert page.locator(".skill-grid").evaluate("(e) => getComputedStyle(e).gridTemplateColumns.split(' ').length") == (1 if width <= 760 else 2)

            page.locator("input[value=specialists]").check()
            assert_catalogue(page, expected_specialists, specialist_mode=True)
            page.locator("#search-input").fill("gemini frontend")
            page.locator('a[href="#/specialist/gemini-frontend-design"]').click()
            page.wait_for_selector(".skill-document h2")
            assert page.locator("#skill-detail h1").inner_text() == "Gemini Frontend Design"
            assert page.locator(".specialist-download").is_visible()
            assert page.get_by_role("navigation",name="On this page").is_visible()
            page.context.grant_permissions(["clipboard-read","clipboard-write"])
            page.locator("#specialist-task").fill("Redesign a fictional catalogue")
            page.locator("[data-copy-specialist]").click()
            page.wait_for_function("document.querySelector('.copy-status').textContent.includes('copied')")
            assert "Redesign a fictional catalogue" in page.evaluate("navigator.clipboard.readText()")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.locator(".back-link").click()
            page.locator("#search-input").fill("")
            page.locator("input[value=guides]").check()
            assert_catalogue(page, expected_guides)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert page.evaluate("document.querySelector('#search-input').getBoundingClientRect().top < 800"), width
            page.locator(".filter").nth(1).focus()
            page.keyboard.press("Enter")
            assert page.evaluate("document.activeElement.classList.contains('filter')")
            page.locator("#clear-filters").click()
            page.locator("#search-input").fill("resume interrupted work")
            assert page.locator('a[href="#/skill/reasoning"]').count() == 1
            page.locator("#search-input").fill("no_matching_zzzz")
            assert page.locator("#empty-state").is_visible()
            page.locator("[data-clear]").click()
            assert_catalogue(page, expected_guides)
            installation_url = "https://github.com/hayalows/Skills/tree/main#start-in-a-minute"
            install_link = page.get_by_role("link", name="Installation guide", exact=True)
            expect(install_link).to_be_visible()
            expect(install_link).to_have_attribute("href", installation_url)
            page.get_by_role("link", name="Master Craft", exact=True).click()
            page.wait_for_selector(".skill-document")
            assert page.locator("#skill-detail h1").inner_text() == "Master Craft"
            detail_install = page.locator("#skill-detail").get_by_role("link", name="Full professional installation", exact=False)
            expect(detail_install).to_be_visible()
            expect(detail_install).to_have_attribute("href", installation_url)
            page.locator("#task-objective").fill("Verify a fictional project")
            page.context.grant_permissions(["clipboard-read", "clipboard-write"])
            page.locator("[data-copy-prompt]").click()
            page.wait_for_function("document.querySelector('.copy-status').textContent.includes('copied')")
            assert "Verify a fictional project" in page.evaluate("navigator.clipboard.readText()")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            with page.expect_download() as event:
                page.locator("[data-download]").click()
            assert event.value.suggested_filename == "master-craft.md"
            page.locator(".back-link").click()
            page.locator("#search-input").fill("writing")
            page.locator('a[href="#/skill/writing"]').click()
            page.wait_for_selector("#skill-detail h1:text-is('Writing and editing')")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.goto(base + "/#/skill/persistent-craft")
            page.wait_for_selector("#skill-detail h1:text-is('Decisions and arguments')")
            assert page.locator("a[href='https://github.com/hayalows/Skills/tree/main/persistent-craft']").is_visible()
            page.goto(base + "/#/skill/creative-studio")
            page.wait_for_selector("#skill-detail h1:text-is('Visual communication')")
            assert page.url.endswith("#/skill/visual")
            page.goto(base + "/#/skill/%")
            page.locator("input[value=guides]").check()
            page.locator("#search-input").fill("creative studio")
            page.wait_for_selector('a[href="#/skill/visual"]')
            page.goto(base + "/#/specialist/product-design-os")
            page.wait_for_selector(".skill-document h2")
            expect(page.locator("#skill-detail h1")).to_have_text("Product Design OS")
            with page.expect_download() as product_download:
                page.locator(".specialist-download").click()
            assert product_download.value.suggested_filename == "product-design-os-full.md"
            downloaded = Path(product_download.value.path()).read_bytes()
            assert hashlib.sha256(downloaded).hexdigest() == manifest["files"]["bundles/product-design-os-full.md"]
            assert b"# From a design reference to a local decision" in downloaded
            assert b"# Interaction specialists" in downloaded
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            # Scroll without activating the navigation first, then try an explicit jump.
            page.goto(base + "/#/specialist/business-craft")
            page.wait_for_selector("#skill-detail h1:text-is('Business Craft')")
            page.wait_for_selector("#section-2")
            page.locator("#section-2").evaluate("h=>h.scrollIntoView()")
            current = page.locator(".contents [aria-current=location]")
            expect(current).to_have_text("Financial gates")
            expect(page.locator(".section-picker select")).to_have_value("2")
            if width <= 760:
                page.locator(".section-picker select").select_option("1")
            else:
                target = page.locator(".contents li button").nth(1)
                target.focus()
                page.keyboard.press("Enter")
            expect(current).to_have_text("Currency and context")
            expect(page.locator("#section-1")).to_be_focused()
            assert page.locator("#section-1").bounding_box()["y"] >= (60 if width <= 760 else 0)
            page.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)")
            expect(current).to_have_text("Integration")
            reference = page.locator('.skill-document a[href$="/business-craft/references/operating-methods.md"]')
            expect(reference.first).to_be_visible()
            page.locator("#back-top").click()
            assert page.evaluate("scrollY") == 0
            expect(current).to_have_text("Choose the work")
            page.locator(".back-link").click()
            page.wait_for_selector(".skill-card")
            expect(page.locator(".contents:visible")).to_have_count(0)
            assert not errors, errors
            print(width, "passed", flush=True)
        except Exception as exc:
            failures.append((width, type(exc).__name__, str(exc)))
            print(width, "failed", flush=True)
            traceback.print_exc()
        finally:
            page.close()
    browser.close()
    server.shutdown()
    assert not failures, [(width, kind, message.splitlines()[0] if message else "") for width, kind, message in failures]
