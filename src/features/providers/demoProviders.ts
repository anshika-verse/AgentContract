import type { ProviderReference } from "../../types/domain";

/**
 * Independent fictional demo provider sites implemented in Phase 3 (providers/<id>/).
 * Hosted on localhost:4181..4184 during local testing so the buyer origin (127.0.0.1:4173)
 * and provider origins remain completely separate (preventing the runtime's local key
 * cookie from reaching any provider origin).
 *
 * Replace localhost URLs with public HTTPS origins before production deployment.
 */
export const FICTIONAL_DEMO_PROVIDERS: ProviderReference[] = [
  {
    id: "swiftmark",
    networkUrl: "https://swiftmark-provider.vercel.app/swiftmark",
    pageUrl: "https://swiftmark-provider.vercel.app/",
    origin: "https://swiftmark-provider.vercel.app",
    networkName: "swiftmark",
    frontAgent: "swiftmark_provider",
    displayName: "SwiftMark Studio",
    personaSummary:
      "Fictional demo provider: fast 3-day turnaround, $450 USD base, commercial rights & source files included, 3 revisions.",
    sharedCapabilities: ["get_service_catalog", "get_quote_policy", "create_quote"],
    categoryTags: ["brand_identity", "design"],
    fictionalDemo: true,
    originStatus: "local_cross_origin_phase_3",
    consentStatus: "not_requested",
    availabilityStatus: "not_contacted",
    manifestFetchedAt: null,
    schemaStatus: "not_checked",
  },
  {
    id: "pixelnest",
    networkUrl: "https://pixelnest-provider.vercel.app/pixelnest",
    pageUrl: "https://pixelnest-provider.vercel.app/",
    origin: "https://pixelnest-provider.vercel.app",
    networkName: "pixelnest",
    frontAgent: "pixelnest_provider",
    displayName: "PixelNest Independent",
    personaSummary:
      "Fictional demo provider: budget-oriented $350 USD base, 5-day delivery, commercial rights & source files included, 2 revisions.",
    sharedCapabilities: ["get_service_catalog", "get_quote_policy", "create_quote"],
    categoryTags: ["brand_identity", "design", "content"],
    fictionalDemo: true,
    originStatus: "local_cross_origin_phase_3",
    consentStatus: "not_requested",
    availabilityStatus: "not_contacted",
    manifestFetchedAt: null,
    schemaStatus: "not_checked",
  },
  {
    id: "northstar",
    networkUrl: "https://northstar-provider.vercel.app/northstar",
    pageUrl: "https://northstar-provider.vercel.app/",
    origin: "https://northstar-provider.vercel.app",
    networkName: "northstar",
    frontAgent: "northstar_provider",
    displayName: "Northstar Creative",
    personaSummary:
      "Fictional demo provider: agency workflow, $390 USD base, 7-day delivery (tests deadline mismatch), commercial rights & source files included, 4 revisions.",
    sharedCapabilities: ["get_service_catalog", "get_quote_policy", "create_quote"],
    categoryTags: ["brand_identity", "web_development", "design"],
    fictionalDemo: true,
    originStatus: "local_cross_origin_phase_3",
    consentStatus: "not_requested",
    availabilityStatus: "not_contacted",
    manifestFetchedAt: null,
    schemaStatus: "not_checked",
  },
  {
    id: "opencanvas",
    networkUrl: "https://opencanvas-provider.vercel.app/opencanvas",
    pageUrl: "https://opencanvas-provider.vercel.app/",
    origin: "https://opencanvas-provider.vercel.app",
    networkName: "opencanvas",
    frontAgent: "opencanvas_provider",
    displayName: "OpenCanvas Collective",
    personaSummary:
      "Fictional demo provider: modular $340 USD base (personal use only), commercial rights add-on +$95 USD, 5-day delivery, requires licensing clarification.",
    sharedCapabilities: ["get_service_catalog", "get_quote_policy", "create_quote"],
    categoryTags: ["brand_identity", "design", "consulting"],
    fictionalDemo: true,
    originStatus: "local_cross_origin_phase_3",
    consentStatus: "not_requested",
    availabilityStatus: "not_contacted",
    manifestFetchedAt: null,
    schemaStatus: "not_checked",
  },
];
