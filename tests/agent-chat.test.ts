import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { AgentChatScreen } from "../components/screens/agent-chat-screen";
import { AuthProvider, useAuth } from "../lib/auth";
import type { EmailAuthResponse } from "../lib/types";

const cases = [
  { support: "partial", reason: null, cited: true, label: "Partial support", tone: "text-amber-500" },
  { support: "insufficient", reason: null, cited: false, label: "No supported answer", tone: "text-red-500" },
  { support: "insufficient", reason: "INSUFFICIENT_SUPPORT", cited: false, label: "Not found in your documents", tone: "text-red-500" },
  { support: "insufficient", reason: "GENERATION_PROVIDER_FAILED", cited: false, label: "No supported answer", tone: "text-red-500" },
  { support: "insufficient", reason: "SOURCE_PREVIEW_ONLY", cited: true, label: "Source preview, not a checked answer", tone: "text-amber-500" },
] as const;
for (const { support, reason, cited, label, tone } of cases) {
test(`the first answer persists and ${support} support (${reason ?? "no reason"}) is labelled honestly`, async (t) => {
  const answer = "**29 February 2024** [E001]";
  const messages = [
    { message_id: "m1", conversation_id: "c1", role: "user", content: "When did Mira complete the workshop?", created_at: "2026-11-18T12:00:00Z" },
    { message_id: "m2", conversation_id: "c1", role: "assistant", content: answer, run_id: "r1", created_at: "2026-11-18T12:00:00Z" },
  ];
  const run = { run_id: "r1", conversation_id: "c1", answer, citations: cited ? [{ citation_id: "E001", quote: "Supported excerpt", document_id: "doc1", chunk_index: 0 }] : [], degraded_reasons: reason ? [reason] : [], confidence_score: support === "partial" ? 0.9 : 0, support_summary: support, stage_latencies_ms: {} };
  let finished = false;
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input)).pathname;
    let data: unknown;
    if (path.endsWith("/chat/stream")) {
      return new Response(new ReadableStream<Uint8Array>({ start(controller) { stream = controller; } }), { headers: { "Content-Type": "text/event-stream" } });
    }
    if (path === "/v1/auth/smoke") data = { tenant_id: "t1" };
    else if (path === "/v1/workspaces") data = [{ workspace_id: "w1", name: "Test", slug: "test" }];
    else if (path === "/v1/capabilities") data = { answer_backend: { kind: "extractive", label: "Local extractive mode — no language model", model: null }, modes: [{ mode: "auto", enabled: true, label: "Auto" }] };
    else if (path === "/v1/datasets") data = [{ dataset_id: "d1", name: "Fixture" }];
    else if (path === "/v1/agents/a1") data = { name: "Test", dataset_ids: ["d1"], default_mode: "auto" };
    else if (path === "/v1/agents/a1/conversations") data = init?.method === "POST" ? { conversation_id: "c1" } : finished ? [{ conversation_id: "c1", title: "Test", updated_at: "2026-11-18" }] : [];
    else if (path === "/v1/conversations/c1/messages") data = finished ? messages : [];
    else if (path === "/v1/runs/r1") data = run;
    else throw new Error(`Unexpected request: ${path}`);
    return Response.json(data);
  });
  let auth!: ReturnType<typeof useAuth>;
  function Harness() { auth = useAuth(); return createElement(AgentChatScreen, { id: "a1" }); }
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => { renderer = create(createElement(AuthProvider, null, createElement(Harness))); });
    await act(async () => { auth.acceptEmailAuth({ api_key: "local-test", workspace_id: "w1", workspace_name: "Test", workspace_slug: "test" } as EmailAuthResponse); });
    await act(async () => { renderer.root.findByType("textarea").props.onChange({ target: { value: messages[0].content } }); });
    await act(async () => { renderer.root.findByType("textarea").props.onKeyDown({ key: "Enter", shiftKey: false, preventDefault() {} }); });
    await act(async () => {
      finished = true;
      stream.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ type: "answer", data: run })}\n\n`));
      stream.close();
    });
    assert.equal(finished, true);
    const view = JSON.stringify(renderer.toJSON());
    assert.ok(view.includes("29 February 2024"), "completed first answer disappeared from chat");
    assert.equal(renderer.root.findAllByType("strong").length, 1, "model emphasis should render without literal Markdown markers");
    assert.ok(view.includes("Local extractive mode — no language model"));
    assert.ok(view.includes(label));
    assert.equal(renderer.root.findAll((node) => node.type === "div" && node.props.className === "scroll-mb-56").length, 1, "auto-scroll must leave room for the progress row");
    assert.ok(!view.includes("% Evidence score"));
    assert.ok(!view.includes("90%"));
    assert.ok(view.includes(tone), "partial or insufficient support should not appear green");
  } finally {
    act(() => renderer?.unmount());
  }
});
}
