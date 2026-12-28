// Fictional demo provider catalog and deterministic quote rules for PixelNest Independent.
// Pure ES module (no DOM dependencies) shared by site-actions.js and bridge/bridge-actions.js.
// This is NOT a real business.

export const PROVIDER_META = {
  id: "pixelnest",
  displayName: "PixelNest Independent",
  networkName: "pixelnest",
  frontAgent: "pixelnest_provider",
  fictionalDemo: true,
  tagline: "Budget-friendly independent brand designer (fictional demo provider).",
  currency: "USD",
  quoteValidityHours: 72,
};

export const SERVICE_CATALOG = [
  {
    serviceId: "compact_brand_starter",
    name: "Compact Brand Starter Kit",
    category: "brand_identity",
    basePrice: 350,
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
    commercialRightsIncluded: true,
    sourceFilesIncluded: true,
    revisionsIncluded: 2,
    description:
      "Affordable 5-calendar-day starter kit with commercial usage rights, source files, and 2 revision rounds.",
  },
  {
    serviceId: "blog_graphics_pack",
    name: "Content Visual Assets Pack",
    category: "content",
    basePrice: 180,
    currency: "USD",
    deliveryDays: 3,
    deliveryUnit: "calendar_days",
    deliverables: ["5 header graphics", "Source templates"],
    commercialRightsIncluded: true,
    sourceFilesIncluded: true,
    revisionsIncluded: 1,
    description: "Lightweight graphics bundle for articles and release notes.",
  },
];

export const QUOTE_POLICY = {
  providerId: PROVIDER_META.id,
  fictionalDemo: true,
  bindingQuote: false,
  sideEffects: "none_read_only_estimate",
  acceptedCategories: ["brand_identity", "design", "content"],
  supportedCurrencies: ["USD"],
  minimumLeadTimeDays: 5,
  commercialRightsAddOnPrice: 0,
  sourceFilesAddOnPrice: 0,
  exclusions: [
    "Rush turnaround under 5 calendar days",
    "Brand naming and tagline copywriting",
    "Stationery and packaging templates",
  ],
  assumptions: [
    "Single primary logo concept refined over 2 revision rounds.",
    "One point of contact provides consolidated feedback within 24 hours.",
  ],
  unsupportedServices: [
    "Full-stack web development",
    "Legal trademark filing",
    "On-site photography",
  ],
  quoteValidityHours: 72,
};

export function createDeterministicQuote(args = {}) {
  const category = args.category || "brand_identity";
  const includeCommercialRights = args.includeCommercialRights !== false;
  const includeSourceFiles = args.includeSourceFiles !== false;
  const service =
    SERVICE_CATALOG.find(
      (item) =>
        item.category === category ||
        (category === "design" && item.serviceId === "compact_brand_starter"),
    ) || null;

  if (!service) {
    return {
      ok: false,
      reason: `PixelNest Independent does not offer "${category}" in this demo catalog.`,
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
    proposal_id: `pixelnest-${service.serviceId}-v1`,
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
      start_rule: "Starts after brief confirmation",
    },
    deliverables: service.deliverables.map((name) => ({
      name,
      included:
        name.toLowerCase().includes("source") ? includeSourceFiles : true,
    })),
    commercial_rights: {
      included: includeCommercialRights ? service.commercialRightsIncluded : false,
      details: "Non-exclusive commercial usage rights transferred upon completion.",
    },
    source_files: {
      included: includeSourceFiles ? service.sourceFilesIncluded : false,
      details: "SVG and PNG exports plus editable layered source file.",
    },
    revisions: {
      included: service.revisionsIncluded,
      details: "Limited to 2 consolidated revision rounds; extras quoted separately.",
    },
    exclusions: QUOTE_POLICY.exclusions,
    assumptions: QUOTE_POLICY.assumptions,
    clarifications_needed: [],
    valid_until: validUntil,
    capability_evidence: [
      {
        capability: "website_create_quote",
        source: "pixelnest_provider_catalog_v1",
        observed_at: now.toISOString(),
      },
    ],
  };
}
