// Pins the mount order that makes identity precede the first journey event. React runs effects in
// tree order, so AnalyticsIdentity (which sends oh_plan / oh_user_ref) must be mounted before
// <main>, the subtree holding every page's journey events. If it moves below {children}, the first
// claim_plan_generated of a consented visitor fires without its user properties.
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const layoutPath = fileURLToPath(new URL("../app/layout.tsx", import.meta.url));
const layout = readFileSync(layoutPath, "utf8");

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

function indexOrFail(needle: string): number {
  const at = layout.indexOf(needle);
  assert.ok(at >= 0, `expected ${layoutPath} to contain ${needle}`);
  return at;
}

test("AnalyticsIdentity and OpenHelmAnalytics mount before the page subtree", () => {
  const main = indexOrFail("<main ");
  assert.ok(indexOrFail("<AnalyticsIdentity />") < main, "AnalyticsIdentity must mount before <main>");
  assert.ok(indexOrFail("<OpenHelmAnalytics />") < main, "OpenHelmAnalytics must mount before <main>");
});

test("the identity component is mounted once in the root layout", () => {
  const count = layout.split("<AnalyticsIdentity />").length - 1;
  assert.strictEqual(count, 1, `expected one <AnalyticsIdentity />, found ${count}`);
});

console.log(`analytics-layout-order.test.mts: ${passed} passed`);
