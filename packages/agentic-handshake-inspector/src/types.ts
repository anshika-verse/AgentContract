export type InspectorErrorCode =
  | "MANIFEST_FETCH_FAILED"
  | "MANIFEST_INVALID"
  | "NETWORK_NOT_FOUND"
  | "NETWORK_FETCH_FAILED"
  | "NETWORK_SCHEMA_INVALID"
  | "CONSENT_DENIED"
  | "ORIGIN_NOT_ALLOWED"
  | "RESPONSE_TOO_LARGE"
  | "INVALID_URL";

export interface InspectorIssue {
  code: InspectorErrorCode | "CORS_MISSING" | "HTTP_NON_LOOPBACK" | "UNRESOLVED_SUBSTITUTION" | "WILDCARD_SLY_DATA" | "MISSING_DESCRIPTION" | "PARTNER_URL_WARNING";
  severity: "error" | "warning" | "info";
  message: string;
}

export interface BeforeFetchRequest {
  origin: string;
  url: string;
  purpose: "manifest" | "network";
}

export interface InspectorOptions {
  timeoutMs?: number;
  maxBytes?: number;
  fetchImpl?: typeof fetch;
  /** Optional host consent gate. Return false to abort BEFORE contacting the origin. */
  onBeforeFetch?: (req: BeforeFetchRequest) => Promise<boolean> | boolean;
}

export interface ManifestNetworkEntry {
  name: string;
  front_man: string;
  hocon: string;
  description?: string;
  tags?: string[];
  sample_queries?: string[];
}

export interface AgentManifest {
  brand?: string;
  networks: ManifestNetworkEntry[];
  llm_router?: {
    base_url?: string;
    byok_router?: string;
    mock?: boolean;
    publisher_funded?: boolean;
  };
  allowed_peers?: string[];
  peer_policy?: {
    mode?: string;
    deny_origins?: string[];
    note?: string;
  };
  actions?: {
    version?: number;
    module?: string;
    bridge?: string;
    agentTools?: string[];
  };
  linking?: {
    protocol?: string;
  };
}

export interface ResolvedNetworkTarget {
  networkName: string;
  frontMan: string;
  siteBaseUrl: string;
  networkUrl: string;
  manifestUrl: string;
  entry: ManifestNetworkEntry;
}

export interface NetworkValidationResult {
  valid: boolean;
  agentCount: number;
  toolCount: number;
  frontAgentExists: boolean;
  hasInstructions: boolean;
  issues: InspectorIssue[];
}

export interface CapabilitySummary {
  agents: Array<{ name: string; description: string; tools: string[] }>;
  websiteActions: string[];
  partnerNetworkUrls: string[];
  mcpEndpoints: string[];
  toolboxTools: string[];
}

export interface InspectionResult {
  ok: boolean;
  inputUrl: string;
  origin: string | null;
  checkedAt: string;
  manifestUrl: string | null;
  networkUrl: string | null;
  requestedNetworkName: string | null;
  corsStatus: {
    manifestAllowOrigin: string | null;
    networkAllowOrigin: string | null;
  };
  manifest: AgentManifest | null;
  network: Record<string, unknown> | null;
  validation: NetworkValidationResult | null;
  capabilities: CapabilitySummary | null;
  issues: InspectorIssue[];
  trustDisclaimer: string;
}
