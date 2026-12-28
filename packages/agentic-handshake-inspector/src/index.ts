import type {
  AgentManifest,
  BeforeFetchRequest,
  CapabilitySummary,
  InspectionResult,
  InspectorErrorCode,
  InspectorIssue,
  InspectorOptions,
  ManifestNetworkEntry,
  NetworkValidationResult,
  ResolvedNetworkTarget,
} from "./types";

export type {
  AgentManifest,
  BeforeFetchRequest,
  CapabilitySummary,
  InspectionResult,
  InspectorErrorCode,
  InspectorIssue,
  InspectorOptions,
  ManifestNetworkEntry,
  NetworkValidationResult,
  ResolvedNetworkTarget,
};

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
const TRUST_DISCLAIMER =
  "Schema validity and declared capabilities do NOT prove real-world business identity, legitimacy, solvency, or truthfulness. This inspector executes no peer code and handles no API keys.";

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function deriveSiteBaseAndNetwork(rawUrl: string): {
  siteBaseUrl: string;
  manifestUrl: string;
  networkName: string | null;
  origin: string;
} {
  const parsed = new URL(rawUrl.trim());
  parsed.search = "";
  parsed.hash = "";
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  const parts = parsed.pathname.split("/").filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  let networkName: string | null = null;
  let folderPath = parsed.pathname;

  if (last === "agent-manifest.json") {
    parts.pop();
    folderPath = parts.length ? `/${parts.join("/")}/` : "/";
  } else if (last && !last.includes(".") && !parsed.pathname.endsWith("/")) {
    networkName = decodeURIComponent(last);
    parts.pop();
    folderPath = parts.length ? `/${parts.join("/")}/` : "/";
  } else if (!folderPath.endsWith("/")) {
    folderPath = `${folderPath}/`;
  }

  const siteBaseUrl = `${parsed.origin}${folderPath}`;
  return {
    siteBaseUrl,
    manifestUrl: new URL("agent-manifest.json", siteBaseUrl).href,
    networkName,
    origin: parsed.origin,
  };
}

