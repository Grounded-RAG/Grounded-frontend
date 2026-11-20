import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { RunsScreen } from "../components/screens/runs-screen";
import { AuthProvider, useAuth } from "../lib/auth";
import type { EmailAuthResponse } from "../lib/types";

test("run search filters the list and selected details and handles no matches", async (t) => {
  const base = { citations: [], degraded_reasons: [], confidence_score: 0, confidence_label: "low", support_summary: "insufficient", verification_status: "degraded", selected_mode: "auto", created_at: "2026-11-18", provider_fallback_used: false };
  const runs = [{ ...base, run_id: "r1", query: "Aurora workshop date", answer: "29 February 2024" }, { ...base, run_id: "r2", query: "Neptune manufacturer", answer: "Insufficient evidence" }];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const path = new URL(String(input)).pathname;
    if (path === "/v1/runs") return Response.json(runs);
    if (path === "/v1/auth/smoke") return Response.json({ tenant_id: "t1" });
    if (path === "/v1/workspaces") return Response.json([{ workspace_id: "w1", name: "Test", slug: "test" }]);
    throw new Error(`Unexpected request: ${path}`);
  });
  let auth!: ReturnType<typeof useAuth>;
  function Harness() { auth = useAuth(); return createElement(RunsScreen); }
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => { renderer = create(createElement(AuthProvider, null, createElement(Harness))); });
    await act(async () => { auth.acceptEmailAuth({ api_key: "local-test", workspace_id: "w1", workspace_name: "Test", workspace_slug: "test" } as EmailAuthResponse); });
    const search = () => renderer.root.findByType("input");
    await act(async () => { search().props.onChange({ target: { value: "  NEPTUNE  " } }); });
    let content = JSON.stringify(renderer.toJSON());
    assert.ok(!content.includes("%"), "run details must not present the legacy diagnostic as confidence");
    assert.ok(!content.includes("Aurora workshop date"));
    assert.ok(content.includes("Neptune manufacturer"));
    assert.ok(content.includes("Insufficient evidence"));
    await act(async () => { search().props.onChange({ target: { value: "no-such-run" } }); });
    assert.ok(JSON.stringify(renderer.toJSON()).includes("No matching runs"));
    await act(async () => { search().props.onChange({ target: { value: "" } }); });
    content = JSON.stringify(renderer.toJSON());
    assert.ok(content.includes("Aurora workshop date") && content.includes("Neptune manufacturer"));
  } finally { act(() => renderer?.unmount()); }
});
