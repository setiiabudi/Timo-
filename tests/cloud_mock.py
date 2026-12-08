"""Test-only Vite module interceptor. Never imported by application code.

This models a cloud service for browser workflows; it does not test SQL/RLS.
"""

DATA_KEY = "timo-test-cloud-server-v1"

CLIENT_MODULE = r"""
import {createEmptyData} from '/src/data/seed.ts';
import {applySyncPatches} from '/src/data/sync-patches.ts';
const DATA_KEY = 'timo-test-cloud-server-v1';
const META_KEY = 'timo-test-cloud-metadata-v1';
const channels = new Set();
const listeners = new Set();
const pendingWrites = [];
const owner = 'user-smoke';
const current = 'session-current';
const session = {
  access_token: 'header.' + btoa(JSON.stringify({session_id: current})) + '.signature',
  refresh_token: 'test-refresh', token_type: 'bearer', expires_in: 3600,
  user: {id: owner, email: 'student@example.edu', email_confirmed_at: '2026-12-07T12:00:00.000Z'},
};
function readData(language='en') {
  return JSON.parse(localStorage.getItem(DATA_KEY) || 'null') || createEmptyData(language);
}
function readMeta() {
  return JSON.parse(localStorage.getItem(META_KEY) || 'null') || {revision: 0, reset_revision: 0};
}
function snapshot(language='en') { return {data: readData(language), ...readMeta()}; }
function commit(data, reset=false) {
  const meta = readMeta();
  meta.revision++;
  if (reset) meta.reset_revision = meta.revision;
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
  localStorage.setItem(META_KEY, JSON.stringify(meta));
  return snapshot();
}
let devices = [
  {user_id: owner, session_id: current, device_label: 'Chrome on Windows', last_seen_at: new Date().toISOString(), revoked_at: null},
  {user_id: owner, session_id: 'session-other', device_label: 'Firefox on Android', last_seen_at: new Date().toISOString(), revoked_at: null},
];
function send(table, row, eventType='INSERT') {
  for (const channel of [...channels]) for (const handler of channel.handlers) {
    if (handler.filter.table === table) handler.callback({new: row, old: {}, eventType});
  }
}
window.__cloudTest = {
  calls: [], holdWrites: false, failWrites: false, failClear: false, failRevoke: false,
  snapshot: () => snapshot(),
  releaseWrites() { this.holdWrites = false; pendingWrites.splice(0).forEach(resolve => resolve()); },
  remote(patches=[], reset=false, source='session-other') {
    const next = commit(reset ? createEmptyData(readData().settings.language) : applySyncPatches(readData(), patches), reset);
    send('timo_workspaces', {user_id: owner, ...next}, 'UPDATE');
    send('timo_changes', {user_id: owner, session_id: source, revision: next.revision, patches, is_reset: reset});
    return next;
  },
};
export const supabase = {
  auth: {
    async getSession() { return {data: {session: localStorage.getItem('timo-test-signed-out') ? null : session}, error: null}; },
    onAuthStateChange(callback) { listeners.add(callback); return {data: {subscription: {unsubscribe() {listeners.delete(callback);}}}}; },
    async signInWithPassword() {
      localStorage.removeItem('timo-test-signed-out');
      listeners.forEach(callback => callback('SIGNED_IN', session));
      return {data: {session, user: session.user}, error: null};
    },
    async signUp() { return {data: {session: null, user: session.user}, error: null}; },
    async resetPasswordForEmail() { return {error: null}; },
    async updateUser() { return {data: {user: session.user}, error: null}; },
    async signOut(options) {
      window.__cloudTest.calls.push({name: 'signOut', args: options});
      localStorage.setItem('timo-test-signed-out', '1');
      listeners.forEach(callback => callback('SIGNED_OUT', null));
      return {error: null};
    },
  },
  async rpc(name, args={}) {
    window.__cloudTest.calls.push({name, args});
    if (name === 'register_timo_device' || name === 'heartbeat_timo_device') return {data: true, error: null};
    if (name === 'get_or_create_timo_workspace') {
      const value = snapshot(args.p_language);
      localStorage.setItem(DATA_KEY, JSON.stringify(value.data));
      return {data: value, error: null};
    }
    if (name === 'apply_timo_patches') {
      if (window.__cloudTest.holdWrites) await new Promise(resolve => pendingWrites.push(resolve));
      if (window.__cloudTest.failWrites) return {data: null, error: {message: 'Simulated write failure'}};
      if (args.p_base_revision < readMeta().reset_revision ||
          args.p_patches.some(patch => patch.baseRevision < readMeta().reset_revision)) {
        return {data: null, error: {code: '40001', message: 'workspace was cleared'}};
      }
      return {data: commit(applySyncPatches(readData(), args.p_patches)), error: null};
    }
    if (name === 'clear_timo_workspace') {
      if (window.__cloudTest.failClear) return {data: null, error: {message: 'Simulated clear failure'}};
      return {data: commit(createEmptyData(args.p_language), true), error: null};
    }
    if (name === 'revoke_timo_device') {
      if (window.__cloudTest.failRevoke) return {data: null, error: {message: 'Simulated revoke failure'}};
      const device = devices.find(device => device.session_id === args.p_session_id && device.session_id !== current && !device.revoked_at);
      if (!device) return {data: false, error: null};
      device.revoked_at = new Date().toISOString();
      send('timo_device_sessions', {...device}, 'UPDATE');
      return {data: true, error: null};
    }
    throw new Error(`Unexpected test RPC: ${name}`);
  },
  from(table) {
    if (table !== 'timo_device_sessions') throw new Error(`Unexpected test table: ${table}`);
    return {
      select() {return this;}, is() {return this;},
      async order() {return {data: devices.filter(device => !device.revoked_at), error: null};},
    };
  },
  channel(name) {
    const channel = {
      name, handlers: [],
      on(event, filter, callback) {this.handlers.push({filter, callback}); return this;},
      subscribe() {channels.add(this); return this;},
    };
    return channel;
  },
  async removeChannel(channel) {channels.delete(channel); return 'ok';},
};
"""


def install_cloud_mock(context, language="en", data=None):
    import json

    context.add_init_script(
        f"localStorage.setItem('timo-auth-language-v1', {json.dumps(language)});"
        + (f"localStorage.setItem('{DATA_KEY}', {json.dumps(json.dumps(data))});" if data is not None else "")
    )
    context.route(
        "**/src/auth/supabase.ts*",
        lambda route: route.fulfill(content_type="application/javascript", body=CLIENT_MODULE),
    )
