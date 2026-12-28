// Fictional demo provider catalog and deterministic quote rules for Northstar Creative.
// Pure ES module (no DOM dependencies) shared by site-actions.js and bridge/bridge-actions.js.
// This is NOT a real business.

export const PROVIDER_META = {
  id: "northstar",
  displayName: "Northstar Creative",
  networkName: "northstar",
  frontAgent: "northstar_provider",
  fictionalDemo: true,
  tagline: "Design-led brand agency with thorough 7-day discovery process (fictional demo provider).",
  currency: "USD",
  quoteValidityHours: 96,
};

export const SERVICE_CATALOG = [
  {
    serviceId: "agency_brand_kit",
    name: "Agency Brand Identity & Guide",
    category: "brand_identity",
    basePrice: 390,
    currency: "USD",
    deliveryDays: 7,
    deliveryUnit: "calendar_days",
    deliverables: [
      "Primary logo",
      "Color palette",
      "Typography pairing",
      "Mini brand guide",
      "Editable source files",
    ],
    commercialRightsIncluded: true,
    sourceFilesIncluded: true,
    revisionsIncluded: 4,
    description:
      "Thorough agency workflow with 4 revision rounds, commercial rights, and source files. Requires 7 calendar days minimum.",
  },
  {
    serviceId: "web_design_system",
    name: "Starter Web Design System",
    category: "web_development",
    basePrice: 950,
    currency: "USD",
    deliveryDays: 10,
    deliveryUnit: "calendar_days",
    deliverables: ["Design tokens", "Responsive layout kit", "Documentation"],
    commercialRightsIncluded: true,
    sourceFilesIncluded: true,
    revisionsIncluded: 3,
    description: "Structured UI component starter for small product teams.",
  },
];

export const QUOTE_POLICY = {
  providerId: PROVIDER_META.id,
  fictionalDemo: true,
  bindingQuote: false,
  sideEffects: "none_read_only_estimate",
  acceptedCategories: ["brand_identity", "design", "web_development"],
  supportedCurrencies: ["USD"],
  minimumLeadTimeDays: 7,
  commercialRightsAddOnPrice: 0,
  sourceFilesAddOnPrice: 0,
  exclusions: [
    "Expedited delivery under 7 calendar days",
    "Ongoing brand stewardship retainers",
    "Paid media creative production",
  ],
  assumptions: [
    "Includes two discovery checkpoints during the 7-day schedule.",
    "Feedback returned within 24 business hours keeps the 7-day date.",
  ],
  unsupportedServices: [
    "Legal IP registration",
    "Same-week rush branding",
    "Print vendor management",
  ],
  quoteValidityHours: 96,
};

export function createDeterministicQuote(args = {}) {
  const category = args.category || "brand_identity";
  const includeCommercialRights = args.includeCommercialRights !== false;
  const includeSourceFiles = args.includeSourceFiles !== false;
  const service =
    SERVICE_CATALOG.find(
      (item) =>
        item.category === category ||
        (category === "design" && item.serviceId === "agency_brand_kit"),
    ) || null;

  if (!service) {
    return {
      ok: false,
      reason: `Northstar Creative does not offer "${category}" in this demo catalog.`,
      supportedCategories: QUOTE_POLICY.acceptedCategories,
    };
  }

  const lineItems = [
    {
      label: service.name,
      quantity: 1,
      unitPrice: service.basePrice,
      amount: service.basePrice,
    },
  ];

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const now = new Date();
  const validUntil = new Date(
    now.getTime() + QUOTE_POLICY.quoteValidityHours * 3600 * 1000,
  ).toISOString();

  return {
    ok: true,
    proposal_id: `northstar-${service.serviceId}-v1`,
    provider_id: PROVIDER_META.id,
    provider_label: PROVIDER_META.displayName,
    fictional_demo: true,
    binding: false,
    currency: service.currency,
    total_price: total,
    line_items: lineItems,
    delivery: {
      value: service.deliveryDays,
      unit: service.deliveryUnit,
      start_rule: "Starts after kickoff questionnaire; minimum 7 calendar days",
    },
    deliverables: service.deliverables.map((name) => ({
      name,
      included:
        name.toLowerCase().includes("source") ? includeSourceFiles : true,
    })),
    commercial_rights: {
      included: includeCommercialRights ? service.commercialRightsIncluded : false,
      details: "Full worldwide commercial license included.",
    },
    source_files: {
      included: includeSourceFiles ? service.sourceFilesIncluded : false,
      details: "Editable vector source files and PDF mini-guide included.",
    },
    revisions: {
      included: service.revisionsIncluded,
      details: "Up to 4 structured revision rounds included.",
    },
    exclusions: QUOTE_POLICY.exclusions,
    assumptions: QUOTE_POLICY.assumptions,
    clarifications_needed: [],
    valid_until: validUntil,
    capability_evidence: [
      {
        capability: "website_create_quote",
        source: "northstar_provider_catalog_v1",
        observed_at: now.toISOString(),
      },
    ],
  };
}
