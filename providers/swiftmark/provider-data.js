// Fictional demo provider catalog and deterministic quote rules for SwiftMark Studio.
// Pure ES module (no DOM dependencies) shared by site-actions.js and bridge/bridge-actions.js.
// This is NOT a real business.

export const PROVIDER_META = {
  id: "swiftmark",
  displayName: "SwiftMark Studio",
  networkName: "swiftmark",
  frontAgent: "swiftmark_provider",
  fictionalDemo: true,
  tagline: "Fast-turnaround brand identity studio (fictional demo provider).",
  currency: "USD",
  quoteValidityHours: 48,
};

export const SERVICE_CATALOG = [
  {
    serviceId: "logo_compact_brand_kit",
    name: "Express Logo & Compact Brand Kit",
    category: "brand_identity",
    basePrice: 450,
    currency: "USD",
    deliveryDays: 3,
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
    revisionsIncluded: 3,
    description:
      "Accelerated 3-calendar-day identity package with full commercial usage rights and editable source files.",
  },
  {
    serviceId: "landing_page_visual_refresh",
    name: "Express Landing Page Visual Refresh",
    category: "design",
    basePrice: 680,
    currency: "USD",
    deliveryDays: 4,
    deliveryUnit: "calendar_days",
    deliverables: ["Desktop hero mockup", "Component style sheet", "Editable Figma file"],
    commercialRightsIncluded: true,
    sourceFilesIncluded: true,
    revisionsIncluded: 2,
    description: "Rapid visual design refresh for a single marketing landing page.",
  },
];

export const QUOTE_POLICY = {
  providerId: PROVIDER_META.id,
  fictionalDemo: true,
  bindingQuote: false,
  sideEffects: "none_read_only_estimate",
  acceptedCategories: ["brand_identity", "design"],
  supportedCurrencies: ["USD"],
  minimumLeadTimeDays: 3,
  commercialRightsAddOnPrice: 0,
  sourceFilesAddOnPrice: 0,
  exclusions: [
    "Trademark registration and legal clearance",
    "Print production layout files",
    "Custom font license purchases",
  ],
  assumptions: [
    "Buyer supplies brief and feedback within 12 hours of draft delivery.",
    "Digital delivery only; final archive provided upon separate agreement.",
  ],
  unsupportedServices: [
    "Backend engineering",
    "Paid advertising management",
    "Escrow or card billing",
  ],
  quoteValidityHours: 48,
};

export function createDeterministicQuote(args = {}) {
  const category = args.category || "brand_identity";
  const includeCommercialRights = args.includeCommercialRights !== false;
  const includeSourceFiles = args.includeSourceFiles !== false;
  const service =
    SERVICE_CATALOG.find((item) => item.category === category) || null;

  if (!service) {
    return {
      ok: false,
      reason: `SwiftMark Studio does not offer "${category}" in this demo catalog.`,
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
    proposal_id: `swiftmark-${service.serviceId}-v1`,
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
      details: "Full commercial usage rights included in base package.",
    },
    source_files: {
      included: includeSourceFiles ? service.sourceFilesIncluded : false,
      details: "Editable vector source files included (SVG, PDF, AI).",
    },
    revisions: {
      included: service.revisionsIncluded,
      details: "Up to 3 consolidated revision rounds.",
    },
    exclusions: QUOTE_POLICY.exclusions,
    assumptions: QUOTE_POLICY.assumptions,
    clarifications_needed: [],
    valid_until: validUntil,
    capability_evidence: [
      {
        capability: "website_create_quote",
        source: "swiftmark_provider_catalog_v1",
        observed_at: now.toISOString(),
      },
    ],
  };
}
