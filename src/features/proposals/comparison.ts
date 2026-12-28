import type { ProposalOverallStatus, VerifiedProposalEntry } from "./types";

const STATUS_RANK: Record<ProposalOverallStatus, number> = {
  meets_constraints: 0,
  needs_clarification: 1,
  not_verified: 2,
  fails_constraint: 3,
};

export type SortPreference = "price_asc" | "delivery_asc";

/**
 * Transparent, explainable proposal sorting (documentation §2.4E).
 * Hard constraints strictly govern group order — never a hidden LLM score.
 */
export function sortVerifiedProposals(
  entries: VerifiedProposalEntry[],
  sortPreference: SortPreference = "price_asc",
): VerifiedProposalEntry[] {
  return [...entries].sort((a, b) => {
    const rankDiff =
      STATUS_RANK[a.report.overallStatus] - STATUS_RANK[b.report.overallStatus];
    if (rankDiff !== 0) return rankDiff;

    if (sortPreference === "delivery_asc") {
      const da = a.proposal.delivery.value ?? Number.MAX_SAFE_INTEGER;
      const db = b.proposal.delivery.value ?? Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
    }

    const pa = a.proposal.totalPrice ?? Number.MAX_SAFE_INTEGER;
    const pb = b.proposal.totalPrice ?? Number.MAX_SAFE_INTEGER;
    if (pa !== pb) return pa - pb;

    return a.proposal.providerLabel.localeCompare(b.proposal.providerLabel);
  });
}

export function statusDisplayLabel(status: ProposalOverallStatus): string {
  switch (status) {
    case "meets_constraints":
      return "Meets hard constraints";
    case "fails_constraint":
      return "Does not meet requirements";
    case "needs_clarification":
      return "Needs clarification";
    case "not_verified":
      return "Not verified";
  }
}
