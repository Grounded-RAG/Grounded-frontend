import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AuthProvider, useAuth } from '../lib/auth';

for (const failure of ['offline', 'unauthorized'] as const) {
  test(`restoring auth handles ${failure} without confusing downtime with invalid credentials`, async (t) => {
    const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const stored = new Map([['grounded_api_key', 'local-test-key']]);
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    } } });
    let failing = true;
    t.mock.method(globalThis, 'fetch', async (input: unknown) => {
      if (failing) {
        if (failure === 'offline') throw new TypeError('Connection refused');
        return new Response(JSON.stringify({ detail: 'Invalid API key' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify(String(input).includes('/workspaces') ? [{ workspace_id: 'w', name: 'Local', slug: 'local' }] : { tenant_id: 't', api_key_id: 'k' }), { headers: { 'Content-Type': 'application/json' } });
    });
    let latest!: ReturnType<typeof useAuth>;
    function Harness() { latest = useAuth(); return null; }
    let renderer!: ReactTestRenderer;
    try {
      await act(async () => { renderer = create(createElement(AuthProvider, null, createElement(Harness))); });
      if (failure === 'offline') {
        assert.equal(stored.get('grounded_api_key'), 'local-test-key');
        assert.ok(latest.authError);
        failing = false;
        await act(async () => { latest.retryAuth(); });
        assert.ok(latest.auth);
        assert.equal(latest.authError, null);
      } else {
        assert.equal(stored.has('grounded_api_key'), false);
        assert.equal(latest.auth, null);
      }
    } finally {
      act(() => renderer?.unmount());
      if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
      else Reflect.deleteProperty(globalThis, 'window');
    }
  });
}
