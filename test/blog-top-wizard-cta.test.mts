import assert from "node:assert";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Blog guides are where most first visits land (GA4, last 28 days: about three quarters of
// sessions start on a guide, and only the home page leads to the free claim wizard). The
// wizard route used to sit only after the FAQ, so a reader who left mid-article never saw it.
// This pins a top-of-article CTA into the wizard, ahead of the article body.

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "app", "blog", "[slug]", "page.tsx"), "utf8");
const MARKER = 'data-testid="blog-top-wizard-cta"';

test("blog post template renders a wizard CTA block", () => {
  assert.ok(source.includes(MARKER), `expected ${MARKER} in app/blog/[slug]/page.tsx`);
});

test("the top wizard CTA sits before the table of contents and the article body", () => {
  const cta = source.indexOf(MARKER);
  const toc = source.indexOf("{toc.length > 1 && (");
  const body = source.indexOf("<PostBody");
  assert.ok(toc > cta, `top CTA at offset ${cta} must precede TOC at offset ${toc}`);
  assert.ok(body > cta, `top CTA at offset ${cta} must precede <PostBody at offset ${body}`);
});

test("the top wizard CTA links to the home page wizard anchor", () => {
  const start = source.indexOf(MARKER);
  const block = source.slice(start, source.indexOf("</div>", start));
  assert.ok(block.includes('href="/#search"'), `expected href="/#search" inside the CTA block, got: ${block}`);
});

test("the end-of-article CTA is kept alongside the top one", () => {
  assert.ok(source.includes("Ready to check your name?"), "end-of-article CTA was removed");
  assert.ok(source.includes('href="/#search"'), "no /#search link left in the template");
});

console.log(`  blog-top-wizard-cta: ${passed} passed`);
