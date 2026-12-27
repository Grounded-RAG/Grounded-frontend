import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TrustPanel } from "../components/trust-panel";
import type { Run } from "../lib/types";

test("source review does not turn a legacy rank diagnostic into a confidence percentage", () => {
  const run = { confidence_score: 0.01, confidence_label: "low", support_summary: "grounded", verification_status: "passed", citations: [{ citation_id: "E001", quote: "The owner is Nora Vale.", chunk_index: 0 }], degraded_reasons: [], generator_provider: "local-grounded-v1", effective_tier: "standard", total_latency_ms: 10 } as unknown as Run;
  let renderer!: ReactTestRenderer;
  try {
    act(() => { renderer = create(createElement(TrustPanel, { run })); });
    const view = JSON.stringify(renderer.toJSON());
    assert.ok(view.includes("Cited answer"));
    assert.ok(view.includes("Checks passed"));
    assert.ok(view.includes("The owner is Nora Vale."));
    assert.ok(!view.includes("%"));
    assert.ok(view.includes("not a probability"));
  } finally { act(() => renderer?.unmount()); }
});
