import assert from "node:assert";
import { analyticsUserRef } from "../lib/analytics-ref.ts";
import {
  ANALYTICS_CONSENT_KEY,
  PAID_REF_KEY,
  analyticsConsentGranted,
  identifyUser,
  identityForVisitor,
  type IdentityInput,
  type IdentityStore,
} from "../lib/analytics-identity.ts";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

/** An in-memory Storage stand-in. `broken` makes every call throw, like a blocked storage. */
function memoryStore(initial: Record<string, string> = {}, broken = false): IdentityStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem(key) {
      if (broken) throw new Error("SecurityError: storage blocked");
      return key in data ? data[key] : null;
    },
    setItem(key, value) {
      if (broken) throw new Error("QuotaExceededError");
      data[key] = value;
    },
  };
}

/** Records every user-property payload the identity layer tries to send. */
function recorder() {
  const sent: IdentityInput[] = [];
  return { sent, send: (input: IdentityInput) => (sent.push(input), true) };
}

// The contract vector shared with lib/analytics-events tests: a session id hashes to the same
// 16-hex ref on the server (analyticsUserRef) that the browser would compute (userRefFor).
const BUYER_SESSION = "cs_test_a1B2c3D4e5";
const BUYER_REF = analyticsUserRef(BUYER_SESSION);

test("consent is granted only by the exact stored value", () => {
  assert.strictEqual(analyticsConsentGranted(memoryStore({ [ANALYTICS_CONSENT_KEY]: "granted" })), true);
  assert.strictEqual(analyticsConsentGranted(memoryStore({ [ANALYTICS_CONSENT_KEY]: "denied" })), false);
  assert.strictEqual(analyticsConsentGranted(memoryStore({ [ANALYTICS_CONSENT_KEY]: "GRANTED" })), false);
  assert.strictEqual(analyticsConsentGranted(memoryStore({})), false);
});

test("no storage, or storage that throws, is not consent", () => {
  assert.strictEqual(analyticsConsentGranted(null), false);
  assert.strictEqual(analyticsConsentGranted(memoryStore({ [ANALYTICS_CONSENT_KEY]: "granted" }, true)), false);
});

test("nothing is sent without consent, for anonymous or paid identities", () => {
  const { sent, send } = recorder();
  const store = memoryStore({});
  assert.strictEqual(identifyUser({ plan: "anonymous" }, { consented: false, send, store }), false);
  assert.strictEqual(identifyUser({ userRef: BUYER_REF, plan: "paid" }, { consented: false, send, store }), false);
  assert.deepStrictEqual(sent, [], "no user property may be sent without consent");
  assert.strictEqual(store.data[PAID_REF_KEY], undefined, "a buyer ref must not be remembered without consent");
});

test("with no consent control in the product, the default path sends nothing", () => {
  const { sent, send } = recorder();
  assert.strictEqual(identifyUser({ plan: "anonymous" }, { send, store: memoryStore({}) }), false);
  assert.deepStrictEqual(sent, []);
});

test("consented anonymous visitors send plan only, never a ref or a test marker", () => {
  const { sent, send } = recorder();
  assert.strictEqual(identifyUser({ plan: "anonymous" }, { consented: true, send, store: memoryStore({}) }), true);
  assert.deepStrictEqual(sent, [{ plan: "anonymous" }]);
  assert.ok(!("userRef" in sent[0]), "an anonymous visitor has no account, so no ref");
  assert.ok(!("isTest" in sent[0]), "oh_is_test is never sent: Frifti has no test-account marker");
});

test("a consented purchase sends the buyer ref as paid and remembers it for later page loads", () => {
  const { sent, send } = recorder();
  const store = memoryStore({});
  assert.strictEqual(identifyUser({ userRef: BUYER_REF, plan: "paid" }, { consented: true, send, store }), true);
  assert.deepStrictEqual(sent, [{ userRef: BUYER_REF, plan: "paid" }]);
  assert.strictEqual(store.data[PAID_REF_KEY], BUYER_REF);
  assert.match(BUYER_REF, /^[0-9a-f]{16}$/);
  assert.ok(!BUYER_REF.includes(BUYER_SESSION), "the checkout session id never reaches GA");
});

test("a returning buyer is re-sent as paid, not downgraded to anonymous", () => {
  const store = memoryStore({ [PAID_REF_KEY]: BUYER_REF });
  assert.deepStrictEqual(identityForVisitor(store), { userRef: BUYER_REF, plan: "paid" });
});

test("a browser with no purchase is anonymous, and unreadable storage fails to anonymous", () => {
  assert.deepStrictEqual(identityForVisitor(memoryStore({})), { plan: "anonymous" });
  assert.deepStrictEqual(identityForVisitor(null), { plan: "anonymous" });
  assert.deepStrictEqual(identityForVisitor(memoryStore({ [PAID_REF_KEY]: BUYER_REF }, true)), { plan: "anonymous" });
});

test("a refused send is reported as not sent and remembers nothing", () => {
  const store = memoryStore({});
  const failing = () => false;
  assert.strictEqual(identifyUser({ userRef: BUYER_REF, plan: "paid" }, { consented: true, send: failing, store }), false);
  assert.strictEqual(store.data[PAID_REF_KEY], undefined);
});

console.log(`analytics-identity.test.mts: ${passed} passed`);
