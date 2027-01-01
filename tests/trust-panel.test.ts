import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TrustPanel } from "../components/trust-panel";
import { citationPlace } from "../components/ui/status";
import type { Citation, Run } from "../lib/types";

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

test("a citation shows its page, a page range, or its passage when the file has no pages", () => {
  const place = (extra: Partial<Citation>) => citationPlace({ citation_id: "E001", chunk_id: "c", document_id: "d", chunk_index: 2, quote: "q", ...extra });
  assert.equal(place({ page_start: 12, page_end: 12 }), "Page 12");
  assert.equal(place({ page_start: 12, page_end: 13 }), "Pages 12–13");
  assert.equal(place({ page_start: null, page_end: null }), "Passage 3");
  assert.equal(place({}), "Passage 3");
});
