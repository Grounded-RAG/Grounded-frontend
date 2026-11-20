import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useApiQuery } from "../lib/use-api-query";

test("refreshes active ingestion, stops at indexed, and cleans up on unmount", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  let status: string | undefined;
  let load: () => Promise<string> = async () => ++calls < 3 ? "queued" : "indexed";
  const shouldPoll = (value: string) => value === "queued";
  function Harness() {
    const query = useApiQuery(load, [], true, { pollIntervalMs: 2000, shouldPoll });
    status = query.data ?? undefined;
    return null;
  }
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => { renderer = create(createElement(Harness)); });
    assert.equal(calls, 1);
    assert.equal(status, "queued");
    await act(async () => { t.mock.timers.tick(2000); });
    assert.equal(calls, 2);
    await act(async () => { t.mock.timers.tick(2000); });
    assert.equal(status, "indexed");
    await act(async () => { t.mock.timers.tick(10000); });
    assert.equal(calls, 3);
    await act(async () => { renderer.unmount(); });
    load = async () => { calls += 1; return "queued"; };
    await act(async () => { renderer = create(createElement(Harness)); });
    assert.equal(calls, 4);
    await act(async () => { renderer.unmount(); });
    await act(async () => { t.mock.timers.tick(10000); });
    assert.equal(calls, 4);
  } finally {
    act(() => renderer?.unmount());
    t.mock.timers.reset();
  }
});

test("does not overlap requests or poll failed jobs", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  let finish!: (value: string) => void;
  const load = async () => {
    calls += 1;
    return calls === 1 ? "running" : new Promise<string>((resolve) => { finish = resolve; });
  };
  const shouldPoll = (status: string) => status === "running";
  function Harness() { useApiQuery(load, [], true, { pollIntervalMs: 2000, shouldPoll }); return null; }
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => { renderer = create(createElement(Harness)); });
    await act(async () => { t.mock.timers.tick(2000); });
    assert.equal(calls, 2);
    await act(async () => { t.mock.timers.tick(20000); });
    assert.equal(calls, 2, "another request started while one was pending");
    await act(async () => { finish("failed"); });
    await act(async () => { t.mock.timers.tick(20000); });
    assert.equal(calls, 2);
  } finally {
    act(() => renderer?.unmount());
    t.mock.timers.reset();
  }
});
