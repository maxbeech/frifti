// Runs the shared active-return-v1 browser tracker (oh_first_visit, oh_active_return) in the same
// consent boundary as the Google tag: nothing is measured unless analytics consent is granted
// (lib/analytics-identity.ts), and nothing is measured without a measurement id. Renders nothing.
//
// The contract (lib/analytics-return.ts) starts a cohort on the first visit, counts only visible,
// trusted interactions, and records a return only after a new idle session at least three hours
// after first visit and within seven days. No timers create returns and no GA returning-user flag
// is read. Handled storage failures are reported to Sentry (ids and codes only), never dropped.
"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { observeActiveReturns } from "@/lib/analytics-return-browser";
import { analyticsConsentGranted } from "@/lib/analytics-identity";
import { analyticsEnabled, track } from "@/lib/openhelm-analytics";

export function ActiveReturnMount() {
  useEffect(() => {
    if (!analyticsEnabled) return;
    try {
      return observeActiveReturns({
        storage: window.localStorage,
        document,
        now: () => Date.now(),
        consented: () => analyticsConsentGranted(),
        send: (name, params) => track(name, params),
        onError: (error) => {
          // Handled failure: the tracker stops for this page view, so report it instead of losing it.
          Sentry.withScope((s) => {
            s.setTag("scope", "active_return");
            s.captureException(error);
          });
          console.error("[openhelm-analytics] Active return measurement failed", error.name);
        },
      });
    } catch (error) {
      // localStorage is unavailable (blocked storage): report once and measure nothing.
      Sentry.withScope((s) => {
        s.setTag("scope", "active_return");
        s.captureException(error instanceof Error ? error : new Error(String(error)));
      });
      return undefined;
    }
  }, []);
  return null;
}
