import type { DeadlineUnit } from "../../types/domain";
import type {
  NormalizedProposal,
  ProposalCapabilityEvidence,
  ProposalDeliverable,
  ProposalLineItem,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function asLineItems(value: unknown): ProposalLineItem[] {
  if (!Array.isArray(value)) return [];
  const items: ProposalLineItem[] = [];
  for (const raw of value) {
    const rec = asRecord(raw);
    if (!rec) continue;
    const qty = asFiniteNumber(rec.quantity);
    const unitPrice = asFiniteNumber(rec.unitPrice);
    const amount = asFiniteNumber(rec.amount);
    if (
      typeof rec.label === "string" &&
      qty !== null &&
      unitPrice !== null &&
      amount !== null
    ) {
      items.push({ label: rec.label, quantity: qty, unitPrice, amount });
    }
  }
  return items;
}

function asDeliverables(value: unknown): ProposalDeliverable[] {
  if (!Array.isArray(value)) return [];
  const items: ProposalDeliverable[] = [];
  for (const raw of value) {
    const rec = asRecord(raw);
    if (!rec || typeof rec.name !== "string" || typeof rec.included !== "boolean") {
      continue;
    }
    items.push({
      name: rec.name,
      included: rec.included,
      notes: typeof rec.notes === "string" ? rec.notes : undefined,
    });
  }
  return items;
}

function asEvidence(value: unknown): ProposalCapabilityEvidence[] {
  if (!Array.isArray(value)) return [];
  const items: ProposalCapabilityEvidence[] = [];
  for (const raw of value) {
    const rec = asRecord(raw);
    if (!rec || typeof rec.capability !== "string" || typeof rec.source !== "string") {
      continue;
    }
    items.push({
      capability: rec.capability,
      source: rec.source,
      observed_at:
        typeof rec.observed_at === "string" ? rec.observed_at : undefined,
    });
  }
  return items;
}

export interface NormalizeOptions {
  providerNetworkUrl?: string;
  sourceMode?: NormalizedProposal["sourceMode"];
  untrustedNarrativeSummary?: string;
}

/**
 * Maps a raw provider quote JSON payload into AgentContract's NormalizedProposal shape.
 * Never fabricates missing prices, rights, deadlines, or capability evidence.
 */
export function normalizeProposal(
  rawResponse: unknown,
  options: NormalizeOptions = {},
): NormalizedProposal {
  const now = new Date().toISOString();
  const rec = asRecord(rawResponse);

  if (!rec) {
    return {
      id: `invalid-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      proposalId: "unparseable",
      providerId: "unknown",
      providerLabel: "Unknown Provider",
      providerNetworkUrl: options.providerNetworkUrl ?? "",
      fictionalDemo: false,
      binding: false,
      receivedAt: now,
      expiresAt: null,
      currency: "",
      totalPrice: null,
      lineItems: [],
      delivery: { value: null, unit: null, startRule: "" },
      deliverables: [],
      commercialRights: { included: null, details: "" },
      sourceFiles: { included: null, details: "" },
      revisionsIncluded: null,
      revisionsDetails: "",
      exclusions: [],
      assumptions: [],
      clarificationsNeeded: [],
      capabilityEvidence: [],
      rawStructuredResponse: rawResponse,
      normalizationStatus: "invalid",
      schemaErrors: ["Proposal payload must be a JSON object."],
      sourceMode: options.sourceMode ?? "manual_import",
      untrustedNarrativeSummary: options.untrustedNarrativeSummary,
    };
  }

  const deliveryRec = asRecord(rec.delivery);
  const rightsRec = asRecord(rec.commercial_rights);
  const sourceRec = asRecord(rec.source_files);
  const revisionsRec = asRecord(rec.revisions);

  const unitRaw = deliveryRec?.unit;
  const deliveryUnit: DeadlineUnit | null =
    unitRaw === "calendar_days" || unitRaw === "business_days" ? unitRaw : null;

  const proposalId = asString(rec.proposal_id).trim();
  const providerId = asString(rec.provider_id).trim();
  const providerLabel = asString(rec.provider_label).trim();
  const totalPrice = asFiniteNumber(rec.total_price);
  const currency = asString(rec.currency).trim();

  const missingCore =
    !proposalId || !providerId || !providerLabel || totalPrice === null || !currency;

  const rawNarrative =
    options.untrustedNarrativeSummary ??
    (typeof rec.llm_summary === "string" ? rec.llm_summary : undefined);

  return {
    id: `${providerId || "unknown"}-${proposalId || Date.now()}`,
    proposalId: proposalId || "missing",
    providerId: providerId || "unknown",
    providerLabel: providerLabel || "Unknown Provider",
    providerNetworkUrl:
      options.providerNetworkUrl ?? asString(rec.provider_network_url, ""),
    fictionalDemo: rec.fictional_demo === true,
    binding: rec.binding === true,
    receivedAt: now,
    expiresAt: typeof rec.valid_until === "string" ? rec.valid_until : null,
    currency,
    totalPrice,
    lineItems: asLineItems(rec.line_items),
    delivery: {
      value: asFiniteNumber(deliveryRec?.value),
      unit: deliveryUnit,
      startRule: asString(deliveryRec?.start_rule),
    },
    deliverables: asDeliverables(rec.deliverables),
    commercialRights: {
      included:
        typeof rightsRec?.included === "boolean" ? rightsRec.included : null,
      details: asString(rightsRec?.details),
    },
    sourceFiles: {
      included:
        typeof sourceRec?.included === "boolean" ? sourceRec.included : null,
      details: asString(sourceRec?.details),
    },
    revisionsIncluded: asFiniteNumber(revisionsRec?.included),
    revisionsDetails: asString(revisionsRec?.details),
    exclusions: asStringArray(rec.exclusions),
    assumptions: asStringArray(rec.assumptions),
    clarificationsNeeded: asStringArray(rec.clarifications_needed),
    capabilityEvidence: asEvidence(rec.capability_evidence),
    rawStructuredResponse: rawResponse,
    normalizationStatus: missingCore ? "incomplete" : "valid",
    schemaErrors: [],
    sourceMode: options.sourceMode ?? "manual_import",
    untrustedNarrativeSummary: rawNarrative,
  };
}
