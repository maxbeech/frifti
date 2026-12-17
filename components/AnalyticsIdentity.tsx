// Sets who this browser is for analytics once per page load: `anonymous`, or `paid` with the
// buyer's reference if a payment was confirmed here before. Renders nothing. Sends only with
// consent (see lib/analytics-identity.ts). Mounted once in the root layout, so it runs before the
// first journey event on that page.
"use client";

import { useEffect } from "react";
import { identifyUser, identityForVisitor } from "@/lib/analytics-identity";

export function AnalyticsIdentity() {
  useEffect(() => {
    identifyUser(identityForVisitor());
  }, []);
  return null;
}
