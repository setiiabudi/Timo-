"""Browser smoke test for device lifecycle with an intercepted Supabase client.

Run against Vite, not a production build. No Supabase credentials are used.
This verifies frontend lifecycle behavior, not server RLS or live Realtime.
"""

import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


MOCK_CLIENT = """
import { createEmptyData } from '/src/data/seed.ts';

const channels = new Map();
const pendingHeartbeats = [];
const session = {
  access_token: 'header.' + btoa(JSON.stringify({session_id: 'session-1'})) + '.signature',
  user: {
    id: 'user-1', email: 'student@example.com',
    email_confirmed_at: '2026-12-07T12:00:00.000Z',
  },
};
window.__deviceSmoke = {
  calls: [], removed: [], signOut: [], denied: false, signOutFails: false,
  expired: false, holdHeartbeat: false,
};
window.__deviceSmoke.refresh = () => channels.get('timo-workspace:user-1')?.receive({});
window.__deviceSmoke.releaseHeartbeat = () => {
  window.__deviceSmoke.holdHeartbeat = false;
  window.__deviceSmoke.expired = false;
  pendingHeartbeats.splice(0).forEach(resolve => resolve());
};
window.__deviceSmoke.revoke = () => {
  channels.get('timo-device:session-1')?.receive({
    new: {user_id: 'user-1', session_id: 'session-1', revoked_at: new Date().toISOString()},
  });
};
export const supabase = {
  auth: {
    getSession: async () => ({data: {session}, error: null}),
    onAuthStateChange: () => ({data: {subscription: {unsubscribe() {}}}}),
    signOut: async (options) => {
      window.__deviceSmoke.signOut.push(options);
      if (window.__deviceSmoke.signOutFails) throw new TypeError('Simulated network error');
      return {error: null};
    },
  },
  rpc: async (name) => {
    window.__deviceSmoke.calls.push(name);
    if (name === 'get_or_create_timo_workspace') {
      if (window.__deviceSmoke.expired) {
        return {data: null, error: {code: '42501', message: 'active device session required'}};
      }
      return {data: {data: createEmptyData('id'), revision: 0, reset_revision: 0}, error: null};
    }
    if (name === 'heartbeat_timo_device' && window.__deviceSmoke.denied) {
      return {data: null, error: {code: '42501', message: 'device session has been revoked'}};
    }
    if (name === 'heartbeat_timo_device' && window.__deviceSmoke.holdHeartbeat) {
      await new Promise(resolve => pendingHeartbeats.push(resolve));
    }
    return {data: true, error: null};
  },
  channel(name) {
    const channel = {
      name,
      on(event, filter, receive) { this.receive = receive; return this; },
      subscribe() { return this; },
    };
    channels.set(name, channel);
    return channel;
  },
  async removeChannel(channel) {
    window.__deviceSmoke.removed.push(channel.name);
    if (channels.get(channel.name) === channel) channels.delete(channel.name);
    return 'ok';
  },
};
"""


def check_scenario(browser, base_url, mode, width, output_dir):
    context = browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.route(
        "**/src/auth/supabase.ts*",
        lambda route: route.fulfill(content_type="application/javascript", body=MOCK_CLIENT),
    )
    page.clock.install()
    page.goto(base_url, wait_until="networkidle")
    expect(page.locator(".app-frame")).to_be_visible()
    assert "register_timo_device" in page.evaluate("window.__deviceSmoke.calls")

    if mode == "resume":
        page.evaluate("""() => {
            window.__deviceSmoke.expired = true;
            window.__deviceSmoke.holdHeartbeat = true;
            window.dispatchEvent(new Event('focus'));
            window.__deviceSmoke.refresh();
        }""")
        page.wait_for_function("window.__deviceSmoke.calls.filter(name => name === 'heartbeat_timo_device').length >= 2")
        expect(page.locator(".app-frame")).to_be_visible()
        assert page.evaluate("window.__deviceSmoke.signOut.length") == 0
        page.evaluate("window.__deviceSmoke.releaseHeartbeat()")
        page.wait_for_function("window.__deviceSmoke.calls.filter(name => name === 'get_or_create_timo_workspace').length === 3")
        expect(page.locator(".app-frame")).to_be_visible()
        assert page.evaluate("window.__deviceSmoke.signOut.length") == 0
        assert not errors, errors
        context.close()
        return {"mode": mode, "width": width, "plannerKept": True, "spuriousSignOut": False, "errors": errors}

    if mode == "heartbeat":
        page.evaluate("window.__deviceSmoke.denied = true")
        page.clock.fast_forward(30_000)
    else:
        page.evaluate("window.__deviceSmoke.signOutFails = true; window.__deviceSmoke.revoke()")

    expect(page.get_by_role("heading", name="Selamat datang kembali")).to_be_visible()
    expect(page.locator(".app-frame")).to_have_count(0)
    state = page.evaluate("window.__deviceSmoke")
    assert state["signOut"] == [{"scope": "local"}], state
    assert "timo-device:session-1" in state["removed"], state
    assert "timo-workspace:user-1" in state["removed"], state
    previous_calls = len(state["calls"])
    page.clock.fast_forward(90_000)
    assert len(page.evaluate("window.__deviceSmoke.calls")) == previous_calls

    overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth")
    assert not overflow, f"{mode}: horizontal overflow"
    page.screenshot(
        path=str(output_dir / f"device-revoked-{mode}-{width}.png"),
        full_page=True, animations="disabled", caret="hide",
    )
    assert not errors, errors
    context.close()
    return {"mode": mode, "width": width, "loginShown": True, "timersStopped": True, "errors": errors}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:5184")
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            results = [
                check_scenario(browser, args.url, mode, width, args.output_dir)
                for mode, width in [("realtime", 1440), ("heartbeat", 390), ("resume", 1440)]
            ]
            print(json.dumps(results, indent=2))
        finally:
            browser.close()


if __name__ == "__main__":
    main()
