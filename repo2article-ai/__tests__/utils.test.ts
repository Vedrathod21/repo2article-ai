/**
 * Unit tests for core utilities and security helpers.
 */

import {
  isValidGitHubUrl,
  parseGitHubUrl,
  safeGitHubBlobUrl,
  escapeCsvCell,
  generateId,
} from "../src/lib/utils";
import { redactSecrets, isSafeRepoPath, checkRateLimit } from "../src/lib/security";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

// isValidGitHubUrl — strict HTTPS GitHub allowlist
assert(isValidGitHubUrl("https://github.com/owner/repo") === true, "valid https url");
assert(isValidGitHubUrl("https://github.com/owner/repo.git") === true, "valid .git url");
assert(isValidGitHubUrl("http://github.com/owner/repo") === false, "reject plain http");
assert(isValidGitHubUrl("https://gitlab.com/owner/repo") === false, "reject gitlab");
assert(isValidGitHubUrl("https://user:pass@github.com/owner/repo") === false, "reject credentials in url");
assert(isValidGitHubUrl("https://github.com:8443/owner/repo") === false, "reject non-standard port");
assert(isValidGitHubUrl("javascript:alert(1)") === false, "reject javascript scheme");
assert(isValidGitHubUrl("https://github.com/only-owner") === false, "need repo segment");
assert(isValidGitHubUrl("not-a-url") === false, "reject malformed url");

// parseGitHubUrl
const p = parseGitHubUrl("https://github.com/vercel/next.js");
assert(p?.owner === "vercel", "owner parsed");
assert(p?.repo === "next.js", "repo parsed");

const p2 = parseGitHubUrl("https://github.com/foo/bar.git");
assert(p2?.repo === "bar", "strip .git suffix");

// safeGitHubBlobUrl
const blob = safeGitHubBlobUrl("vercel", "next.js", "canary", "packages/next/src/index.ts");
assert(blob === "https://github.com/vercel/next.js/blob/canary/packages/next/src/index.ts", "valid blob url");
assert(safeGitHubBlobUrl("vercel", "next.js", "main", "../etc/passwd") === null, "reject traversal blob url");

// escapeCsvCell
assert(escapeCsvCell("hello") === '"hello"', "plain csv cell");
assert(escapeCsvCell('a"b') === '"a""b"', "escape inner quotes");
assert(escapeCsvCell("=CMD|'/C calc'!A0") === `"'=CMD|'/C calc'!A0"`, "neutralize formula injection");

// redactSecrets
const secretSample = 'const k = "sk-1234567890abcdefghijklmnop"; const t = "ghp_1234567890abcdefghijklmnop";';
const redacted = redactSecrets(secretSample);
assert(redacted.redactedCount >= 2, `expected >= 2 secrets redacted, got ${redacted.redactedCount}`);
assert(!redacted.content.includes("sk-1234567890"), "openai secret redacted");
assert(!redacted.content.includes("ghp_1234567890"), "github token redacted");

// isSafeRepoPath
assert(isSafeRepoPath("src/lib/utils.ts") === true, "safe relative path");
assert(isSafeRepoPath("../secret") === false, "reject parent traversal");
assert(isSafeRepoPath("/etc/passwd") === false, "reject absolute path");

// checkRateLimit
const rlKey = `test-${generateId()}`;
assert(checkRateLimit(rlKey, { maxRequests: 2, windowMs: 10_000 }).allowed === true, "rate 1 ok");
assert(checkRateLimit(rlKey, { maxRequests: 2, windowMs: 10_000 }).allowed === true, "rate 2 ok");
assert(checkRateLimit(rlKey, { maxRequests: 2, windowMs: 10_000 }).allowed === false, "rate 3 blocked");

// generateId
const id1 = generateId();
const id2 = generateId();
assert(typeof id1 === "string" && id1.length > 5, "id length");
assert(id1 !== id2, "ids unique");

console.log("✓ utils & security tests passed");
