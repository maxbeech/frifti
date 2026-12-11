import type { Post } from "./types";

/**
 * Topic clusters for the guides. Each cluster has one pillar guide that owns the head term,
 * and spokes that link back to it (and sideways to siblings) automatically from the post page,
 * the blog index and the state hubs. Add a slug here instead of hand-editing related links.
 */
export type Cluster = {
  id: string;
  title: string;
  blurb: string;
  pillar: string;
  members: string[];
};

export const CLUSTERS: Cluster[] = [
  {
    id: "find-and-claim",
    title: "Find and claim unclaimed money",
    blurb: "The search-to-payout path: where to look, what to send and how long it takes.",
    pillar: "how-to-find-unclaimed-money-complete-guide",
    members: [
      "how-to-claim-unclaimed-money",
      "what-documents-to-claim-unclaimed-property",
      "how-long-does-unclaimed-property-take",
      "how-to-find-unclaimed-money-in-multiple-states",
      "do-you-pay-taxes-on-unclaimed-money",
      "why-do-states-hold-unclaimed-property",
      "what-is-naupa-unclaimed-property",
      "unclaimed-money-by-state-data-study",
    ],
  },
  {
    id: "legit-and-free",
    title: "Is it legit, and is it free?",
    blurb: "Official portals, finder sites and scams: what to trust and what to skip.",
    pillar: "is-unclaimed-property-search-free",
    members: [
      "is-missingmoney-com-legit",
      "unclaimed-money-scams-red-flags",
      "government-unclaimed-money-full-list",
      "claimittexas-gov-explained",
      "find-mass-money-findmassmoney-gov-explained",
      "unclaimed-money-in-pennsylvania-free-search",
    ],
  },
  {
    id: "asset-types",
    title: "Specific kinds of lost money",
    blurb: "Insurance, retirement, bonds, cheques, settlements, refunds and estates.",
    pillar: "how-to-find-unclaimed-money-complete-guide",
    members: [
      "unclaimed-life-insurance-policy-finder",
      "how-to-find-old-401k",
      "how-to-find-a-lost-pension",
      "how-to-find-unclaimed-savings-bonds",
      "unclaimed-checks-uncashed-check-search",
      "unclaimed-settlement-money",
      "unclaimed-surplus-funds-case-study",
      "irs-unclaimed-money-federal-refund",
      "unclaimed-inheritance-from-deceased-relative",
    ],
  },
  {
    id: "tool-reviews",
    title: "Tool and service reviews",
    blurb: "Honest reviews of the paid and free services that turn up around lost money.",
    pillar: "is-missingmoney-com-legit",
    members: ["capitalize-401k-finder-review", "trust-and-will-estate-planning-review"],
  },
];

export function clustersFor(slug: string): Cluster[] {
  return CLUSTERS.filter((c) => c.pillar === slug || c.members.includes(slug));
}

/** Guides to show on a state hub: a state-specific guide first, then the generic claim path. */
export const STATE_GUIDES: Record<string, string[]> = {
  texas: ["claimittexas-gov-explained"],
  pennsylvania: ["unclaimed-money-in-pennsylvania-free-search"],
  massachusetts: ["find-mass-money-findmassmoney-gov-explained"],
};

export const GENERIC_STATE_GUIDES = [
  "how-to-claim-unclaimed-money",
  "what-documents-to-claim-unclaimed-property",
  "how-long-does-unclaimed-property-take",
  "unclaimed-money-scams-red-flags",
  "how-to-find-unclaimed-money-in-multiple-states",
];

export function guidesForState(stateSlug: string, posts: Post[]): Post[] {
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const slugs = [...(STATE_GUIDES[stateSlug] ?? []), ...GENERIC_STATE_GUIDES];
  return slugs.map((s) => bySlug.get(s)).filter((p): p is Post => Boolean(p));
}
