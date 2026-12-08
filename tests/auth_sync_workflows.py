"""Frontend auth/sync workflows with a test-only cloud adapter (not live RLS)."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from cloud_mock import install_cloud_mock


def audit(page, root, name):
    page.add_script_tag(path=str(root / "node_modules/axe-core/axe.min.js"))
    violations = page.evaluate("async () => (await axe.run()).violations.map(v => ({id:v.id, impact:v.impact, nodes:v.nodes.map(n=>({target:n.target, failureSummary:n.failureSummary}))}))")
    assert not violations, f"{name}: {violations}"
    assert not page.evaluate("document.documentElement.scrollWidth > innerWidth"), name


def remote_task(page, task_id):
    page.evaluate("""id => window.__cloudTest.remote([{
      op:'upsert', collection:'tasks', key:id, baseRevision:0,
      changes:{'':{id,title:'Remote task '+id,subject:'Biology',description:'',deadline:'',
        estimatedMinutes:30,difficulty:'Easy',importance:3,createdAt:new Date().toISOString(),
        status:'pending',checklist:[],sessions:[]}}
    }])""", task_id)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:5184")
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    root = Path(__file__).resolve().parents[1]

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
        install_cloud_mock(context)
        context.add_init_script("localStorage.setItem('timo-data-v1', 'legacy-must-stay-untouched')")
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.goto(args.url + "/#settings", wait_until="networkidle")
        expect(page.get_by_label("Email Address")).to_have_value("student@example.edu")
        assert page.get_by_label("Email Address").get_attribute("readonly") is not None
        audit(page, root, "profile")

        page.evaluate("window.__cloudTest.failWrites = true")
        page.get_by_label("Full Name").fill("Cloud Student")
        page.get_by_role("button", name="Save changes", exact=True).first.click()
        expect(page.get_by_text("Settings have not synced.", exact=False)).to_be_visible()
        assert page.locator(".toast-region").inner_text() == ""
        page.evaluate("window.__cloudTest.failWrites = false")
        page.get_by_role("button", name="Save changes", exact=True).first.click()
        expect(page.get_by_text("Your settings have been saved.")).to_be_visible()

        page.evaluate("window.__cloudTest.holdWrites = true")
        page.get_by_label("Full Name").fill("Local Student")
        page.get_by_role("button", name="Save changes", exact=True).first.click()
        remote_task(page, "remote-1")
        notice = page.get_by_role("button", name="Another device saved changes. Is this you?")
        expect(notice).to_be_visible()
        notice.focus()
        page.keyboard.press("Enter")
        expect(page.get_by_role("dialog", name="Is this you?", exact=True)).to_be_visible()
        page.get_by_role("button", name="No, review this session").click()
        expect(page.get_by_role("dialog", name="Sign out the other session?")).to_be_visible()
        page.get_by_role("button", name="Cancel", exact=True).click()
        assert not page.evaluate("window.__cloudTest.calls.some(call=>call.name==='revoke_timo_device')")

        remote_task(page, "remote-2")
        notice.click()
        page.get_by_role("button", name="Yes, keep both sessions").click()
        page.evaluate("window.__cloudTest.releaseWrites()")
        expect(page.get_by_text("Your settings have been saved.")).to_be_visible()
        assert page.evaluate("window.__cloudTest.snapshot().data.tasks.length") == 2
        assert not page.evaluate("window.__cloudTest.calls.some(call=>call.name==='revoke_timo_device')")

        page.get_by_role("button", name="Account & Security", exact=True).click()
        expect(page.get_by_text("Firefox on Android", exact=True)).to_be_visible()
        page.screenshot(path=str(args.output_dir / "security-desktop.png"), full_page=True, animations="disabled")
        audit(page, root, "security desktop")
        page.get_by_role("button", name="Revoke session: Firefox on Android", exact=True).click()
        expect(page.get_by_role("dialog", name="Revoke this device session?")).to_be_visible()
        page.get_by_role("button", name="Revoke selected session").click()
        expect(page.get_by_text("Firefox on Android", exact=True)).to_have_count(0)
        calls = page.evaluate("window.__cloudTest.calls.filter(call=>call.name==='revoke_timo_device')")
        assert calls == [{"name": "revoke_timo_device", "args": {"p_session_id": "session-other"}}], calls
        assert not page.evaluate("window.__cloudTest.calls.some(call=>call.name==='signOut')")

        page.get_by_role("button", name="Clear workspace", exact=True).click()
        page.get_by_role("checkbox").check()
        page.get_by_placeholder("CLEAR", exact=True).fill("CLEAR")
        page.evaluate("window.__cloudTest.failClear = true")
        page.get_by_role("button", name="Permanently clear workspace").click()
        expect(page.get_by_role("dialog")).to_be_visible()
        expect(page.get_by_placeholder("CLEAR", exact=True)).to_have_value("CLEAR")
        page.evaluate("window.__cloudTest.failClear = false")
        page.get_by_role("button", name="Permanently clear workspace").click()
        expect(page.get_by_text("Your workspace has been cleared. Your account is still active.")).to_be_visible()
        assert page.evaluate("window.__cloudTest.snapshot().data.tasks.length") == 0
        assert not page.evaluate("window.__cloudTest.calls.some(call=>call.name==='signOut')")

        page.evaluate("window.__cloudTest.holdWrites = true")
        page.get_by_label("Full Name").fill("Stale draft")
        page.get_by_role("button", name="Save changes", exact=True).first.click()
        page.evaluate("window.__cloudTest.remote([], true)")
        expect(page.get_by_text("Your workspace was cleared on another device.", exact=False)).to_be_visible()
        page.evaluate("window.__cloudTest.releaseWrites()")
        expect(page.get_by_label("Full Name")).to_have_value("")
        assert page.evaluate("localStorage.getItem('timo-data-v1')") == "legacy-must-stay-untouched"
        page.get_by_role("button", name="Account & Security", exact=True).click()
        page.set_viewport_size({"width": 390, "height": 844})
        audit(page, root, "security mobile")
        page.screenshot(path=str(args.output_dir / "security-mobile.png"), full_page=True, animations="disabled")

        page.get_by_role("button", name="Sign out of this device", exact=True).click()
        expect(page.get_by_role("heading", name="Welcome back", exact=True)).to_be_visible()
        assert page.evaluate("window.__cloudTest.calls.filter(call=>call.name==='signOut')")[0]["args"] == {"scope": "local"}
        assert not errors, errors
        context.close()

        indo = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        install_cloud_mock(indo, language="id")
        id_page = indo.new_page()
        id_page.goto(args.url + "/#settings", wait_until="networkidle")
        expect(id_page.get_by_role("heading", name="Pengaturan")).to_be_visible()
        id_page.get_by_role("button", name="Akun & Keamanan", exact=True).click()
        id_page.get_by_role("button", name="Cabut sesi: Firefox on Android").click()
        expect(id_page.get_by_role("dialog", name="Cabut sesi perangkat ini?")).to_be_visible()
        id_page.get_by_role("button", name="Tutup dialog").click()
        assert not id_page.evaluate("window.__cloudTest.calls.some(call=>call.name==='revoke_timo_device')")
        id_page.get_by_role("button", name="Kosongkan ruang kerja", exact=True).click()
        expect(id_page.get_by_role("dialog", name="Kosongkan ruang kerjamu secara permanen?")).to_be_visible()
        audit(id_page, root, "Indonesian clear dialog mobile")
        id_page.screenshot(path=str(args.output_dir / "clear-confirm-id-mobile.png"), full_page=True, animations="disabled")
        id_page.get_by_role("button", name="Tutup dialog").click()
        id_page.evaluate("""() => window.__cloudTest.remote([{
          op:'merge', collection:'settings', key:'', baseRevision:0,
          changes:{'/theme':'dark','/darkMode':true}
        }])""")
        expect(id_page.locator(".theme-dark")).to_be_visible()
        audit(id_page, root, "Indonesian dark security mobile")
        indo.close()
        browser.close()
        print("Auth/sync mock browser workflows passed: async saves, conflict choices, targeted revoke, clear/reset, legacy isolation, local logout, axe and responsive.")


if __name__ == "__main__":
    main()
