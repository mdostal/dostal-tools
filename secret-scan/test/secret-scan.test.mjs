import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findingsIn } from "../secret-scan.mjs";

const CLI = fileURLToPath(new URL("../secret-scan.mjs", import.meta.url));

function run(args) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
}

test("--help exits 0 and names the merged patterns", () => {
  const result = run(["--help"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Census\/BLS/);
  assert.match(result.stdout, /AWS access key/);
  assert.match(result.stdout, /oss-audit/);
});

test("a plain identifier is not a secret", () => {
  assert.deepEqual(findingsIn("const allergen_id = backgroundColor;"), []);
});

test("known key shapes fail, including env-anchored hex and UUID keys", () => {
  assert.ok(findingsIn("AKIA" + "IOSFODNN7EXAMPLE").includes("AWS access key"));
  assert.ok(findingsIn("CENSUS_API_KEY=" + "0123456789abcdef".repeat(2)).includes("Census/BLS-style hex API key"));
  assert.ok(
    findingsIn("HUD_API_KEY=" + "12345678-1234-1234-1234-123456789abc").includes(
      "BEA/AirNow/NASS/HUD/Dataverse-style UUID key",
    ),
  );
  assert.deepEqual(findingsIn("see data/hazard-methodology.md id " + "12345678-1234-1234-1234-123456789abc"), []);
});

test("the CLI scans a root and a build directory", () => {
  const root = mkdtempSync(join(tmpdir(), "secret-scan-"));
  try {
    writeFileSync(join(root, "ok.txt"), "allergen_id\n");
    const build = mkdtempSync(join(tmpdir(), "secret-scan-build-"));
    writeFileSync(join(build, "bundle.js"), "const k = '" + "sk-" + "abcdefghijklmnopqrstuvwxyz';\n");
    const clean = run(["--root", root, "--build", join(root, "missing")]);
    assert.equal(clean.status, 0, clean.stderr);
    const hit = run(["--root", root, "--build", build]);
    assert.equal(hit.status, 1);
    assert.match(hit.stderr, /OpenAI-style secret key/);
    rmSync(build, { recursive: true, force: true });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
