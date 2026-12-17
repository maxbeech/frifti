// Who (pseudonymously) and on which plan the GA4 events in this browser belong to.
//
// Two user properties are sent: `oh_user_ref` (a one-way hash, see lib/analytics-ref.ts) and
// `oh_plan` (`anonymous` or `paid`). Frifti has no accounts and no test-account marker, so
// `oh_is_test` is never sent. Both properties are sent only once the visitor has consented to
// analytics. Frifti has no consent UI yet, so nothing writes the consent key, consent is never
// granted, and nothing here is sent. That is the fail-closed state, not a bug: consent must be
// recorded by a real consent control before this module sends anything.
//
// Pure apart from the storage it is handed, so the rules are unit-tested in
// test/analytics-identity.test.mts.
import { identify, type AnalyticsPlan } from "@/lib/openhelm-analytics";

/** localStorage key a consent control writes. Only the exact value "granted" counts. */
export const ANALYTICS_CONSENT_KEY = "frifti-analytics-consent";
export const CONSENT_GRANTED = "granted";

/** localStorage key holding the buyer's `oh_user_ref` once a payment is confirmed in this browser. */
export const PAID_REF_KEY = "frifti-analytics-paid-ref";

/** The minimum of `Storage` these helpers need, so tests can pass a plain object. */
export type IdentityStore = { getItem(key: string): string | null; setItem(key: string, value: string): void };

export type IdentityInput = { userRef?: string; plan: AnalyticsPlan };

function browserStore(): IdentityStore | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

/**
 * True only when the visitor has explicitly granted analytics consent. Missing storage, a throwing
 * storage (private mode, blocked cookies) and any value other than "granted" all count as not
 * consented.
 */
export function analyticsConsentGranted(store: IdentityStore | null = browserStore()): boolean {
  try {
    return store?.getItem(ANALYTICS_CONSENT_KEY) === CONSENT_GRANTED;
  } catch {
    return false;
  }
}

/**
 * The identity a visitor should be sent as on page load. A browser that has confirmed a purchase
 * keeps its buyer reference and plan `paid`; anyone else is `anonymous`, with no ref (Frifti has
 * no account to hash, and GA tracks the visitor until a purchase).
 */
export function identityForVisitor(store: IdentityStore | null = browserStore()): IdentityInput {
  try {
    const paidRef = store?.getItem(PAID_REF_KEY);
    if (paidRef) return { userRef: paidRef, plan: "paid" };
  } catch {
    // Unreadable storage: fall through to anonymous rather than guess at a buyer.
  }
  return { plan: "anonymous" };
}

export type IdentifyDeps = {
  consented?: boolean;
  send?: (input: IdentityInput) => boolean;
  store?: IdentityStore | null;
};

/**
 * Send the user properties, but only with consent. A confirmed buyer's reference is also written
 * to storage so later page loads re-send `paid` instead of downgrading the browser to anonymous.
 * Returns whether the properties were sent.
 */
export function identifyUser(input: IdentityInput, deps: IdentifyDeps = {}): boolean {
  const store = deps.store === undefined ? browserStore() : deps.store;
  const consented = deps.consented ?? analyticsConsentGranted(store);
  if (!consented) return false;
  const send = deps.send ?? ((i: IdentityInput) => identify(i));
  const sent = send(input.userRef ? { userRef: input.userRef, plan: input.plan } : { plan: input.plan });
  if (sent && input.plan === "paid" && input.userRef && store) {
    try {
      store.setItem(PAID_REF_KEY, input.userRef);
    } catch {
      // Storage refused the write: the properties were still sent for this page view.
    }
  }
  return sent;
}
