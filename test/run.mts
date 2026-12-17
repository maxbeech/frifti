// Aggregates every test module so `npm test` runs them all in one tsx process.
// Each module executes its assertions on import and logs its own summary.
import "./analytics-env.mts";
import "./claims.test.mts";
import "./products.test.mts";
import "./partners.test.mts";
import "./kit.test.mts";
import "./posts.test.mts";
import "./clusters.test.mts";
import "./jsonld.test.mts";
import "./analytics.test.mts";
import "./analytics-events.test.mts";
import "./analytics-identity.test.mts";
import "./analytics-emission.test.mts";
import "./analytics-layout-order.test.mts";
import "./active-return.test.mts";
import "./active-return-mount.test.mts";
import "./seo.test.mts";
import "./blog-top-wizard-cta.test.mts";
import "./no-vercel.test.mts";
import "./sentry.test.mts";
import "./scrub-hardening.test.mts";
