import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

test("no signed-in screen presents mock data as real", () => {
  const offenders = [...sourceFiles("app"), ...sourceFiles("components")]
    .filter((path) => readFileSync(path, "utf8").includes("@/lib/mock-data"))
    .map((path) => path.replaceAll("\\", "/"));

  // The public landing page only uses the static list of mode descriptions.
  assert.deepEqual(offenders, ["components/screens/home-screen.tsx"]);
});
