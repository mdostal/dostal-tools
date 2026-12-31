#!/usr/bin/env node
// Zero-dependency pattern gate: no key or token signature in a git repo or its
// built client. oss-audit (gitleaks, full history, GO/NO-GO) is the other check;
// this one is the CI gate those two map repos used to copy, including the
// env-var-anchored keys that a bare hex or UUID pattern would false-positive on.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

export const SECRET_PATTERNS = [
  [/AKIA[0-9A-Z]{16}/, "AWS access key"],
  [/sk-[a-zA-Z0-9]{20,}/, "OpenAI-style secret key"],
  [/ghp_[a-zA-Z0-9]{36}/, "GitHub personal access token"],
  [/xox[baprs]-[0-9a-zA-Z-]{10,}/, "Slack token"],
  [/-----BEGIN (RSA |EC |OPENSSH |DSA |)PRIVATE KEY-----/, "private key block"],
  [/eyJhbGciOi[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/, "JWT-shaped token"],
  [
    /(?:CENSUS_API_KEY|BLS_API_KEY)\s*[=:]\s*["']?[0-9a-fA-F]{32,40}["']?/,
    "Census/BLS-style hex API key",
  ],
  [
    /(?:FBI_CRIME_API_KEY|EIA_API_KEY)\s*[=:]\s*["']?[0-9a-zA-Z]{32,64}["']?/,
    "FBI/EIA-style alphanumeric API key",
  ],
  [
    /(?:BEA_API_KEY|EPA_AIRNOW_API_KEY|NASS_API_KEY|HUD_API_KEY|DATAVERSE_API_TOKEN)\s*[=:]\s*["']?[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}["']?/,
    "BEA/AirNow/NASS/HUD/Dataverse-style UUID key",
  ],
];

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "test-results", "playwright-report"]);

export function findingsIn(content) {
  const hits = [];
  for (const [pattern, name] of SECRET_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(content)) hits.push(name);
  }
  return hits;
}

function scanFile(file, label, findings) {
  let content;
  try {
    content = readFileSync(file, "utf8");
  } catch {
    return;
  }
  for (const name of findingsIn(content)) {
    findings.push(`${label}: ${file} -- looks like a ${name}`);
  }
}

function walk(dir, onFile) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, onFile);
    else if (stat.isFile()) onFile(full);
  }
}

export function scanRepo(root, label = "repo") {
  const findings = [];
  let files;
  try {
    files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
      .split("\n")
      .filter(Boolean);
  } catch {
    files = null;
  }
  if (files) {
    for (const relPath of files) scanFile(join(root, relPath), label, findings);
    return findings;
  }
  walk(root, (file) => scanFile(file, label, findings));
  return findings;
}

export function scanBuildOutput(dir, label = "client bundle") {
  const findings = [];
  walk(dir, (file) => scanFile(file, label, findings));
  return findings;
}

const USAGE = `secret-scan: fail if a key or token pattern is in a repo or a built client.

Usage:
  node secret-scan/secret-scan.mjs [--root <dir>] [--build <dir>]
  node secret-scan/secret-scan.mjs --help

--root    directory to scan (default: the current directory). Git-tracked files,
          plus untracked files that are not gitignored. A missing git falls back
          to a filesystem walk.
--build   built client directory (default: <root>/.next). Skipped when absent.
--help    show this and exit 0.

Patterns: ${SECRET_PATTERNS.map(([, name]) => name).join("; ")}.

oss-audit is the full-history GO/NO-GO audit (gitleaks). This is the zero-dependency
gate for the working tree and the shipped bundle. Exit 1 on a hit, 2 on bad usage.
`;

function parseArgs(argv) {
  const opts = { root: process.cwd(), build: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--root") opts.root = argv[++i];
    else if (arg === "--build") opts.build = argv[++i];
    else {
      console.error(`unknown argument: ${arg}\n`);
      console.error(USAGE);
      process.exit(2);
    }
  }
  if (opts.root === undefined || opts.build === undefined) {
    console.error(USAGE);
    process.exit(2);
  }
  if (!opts.build) opts.build = join(opts.root, ".next");
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(USAGE);
    process.exit(0);
  }
  const findings = [...scanRepo(opts.root), ...scanBuildOutput(opts.build)];
  if (findings.length > 0) {
    console.error("Secret scan FAILED:");
    findings.forEach((f) => console.error(`  ${f}`));
    process.exit(1);
  }
  console.log("Secret scan passed: no key/token pattern found in the repo or built client bundle.");
}

if (process.argv[1] && process.argv[1].endsWith("secret-scan.mjs")) main();
