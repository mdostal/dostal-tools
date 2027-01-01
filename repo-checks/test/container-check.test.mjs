// container-check against a fake engine (test/fake-engine): a good image passes, and each broken
// property (secret in a layer, wrong uid, a capability, a published port, a writable root, repo
// metadata in the image, a bad file mode, a failing probe) fails. No docker or podman needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../container-check", import.meta.url));
const FAKE = fileURLToPath(new URL("./fake-engine", import.meta.url));
const SECRET = "tok-" + "0123456789abcdef".repeat(2);

function setup() {
  const top = mkdtempSync(join(tmpdir(), "container-check-test-"));
  const context = join(top, "app");
  const state = join(top, "state");
  const tmp = join(top, "tmp");
  for (const dir of [context, state, tmp]) spawnSync("mkdir", ["-p", dir]);
  writeFileSync(
    join(context, "Dockerfile"),
    'FROM scratch\nUSER 10001:10001\n# HEALTHCHECK CMD ["commented", "out"]\nHEALTHCHECK --interval=30s \\\n  CMD ["node", "-e", "process.exit(0)"]\nENTRYPOINT ["svc"]\n',
  );
  return { top, context, state, tmp };
}

function run(args, fake = {}, extraEnv = {}) {
  const { top, context, state, tmp } = setup();
  try {
    const env = {
      ...process.env,
      TMPDIR: tmp,
      FAKE_STATE: state,
      CC_TEST_ENGINE: FAKE,
      FAKE_SECRET: SECRET,
      ...fake,
      ...extraEnv,
    };
    const r = spawnSync("bash", [CLI, "--engine-env", "CC_TEST_ENGINE", "--context", context, "--name", "demo", ...args], {
      encoding: "utf8",
      env,
      timeout: 60_000,
    });
    let calls = "";
    try {
      calls = readFileSync(join(state, "calls"), "utf8");
    } catch {}
    return { ...r, calls, leftover: spawnSync("ls", ["-A", tmp], { encoding: "utf8" }).stdout.trim() };
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
}

const SECRET_FROM = ["--secret-from", "/data/secrets.env:TOKEN"];

test("--help exits 0 and lists the inputs", () => {
  const r = spawnSync("bash", [CLI, "--help"], { encoding: "utf8" });
  assert.equal(r.status, 0);
  for (const opt of ["--health-path", "--start", "--uid", "--secret-generate", "--secret-from", "--probe"]) {
    assert.match(r.stdout, new RegExp(opt));
  }
});

test("a usage error exits 2", () => {
  assert.equal(spawnSync("bash", [CLI, "--uid", "root"], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync("bash", [CLI, "--bogus"], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync("bash", [CLI, "--secret-from", "relative:VAR"], { encoding: "utf8" }).status, 2);
});

test("no engine is a visible skip: exit 0, or 77 under --verify-step-env", () => {
  const skip = run([], {}, { CC_TEST_ENGINE: "none" });
  assert.equal(skip.status, 0, skip.stderr);
  assert.match(skip.stdout, /skipped: no container engine \(CC_TEST_ENGINE=none\)/);
  assert.doesNotMatch(skip.stdout, /CONTAINER CHECK OK/);
  const missing = run(["--verify-step-env", "IN_VERIFY"], {}, { CC_TEST_ENGINE: "no-such-engine-xyz", IN_VERIFY: "1" });
  assert.equal(missing.status, 77);
  assert.match(missing.stdout, /no-such-engine-xyz is not installed/);
});

test("a good image passes, runs hardened, and cleans up", () => {
  const r = run([...SECRET_FROM, "--init", "init", "--init", "--yes", "--env", "A=b", "--data-file-mode", "0600", "--data-dir-mode", "0700"]);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /CONTAINER CHECK OK /);
  assert.match(r.stdout, /secret absent from every layer/);
  assert.match(r.calls, /run --rm -v demo-check-\S+:\/data demo-container-check:\S+ init --yes/);
  assert.match(r.calls, /run -d --name demo-check-\S+ --read-only --tmpfs \/tmp --cap-drop ALL --security-opt no-new-privileges -e A=b -v /);
  assert.doesNotMatch(r.calls, / -p /);
  assert.match(r.calls, /exec demo-check-\S+ node -e process\.exit\(0\)/, "runs the Dockerfile HEALTHCHECK");
  assert.doesNotMatch(r.stdout + r.stderr, new RegExp(SECRET), "never prints the secret");
  assert.equal(r.leftover, "", "the scratch directory is removed");
});

const broken = [
  ["the secret in a layer", { FAKE_LEAK: "1" }, /the secret appears in blobs\/layer\.tar\.gz/],
  ["the wrong uid", { FAKE_UID: "0" }, /runs with uids '0 0 0 0', expected 10001/],
  ["a kept capability", { FAKE_CAPEFF: "00000000a80425fb" }, /CapEff is 00000000a80425fb/],
  ["a published port", { FAKE_BINDINGS: '{"8080/tcp":[{"HostPort":"8080"}]}' }, /port bindings are set/],
  ["a writable root", { FAKE_RW: "1" }, /root file system is writable/],
  ["a .git in the image", { FAKE_LEAKED: "/app/.git" }, /found in the image: \/app\/\.git/],
  ["a 0644 data file", { FAKE_BAD_FILES: "/data/state.json" }, /files not 0600: \/data\/state\.json/],
];
for (const [what, fake, message] of broken) {
  test(`a broken image fails: ${what}`, () => {
    const r = run([...SECRET_FROM, "--data-file-mode", "0600"], fake);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, message);
    assert.match(r.stdout, /failed \(exit 1\); removed container/);
    assert.equal(r.leftover, "", "the scratch directory is removed on failure too");
  });
}

test("a generated secret goes to the probe, which plants it; a leak of it fails", () => {
  const { top } = setup();
  try {
    const probe = join(top, "probe");
    writeFileSync(
      probe,
      '#!/usr/bin/env bash\nset -eu\nfor v in CC_ENGINE CC_CONTAINER CC_IMAGE CC_VOLUME CC_DATA CC_WORK CC_SECRET_FILE; do [ -n "${!v}" ]; done\n' +
        '[ "$(stat -c %a "$CC_SECRET_FILE" 2>/dev/null || stat -f %Lp "$CC_SECRET_FILE")" = 600 ]\ncp "$CC_SECRET_FILE" "$FAKE_STATE/planted"\n"$CC_ENGINE" exec -i "$CC_CONTAINER" plant <"$CC_SECRET_FILE"\necho "probe: planted"\n',
    );
    chmodSync(probe, 0o755);
    const good = run(["--secret-generate", "sk-test-", "--probe", probe]);
    assert.equal(good.status, 0, good.stderr + good.stdout);
    assert.match(good.stdout, /probe: planted/);
    assert.match(good.stdout, /secret absent from every layer/);
    const leak = run(["--secret-generate", "sk-test-", "--probe", probe], { FAKE_LEAK: "1" });
    assert.equal(leak.status, 1);
    assert.match(leak.stderr, /the secret appears in/);
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
});

test("a failing probe fails the check", () => {
  const { top } = setup();
  try {
    const probe = join(top, "probe");
    writeFileSync(probe, '#!/usr/bin/env bash\necho "probe: status answered 200 without a token" >&2\nexit 1\n');
    chmodSync(probe, 0o755);
    const r = run(["--probe", probe]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /status answered 200 without a token/);
    assert.match(r.stderr, /FAIL: probe .*probe failed/);
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
});

test("FAKE_EXEC_HOOK answers a probe's exec calls (with stdin) and its failure fails the check", () => {
  const { top } = setup();
  try {
    const hook = join(top, "hook");
    writeFileSync(
      hook,
      '#!/usr/bin/env bash\ncase "$1" in\nstatus) echo "${HOOK_CODES:-401 200}" ;;\necho-stdin) cat ;;\n*) exit 0 ;;\nesac\n',
    );
    const probe = join(top, "probe");
    writeFileSync(
      probe,
      '#!/usr/bin/env bash\nset -eu\n[ "$("$CC_ENGINE" exec "$CC_CONTAINER" status)" = "401 200" ] || { echo "probe: bad status" >&2; exit 1; }\n' +
        '[ "$(echo hi | "$CC_ENGINE" exec -i "$CC_CONTAINER" echo-stdin)" = hi ]\necho "probe: status ok"\n',
    );
    chmodSync(hook, 0o755);
    chmodSync(probe, 0o755);
    const good = run([...SECRET_FROM, "--probe", probe], { FAKE_EXEC_HOOK: hook, FAKE_SECRET_VAR: "OP_TOKEN" }, {});
    assert.equal(good.status, 1, "SECRET_FROM names TOKEN, the fake now writes OP_TOKEN");
    const ok = run(["--secret-from", "/data/secrets.env:OP_TOKEN", "--probe", probe], { FAKE_EXEC_HOOK: hook, FAKE_SECRET_VAR: "OP_TOKEN" });
    assert.equal(ok.status, 0, ok.stderr + ok.stdout);
    assert.match(ok.stdout, /probe: status ok/);
    const bad = run(["--probe", probe], { FAKE_EXEC_HOOK: hook, HOOK_CODES: "200 200" });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /probe: bad status/);
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
});

test("a context without a Dockerfile skips without an engine, and fails with one", () => {
  const top = mkdtempSync(join(tmpdir(), "container-check-nodockerfile-"));
  try {
    const state = join(top, "state");
    spawnSync("mkdir", ["-p", state]);
    const cc = (engine) =>
      spawnSync("bash", [CLI, "--engine-env", "CC_TEST_ENGINE", "--context", top, "--name", "demo"], {
        encoding: "utf8",
        env: { ...process.env, TMPDIR: tmpdir(), FAKE_STATE: state, CC_TEST_ENGINE: engine },
      });
    const skipped = cc("none");
    assert.equal(skipped.status, 0, skipped.stderr);
    assert.match(skipped.stdout, /skipped: no container engine/);
    const failed = cc(FAKE);
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /no Dockerfile in /);
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
});