async function safeFetchJson(
  url: string,
  purpose: "manifest" | "network",
  options: InspectorOptions,
  fetchCode: InspectorErrorCode,
): Promise<{
  ok: true;
  json: unknown;
  finalUrl: string;
  allowOrigin: string | null;
} | {
  ok: false;
  code: InspectorErrorCode;
  message: string;
  allowOrigin: string | null;
}> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    return {
      ok: false,
      code: fetchCode,
      message: "No fetch implementation available in this environment.",
      allowOrigin: null,
    };
  }

  const parsed = new URL(url);
  if (options.onBeforeFetch) {
    const allowed = await options.onBeforeFetch({
      origin: parsed.origin,
      url: parsed.href,
      purpose,
    });
    if (!allowed) {
      return {
        ok: false,
        code: "CONSENT_DENIED",
        message: `Fetch blocked by consent policy for origin ${parsed.origin}.`,
        allowOrigin: null,
      };
    }
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(parsed.href, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
    });

    const finalUrl = response.url || parsed.href;
    const finalOrigin = new URL(finalUrl).origin;
    if (finalOrigin !== parsed.origin && options.onBeforeFetch) {
      const redirectAllowed = await options.onBeforeFetch({
        origin: finalOrigin,
        url: finalUrl,
        purpose,
      });
      if (!redirectAllowed) {
        return {
          ok: false,
          code: "CONSENT_DENIED",
          message: `Redirect to new origin ${finalOrigin} denied by consent policy.`,
          allowOrigin: null,
        };
      }
    }

    const allowOrigin = response.headers?.get?.("access-control-allow-origin") ?? null;
    if (!response.ok) {
      return {
        ok: false,
        code: fetchCode,
        message: `HTTP ${response.status} fetching ${finalUrl}.`,
        allowOrigin,
      };
    }

    const contentLengthHeader = response.headers?.get?.("content-length");
    if (contentLengthHeader) {
      const declaredLen = Number(contentLengthHeader);
      if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
        return {
          ok: false,
          code: "RESPONSE_TOO_LARGE",
          message: `Response (${declaredLen} bytes) exceeds maxBytes limit (${maxBytes}).`,
          allowOrigin,
        };
      }
    }

    const text = await response.text();
    const byteLen = new TextEncoder().encode(text).byteLength;
    if (byteLen > maxBytes) {
      return {
        ok: false,
        code: "RESPONSE_TOO_LARGE",
        message: `Response (${byteLen} bytes) exceeds maxBytes limit (${maxBytes}).`,
        allowOrigin,
      };
    }

    try {
      return {
        ok: true,
        json: JSON.parse(text),
        finalUrl,
        allowOrigin,
      };
    } catch (err) {
      return {
        ok: false,
        code: purpose === "manifest" ? "MANIFEST_INVALID" : "NETWORK_SCHEMA_INVALID",
        message: `Invalid JSON at ${finalUrl}: ${err instanceof Error ? err.message : String(err)}`,
        allowOrigin,
      };
    }
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? `Timed out after ${timeoutMs}ms fetching ${parsed.href}.`
        : `Network/CORS error fetching ${parsed.href}: ${err instanceof Error ? err.message : String(err)}`;
    return {
      ok: false,
      code: fetchCode,
      message: msg,
      allowOrigin: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches and validates an Open Agentic Web site's public `agent-manifest.json`.
 */
export async function fetchManifest(
  url: string,
  options: InspectorOptions = {},
): Promise<
  | {
      ok: true;
      manifest: AgentManifest;
      manifestUrl: string;
      siteBaseUrl: string;
      requestedNetworkName: string | null;
      allowOrigin: string | null;
      issues: InspectorIssue[];
    }
  | {
      ok: false;
      code: InspectorErrorCode;
      message: string;
      manifestUrl: string | null;
      allowOrigin: string | null;
    }
> {
  let derived: ReturnType<typeof deriveSiteBaseAndNetwork>;
  try {
    derived = deriveSiteBaseAndNetwork(url);
  } catch (err) {
    return {
      ok: false,
      code: "INVALID_URL",
      message: err instanceof Error ? err.message : String(err),
      manifestUrl: null,
      allowOrigin: null,
    };
  }

  const res = await safeFetchJson(
    derived.manifestUrl,
    "manifest",
    options,
    "MANIFEST_FETCH_FAILED",
  );
  if (!res.ok) {
    return {
      ok: false,
      code: res.code,
      message: res.message,
      manifestUrl: derived.manifestUrl,
      allowOrigin: res.allowOrigin,
    };
  }

  const obj = asObject(res.json);
  if (!obj || !Array.isArray(obj.networks) || obj.networks.length === 0) {
    return {
      ok: false,
      code: "MANIFEST_INVALID",
      message: "agent-manifest.json must be a JSON object with a non-empty 'networks' array.",
      manifestUrl: res.finalUrl,
      allowOrigin: res.allowOrigin,
    };
  }

  const issues: InspectorIssue[] = [];
  const parsedUrl = new URL(res.finalUrl);
  if (parsedUrl.protocol === "http:" && !isLoopbackHost(parsedUrl.hostname)) {
    issues.push({
      code: "HTTP_NON_LOOPBACK",
      severity: "warning",
      message: "Site uses http:// on a non-loopback host; HTTPS is required in production.",
    });
  }
  if (!res.allowOrigin) {
    issues.push({
      code: "CORS_MISSING",
      severity: "warning",
      message: "Access-Control-Allow-Origin header was not visible on agent-manifest.json response.",
    });
  }

  for (const entry of obj.networks) {
    const e = asObject(entry);
    if (
      !e ||
      typeof e.name !== "string" ||
      !e.name.trim() ||
      typeof e.front_man !== "string" ||
      !e.front_man.trim() ||
      typeof e.hocon !== "string" ||
      !e.hocon.trim()
    ) {
      return {
        ok: false,
        code: "MANIFEST_INVALID",
        message: "Every manifest networks[] entry requires non-empty 'name', 'front_man', and 'hocon' strings.",
        manifestUrl: res.finalUrl,
        allowOrigin: res.allowOrigin,
      };
    }
  }

  return {
    ok: true,
    manifest: obj as unknown as AgentManifest,
    manifestUrl: res.finalUrl,
    siteBaseUrl: derived.siteBaseUrl,
    requestedNetworkName: derived.networkName,
    allowOrigin: res.allowOrigin,
    issues,
  };
}

/**
 * Resolves the exact requested network entry from `agent-manifest.json`.
 * Never silently falls back to a different network when a specific name was requested.
 */
export function resolveNetwork(
  manifest: AgentManifest,
  networkName: string | null,
  baseUrl: string,
): { ok: true; target: ResolvedNetworkTarget } | { ok: false; code: InspectorErrorCode; message: string } {
  const entry = networkName
    ? manifest.networks.find((n) => n.name === networkName)
    : manifest.networks[0];

  if (!entry) {
    return {
      ok: false,
      code: "NETWORK_NOT_FOUND",
      message: `Requested network "${networkName}" is not listed in agent-manifest.json.`,
    };
  }

  let networkUrl: string;
  try {
    networkUrl = new URL(entry.hocon, baseUrl).href;
  } catch (err) {
    return {
      ok: false,
      code: "NETWORK_FETCH_FAILED",
      message: `Invalid hocon path "${entry.hocon}": ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  return {
    ok: true,
    target: {
      networkName: entry.name,
      frontMan: entry.front_man,
      siteBaseUrl: baseUrl,
      networkUrl,
      manifestUrl: new URL("agent-manifest.json", baseUrl).href,
      entry,
    },
  };
}

function scanForIssues(value: unknown, issues: InspectorIssue[], depth = 0): void {
  if (depth > 32) return;
  if (typeof value === "string") {
    if (/\$\{[A-Z0-9_]+\}/.test(value)) {
      issues.push({
        code: "UNRESOLVED_SUBSTITUTION",
        severity: "error",
        message: `Unresolved substitution found in network definition: "${value.slice(0, 80)}"`,
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) scanForIssues(item, issues, depth + 1);
    return;
  }
  const obj = asObject(value);
  if (!obj) return;
  for (const [key, val] of Object.entries(obj)) {
    if (key === "sly_data" && (val === true || val === "*")) {
      issues.push({
        code: "WILDCARD_SLY_DATA",
        severity: "error",
        message: `Unsafe wildcard sly_data rule (${JSON.stringify(val)}) found; list explicit field names only.`,
      });
    }
    scanForIssues(val, issues, depth + 1);
  }
}

/**
 * Validates a resolved Neuro SAN HOCON `.network.json` object structurally.
 */
export function validateNetwork(
  networkJson: unknown,
  options: { frontMan?: string } = {},
): NetworkValidationResult {
  const issues: InspectorIssue[] = [];
  const root = asObject(networkJson);
  if (!root || !Array.isArray(root.tools)) {
    issues.push({
      code: "NETWORK_SCHEMA_INVALID",
      severity: "error",
      message: "Network definition must be a JSON object containing a 'tools' array.",
    });
    return {
      valid: false,
      agentCount: 0,
      toolCount: 0,
      frontAgentExists: false,
      hasInstructions: false,
      issues,
    };
  }

  scanForIssues(root, issues);

  const seenNames = new Set<string>();
  const agents: Array<Record<string, unknown>> = [];
  const tools: Array<Record<string, unknown>> = [];

  for (const entry of root.tools) {
    const rec = asObject(entry);
    if (!rec || typeof rec.name !== "string" || !rec.name.trim()) {
      issues.push({
        code: "NETWORK_SCHEMA_INVALID",
        severity: "error",
        message: "Every entry in network 'tools' must be an object with a non-empty 'name'.",
      });
      continue;
    }
    if (seenNames.has(rec.name)) {
      issues.push({
        code: "NETWORK_SCHEMA_INVALID",
        severity: "error",
        message: `Duplicate agent/tool name "${rec.name}" in network definition.`,
      });
    }
    seenNames.add(rec.name);

    const isToolboxOrCoded =
      typeof rec.toolbox === "string" || typeof rec.class === "string";
    if (isToolboxOrCoded) {
      tools.push(rec);
    } else {
      agents.push(rec);
      const fn = asObject(rec.function);
      if (typeof fn?.description !== "string" && typeof rec.description !== "string") {
        issues.push({
          code: "MISSING_DESCRIPTION",
          severity: "warning",
          message: `Agent "${rec.name}" is missing a function description.`,
        });
      }
    }
  }

  if (agents.length === 0) {
    issues.push({
      code: "NETWORK_SCHEMA_INVALID",
      severity: "error",
      message: "Network must declare at least one agent (not tools only).",
    });
  }

  const frontAgentExists = options.frontMan
    ? agents.some((a) => a.name === options.frontMan)
    : agents.length > 0;
  if (options.frontMan && !frontAgentExists) {
    issues.push({
      code: "NETWORK_SCHEMA_INVALID",
      severity: "error",
      message: `Manifest front_man "${options.frontMan}" is not declared as an agent in this network.`,
    });
  }

  const hasInstructions = agents.some(
    (a) => typeof a.instructions === "string" && a.instructions.trim().length > 0,
  );
  if (!hasInstructions) {
    issues.push({
      code: "NETWORK_SCHEMA_INVALID",
      severity: "error",
      message: "At least one agent must define non-empty 'instructions'.",
    });
  }

  const valid = !issues.some((i) => i.severity === "error");
  return {
    valid,
    agentCount: agents.length,
    toolCount: tools.length,
    frontAgentExists,
    hasInstructions,
    issues,
  };
}

/**
 * Summarizes declared agents, website actions, toolbox tools, partner URLs, and MCP endpoints.
 */
export function summarizeCapabilities(networkJson: unknown): CapabilitySummary {
  const root = asObject(networkJson);
  const entries = Array.isArray(root?.tools) ? root.tools : [];

  const agents: CapabilitySummary["agents"] = [];
  const websiteActions = new Set<string>();
  const partnerNetworkUrls = new Set<string>();
  const mcpEndpoints = new Set<string>();
  const toolboxTools = new Set<string>();

  for (const raw of entries) {
    const rec = asObject(raw);
    if (!rec || typeof rec.name !== "string") continue;

    if (typeof rec.toolbox === "string") {
      if (rec.name.startsWith("website_")) {
        websiteActions.add(rec.name);
      } else {
        toolboxTools.add(rec.name);
      }
      continue;
    }
    if (typeof rec.class === "string") {
      toolboxTools.add(rec.name);
      continue;
    }

    const fn = asObject(rec.function);
    const description =
      typeof fn?.description === "string"
        ? fn.description
        : typeof rec.description === "string"
          ? rec.description
          : "";
    const toolList = Array.isArray(rec.tools) ? rec.tools : [];
    const normalizedToolNames: string[] = [];

    for (const t of toolList) {
      if (typeof t === "string") {
        normalizedToolNames.push(t);
        if (t.startsWith("website_")) {
          websiteActions.add(t);
        } else if (t.startsWith("http://") || t.startsWith("https://")) {
          if (/\/mcp(\/|$)|\bmcp\./i.test(t)) {
            mcpEndpoints.add(t);
          } else {
            partnerNetworkUrls.add(t);
          }
        }
      } else {
        const objTool = asObject(t);
        if (typeof objTool?.url === "string") {
          mcpEndpoints.add(objTool.url);
          normalizedToolNames.push(objTool.url);
        }
      }
    }

    agents.push({
      name: rec.name,
      description,
      tools: normalizedToolNames,
    });
  }

  return {
    agents,
    websiteActions: Array.from(websiteActions),
    partnerNetworkUrls: Array.from(partnerNetworkUrls),
    mcpEndpoints: Array.from(mcpEndpoints),
    toolboxTools: Array.from(toolboxTools),
  };
}

/**
 * Full inspection pipeline for an Open Agentic Web site or network URL.
 */
export async function inspectAgentSite(
  url: string,
  options: InspectorOptions = {},
): Promise<InspectionResult> {
  const checkedAt = new Date().toISOString();
  const base: InspectionResult = {
    ok: false,
    inputUrl: url,
    origin: null,
    checkedAt,
    manifestUrl: null,
    networkUrl: null,
    requestedNetworkName: null,
    corsStatus: {
      manifestAllowOrigin: null,
      networkAllowOrigin: null,
    },
    manifest: null,
    network: null,
    validation: null,
    capabilities: null,
    issues: [],
    trustDisclaimer: TRUST_DISCLAIMER,
  };

  try {
    base.origin = new URL(url.trim()).origin;
  } catch {
    base.issues.push({
      code: "INVALID_URL",
      severity: "error",
      message: `Invalid URL: "${url}". Provide an http:// or https:// URL.`,
    });
    return base;
  }

  const manifestRes = await fetchManifest(url, options);
  base.manifestUrl = manifestRes.manifestUrl;
  base.corsStatus.manifestAllowOrigin = manifestRes.allowOrigin;

  if (!manifestRes.ok) {
    base.issues.push({
      code: manifestRes.code,
      severity: "error",
      message: manifestRes.message,
    });
    return base;
  }

  base.manifest = manifestRes.manifest;
  base.requestedNetworkName = manifestRes.requestedNetworkName;
  base.issues.push(...manifestRes.issues);

  const resolved = resolveNetwork(
    manifestRes.manifest,
    manifestRes.requestedNetworkName,
    manifestRes.siteBaseUrl,
  );
  if (!resolved.ok) {
    base.issues.push({
      code: resolved.code,
      severity: "error",
      message: resolved.message,
    });
    return base;
  }

  base.networkUrl = resolved.target.networkUrl;
  const networkRes = await safeFetchJson(
    resolved.target.networkUrl,
    "network",
    options,
    "NETWORK_FETCH_FAILED",
  );
  base.corsStatus.networkAllowOrigin = networkRes.allowOrigin;

  if (!networkRes.ok) {
    base.issues.push({
      code: networkRes.code,
      severity: "error",
      message: networkRes.message,
    });
    return base;
  }

  if (!networkRes.allowOrigin) {
    base.issues.push({
      code: "CORS_MISSING",
      severity: "warning",
      message: "Access-Control-Allow-Origin header was not visible on the network JSON response.",
    });
  }

  base.network = asObject(networkRes.json);
  base.validation = validateNetwork(networkRes.json, {
    frontMan: resolved.target.frontMan,
  });
  base.issues.push(...base.validation.issues);
  base.capabilities = summarizeCapabilities(networkRes.json);
  base.ok = base.validation.valid;
  return base;
}

/**
 * Formats an InspectionResult into a safe, shareable plain-text + JSON summary report.
 */
export function createInspectionReport(result: InspectionResult): {
  summary: string;
  json: string;
} {
  const status = result.ok ? "SCHEMA-VALID" : "FAILED";
  const agentCount = result.validation?.agentCount ?? 0;
  const actionCount = result.capabilities?.websiteActions.length ?? 0;
  const peerCount = result.capabilities?.partnerNetworkUrls.length ?? 0;
  const errorCount = result.issues.filter((i) => i.severity === "error").length;
  const warnCount = result.issues.filter((i) => i.severity === "warning").length;

  const summary = [
    `Agentic Handshake Inspection: ${status}`,
    `Target: ${result.inputUrl}`,
    `Checked at: ${result.checkedAt}`,
    `Agents: ${agentCount} | Declared website_* actions: ${actionCount} | Partner URLs: ${peerCount}`,
    `Issues: ${errorCount} error(s), ${warnCount} warning(s)`,
    `Note: ${result.trustDisclaimer}`,
  ].join("\n");

  return {
    summary,
    json: JSON.stringify(result, null, 2),
  };
}
