import assert from "node:assert";
import { POSTS } from "../lib/posts/index.ts";
import { CLUSTERS, STATE_GUIDES, GENERIC_STATE_GUIDES, clustersFor, guidesForState } from "../lib/posts/clusters.ts";
import { STATES } from "../lib/states.ts";

const slugs = new Set(POSTS.map((p) => p.slug));
let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

test("every cluster pillar and member is a real post", () => {
  for (const c of CLUSTERS) {
    assert.ok(slugs.has(c.pillar), `${c.id}: pillar ${c.pillar} is not a post`);
    for (const m of c.members) assert.ok(slugs.has(m), `${c.id}: member ${m} is not a post`);
  }
});

test("every guide belongs to at least one cluster", () => {
  const orphans = POSTS.filter((p) => clustersFor(p.slug).length === 0).map((p) => p.slug);
  assert.deepStrictEqual(orphans, [], `guides in no cluster: ${orphans.join(", ")}`);
});

test("state guide maps reference real states and posts", () => {
  const stateSlugs = new Set(STATES.map((s) => s.slug));
  for (const [state, list] of Object.entries(STATE_GUIDES)) {
    assert.ok(stateSlugs.has(state), `unknown state ${state}`);
    for (const s of list) assert.ok(slugs.has(s), `${state}: ${s} is not a post`);
  }
  for (const s of GENERIC_STATE_GUIDES) assert.ok(slugs.has(s), `generic guide ${s} is not a post`);
});

test("a state hub always gets guides, state-specific first", () => {
  assert.strictEqual(guidesForState("texas", POSTS)[0].slug, "claimittexas-gov-explained");
  assert.ok(guidesForState("ohio", POSTS).length >= 4);
});

console.log(`clusters: ${passed} passed`);
