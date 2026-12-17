// Pins how the active-return tracker is mounted: inside the analytics consent boundary, before the
// page subtree, and with every handled failure routed to Sentry (ids and codes only, never the
// raw error message, which could carry page text). Source-level, like analytics-layout-order.
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), "utf8");
const mount = read("components/ActiveReturnMount.tsx");
const layout = read("app/layout.tsx");
const sharedClient = read("lib/openhelm-analytics.tsx");

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

test("the tracker only runs when a measurement id is configured", () => {
  assert.ok(mount.includes("if (!analyticsEnabled) return;"), "ActiveReturnMount must bail out without a measurement id");
});

test("consent is read through the one consent boundary, never a second key", () => {
  assert.ok(mount.includes("analyticsConsentGranted()"), "consent must come from analyticsConsentGranted");
  assert.ok(!/frifti-analytics-consent|localStorage\.getItem\(/.test(mount.replace("window.localStorage", "")), "no ad-hoc consent key");
});

test("events are sent through the shared track() boundary, not gtag directly", () => {
  assert.ok(mount.includes("send: (name, params) => track(name, params)"));
  assert.ok(!mount.includes("gtag("), "no direct gtag call in the mount");
});

test("every handled failure is captured in Sentry, including the storage-unavailable path", () => {
  const captures = mount.split("s.captureException(").length - 1;
  assert.strictEqual(captures, 2, `expected onError and the storage catch to capture, found ${captures}`);
  assert.ok(mount.includes('s.setTag("scope", "active_return")'), "failures carry a scope tag");
});

test("Sentry receives the error object, not a free-text message of it", () => {
  assert.ok(!/captureMessage\(error/.test(mount), "errors are captured as exceptions, not interpolated text");
});

test("the tracker mounts before the page subtree, beside the identity component", () => {
  const main = layout.indexOf("<main ");
  assert.ok(main > 0, "layout must contain <main>");
  const at = layout.indexOf("<ActiveReturnMount />");
  assert.ok(at >= 0 && at < main, "ActiveReturnMount must mount before <main>");
  assert.strictEqual(layout.split("<ActiveReturnMount />").length - 1, 1, "mounted exactly once");
});

test("the shared GA client no longer mounts an unconsented tracker", () => {
  assert.ok(!sharedClient.includes("ActiveReturn"), "the tracker must mount only through ActiveReturnMount, behind consent");
});

console.log(`active-return-mount.test.mts: ${passed} passed`);
