import type { CurrencyCode, DeadlineUnit } from "../../types/domain";

export type ProposalOverallStatus =
  | "meets_constraints"
  | "fails_constraint"
  | "needs_clarification"
  | "not_verified";

export type VerificationCheckStatus = "pass" | "fail" | "warning" | "not_checked";

export interface ProposalLineItem {
  label: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface ProposalDeliverable {
  name: string;
  included: boolean;
  notes?: string;
}

export interface ProposalCapabilityEvidence {
  capability: string;
  source: string;
  observed_at?: string;
}

export interface NormalizedProposal {
  id: string;
  proposalId: string;
  providerId: string;
  providerLabel: string;
  providerNetworkUrl: string;
  fictionalDemo: boolean;
  binding: boolean;
  receivedAt: string;
  expiresAt: string | null;
  currency: string;
  totalPrice: number | null;
  lineItems: ProposalLineItem[];
  delivery: {
    value: number | null;
    unit: DeadlineUnit | null;
    startRule: string;
  };
  deliverables: ProposalDeliverable[];
  commercialRights: {
    included: boolean | null;
    details: string;
  };
  sourceFiles: {
    included: boolean | null;
    details: string;
  };
  revisionsIncluded: number | null;
  revisionsDetails: string;
  exclusions: string[];
  assumptions: string[];
  clarificationsNeeded: string[];
  capabilityEvidence: ProposalCapabilityEvidence[];
  rawStructuredResponse: unknown;
  normalizationStatus: "valid" | "incomplete" | "invalid";
  schemaErrors: string[];
  sourceMode: "live_provider_response" | "manual_import" | "offline_test_fixture";
  /** Untrusted LLM narrative text (if any); NEVER used to override deterministic checks. */
  untrustedNarrativeSummary?: string;
}

export interface VerificationCheck {
  code: string;
  label: string;
  status: VerificationCheckStatus;
  expected?: string;
  actual?: string;
  evidenceReference?: string;
  message: string;
  checkedAt: string;
}

export interface ProposalVerificationReport {
  proposalId: string;
  overallStatus: ProposalOverallStatus;
  checks: VerificationCheck[];
  passedCount: number;
  failedCount: number;
  warningCount: number;
  notCheckedCount: number;
  evidenceCompleteness: "complete" | "partial" | "missing";
  /** True when the deterministic verifier rejected/flagged the quote despite any positive LLM text. */
  llmOverridePrevented: boolean;
  checkedAt: string;
}

export interface VerifiedProposalEntry {
  proposal: NormalizedProposal;
  report: ProposalVerificationReport;
}

export interface ComparisonRfpTarget {
  budgetAmount: number | null;
  currency: CurrencyCode;
  deadlineDays: number | null;
  deadlineUnit: DeadlineUnit;
  requiredDeliverables: string[];
  mandatoryTerms: string[];
}
