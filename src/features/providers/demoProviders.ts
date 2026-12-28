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
    networkUrl: "http://localhost:4181/swiftmark",
    pageUrl: "http://localhost:4181/",
    origin: "http://localhost:4181",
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
    networkUrl: "http://localhost:4182/pixelnest",
    pageUrl: "http://localhost:4182/",
    origin: "http://localhost:4182",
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
    networkUrl: "http://localhost:4183/northstar",
    pageUrl: "http://localhost:4183/",
    origin: "http://localhost:4183",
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
    networkUrl: "http://localhost:4184/opencanvas",
    pageUrl: "http://localhost:4184/",
    origin: "http://localhost:4184",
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
