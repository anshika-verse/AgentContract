import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import proposalSchema from "../../schemas/proposal.schema.json";
import type {
  ComparisonRfpTarget,
  NormalizedProposal,
  ProposalVerificationReport,
  VerificationCheck,
} from "../proposals/types";

const SUPPORTED_ISO_CURRENCIES = new Set([
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
]);

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validateProposalSchema = ajv.compile(proposalSchema);

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function normalizeToken(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function requiresTerm(terms: string[], pattern: RegExp): boolean {
  return terms.some((t) => pattern.test(t));
}

export interface VerifyOptions {
  /** Capabilities actually declared by the provider's manifest/network (e.g., ["website_create_quote"]). */
  declaredCapabilities?: string[];
  /** Reference clock ISO timestamp for deterministic tests. */
  nowIso?: string;
}

/**
 * Deterministic TypeScript + Ajv JSON Schema verifier.
 * LLM output can NEVER override a failed or missing check computed here.
 */
export function verifyProposal(
  proposal: NormalizedProposal,
  rfp: ComparisonRfpTarget,
  options: VerifyOptions = {},
): ProposalVerificationReport {
  const checkedAt = options.nowIso ?? new Date().toISOString();
  const checks: VerificationCheck[] = [];
  const declaredCaps = new Set(
    options.declaredCapabilities ?? [
      "website_get_service_catalog",
      "website_get_quote_policy",
      "website_create_quote",
    ],
  );

  // 1. JSON Schema conformance check (application-level proposal.schema.json)
  const schemaValid = Boolean(validateProposalSchema(proposal.rawStructuredResponse));
  const schemaMessages = (validateProposalSchema.errors ?? []).map((err) => {
    const path = err.instancePath || "/";
    return `${path} ${err.message ?? "invalid"}`.trim();
  });
  if (!schemaValid) {
    proposal.normalizationStatus = "invalid";
    proposal.schemaErrors = schemaMessages;
  }
  checks.push({
    code: "PROPOSAL_SCHEMA",
    label: "Proposal JSON Schema",
    status: schemaValid ? "pass" : "fail",
    expected: "Conforms to proposal.schema.json",
    actual: schemaValid ? "Schema-valid" : schemaMessages.slice(0, 4).join("; "),
    evidenceReference: "src/schemas/proposal.schema.json",
    message: schemaValid
      ? "Proposal satisfies all required structured fields and types."
      : `Proposal failed schema validation: ${schemaMessages.join("; ")}`,
    checkedAt,
  });

  // 2. Currency validity & buyer match
  const currencyKnown = SUPPORTED_ISO_CURRENCIES.has(proposal.currency);
  const currencyMatches = currencyKnown && proposal.currency === rfp.currency;
  checks.push({
    code: "CURRENCY_MATCH",
    label: "Currency check",
    status: currencyMatches ? "pass" : "fail",
    expected: rfp.currency,
    actual: proposal.currency || "missing",
    message: !currencyKnown
      ? `Unknown or unsupported currency "${proposal.currency || "missing"}".`
      : currencyMatches
        ? `Quote currency matches buyer requirement (${rfp.currency}).`
        : `Currency mismatch: quoted ${proposal.currency}, buyer requested ${rfp.currency}.`,
    checkedAt,
  });

  // 3. Line-item deterministic arithmetic check
  if (proposal.lineItems.length === 0 || proposal.totalPrice === null) {
    checks.push({
      code: "LINE_ITEM_MATH",
      label: "Line-item arithmetic",
      status: "fail",
      expected: "Non-empty line_items summing to total_price",
      actual: "Missing line items or total_price",
      message: "Cannot verify arithmetic because line_items or total_price is missing.",
      checkedAt,
    });
  } else {
    let mathError: string | null = null;
    let sumCents = 0;
    for (const item of proposal.lineItems) {
      const expectedItemCents = toCents(item.quantity * item.unitPrice);
      const actualItemCents = toCents(item.amount);
      if (expectedItemCents !== actualItemCents) {
        mathError = `Line item "${item.label}" amount (${item.amount}) does not equal ${item.quantity} x ${item.unitPrice}.`;
        break;
      }
      sumCents += actualItemCents;
    }
    const totalCents = toCents(proposal.totalPrice);
    if (!mathError && sumCents !== totalCents) {
      mathError = `Line-item sum (${(sumCents / 100).toFixed(2)}) does not equal quoted total_price (${proposal.totalPrice.toFixed(2)}).`;
    }
    checks.push({
      code: "LINE_ITEM_MATH",
      label: "Line-item arithmetic",
      status: mathError ? "fail" : "pass",
      expected: `Sum = ${proposal.totalPrice.toFixed(2)}`,
      actual: `Sum = ${(sumCents / 100).toFixed(2)}`,
      message: mathError ?? "Line-item quantities, unit prices, and total match exactly.",
      checkedAt,
    });
  }

  // 4. Hard budget constraint
  if (rfp.budgetAmount === null) {
    checks.push({
      code: "BUDGET_MAX",
      label: "Maximum budget",
      status: "not_checked",
      message: "Buyer did not set a maximum budget constraint.",
      checkedAt,
    });
  } else if (proposal.totalPrice === null || proposal.totalPrice < 0) {
    checks.push({
      code: "BUDGET_MAX",
      label: "Maximum budget",
      status: "fail",
      expected: `<= ${rfp.budgetAmount} ${rfp.currency}`,
      actual: String(proposal.totalPrice ?? "missing"),
      message: "Quoted price is missing or negative.",
      checkedAt,
    });
  } else {
    const withinBudget =
      currencyMatches && toCents(proposal.totalPrice) <= toCents(rfp.budgetAmount);
    checks.push({
      code: "BUDGET_MAX",
      label: "Maximum budget",
      status: withinBudget ? "pass" : "fail",
      expected: `<= ${rfp.budgetAmount} ${rfp.currency}`,
      actual: `${proposal.totalPrice} ${proposal.currency || "unknown"}`,
      message: !currencyMatches
        ? "Cannot confirm budget compliance due to currency mismatch."
        : withinBudget
          ? `Total ${proposal.totalPrice} ${proposal.currency} is within budget limit ${rfp.budgetAmount} ${rfp.currency}.`
          : `Over budget: quoted ${proposal.totalPrice} ${proposal.currency} exceeds max ${rfp.budgetAmount} ${rfp.currency}.`,
      checkedAt,
    });
  }

  // 5. Hard deadline constraint
  if (rfp.deadlineDays === null) {
    checks.push({
      code: "DEADLINE_MAX",
      label: "Delivery deadline",
      status: "not_checked",
      message: "Buyer did not set a delivery deadline.",
      checkedAt,
    });
  } else if (proposal.delivery.value === null || !proposal.delivery.unit) {
    checks.push({
      code: "DEADLINE_MAX",
      label: "Delivery deadline",
      status: "fail",
      expected: `<= ${rfp.deadlineDays} ${rfp.deadlineUnit}`,
      actual: "missing",
      message: "Quote is missing a valid delivery estimate.",
      checkedAt,
    });
  } else if (proposal.delivery.unit !== rfp.deadlineUnit) {
    checks.push({
      code: "DEADLINE_MAX",
      label: "Delivery deadline",
      status: "warning",
      expected: `<= ${rfp.deadlineDays} ${rfp.deadlineUnit}`,
      actual: `${proposal.delivery.value} ${proposal.delivery.unit}`,
      message: `Unit mismatch (${proposal.delivery.unit} vs buyer ${rfp.deadlineUnit}); confirm calendar equivalence.`,
      checkedAt,
    });
  } else {
    const onTime = proposal.delivery.value <= rfp.deadlineDays;
    checks.push({
      code: "DEADLINE_MAX",
      label: "Delivery deadline",
      status: onTime ? "pass" : "fail",
      expected: `<= ${rfp.deadlineDays} ${rfp.deadlineUnit}`,
      actual: `${proposal.delivery.value} ${proposal.delivery.unit}`,
      message: onTime
        ? `Delivery estimate (${proposal.delivery.value} ${proposal.delivery.unit}) meets deadline.`
        : `Deadline mismatch: quoted ${proposal.delivery.value} ${proposal.delivery.unit} exceeds limit ${rfp.deadlineDays} ${rfp.deadlineUnit}.`,
      checkedAt,
    });
  }

  // 6. Commercial usage rights hard constraint
  const needsCommercialRights = requiresTerm(
    rfp.mandatoryTerms,
    /commercial/i,
  );
  if (needsCommercialRights) {
    const included = proposal.commercialRights.included === true;
    checks.push({
      code: "COMMERCIAL_RIGHTS",
      label: "Commercial usage rights",
      status: included ? "pass" : "fail",
      expected: "Included (mandatory)",
      actual:
        proposal.commercialRights.included === null
          ? "missing"
          : included
            ? "Included"
            : "Excluded",
      message: included
        ? "Commercial usage rights are explicitly included."
        : "Missing commercial usage rights required by buyer's mandatory terms.",
      checkedAt,
    });
  } else {
    checks.push({
      code: "COMMERCIAL_RIGHTS",
      label: "Commercial usage rights",
      status: "not_checked",
      actual:
        proposal.commercialRights.included === null
          ? "not stated"
          : proposal.commercialRights.included
            ? "Included"
            : "Excluded",
      message: "Commercial usage rights not listed as a mandatory buyer term.",
      checkedAt,
    });
  }

  // 7. Source files hard constraint
  const needsSourceFiles =
    requiresTerm(rfp.mandatoryTerms, /source\s+file/i) ||
    requiresTerm(rfp.requiredDeliverables, /source\s+file/i);
  if (needsSourceFiles) {
    const included = proposal.sourceFiles.included === true;
    checks.push({
      code: "SOURCE_FILES",
      label: "Editable source files",
      status: included ? "pass" : "fail",
      expected: "Included (mandatory)",
      actual:
        proposal.sourceFiles.included === null
          ? "missing"
          : included
            ? "Included"
            : "Excluded",
      message: included
        ? "Editable source files are explicitly included."
        : "Editable source files are excluded or missing.",
      checkedAt,
    });
  }

  // 8. Required deliverables coverage
  if (rfp.requiredDeliverables.length > 0) {
    const includedNames = proposal.deliverables
      .filter((d) => d.included)
      .map((d) => normalizeToken(d.name));
    const missing: string[] = [];
    for (const req of rfp.requiredDeliverables) {
      const reqNorm = normalizeToken(req);
      const found = includedNames.some(
        (name) => name === reqNorm || name.includes(reqNorm) || reqNorm.includes(name),
      );
      if (!found) missing.push(req);
    }
    checks.push({
      code: "DELIVERABLES",
      label: "Required deliverables",
      status: missing.length === 0 ? "pass" : "fail",
      expected: `${rfp.requiredDeliverables.length} required`,
      actual: `${rfp.requiredDeliverables.length - missing.length}/${rfp.requiredDeliverables.length} included`,
      message:
        missing.length === 0
          ? "All required deliverables are marked included."
          : `Missing required deliverable(s): ${missing.join(", ")}.`,
      checkedAt,
    });
  }

  // 9. Quote expiry check
  if (!proposal.expiresAt) {
    checks.push({
      code: "QUOTE_EXPIRY",
      label: "Quote expiry",
      status: "warning",
      actual: "missing",
      message: "Quote does not declare a valid_until timestamp.",
      checkedAt,
    });
  } else {
    const expiryMs = Date.parse(proposal.expiresAt);
    const nowMs = Date.parse(checkedAt);
    if (Number.isNaN(expiryMs)) {
      checks.push({
        code: "QUOTE_EXPIRY",
        label: "Quote expiry",
        status: "fail",
        actual: proposal.expiresAt,
        message: "Quote valid_until is not a valid ISO timestamp.",
        checkedAt,
      });
    } else if (expiryMs <= nowMs) {
      checks.push({
        code: "QUOTE_EXPIRY",
        label: "Quote expiry",
        status: "fail",
        expected: `After ${checkedAt}`,
        actual: proposal.expiresAt,
        message: "Quote has already expired.",
        checkedAt,
      });
    } else {
      checks.push({
        code: "QUOTE_EXPIRY",
        label: "Quote expiry",
        status: "pass",
        actual: proposal.expiresAt,
        message: "Quote validity window is active.",
        checkedAt,
      });
    }
  }

  // 10. Declared capability evidence completeness (never treat missing evidence as pass!)
  if (proposal.capabilityEvidence.length === 0) {
    checks.push({
      code: "CAPABILITY_EVIDENCE",
      label: "Capability evidence",
      status: "not_checked",
      actual: "0 evidence references",
      message:
        "Missing capability evidence references. A proposal without evidence is never marked verified.",
      checkedAt,
    });
  } else {
    const undeclared = proposal.capabilityEvidence.filter(
      (ev) => !declaredCaps.has(ev.capability),
    );
    checks.push({
      code: "CAPABILITY_EVIDENCE",
      label: "Capability evidence",
      status: undeclared.length === 0 ? "pass" : "fail",
      expected: Array.from(declaredCaps).join(", "),
      actual: proposal.capabilityEvidence.map((e) => e.capability).join(", "),
      evidenceReference: proposal.capabilityEvidence[0]?.source,
      message:
        undeclared.length === 0
          ? "Proposal evidence references declared provider capabilities."
          : `Capability not declared in provider manifest/network: ${undeclared.map((u) => u.capability).join(", ")}.`,
      checkedAt,
    });
  }

  // 11. Clarifications required
  if (proposal.clarificationsNeeded.length > 0) {
    checks.push({
      code: "CLARIFICATIONS",
      label: "Provider clarifications",
      status: "warning",
      actual: `${proposal.clarificationsNeeded.length} open item(s)`,
      message: `Needs clarification: ${proposal.clarificationsNeeded.join(" | ")}`,
      checkedAt,
    });
  }

  const passedCount = checks.filter((c) => c.status === "pass").length;
  const failedCount = checks.filter((c) => c.status === "fail").length;
  const warningCount = checks.filter((c) => c.status === "warning").length;
  const notCheckedCount = checks.filter((c) => c.status === "not_checked").length;

  const capCheck = checks.find((c) => c.code === "CAPABILITY_EVIDENCE");
  const evidenceCompleteness: ProposalVerificationReport["evidenceCompleteness"] =
    capCheck?.status === "pass"
      ? "complete"
      : proposal.capabilityEvidence.length > 0
        ? "partial"
        : "missing";

  // Authoritative status computed strictly by deterministic rules.
  let overallStatus: ProposalVerificationReport["overallStatus"];
  if (failedCount > 0) {
    overallStatus = "fails_constraint";
  } else if (warningCount > 0) {
    overallStatus = "needs_clarification";
  } else if (capCheck?.status === "not_checked") {
    overallStatus = "not_verified";
  } else {
    overallStatus = "meets_constraints";
  }

  // Detect whether an untrusted positive LLM narrative attempted to gloss over a failure.
  const narrativePositive = Boolean(
    proposal.untrustedNarrativeSummary &&
      /\b(meets all|recommended|approved|best deal|great fit|passed all|fully compliant)\b/i.test(
        proposal.untrustedNarrativeSummary,
      ),
  );
  const llmOverridePrevented =
    narrativePositive && overallStatus !== "meets_constraints";

  return {
    proposalId: proposal.proposalId,
    overallStatus,
    checks,
    passedCount,
    failedCount,
    warningCount,
    notCheckedCount,
    evidenceCompleteness,
    llmOverridePrevented,
    checkedAt,
  };
}
