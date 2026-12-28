// Registers shared read-only operations for this fictional demo provider.
// Business rules live solely in provider-data.js. No write, booking, or payment actions exist.
import { PROVIDER_META, QUOTE_POLICY, SERVICE_CATALOG, createDeterministicQuote } from "../provider-data.js";

export function registerActions(actions) {
  actions.register({
    name: "get_service_catalog",
    description: "Read the public service catalog, base prices, turnaround days, deliverables, and included rights for this fictional demo provider. Call before describing services or prices.",
    effect: "read",
      availability: "bridge",
      callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => ({
      provider: PROVIDER_META,
      catalog: SERVICE_CATALOG,
    }),
  });

  actions.register({
    name: "get_quote_policy",
    description: "Read this fictional demo provider's quote policy, accepted categories, exclusions, assumptions, add-on licensing fees, and unsupported services.",
    effect: "read",
      availability: "bridge",
      callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => QUOTE_POLICY,
  });

  actions.register({
    name: "create_quote",
    description: "Compute a deterministic, non-binding, read-only structured estimate from the provider's catalog and policy. Never books or charges. Call this whenever asked for a quote or proposal.",
    effect: "read",
      availability: "bridge",
      callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        category: {
          type: "string",
          enum: ["brand_identity", "design", "content", "web_development", "consulting"],
          description: "Service category to quote.",
        },
        includeCommercialRights: {
          type: "boolean",
          description: "Whether the buyer requested commercial usage rights.",
        },
        includeSourceFiles: {
          type: "boolean",
          description: "Whether the buyer requested editable source files.",
        },
      },
    },
    execute: (args) => createDeterministicQuote(args ?? {}),
  });
}
