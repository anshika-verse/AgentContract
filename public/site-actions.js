// Registers AgentContract's buyer-local operations with the official Open Agentic Web runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Business rules live in the application's state controller exposed at
// globalThis.__agentContractPage; this module only defines schemas and delegates.

/**
 * Returns the registered buyer workspace facade, or null if the React app has not mounted yet.
 */
function getPageController() {
  const controller = globalThis.__agentContractPage;
  if (!controller || typeof controller.getState !== "function") {
    return null;
  }
  return controller;
}

class SiteActions {
  /**
   * Register every buyer-local action with the official browser runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readWorkspaceStateAction());
    actions.register(SiteActions.updateRfpDraftAction());
    actions.register(SiteActions.saveRfpDraftAction());
    actions.register(SiteActions.recordProposalAction());
    actions.register(SiteActions.getComparisonSummaryAction());
  }

  /**
   * Read-only snapshot of the buyer workspace: current RFP draft, saved local sessions summary,
   * and configured fictional demo provider directory.
   */
  static readWorkspaceStateAction() {
    return {
      name: "get_workspace_state",
      description:
        "Read the current buyer RFP draft, saved local session count, proposal count, and configured fictional demo providers (with their real contact status). Call this before answering about the workspace state, current draft, or providers.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readWorkspaceState,
    };
  }

  static readWorkspaceState() {
    const controller = getPageController();
    if (!controller) {
      return {
        ok: false,
        reason: "The AgentContract workspace UI is not mounted yet.",
      };
    }
    return controller.getState();
  }

  /**
   * Reversible update to the visible RFP draft form in the buyer workspace.
   */
  static updateRfpDraftAction() {
    return {
      name: "update_rfp_draft",
      description:
        "Update one or more fields of the visible buyer RFP draft in the workspace UI. Reversible change; does not contact any provider or send data externally. Pass only values stated by the user. Returns the updated draft or ok:false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Short title for the procurement request.",
          },
          requestText: {
            type: "string",
            minLength: 1,
            maxLength: 2000,
            description: "Natural-language description of what the buyer needs.",
          },
          category: {
            type: "string",
            enum: [
              "brand_identity",
              "web_development",
              "design",
              "content",
              "photography",
              "consulting",
              "other",
            ],
            description: "Normalized service category.",
          },
          budgetAmount: {
            type: "number",
            minimum: 1,
            maximum: 1000000,
            description: "Maximum budget amount stated by the buyer.",
          },
          currency: {
            type: "string",
            enum: ["USD", "EUR", "GBP", "INR", "CAD", "AUD"],
            description: "ISO 4217 currency code stated by the buyer.",
          },
          deadlineDays: {
            type: "integer",
            minimum: 1,
            maximum: 365,
            description: "Maximum delivery turnaround in days stated by the buyer.",
          },
          deadlineUnit: {
            type: "string",
            enum: ["calendar_days", "business_days"],
            description: "Whether the deadline counts calendar or business days.",
          },
          requiredDeliverables: {
            type: "array",
            items: { type: "string", minLength: 1, maxLength: 120 },
            maxItems: 20,
            description: "Deliverables explicitly required by the buyer.",
          },
          mandatoryTerms: {
            type: "array",
            items: { type: "string", minLength: 1, maxLength: 160 },
            maxItems: 20,
            description: "Hard pass/fail conditions required by the buyer.",
          },
          preferences: {
            type: "array",
            items: { type: "string", minLength: 1, maxLength: 160 },
            maxItems: 20,
            description: "Soft preferences that do not cause a hard failure.",
          },
        },
      },
      execute: SiteActions.updateRfpDraft,
    };
  }

  static updateRfpDraft(args) {
    const controller = getPageController();
    if (!controller) {
      return {
        ok: false,
        reason: "The AgentContract workspace UI is not mounted yet.",
      };
    }
    return controller.updateRfpDraft(args);
  }

  /**
   * Reversible save of the current RFP draft into local browser IndexedDB storage.
   */
  static saveRfpDraftAction() {
    return {
      name: "save_rfp_draft",
      description:
        "Save the current buyer RFP draft locally to browser IndexedDB storage. First ensure the draft has a requestText and budget via website_get_workspace_state or website_update_rfp_draft. Does not contact any external origin.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.saveRfpDraft,
    };
  }

  static async saveRfpDraft() {
    const controller = getPageController();
    if (!controller) {
      return {
        ok: false,
        reason: "The AgentContract workspace UI is not mounted yet.",
      };
    }
    return controller.saveRfpDraft();
  }

  /**
   * Records a structured proposal returned by a provider, runs deterministic Ajv + TS
   * verification against the active RFP draft, and saves the result in IndexedDB.
   */
  static recordProposalAction() {
    return {
      name: "record_proposal",
      description:
        "Record a structured JSON proposal returned by a provider network, run deterministic JSON Schema and buyer hard-constraint verification against the current RFP draft, and persist it locally in IndexedDB. Pass the raw quote object serialized as proposalJson. Never overrides failed deterministic checks.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["proposalJson"],
        properties: {
          proposalJson: {
            type: "string",
            minLength: 2,
            maxLength: 32000,
            description: "Exact JSON string of the structured proposal returned by website_create_quote.",
          },
          providerNetworkUrl: {
            type: "string",
            maxLength: 500,
            description: "Exact network URL of the provider that produced the quote.",
          },
          untrustedNarrativeSummary: {
            type: "string",
            maxLength: 1000,
            description: "Optional plain-language summary (treated as untrusted data; cannot override deterministic checks).",
          },
        },
      },
      execute: SiteActions.recordProposal,
    };
  }

  static async recordProposal(args) {
    const controller = getPageController();
    if (!controller || typeof controller.recordProposal !== "function") {
      return {
        ok: false,
        reason: "The AgentContract workspace UI is not mounted yet.",
      };
    }
    let parsedProposal;
    try {
      parsedProposal = JSON.parse(args.proposalJson);
    } catch (error) {
      return {
        ok: false,
        reason: `Invalid proposalJson: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    return controller.recordProposal({
      proposal: parsedProposal,
      providerNetworkUrl: args.providerNetworkUrl,
      untrustedNarrativeSummary: args.untrustedNarrativeSummary,
    });
  }

  /**
   * Read-only authoritative comparison summary of all stored proposals and their deterministic check results.
   */
  static getComparisonSummaryAction() {
    return {
      name: "get_comparison_summary",
      description:
        "Read all locally stored proposals sorted by authoritative deterministic hard-constraint status, including failed checks, warnings, and evidence status. Always call before comparing or explaining proposals.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getComparisonSummary,
    };
  }

  static getComparisonSummary() {
    const controller = getPageController();
    if (!controller || typeof controller.getComparisonSummary !== "function") {
      return {
        ok: false,
        reason: "The AgentContract workspace UI is not mounted yet.",
      };
    }
    return controller.getComparisonSummary();
  }
}

export const registerActions = SiteActions.registerActions;
