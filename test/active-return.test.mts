// Pins the shared active-return-v1 contract (oh_first_visit, oh_active_return) and its browser
// adapter. Source: OpenHelm/shared/src/analytics-return*.ts, copied into lib/ unchanged in behaviour.
// A failure here means the measured cohort or return rule has drifted from the portfolio contract.
import assert from "node:assert";
import { ACTIVE_RETURN_POLICY as p, parseReturnState, reduceActiveReturn } from "../lib/analytics-return.ts";
import { observeActiveReturns } from "../lib/analytics-return-browser.ts";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

const start = Date.parse("2026-11-01T12:00:00Z");
const visit = (now = start) => ({ now, kind: "visit" as const, visible: true, trusted: false });
const active = (now: number) => ({ now, kind: "interaction" as const, visible: true, trusted: true });

test("policy is the v1 contract: 3h minimum gap, 30m idle, 7d window, the two event names", () => {
  assert.strictEqual(p.version, "active-return-v1");
  assert.strictEqual(p.minimumGapMs, 3 * 60 * 60 * 1000);
  assert.strictEqual(p.sessionIdleMs, 30 * 60 * 1000);
  assert.strictEqual(p.observationWindowMs, 7 * 24 * 60 * 60 * 1000);
  assert.strictEqual(p.firstVisitEvent, "oh_first_visit");
  assert.strictEqual(p.returnEvent, "oh_active_return");
});

test("first visit records oh_first_visit with cohort date and contract; passive and hidden activity never returns", () => {
  const first = reduceActiveReturn(null, visit());
  assert.deepStrictEqual(first.events.map((e) => e.name), ["oh_first_visit"]);
  assert.strictEqual(first.events[0].params.oh_cohort_date, "2026-11-01");
  assert.strictEqual(first.events[0].params.oh_return_contract, "active-return-v1");
  assert.deepStrictEqual(reduceActiveReturn(first.state, visit(start + p.minimumGapMs)).events, []);
  assert.deepStrictEqual(reduceActiveReturn(first.state, { ...active(start + p.minimumGapMs), trusted: false }).events, []);
  assert.deepStrictEqual(reduceActiveReturn(first.state, { ...active(start + p.minimumGapMs), visible: false }).events, []);
});

test("a return needs a new idle session at least three hours after first visit, and counts once", () => {
  const first = reduceActiveReturn(null, visit()).state;
  assert.deepStrictEqual(reduceActiveReturn(first, active(start + p.minimumGapMs - 1)).events, []);
  const next = reduceActiveReturn(first, active(start + p.minimumGapMs));
  assert.deepStrictEqual(next.events.map((e) => e.name), ["oh_active_return"]);
  assert.strictEqual(next.events[0].params.oh_cohort_date, "2026-11-01");
  assert.deepStrictEqual(reduceActiveReturn(next.state, active(start + 2 * p.minimumGapMs)).events, []);
});

test("continuous activity inside one session is never a return", () => {
  let state = reduceActiveReturn(null, visit()).state;
  for (let now = start + 60000; now < start + p.minimumGapMs + 60000; now += 60000) {
    const next = reduceActiveReturn(state, active(now));
    assert.deepStrictEqual(next.events, [], `continuous session at ${now}: expected no return`);
    state = next.state;
  }
});

test("expired returns, corrupt state, bad policy and a backwards clock are refused", () => {
  const first = reduceActiveReturn(null, visit()).state;
  assert.deepStrictEqual(reduceActiveReturn(first, active(start + p.observationWindowMs + 1)).events, []);
  assert.throws(() => parseReturnState("invalid", p));
  assert.throws(() => parseReturnState(JSON.stringify({ version: p.version }), p), /firstSeenAt/);
  assert.throws(() => reduceActiveReturn(first, active(start - 1)), /backwards/);
  assert.throws(() => reduceActiveReturn(null, visit(), { ...p, minimumGapMs: -1 }), /minimumGapMs/);
});

test("a changed contract version starts a new measured cohort from the first newly measured visit", () => {
  const first = reduceActiveReturn(null, visit()).state;
  const next = reduceActiveReturn(first, visit(start + 1000), { ...p, version: "v2" });
  assert.strictEqual(next.state?.firstSeenAt, start + 1000);
});

test("consent gates every send; a storage failure is reported through onError, not dropped or faked", () => {
  const events: string[] = [];
  const errors: Error[] = [];
  let consent = false;
  const handlers = new Map<string, (e: { isTrusted: boolean }) => void>();
  const stop = observeActiveReturns({
    document: {
      visibilityState: "visible",
      addEventListener: (n, f) => void handlers.set(n, f),
      removeEventListener: (n) => void handlers.delete(n),
    },
    storage: {
      getItem: () => {
        throw new Error("storage denied");
      },
      setItem: () => {},
    },
    now: () => start,
    consented: () => consent,
    send: (n) => (events.push(n), true),
    onError: (e) => errors.push(e),
  });
  assert.deepStrictEqual(events, []);
  assert.deepStrictEqual(errors, [], "no consent: nothing is read, so nothing fails");
  consent = true;
  handlers.get("visibilitychange")!({ isTrusted: false });
  assert.strictEqual(errors[0].message, "storage denied", "a consented storage failure is reported");
  assert.deepStrictEqual(events, [], "a failed read sends nothing");
  stop();
  assert.strictEqual(handlers.size, 0, "stop removes every listener");
});

console.log(`active-return.test.mts: ${passed} passed`);
