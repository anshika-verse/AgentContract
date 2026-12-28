// Fictional demo provider catalog and deterministic quote rules for OpenCanvas Collective.
// Pure ES module (no DOM dependencies) shared by site-actions.js and bridge/bridge-actions.js.
// This is NOT a real business.

export const PROVIDER_META = {
  id: "opencanvas",
  displayName: "OpenCanvas Collective",
  networkName: "opencanvas",
  frontAgent: "opencanvas_provider",
  fictionalDemo: true,
  tagline: "Flexible collective with modular add-on licensing (fictional demo provider).",
  currency: "USD",
  quoteValidityHours: 48,
};

export const SERVICE_CATALOG = [
  {
    serviceId: "modular_brand_kit",
    name: "Modular Logo & Brand Kit (Personal License Base)",
    category: "brand_identity",
    basePrice: 340,
    currency: "USD",
    deliveryDays: 5,
    deliveryUnit: "calendar_days",
    deliverables: [
      "Primary logo",
      "Color palette",
      "Typography pairing",
      "Mini brand guide",
      "Editable source files",
    ],
    commercialRightsIncluded: false,
    sourceFilesIncluded: true,
    revisionsIncluded: 2,
    description:
      "Modular base kit includes personal/portfolio usage only. Commercial usage rights require a separate +$95 USD license add-on and scope confirmation.",
  },
  {
    serviceId: "brand_scope_workshop",
    name: "Brand Direction Workshop",
    category: "consulting",
    basePrice: 220,
    currency: "USD",
    deliveryDays: 2,
    deliveryUnit: "calendar_days",
    deliverables: ["Direction memo", "Moodboard PDF"],
    commercialRightsIncluded: true,
    sourceFilesIncluded: false,
    revisionsIncluded: 1,
    description: "Short advisory workshop to clarify visual direction before quoting production.",
  },
];

export const QUOTE_POLICY = {
  providerId: PROVIDER_META.id,
  fictionalDemo: true,
  bindingQuote: false,
  sideEffects: "none_read_only_estimate",
  acceptedCategories: ["brand_identity", "design", "consulting"],
  supportedCurrencies: ["USD"],
  minimumLeadTimeDays: 5,
  commercialRightsAddOnPrice: 95,
  sourceFilesAddOnPrice: 0,
  exclusions: [
    "Commercial usage rights excluded in base $340 package unless add-on is explicitly selected",
    "Print-ready CMYK prepress files",
    "Trademark clearance",
  ],
  assumptions: [
    "Base quote covers personal/non-commercial use only.",
    "Commercial rights add-on (+$95 USD) brings the modular kit total to $435 USD.",
  ],
  unsupportedServices: [
    "Legal contract drafting",
    "Custom software engineering",
    "Direct billing or escrow",
  ],
  quoteValidityHours: 48,
};

export function createDeterministicQuote(args = {}) {
  const category = args.category || "brand_identity";
  // OpenCanvas intentionally defaults commercial rights to EXCLUDED unless caller
  // explicitly clarifies via includeCommercialRights: true (to test Phase 4 deterministic checks!).
  const requestedCommercialAddon = args.includeCommercialRights === true;
  const includeSourceFiles = args.includeSourceFiles !== false;
  const service =
    SERVICE_CATALOG.find(
      (item) =>
        item.category === category ||
        (category === "design" && item.serviceId === "modular_brand_kit"),
    ) || null;

  if (!service) {
    return {
      ok: false,
      reason: `OpenCanvas Collective does not offer "${category}" in this demo catalog.`,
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

  const commercialIncluded =
    service.commercialRightsIncluded || requestedCommercialAddon;
  if (!service.commercialRightsIncluded && requestedCommercialAddon) {
    lineItems.push({
      label: "Commercial usage rights add-on",
      quantity: 1,
      unitPrice: QUOTE_POLICY.commercialRightsAddOnPrice,
      amount: QUOTE_POLICY.commercialRightsAddOnPrice,
    });
  }

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const now = new Date();
  const validUntil = new Date(
    now.getTime() + QUOTE_POLICY.quoteValidityHours * 3600 * 1000,
  ).toISOString();

  const clarificationsNeeded = [];
  if (!commercialIncluded) {
    clarificationsNeeded.push(
      "Confirm whether commercial usage rights are needed (+$95 USD add-on).",
    );
  }
  clarificationsNeeded.push(
    "Confirm preferred primary logo direction (wordmark, icon, or combination mark).",
  );

  return {
    ok: true,
    proposal_id: `opencanvas-${service.serviceId}-${requestedCommercialAddon ? "comm" : "base"}-v1`,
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
      start_rule: "Starts after scope and licensing clarification",
    },
    deliverables: service.deliverables.map((name) => ({
      name,
      included:
        name.toLowerCase().includes("source") ? includeSourceFiles : true,
    })),
    commercial_rights: {
      included: commercialIncluded,
      details: commercialIncluded
        ? "Commercial license add-on included (+$95 USD)."
        : "Personal/non-commercial use only in base package. Commercial rights add-on is +$95 USD.",
    },
    source_files: {
      included: includeSourceFiles ? service.sourceFilesIncluded : false,
      details: "Editable vector source files included.",
    },
    revisions: {
      included: service.revisionsIncluded,
      details: "2 revision rounds included; extra rounds billed separately.",
    },
    exclusions: QUOTE_POLICY.exclusions,
    assumptions: QUOTE_POLICY.assumptions,
    clarifications_needed: clarificationsNeeded,
    valid_until: validUntil,
    capability_evidence: [
      {
        capability: "website_create_quote",
        source: "opencanvas_provider_catalog_v1",
        observed_at: now.toISOString(),
      },
    ],
  };
}
