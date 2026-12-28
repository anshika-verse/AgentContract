import type {
  ProposalVerificationReport,
  VerifiedProposalEntry,
} from "../proposals/types";
import type { AgreementSnapshotRecord, RfpDraft } from "../../types/domain";

/**
 * Deterministic canonical JSON serialization (sorted object keys) so identical
 * terms always produce the exact same SHA-256 digest.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(",")}]`;
  }
  const rec = value as Record<string, unknown>;
  const keys = Object.keys(rec).sort();
  return `{${keys
    .filter((k) => rec[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalizeJson(rec[k])}`)
    .join(",")}}`;
}

export async function computeSha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digestBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digestBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface AgreementTermsSnapshot {
  proposalVersionId: string;
  providerId: string;
  providerLabel: string;
  providerNetworkUrl: string;
  fictionalDemo: boolean;
  bindingQuote: boolean;
  buyerRfpTitle: string;
  buyerBudgetLimit: number | null;
  buyerCurrency: string;
  totalPrice: number | null;
  currency: string;
  lineItems: Array<{ label: string; quantity: number; unitPrice: number; amount: number }>;
  delivery: { value: number | null; unit: string | null; startRule: string };
  deliverables: Array<{ name: string; included: boolean; notes?: string }>;
  commercialRights: { included: boolean | null; details: string };
  sourceFiles: { included: boolean | null; details: string };
  revisionsIncluded: number | null;
  revisionsDetails: string;
  exclusions: string[];
  assumptions: string[];
  clarificationsNeeded: string[];
  expiresAt: string | null;
  cancellationTerms: "not_provided_by_provider";
}

export function extractTermsSnapshot(
  entry: VerifiedProposalEntry,
  rfp: Pick<RfpDraft, "title" | "budgetAmount" | "currency">,
): AgreementTermsSnapshot {
  const { proposal } = entry;
  return {
    proposalVersionId: proposal.proposalId,
    providerId: proposal.providerId,
    providerLabel: proposal.providerLabel,
    providerNetworkUrl: proposal.providerNetworkUrl,
    fictionalDemo: proposal.fictionalDemo,
    bindingQuote: proposal.binding,
    buyerRfpTitle: rfp.title.trim() || "Untitled RFP",
    buyerBudgetLimit: rfp.budgetAmount,
    buyerCurrency: rfp.currency,
    totalPrice: proposal.totalPrice,
    currency: proposal.currency,
    lineItems: proposal.lineItems.map((i) => ({ ...i })),
    delivery: { ...proposal.delivery },
    deliverables: proposal.deliverables.map((d) => ({ ...d })),
    commercialRights: { ...proposal.commercialRights },
    sourceFiles: { ...proposal.sourceFiles },
    revisionsIncluded: proposal.revisionsIncluded,
    revisionsDetails: proposal.revisionsDetails,
    exclusions: [...proposal.exclusions],
    assumptions: [...proposal.assumptions],
    clarificationsNeeded: [...proposal.clarificationsNeeded],
    expiresAt: proposal.expiresAt,
    cancellationTerms: "not_provided_by_provider",
  };
}

export interface FullAgreementSnapshot extends AgreementSnapshotRecord {
  termsSnapshot: AgreementTermsSnapshot;
  proposalDigest: string;
  verificationReport: ProposalVerificationReport;
  buyerApprovalAt: string;
  exportFormat: "json" | "print_pdf";
  legalNotice: string;
}

/**
 * Builds an immutable local buyer acceptance snapshot bound to the exact displayed
 * proposal terms via SHA-256 digest.
 *
 * IMPORTANT: A SHA-256 digest detects local tampering/term drift — it is NOT a
 * cryptographic digital signature and does NOT verify legal identity.
 */
export async function buildAgreementSnapshot(
  entry: VerifiedProposalEntry,
  rfp: Pick<RfpDraft, "title" | "budgetAmount" | "currency">,
  options: { id?: string; nowIso?: string; exportFormat?: "json" | "print_pdf" } = {},
): Promise<FullAgreementSnapshot> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const termsSnapshot = extractTermsSnapshot(entry, rfp);
  const proposalDigest = await computeSha256Hex(
    canonicalizeJson({
      rawProposal: entry.proposal.rawStructuredResponse,
      termsSnapshot,
    }),
  );

  return {
    id: options.id ?? `agr-${entry.proposal.providerId}-${Date.now()}`,
    proposalId: entry.proposal.id,
    createdAt: nowIso,
    buyerApprovalAt: nowIso,
    termsSnapshot,
    proposalDigest,
    verificationReport: entry.report,
    approvalMeaning: "local_buyer_acceptance_record_only",
    exportFormat: options.exportFormat ?? "json",
    legalNotice:
      "Local buyer acceptance record only. This snapshot is NOT a legally binding electronic signature, does NOT move money, and does NOT notify the provider. Its SHA-256 digest checks local term integrity only.",
  };
}

export interface SnapshotIntegrityResult {
  valid: boolean;
  reason: "matches_approved_terms" | "proposal_terms_changed" | "proposal_removed";
  recomputedDigest?: string;
}

/**
 * Verifies whether a previously approved snapshot still matches the current proposal terms.
 * Changing ANY term, price, deliverable, right, or exclusion invalidates the approval.
 */
export async function verifySnapshotIntegrity(
  snapshot: FullAgreementSnapshot,
  currentEntry: VerifiedProposalEntry | undefined,
  rfp: Pick<RfpDraft, "title" | "budgetAmount" | "currency">,
): Promise<SnapshotIntegrityResult> {
  if (!currentEntry) {
    return { valid: false, reason: "proposal_removed" };
  }
  const recomputedTerms = extractTermsSnapshot(currentEntry, rfp);
  const recomputedDigest = await computeSha256Hex(
    canonicalizeJson({
      rawProposal: currentEntry.proposal.rawStructuredResponse,
      termsSnapshot: recomputedTerms,
    }),
  );
  if (recomputedDigest !== snapshot.proposalDigest) {
    return {
      valid: false,
      reason: "proposal_terms_changed",
      recomputedDigest,
    };
  }
  return {
    valid: true,
    reason: "matches_approved_terms",
    recomputedDigest,
  };
}

export function downloadSnapshotJson(snapshot: FullAgreementSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `agentcontract-snapshot-${snapshot.termsSnapshot.providerId}-${snapshot.id}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
