// Proves what reaches the GA4 dataLayer, not just what the helpers return: each entry gtag.js
// would drain is an `arguments` object, so the shape is read back the same way gtag reads it.
import assert from "node:assert";
import "./analytics-env.mts";
import { analyticsUserRef } from "../lib/analytics-ref.ts";
import { purchaseCall, EVENTS } from "../lib/analytics-events.ts";
import { identifyUser, PAID_REF_KEY, type IdentityStore } from "../lib/analytics-identity.ts";
import { sendCall, sendEvent } from "../lib/analytics-send.ts";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

type Win = { dataLayer: unknown[] };
const g = globalThis as unknown as { window?: Win };
g.window = { dataLayer: [] };
const layer = (): unknown[][] => (g.window as Win).dataLayer.map((entry) => Array.from(entry as ArrayLike<unknown>));
const reset = () => {
  (g.window as Win).dataLayer = [];
};

function memory(initial: Record<string, string> = {}): IdentityStore {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => void (data[k] = v) };
}

const SESSION = "cs_test_a1B2c3D4e5";

test("a verified purchase is emitted as one GA4 purchase event with its transaction id", () => {
  reset();
  const call = purchaseCall({
    sessionId: SESSION,
    amountTotal: 14.99,
    currency: "usd",
    product: { id: "claim-kit", name: "Claim Kit", priceUsd: 14.99 },
  });
  assert.ok(call, "a paid session must produce a purchase call");
  assert.strictEqual(sendCall(call!), true);
  const [entry] = layer();
  assert.deepStrictEqual(entry, [
    "event",
    EVENTS.purchase,
    { transaction_id: SESSION, currency: "USD", value: 14.99, items: [{ item_id: "claim-kit", item_name: "Claim Kit", price: 14.99 }] },
  ]);
});

test("a handled failure is emitted as a named event with a short code", () => {
  reset();
  assert.strictEqual(sendEvent("error_boundary_shown", { digest: "abc123" }), true);
  assert.deepStrictEqual(layer()[0], ["event", "error_boundary_shown", { digest: "abc123" }]);
});

test("a consented buyer is identified as paid with the hashed ref, before the purchase event", () => {
  reset();
  const ref = analyticsUserRef(SESSION);
  const store = memory();
  assert.strictEqual(identifyUser({ userRef: ref, plan: "paid" }, { consented: true, store }), true);
  assert.strictEqual(store.getItem(PAID_REF_KEY), ref);
  const [entry] = layer();
  assert.deepStrictEqual(entry, ["set", "user_properties", { oh_user_ref: ref, oh_plan: "paid" }]);
  assert.ok(!JSON.stringify(entry).includes(SESSION), "the raw checkout session id must never be sent");
});

test("a consented anonymous visitor is identified by plan only, and never as a test account", () => {
  reset();
  assert.strictEqual(identifyUser({ plan: "anonymous" }, { consented: true, store: memory() }), true);
  assert.deepStrictEqual(layer()[0], ["set", "user_properties", { oh_plan: "anonymous" }]);
  assert.ok(!JSON.stringify(layer()).includes("oh_is_test"), "oh_is_test is absent for every visitor");
});

test("without consent no user property and no event reaches the dataLayer from identity", () => {
  reset();
  assert.strictEqual(identifyUser({ plan: "anonymous" }, { consented: false, store: memory() }), false);
  assert.strictEqual(identifyUser({ userRef: analyticsUserRef(SESSION), plan: "paid" }, { consented: false, store: memory() }), false);
  assert.deepStrictEqual(layer(), []);
});

delete g.window;
console.log(`analytics-emission.test.mts: ${passed} passed`);
