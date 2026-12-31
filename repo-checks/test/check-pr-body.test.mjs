// check-pr-body in a throwaway git repo with a local bare origin: a current block passes, and each
// broken body fails with its reason. Nothing touches the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../check-pr-body", import.meta.url));
const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
delete env.GATE_BASE_BRANCH;

const top = mkdtempSync(join(tmpdir(), "check-pr-body-test-"));
process.on("exit", () => rmSync(top, { recursive: true, force: true }));

function git(cwd, ...args) {
  const r = spawnSync("git", ["-c", "user.name=check-pr-body test", "-c", "user.email=test@example.invalid", ...args], { cwd, env, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

function repo(branch = "dev") {
  const dir = mkdtempSync(join(top, "repo-"));
  const origin = join(dir, "origin.git");
  const work = join(dir, "work");
  git(dir, "init", "-q", "--bare", "-b", branch, origin);
  git(dir, "init", "-q", "-b", branch, work);
  writeFileSync(join(work, "a.txt"), "a\n");
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", "base");
  git(work, "remote", "add", "origin", origin);
  git(work, "push", "-q", "origin", branch);
  git(work, "checkout", "-q", "-b", "pant-1-feature");
  writeFileSync(join(work, "b.txt"), "b\n");
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", "feature");
  return { work, head: git(work, "rev-parse", "HEAD"), base: git(work, "rev-parse", `origin/${branch}`) };
}

function check(work, body, args = [], extraEnv = {}) {
  const file = join(work, "..", "body with space.md");
  writeFileSync(file, body);
  return spawnSync("bash", [CLI, ...args, file], { cwd: work, env: { ...env, ...extraEnv }, encoding: "utf8" });
}

const block = (line, rows = ["| verify | pass |"]) =>
  ["<!-- pantheon-gate -->", line, "| step | result |", "|---|---|", ...rows, "<!-- /pantheon-gate -->"].join("\n");

const { work, head, base } = repo();
const good = block(`GATE-PASS base=${base} head=${head}`);

test("--help exits 0 and names the contract", () => {
  const r = spawnSync("bash", [CLI, "--help"], { encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /build-lane-pr-contract\.md section 8/);
});

test("usage errors exit 2", () => {
  assert.equal(spawnSync("bash", [CLI], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync("bash", [CLI, "a", "b"], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync("bash", [CLI, "--nope", "a"], { encoding: "utf8" }).status, 2);
});

test("accepts a current block, with CRLF, upper-case shas and an upper-case VERIFY | PASS row", () => {
  const ok = check(work, `Resolves PANT-1\n\n${good}\n`);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /the gate block is current/);
  assert.equal(check(work, `Resolves PANT-1\r\n\r\n${good.replace(/\n/g, "\r\n")}\r\n`).status, 0);
  const upper = block(`GATE-PASS base=${base.toUpperCase()} head=${head.toUpperCase()}`, ["| VERIFY | PASS |"]);
  assert.equal(check(work, `PANT-1\n${upper}`).status, 0);
});

const rejects = [
  ["no ticket", good, "names no ticket"],
  ["no block", "PANT-1", "no complete pantheon-gate block"],
  ["an unclosed block", `PANT-1\n<!-- pantheon-gate -->\nGATE-PASS base=${base} head=${head}`, "no complete"],
  ["gate lines outside the markers", `PANT-1\nGATE-PASS base=${base} head=${head}\n| verify | pass |\n<!-- pantheon-gate -->\n<!-- /pantheon-gate -->`, "no GATE-PASS"],
  ["GATE-FAIL", `PANT-1\n${block(`GATE-FAIL base=${base} head=${head}`)}`, "GATE-FAIL"],
  ["short shas", `PANT-1\n${block(`GATE-PASS base=${base.slice(0, 7)} head=${head}`)}`, "no GATE-PASS"],
  ["two GATE-PASS lines", `PANT-1\n${block(`GATE-PASS base=${base} head=${head}\nGATE-PASS base=${base} head=${head}`)}`, "more than one GATE-PASS"],
  ["a stale head", `PANT-1\n${block(`GATE-PASS base=${base} head=${"c".repeat(40)}`)}`, "is not HEAD"],
  ["a stale base", `PANT-1\n${block(`GATE-PASS base=${"d".repeat(40)} head=${head}`)}`, "is not origin/dev"],
  ["no verify row", `PANT-1\n${block(`GATE-PASS base=${base} head=${head}`, ["| test | pass |"])}`, "no `| verify | pass |` row"],
  ["verify skipped", `PANT-1\n${block(`GATE-PASS base=${base} head=${head}`, ["| verify | skipped |"])}`, "no `| verify | pass |` row"],
];
for (const [name, body, message] of rejects) {
  test(`rejects ${name}`, () => {
    const r = check(work, body);
    assert.equal(r.status, 1, r.stdout);
    assert.ok(r.stderr.includes(message), r.stderr);
  });
}

test("a missing body file fails", () => {
  const r = spawnSync("bash", [CLI, join(work, "missing.md")], { cwd: work, env, encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /missing or unreadable/);
});

test("--base-branch / GATE_BASE_BRANCH, --ticket-prefix and --rerun", () => {
  const other = repo("development");
  const body = `FFE-12\n${block(`GATE-PASS base=${other.base} head=${other.head}`)}`;
  assert.match(check(other.work, body).stderr, /names no ticket \(expected PANT-<n>\)/);
  assert.match(check(other.work, body, ["--ticket-prefix", "FFE"]).stderr, /cannot read origin\/dev/);
  assert.equal(check(other.work, body, ["--ticket-prefix", "FFE", "--base-branch", "development"]).status, 0);
  assert.equal(check(other.work, body, ["--ticket-prefix", "FFE"], { GATE_BASE_BRANCH: "development" }).status, 0);
  const stale = `FFE-12\n${block(`GATE-PASS base=${other.base} head=${"e".repeat(40)}`)}`;
  assert.match(check(other.work, stale, ["--ticket-prefix", "FFE", "--rerun", "npm run gate"]).stderr, /re-run npm run gate/);
});
