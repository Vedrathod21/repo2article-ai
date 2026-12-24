/**
 * Simple test runner
 * Usage: node --experimental-strip-types scripts/run-tests.mjs
 * Or: npx tsx __tests__/utils.test.ts
 */
import { spawnSync } from "child_process";
import { existsSync } from "fs";

const tests = [
  "__tests__/utils.test.ts",
  "__tests__/opportunity-engine.test.ts",
  "__tests__/studio-and-strategy.test.ts",
  "__tests__/intelligence-and-export.test.ts",
];

let failed = 0;
for (const t of tests) {
  if (!existsSync(t)) {
    console.log(`skip ${t}`);
    continue;
  }
  console.log(`\n▶ ${t}`);
  const r = spawnSync("npx", ["--yes", "tsx", t], {
    stdio: "inherit",
    shell: true,
    cwd: process.cwd(),
  });
  if (r.status !== 0) {
    failed++;
    console.error(`✗ ${t} failed`);
  }
}

if (failed) {
  console.error(`\n${failed} test file(s) failed`);
  process.exit(1);
}
console.log("\n✓ All tests passed");
