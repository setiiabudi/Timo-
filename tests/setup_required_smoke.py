"""Verify a missing Supabase configuration never mounts the private planner."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:5185")
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    root = Path(__file__).resolve().parents[1]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        for width in (1440, 390):
            context = browser.new_context(viewport={"width": width, "height": 900})
            context.add_init_script("localStorage.setItem('timo-data-v1', 'legacy-must-stay-untouched')")
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(args.url, wait_until="networkidle")
            expect(page.get_by_role("heading", name="Hubungkan Timo ke Supabase")).to_be_visible()
            expect(page.locator(".app-frame")).to_have_count(0)
            assert page.evaluate("localStorage.getItem('timo-data-v1')") == "legacy-must-stay-untouched"
            assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")
            page.add_script_tag(path=str(root / "node_modules/axe-core/axe.min.js"))
            assert not page.evaluate("async () => (await axe.run()).violations.map(v=>v.id)")
            assert not errors, errors
            page.screenshot(path=str(args.output_dir / f"setup-required-{width}.png"), full_page=True)
            context.close()
        browser.close()
        print("Unconfigured state passed: setup guidance, no planner, legacy data untouched, desktop/mobile axe and overflow.")


if __name__ == "__main__":
    main()
