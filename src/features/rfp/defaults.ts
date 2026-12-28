import type {
  ActionResult,
  CurrencyCode,
  DeadlineUnit,
  RfpDraft,
  ServiceCategory,
} from "../../types/domain";

export const SERVICE_CATEGORIES: Array<{ value: ServiceCategory; label: string }> = [
  { value: "brand_identity", label: "Brand Identity" },
  { value: "web_development", label: "Web Development" },
  { value: "design", label: "Product / Graphic Design" },
  { value: "content", label: "Content & Copywriting" },
  { value: "photography", label: "Photography" },
  { value: "consulting", label: "Consulting" },
  { value: "other", label: "Other" },
];

export const CURRENCIES: CurrencyCode[] = ["USD", "EUR", "GBP", "INR", "CAD", "AUD"];

export function createEmptyRfpDraft(): RfpDraft {
  return {
    title: "",
    requestText: "",
    category: "brand_identity",
    budgetAmount: null,
    currency: "USD",
    deadlineDays: null,
    deadlineUnit: "calendar_days",
    requiredDeliverables: [],
    mandatoryTerms: [],
    preferences: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Sample scenario straight from documentation(AgentContract).md §1.9.
 * Clicking "Load example scenario" only populates local draft fields — it triggers no network calls.
 */
export function createExampleScenarioDraft(): RfpDraft {
  return {
    title: "Logo and compact brand kit",
    requestText:
      "I need a logo and a compact brand kit. Budget maximum $400. Delivery within five calendar days. Commercial usage rights must be included. Include source files.",
    category: "brand_identity",
    budgetAmount: 400,
    currency: "USD",
    deadlineDays: 5,
    deadlineUnit: "calendar_days",
    requiredDeliverables: [
      "Primary logo",
      "Color palette",
      "Typography pairing",
      "Mini brand guide",
      "Editable source files",
    ],
    mandatoryTerms: [
      "Commercial usage rights included",
      "Editable source files included",
      "Delivery within 5 calendar days",
    ],
    preferences: ["Itemized quote", "Clear revision count"],
    updatedAt: new Date().toISOString(),
  };
}

const CATEGORY_SET = new Set<ServiceCategory>(SERVICE_CATEGORIES.map((c) => c.value));
const CURRENCY_SET = new Set<CurrencyCode>(CURRENCIES);
const DEADLINE_UNITS = new Set<DeadlineUnit>(["calendar_days", "business_days"]);

function cleanStringList(input: unknown, field: string): ActionResult<{ list: string[] }> {
  if (!Array.isArray(input)) {
    return { ok: false, field, reason: `${field} must be an array of strings.` };
  }
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") {
      return { ok: false, field, reason: `Every entry in ${field} must be text.` };
    }
    const trimmed = item.trim();
    if (trimmed.length > 0) {
      out.push(trimmed.slice(0, 160));
    }
  }
  if (out.length > 20) {
    return { ok: false, field, reason: `${field} supports at most 20 items.` };
  }
  return { ok: true, list: out };
}

/**
 * Deterministic validation & merge for both UI edits and website_update_rfp_draft calls.
 * Never mutates the existing draft on invalid input.
 */
export function applyRfpDraftPatch(
  current: RfpDraft,
  patch: Partial<RfpDraft>,
): ActionResult<{ draft: RfpDraft }> {
  const next: RfpDraft = { ...current };

  if (patch.title !== undefined) {
    if (typeof patch.title !== "string" || patch.title.trim().length === 0) {
      return { ok: false, field: "title", reason: "Title must be a non-empty string." };
    }
    next.title = patch.title.trim().slice(0, 120);
  }

  if (patch.requestText !== undefined) {
    if (typeof patch.requestText !== "string" || patch.requestText.trim().length === 0) {
      return {
        ok: false,
        field: "requestText",
        reason: "requestText must be a non-empty description.",
      };
    }
    next.requestText = patch.requestText.trim().slice(0, 2000);
  }

  if (patch.category !== undefined) {
    if (!CATEGORY_SET.has(patch.category)) {
      return {
        ok: false,
        field: "category",
        reason: `Unsupported category "${String(patch.category)}".`,
      };
    }
    next.category = patch.category;
  }

  if (patch.budgetAmount !== undefined) {
    if (patch.budgetAmount === null) {
      next.budgetAmount = null;
    } else if (
      typeof patch.budgetAmount !== "number" ||
      !Number.isFinite(patch.budgetAmount) ||
      patch.budgetAmount <= 0 ||
      patch.budgetAmount > 1_000_000
    ) {
      return {
        ok: false,
        field: "budgetAmount",
        reason: "budgetAmount must be a positive number up to 1,000,000.",
      };
    } else {
      next.budgetAmount = Math.round(patch.budgetAmount * 100) / 100;
    }
  }

  if (patch.currency !== undefined) {
    if (!CURRENCY_SET.has(patch.currency)) {
      return {
        ok: false,
        field: "currency",
        reason: `Unsupported currency "${String(patch.currency)}".`,
      };
    }
    next.currency = patch.currency;
  }

  if (patch.deadlineDays !== undefined) {
    if (patch.deadlineDays === null) {
      next.deadlineDays = null;
    } else if (
      typeof patch.deadlineDays !== "number" ||
      !Number.isInteger(patch.deadlineDays) ||
      patch.deadlineDays < 1 ||
      patch.deadlineDays > 365
    ) {
      return {
        ok: false,
        field: "deadlineDays",
        reason: "deadlineDays must be an integer between 1 and 365.",
      };
    } else {
      next.deadlineDays = patch.deadlineDays;
    }
  }

  if (patch.deadlineUnit !== undefined) {
    if (!DEADLINE_UNITS.has(patch.deadlineUnit)) {
      return {
        ok: false,
        field: "deadlineUnit",
        reason: `Unsupported deadlineUnit "${String(patch.deadlineUnit)}".`,
      };
    }
    next.deadlineUnit = patch.deadlineUnit;
  }

  if (patch.requiredDeliverables !== undefined) {
    const res = cleanStringList(patch.requiredDeliverables, "requiredDeliverables");
    if (!res.ok) return res;
    next.requiredDeliverables = res.list;
  }

  if (patch.mandatoryTerms !== undefined) {
    const res = cleanStringList(patch.mandatoryTerms, "mandatoryTerms");
    if (!res.ok) return res;
    next.mandatoryTerms = res.list;
  }

  if (patch.preferences !== undefined) {
    const res = cleanStringList(patch.preferences, "preferences");
    if (!res.ok) return res;
    next.preferences = res.list;
  }

  next.updatedAt = new Date().toISOString();
  return { ok: true, draft: next };
}

export function validateRfpForSave(draft: RfpDraft): ActionResult {
  if (!draft.requestText.trim()) {
    return {
      ok: false,
      field: "requestText",
      reason: "Enter a service request description before saving.",
    };
  }
  if (draft.budgetAmount === null || !Number.isFinite(draft.budgetAmount) || draft.budgetAmount <= 0) {
    return {
      ok: false,
      field: "budgetAmount",
      reason: "Specify a positive maximum budget before saving.",
    };
  }
  return { ok: true };
}
