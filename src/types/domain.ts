export type NavTab =
  | "overview"
  | "rfp"
  | "providers"
  | "proposals"
  | "agreement"
  | "inspector"
  | "activity"
  | "settings";

export type ServiceCategory =
  | "brand_identity"
  | "web_development"
  | "design"
  | "content"
  | "photography"
  | "consulting"
  | "other";

export type CurrencyCode = "USD" | "EUR" | "GBP" | "INR" | "CAD" | "AUD";

export type DeadlineUnit = "calendar_days" | "business_days";

export interface RfpDraft {
  title: string;
  requestText: string;
  category: ServiceCategory;
  budgetAmount: number | null;
  currency: CurrencyCode;
  deadlineDays: number | null;
  deadlineUnit: DeadlineUnit;
  requiredDeliverables: string[];
  mandatoryTerms: string[];
  preferences: string[];
  updatedAt: string;
}

export interface RfpSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  requestText: string;
  category: ServiceCategory;
  budgetMaximum: number;
  currency: CurrencyCode;
  deadlineDays: number | null;
  deadlineUnit: DeadlineUnit;
  requiredDeliverables: string[];
  mandatoryTerms: string[];
  preferences: string[];
  status: "draft" | "ready" | "contacting" | "comparing" | "completed" | "failed";
  selectedProviderNetworkUrls: string[];
}

export interface ProviderReference {
  id: string;
  networkUrl: string;
  pageUrl: string;
  origin: string;
  networkName: string;
  frontAgent: string;
  displayName: string;
  personaSummary: string;
  sharedCapabilities: string[];
  categoryTags: ServiceCategory[];
  fictionalDemo: true;
  originStatus: "local_cross_origin_phase_3";
  consentStatus: "not_requested" | "allowed_once" | "denied";
  availabilityStatus: "not_contacted";
  manifestFetchedAt: string | null;
  schemaStatus: "not_checked";
}

export interface ProposalRecord {
  id: string;
  rfpSessionId: string;
  providerNetworkUrl: string;
  receivedAt: string;
  sourceMode?: "live_provider_response" | "manual_import" | "offline_test_fixture";
  untrustedNarrativeSummary?: string;
  rawStructuredResponse: unknown;
}

export interface VerificationCheckRecord {
  id: string;
  proposalId: string;
  checkCode: string;
  status: "pass" | "fail" | "warning" | "not_checked";
  message: string;
  checkedAt: string;
}

export interface AgentEventRecord {
  id: string;
  sessionId: string;
  timestamp: string;
  eventType:
    | "runtime.boot"
    | "runtime.ready"
    | "runtime.needs_key"
    | "runtime.error"
    | "action.read"
    | "action.write"
    | "action.refused"
    | "consent.requested"
    | "consent.decision"
    | "storage.saved"
    | "storage.cleared";
  sourceAgent: string;
  destinationOrigin: string;
  networkName: string;
  actionName: string;
  status: "ok" | "needs_input" | "warning" | "error";
  safeSummary: string;
}

export interface AgreementSnapshotRecord {
  id: string;
  proposalId: string;
  createdAt: string;
  approvalMeaning: "local_buyer_acceptance_record_only";
  proposalDigest?: string;
  buyerApprovalAt?: string;
  exportFormat?: "json" | "print_pdf";
  legalNotice?: string;
  termsSnapshot?: unknown;
  verificationReport?: unknown;
}

export interface UiPreferences {
  activeTab: NavTab;
  showFictionalNotice: boolean;
}

export type RuntimeBootState =
  | "idle"
  | "booting"
  | "needs_key"
  | "ready"
  | "error";

export interface WorkspaceStateSnapshot {
  ok: true;
  phase: "phase_3_provider_sites";
  networkName: "agentcontract";
  frontAgent: "buyer_coordinator";
  runtimeState: RuntimeBootState;
  draft: RfpDraft;
  savedSessionCount: number;
  savedSessionsSummary: Array<{
    id: string;
    title: string;
    budgetMaximum: number;
    currency: CurrencyCode;
    status: RfpSession["status"];
    updatedAt: string;
  }>;
  proposalCount: number;
  fictionalDemoProviders: Array<{
    displayName: string;
    networkName: string;
    networkUrl: string;
    pageUrl: string;
    sharedCapabilities: string[];
    personaSummary: string;
    fictionalDemo: true;
    status: "not_contacted";
    note: string;
  }>;
  externalNetworkNote: string;
}

export type ActionResult<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; reason: string; field?: string };

export interface PageController {
  getState: () => WorkspaceStateSnapshot;
  updateRfpDraft: (args: Partial<RfpDraft>) => ActionResult<{ draft: RfpDraft }>;
  saveRfpDraft: () => Promise<ActionResult<{ id: string; savedAt: string; totalSavedSessions: number }>>;
  recordProposal: (args: {
    proposal: unknown;
    providerNetworkUrl?: string;
    untrustedNarrativeSummary?: string;
  }) => Promise<ActionResult<{ proposalId: string; overallStatus: string; failedChecks: string[]; passedCount: number; failedCount: number; warningCount: number }>>;
  getComparisonSummary: () => ActionResult<{ count: number; proposals: Array<{ proposalId: string; providerLabel: string; totalPrice: number | null; currency: string; deliveryDays: number | null; deliveryUnit: string | null; commercialRightsIncluded: boolean | null; sourceFilesIncluded: boolean | null; overallStatus: string; failedChecks: string[]; warningChecks: string[]; llmOverridePrevented: boolean; sourceMode: string }> }>;
}

declare global {
  var __agentContractPage: PageController | undefined;
}
