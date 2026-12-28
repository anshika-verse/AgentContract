import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  SearchCode,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  createInspectionReport,
  inspectAgentSite,
  type InspectionResult,
} from "../../packages/agentic-handshake-inspector/src";
import { StatusBadge } from "./StatusBadge";
import type { AgentEventRecord } from "../types/domain";

interface InspectorViewProps {
  onEvent: (event: Omit<AgentEventRecord, "id" | "sessionId" | "timestamp">) => void;
}

const PRESETS = [
  { label: "Buyer (agentcontract)", url: "http://127.0.0.1:4173/agentcontract" },
  { label: "SwiftMark (demo)", url: "http://localhost:4181/swiftmark" },
  { label: "PixelNest (demo)", url: "http://localhost:4182/pixelnest" },
  { label: "Northstar (demo)", url: "http://localhost:4183/northstar" },
  { label: "OpenCanvas (demo)", url: "http://localhost:4184/opencanvas" },
];

export function InspectorView({ onEvent }: InspectorViewProps) {
  const [urlInput, setUrlInput] = useState(
    () => new URL("agentcontract", new URL("./", window.location.href)).href,
  );
  const [loading, setLoading] = useState(false);
  const [pendingConsent, setPendingConsent] = useState<{
    origin: string;
    url: string;
    purpose: "manifest" | "network";
    resolve: (allowed: boolean) => void;
  } | null>(null);
  const [approvedOriginsSession, setApprovedOriginsSession] = useState<Set<string>>(
    () => new Set(),
  );
  const [result, setResult] = useState<InspectionResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleInspect = async (targetUrl: string) => {
    setLoading(true);
    setCopied(false);
    const localApproved = new Set(approvedOriginsSession);

    try {
      const res = await inspectAgentSite(targetUrl, {
        timeoutMs: 8000,
        onBeforeFetch: async ({ origin, url, purpose }) => {
          if (origin === window.location.origin || localApproved.has(origin)) {
            return true;
          }
          onEvent({
            eventType: "consent.requested",
            sourceAgent: "spec_inspector",
            destinationOrigin: origin,
            networkName: "inspector",
            actionName: `fetch_${purpose}`,
            status: "needs_input",
            safeSummary: `Inspector requested consent before GET ${url} (${purpose}).`,
          });
          const allowed = await new Promise<boolean>((resolve) => {
            setPendingConsent({ origin, url, purpose, resolve });
          });
          setPendingConsent(null);
          onEvent({
            eventType: "consent.decision",
            sourceAgent: "buyer",
            destinationOrigin: origin,
            networkName: "inspector",
            actionName: `fetch_${purpose}`,
            status: allowed ? "ok" : "warning",
            safeSummary: `Buyer ${allowed ? "allowed" : "denied"} inspector fetch to ${origin}.`,
          });
          if (allowed) {
            localApproved.add(origin);
          }
          return allowed;
        },
      });
      setResult(res);
      setApprovedOriginsSession(localApproved);
      onEvent({
        eventType: "action.read",
        sourceAgent: "spec_inspector",
        destinationOrigin: res.origin ?? "unknown",
        networkName: res.requestedNetworkName ?? "default",
        actionName: "inspect_agent_site",
        status: res.ok ? "ok" : "warning",
        safeSummary: `Inspected ${targetUrl}: ${res.ok ? "schema-valid" : "failed"} (${res.issues.filter((i) => i.severity === "error").length} error(s)).`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyReport = async () => {
    if (!result) return;
    const report = createInspectionReport(result);
    await navigator.clipboard.writeText(`${report.summary}\n\n${report.json}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Agentic Handshake &amp; Spec Inspector</h1>
          <p>
            Powered by the standalone zero-dependency{" "}
            <code className="mono">@agentcontract/agentic-handshake-inspector</code>{" "}
            package. Works <strong>without an LLM key</strong>, sends no
            credentials (<code className="mono">credentials: &quot;omit&quot;</code>
            ), and never executes peer code.
          </p>
        </div>
      </div>

      <div className="notice notice-info" role="note">
        <div className="notice-left">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>
            Schema validation verifies artifact shape and declared capabilities —
            it does <strong>not</strong> prove real-world business identity,
            legitimacy, or truthfulness.
          </span>
        </div>
      </div>

      <div className="card">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleInspect(urlInput);
          }}
          style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}
        >
          <input
            type="url"
            required
            aria-label="Agent network URL"
            placeholder="https://example.org/network_name"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            style={{
              flex: 1,
              minWidth: 260,
              padding: "9px 11px",
              borderRadius: 6,
              border: "1px solid var(--border-strong)",
              background: "var(--bg-base)",
              color: "var(--text-primary)",
            }}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <SearchCode size={15} aria-hidden="true" />
            <span>{loading ? "Inspecting…" : "Inspect"}</span>
          </button>
        </form>

        <div className="btn-row">
          <span className="field-hint">Quick targets:</span>
          {PRESETS.map((preset) => (
            <button
              key={preset.url}
              type="button"
              className="btn"
              onClick={() => {
                setUrlInput(preset.url);
                void handleInspect(preset.url);
              }}
              disabled={loading}
              style={{ fontSize: 12, padding: "4px 9px" }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {pendingConsent && (
        <div className="card" style={{ borderColor: "var(--status-warn-border)" }} role="dialog" aria-label="Inspector consent request">
          <h2 style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <AlertTriangle size={16} aria-hidden="true" />
            <span>Allow read-only inspection of external origin?</span>
          </h2>
          <dl className="kv-list" style={{ marginBottom: 14 }}>
            <dt>Destination origin</dt>
            <dd className="mono">{pendingConsent.origin}</dd>
            <dt>Requested URL</dt>
            <dd className="mono">{pendingConsent.url}</dd>
            <dt>Purpose</dt>
            <dd>Fetch public {pendingConsent.purpose} JSON (no cookies, no API key).</dd>
          </dl>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => pendingConsent.resolve(true)}
            >
              Allow once
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => pendingConsent.resolve(false)}
            >
              Deny
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <div>
              <h2 style={{ marginBottom: 4 }}>
                Inspection Result:{" "}
                {result.manifest?.brand ?? result.origin ?? "Unknown"}
              </h2>
              <span className="field-hint mono">
                Checked {new Date(result.checkedAt).toLocaleString()}
              </span>
            </div>
            <div className="btn-row">
              <StatusBadge
                variant={result.ok ? "ok" : "err"}
                icon={
                  result.ok ? (
                    <CheckCircle2 size={12} aria-hidden="true" />
                  ) : (
                    <XCircle size={12} aria-hidden="true" />
                  )
                }
              >
                {result.ok ? "Schema-valid" : "Inspection failed"}
              </StatusBadge>
              <button type="button" className="btn" onClick={() => void handleCopyReport()}>
                <Copy size={13} aria-hidden="true" />
                <span>{copied ? "Copied report" : "Copy report"}</span>
              </button>
              {result.origin && (
                <a
                  href={result.origin}
                  target="_blank"
                  rel="noreferrer"
                  className="btn"
                  style={{ textDecoration: "none" }}
                >
                  <ExternalLink size={13} aria-hidden="true" />
                  <span>Open origin</span>
                </a>
              )}
            </div>
          </div>

          <dl className="kv-list" style={{ marginBottom: 16 }}>
            <dt>Manifest URL</dt>
            <dd className="mono">{result.manifestUrl ?? "—"}</dd>
            <dt>Network URL</dt>
            <dd className="mono">{result.networkUrl ?? "—"}</dd>
            <dt>Manifest CORS</dt>
            <dd className="mono">
              {result.corsStatus.manifestAllowOrigin ?? "Header not visible / missing"}
            </dd>
            <dt>Network CORS</dt>
            <dd className="mono">
              {result.corsStatus.networkAllowOrigin ?? "Header not visible / missing"}
            </dd>
            <dt>Networks declared</dt>
            <dd className="mono">
              {result.manifest?.networks
                .map((n) => `${n.name} (front_man: ${n.front_man})`)
                .join(", ") ?? "—"}
            </dd>
            <dt>Peer policy</dt>
            <dd className="mono">
              {result.manifest?.peer_policy?.mode ?? "unspecified"} (allowed_peers:{" "}
              {result.manifest?.allowed_peers?.length ?? 0})
            </dd>
            <dt>Declared website_* actions</dt>
            <dd className="mono">
              {result.capabilities?.websiteActions.join(", ") || "None"}
            </dd>
            <dt>Partner network URLs</dt>
            <dd className="mono">
              {result.capabilities?.partnerNetworkUrls.join(", ") || "None"}
            </dd>
            <dt>MCP endpoints</dt>
            <dd className="mono">
              {result.capabilities?.mcpEndpoints.join(", ") || "None"}
            </dd>
          </dl>

          {result.capabilities && result.capabilities.agents.length > 0 && (
            <div className="table-wrap" style={{ marginBottom: 16 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Description</th>
                    <th>Declared Tools</th>
                  </tr>
                </thead>
                <tbody>
                  {result.capabilities.agents.map((ag) => (
                    <tr key={ag.name}>
                      <td className="mono">
                        <strong>{ag.name}</strong>
                      </td>
                      <td>{ag.description || "—"}</td>
                      <td className="mono">{ag.tools.join(", ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.issues.length > 0 && (
            <div>
              <h2 style={{ fontSize: 14, marginBottom: 8 }}>
                Warnings &amp; Errors ({result.issues.length})
              </h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Severity</th>
                      <th>Code</th>
                      <th>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.issues.map((issue, idx) => (
                      <tr key={`${issue.code}-${idx}`}>
                        <td>
                          <StatusBadge
                            variant={
                              issue.severity === "error"
                                ? "err"
                                : issue.severity === "warning"
                                  ? "warn"
                                  : "info"
                            }
                          >
                            {issue.severity}
                          </StatusBadge>
                        </td>
                        <td className="mono">{issue.code}</td>
                        <td>{issue.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
