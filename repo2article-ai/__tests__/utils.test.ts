/**
 * Unit tests for core utilities.
 * Run with: npx tsx --test __tests__/utils.test.ts
 * or after installing vitest/jest.
 */

import { isValidGitHubUrl, parseGitHubUrl, generateId } from "../src/lib/utils";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

// isValidGitHubUrl
assert(isValidGitHubUrl("https://github.com/owner/repo") === true, "valid url");
assert(isValidGitHubUrl("https://github.com/owner/repo.git") === true, "valid .git");
assert(isValidGitHubUrl("https://gitlab.com/owner/repo") === false, "reject gitlab");
assert(isValidGitHubUrl("not-a-url") === false, "reject invalid");
assert(isValidGitHubUrl("https://github.com/only-owner") === false, "need repo");

// parseGitHubUrl
const p = parseGitHubUrl("https://github.com/vercel/next.js");
assert(p?.owner === "vercel", "owner");
assert(p?.repo === "next.js", "repo");

const p2 = parseGitHubUrl("https://github.com/foo/bar.git");
assert(p2?.repo === "bar", "strip .git");

// generateId
const id1 = generateId();
const id2 = generateId();
assert(typeof id1 === "string" && id1.length > 5, "id length");
assert(id1 !== id2, "ids unique");

console.log("✓ utils tests passed");
