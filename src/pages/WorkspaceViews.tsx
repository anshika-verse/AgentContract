import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  Globe,
  Info,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { StatusBadge } from "../components/StatusBadge";
import {
  CURRENCIES,
  SERVICE_CATEGORIES,
} from "../features/rfp/defaults";
import type {
  AgentEventRecord,
  CurrencyCode,
  DeadlineUnit,
  NavTab,
  ProviderReference,
  RfpDraft,
  RfpSession,
  RuntimeBootState,
  ServiceCategory,
} from "../types/domain";

interface OverviewProps {
  runtimeState: RuntimeBootState;
  savedSessions: RfpSession[];
  providers: ProviderReference[];
  events: AgentEventRecord[];
  showFictionalNotice: boolean;
  onDismissNotice: () => void;
  onNavigate: (tab: NavTab) => void;
  onLoadExample: () => void;
}

export function OverviewView({
  runtimeState,
  savedSessions,
  providers,
  events,
  showFictionalNotice,
  onDismissNotice,
  onNavigate,
  onLoadExample,
}: OverviewProps) {
  const runtimeLabel =
    runtimeState === "ready"
      ? "Connected"
      : runtimeState === "needs_key"
        ? "Needs BYOK Key"
        : runtimeState === "booting"
          ? "Booting"
          : runtimeState === "error"
            ? "Load Error"
            : "Idle";

  const runtimeVariant =
    runtimeState === "ready"
      ? "ok"
      : runtimeState === "needs_key"
        ? "warn"
        : runtimeState === "error"
          ? "err"
          : "info";

  return (
    <>
      <div className="page-header">
        <div>
          <h1>AgentContract Buyer Workspace</h1>
          <p>
            Compare independent service agents, verify published capabilities, and
            approve terms yourself. Built with the official{" "}
            <code className="mono">agent-manifest.json</code> + resolved Neuro SAN
            HOCON <code className="mono">.network.json</code> browser runtime,
            per-origin consent cards, deterministic verification, and local
            SHA-256 acceptance snapshots.
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("rfp")}
          >
            <FileText size={15} aria-hidden="true" />
            <span>New RFP</span>
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onLoadExample();
              onNavigate("rfp");
            }}
          >
            <span>Load example scenario</span>
          </button>
        </div>
      </div>

      {showFictionalNotice && (
        <div className="notice" role="note">
          <div className="notice-left">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              <strong>Fictional demo providers:</strong> SwiftMark Studio,
              PixelNest Independent, Northstar Creative, and OpenCanvas Collective
              are fictional sample personas hosted on separate local origins — not
              real businesses. External provider origins are contacted only after
              you approve the runtime consent card.
            </span>
          </div>
          <button type="button" className="btn" onClick={onDismissNotice}>
            Dismiss
          </button>
        </div>
      )}

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Buyer Runtime</div>
          <div style={{ marginTop: 4 }}>
            <StatusBadge
              variant={runtimeVariant}
              icon={
                runtimeState === "ready" ? (
                  <CheckCircle2 size={12} aria-hidden="true" />
                ) : (
                  <Clock size={12} aria-hidden="true" />
                )
              }
            >
              {runtimeLabel}
            </StatusBadge>
          </div>
          <div className="stat-note">Network: agentcontract</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Saved RFP Drafts</div>
          <div className="stat-value">{savedSessions.length}</div>
          <div className="stat-note">Stored locally in IndexedDB</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Demo Providers Configured</div>
          <div className="stat-value">{providers.length}</div>
          <div className="stat-note">Fictional · 0 contacted yet</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Recorded Events</div>
          <div className="stat-value">{events.length}</div>
          <div className="stat-note">Real runtime &amp; local events only</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Published Open Agentic Web Artifacts</h2>
          <dl className="kv-list" style={{ marginTop: 12 }}>
            <dt>Manifest</dt>
            <dd className="mono">./agent-manifest.json</dd>
            <dt>Resolved Network</dt>
            <dd className="mono">./agentcontract.network.json</dd>
            <dt>Front Agent</dt>
            <dd className="mono">buyer_coordinator</dd>
            <dt>Local Site Actions</dt>
            <dd className="mono">
              get_workspace_state, update_rfp_draft, save_rfp_draft,
              record_proposal, get_comparison_summary
            </dd>
            <dt>Peer Policy</dt>
            <dd className="mono">mode: closed (4 explicit provider origins)</dd>
            <dt>Protocol</dt>
            <dd className="mono">nsdeploy (unchanged runtime copy)</dd>
          </dl>
        </div>

        <div className="card">
          <h2>Trust &amp; Scope Boundaries</h2>
          <ul
            style={{
              margin: "10px 0 0",
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--text-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              BYOK API keys are entered in the official runtime&apos;s{" "}
              <strong>AI model settings</strong> and sent only to your chosen LLM
              router.
            </li>
            <li>
              No external provider contact occurs without explicit per-origin user
              consent.
            </li>
            <li>
              Schema conformance verifies artifact shape and consistency — never
              real-world business identity or honesty.
            </li>
            <li>
              No payments, bookings, or legal signatures are executed in the MVP.
            </li>
          </ul>
        </div>
      </div>

      <div className="card">
        <h2>Recent Saved Drafts</h2>
        {savedSessions.length === 0 ? (
          <p style={{ marginTop: 8, color: "var(--text-muted)" }}>
            No saved RFP sessions yet. Create a draft in <strong>New RFP</strong> or
            ask the Buyer Agent Runtime on the right to structure and save one.
          </p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Budget Max</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {savedSessions.slice(0, 5).map((session) => (
                  <tr key={session.id}>
                    <td>{session.title || "Untitled RFP"}</td>
                    <td>{session.category}</td>
                    <td className="mono">
                      {session.budgetMaximum} {session.currency}
                    </td>
                    <td>
                      <StatusBadge variant="info">{session.status}</StatusBadge>
                    </td>
                    <td className="mono">
                      {new Date(session.updatedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

interface RfpViewProps {
  draft: RfpDraft;
  savedSessions: RfpSession[];
  feedback: { kind: "ok" | "err"; message: string } | null;
  onChangeDraft: (patch: Partial<RfpDraft>) => void;
  onLoadExample: () => void;
  onResetDraft: () => void;
  onSaveDraft: () => void;
  onDeleteSession: (id: string) => void;
}

export function RfpView({
  draft,
  savedSessions,
  feedback,
  onChangeDraft,
  onLoadExample,
  onResetDraft,
  onSaveDraft,
  onDeleteSession,
}: RfpViewProps) {
  const splitLines = (value: string): string[] =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>New Request for Proposal (RFP)</h1>
          <p>
            Describe your service requirement once. The buyer agent reads and can
            update this exact draft via <code className="mono">website_update_rfp_draft</code>{" "}
            and save it to IndexedDB via <code className="mono">website_save_rfp_draft</code>.
          </p>
        </div>
        <div className="btn-row">
          <button type="button" className="btn" onClick={onLoadExample}>
            Load example scenario
          </button>
          <button type="button" className="btn" onClick={onResetDraft}>
            Clear draft
          </button>
        </div>
      </div>

      <div className="notice notice-info" role="note">
        <div className="notice-left">
          <Info size={18} aria-hidden="true" />
          <span>
            <strong>Privacy reminder:</strong> Do not put your full name, email,
            phone, home address, or API keys in the RFP text. External providers
            only receive minimized requirements after you approve consent (Phase 3).
          </span>
        </div>
      </div>

      <div className="card">
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveDraft();
          }}
        >
          <div className="field field-full">
            <label htmlFor="rfp-title">RFP Title</label>
            <input
              id="rfp-title"
              type="text"
              placeholder="e.g., Logo and compact brand kit"
              value={draft.title}
              onChange={(e) => onChangeDraft({ title: e.target.value })}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="rfp-request-text">Service Requirement *</label>
            <textarea
              id="rfp-request-text"
              placeholder="Describe the scope, budget, deadline, deliverables, and required usage rights..."
              value={draft.requestText}
              onChange={(e) => onChangeDraft({ requestText: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="rfp-category">Service Category</label>
            <select
              id="rfp-category"
              value={draft.category}
              onChange={(e) =>
                onChangeDraft({ category: e.target.value as ServiceCategory })
              }
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="rfp-currency">Currency</label>
            <select
              id="rfp-currency"
              value={draft.currency}
              onChange={(e) =>
                onChangeDraft({ currency: e.target.value as CurrencyCode })
              }
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="rfp-budget">Maximum Budget *</label>
            <input
              id="rfp-budget"
              type="number"
              min="1"
              max="1000000"
              step="any"
              placeholder="400"
              value={draft.budgetAmount ?? ""}
              onChange={(e) => {
                const raw = e.target.value;
                onChangeDraft({
                  budgetAmount: raw === "" ? null : Number(raw),
                });
              }}
            />
            <span className="field-hint">
              Hard constraint checked deterministically in Phase 4.
            </span>
          </div>

          <div className="field">
            <label htmlFor="rfp-deadline">Deadline Turnaround (Days)</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input
                id="rfp-deadline"
                type="number"
                min="1"
                max="365"
                step="1"
                placeholder="5"
                value={draft.deadlineDays ?? ""}
                onChange={(e) => {
                  const raw = e.target.value;
                  onChangeDraft({
                    deadlineDays: raw === "" ? null : Math.trunc(Number(raw)),
                  });
                }}
              />
              <select
                aria-label="Deadline unit"
                value={draft.deadlineUnit}
                onChange={(e) =>
                  onChangeDraft({
                    deadlineUnit: e.target.value as DeadlineUnit,
                  })
                }
              >
                <option value="calendar_days">Calendar days</option>
                <option value="business_days">Business days</option>
              </select>
            </div>
          </div>

          <div className="field field-full">
            <label htmlFor="rfp-deliverables">
              Required Deliverables (one per line)
            </label>
            <textarea
              id="rfp-deliverables"
              placeholder={"Primary logo\nColor palette\nEditable source files"}
              value={draft.requiredDeliverables.join("\n")}
              onChange={(e) =>
                onChangeDraft({ requiredDeliverables: splitLines(e.target.value) })
              }
            />
          </div>

          <div className="field">
            <label htmlFor="rfp-mandatory">
              Mandatory Hard Conditions (one per line)
            </label>
            <textarea
              id="rfp-mandatory"
              placeholder={"Commercial usage rights included\nSource files included"}
              value={draft.mandatoryTerms.join("\n")}
              onChange={(e) =>
                onChangeDraft({ mandatoryTerms: splitLines(e.target.value) })
              }
            />
          </div>

          <div className="field">
            <label htmlFor="rfp-preferences">
              Soft Preferences (one per line)
            </label>
            <textarea
              id="rfp-preferences"
              placeholder={"Itemized quote\nClear revision count"}
              value={draft.preferences.join("\n")}
              onChange={(e) =>
                onChangeDraft({ preferences: splitLines(e.target.value) })
              }
            />
          </div>

          {feedback && (
            <div className="field field-full">
              <div
                className={`form-feedback ${feedback.kind}`}
                role={feedback.kind === "err" ? "alert" : "status"}
              >
                {feedback.message}
              </div>
            </div>
          )}

          <div className="field field-full">
            <div className="btn-row">
              <button type="submit" className="btn btn-primary">
                <Database size={15} aria-hidden="true" />
                <span>Save draft locally (IndexedDB)</span>
              </button>
              <button type="button" className="btn" disabled>
                Find proposals (Phase 3)
              </button>
              <span className="field-hint">
                External provider discovery unlocks once Phase 3 provider origins are deployed.
              </span>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Saved Local RFP Sessions ({savedSessions.length})</h2>
        {savedSessions.length === 0 ? (
          <p style={{ marginTop: 8, color: "var(--text-muted)" }}>
            No drafts saved in IndexedDB yet.
          </p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Budget</th>
                  <th>Deadline</th>
                  <th>Deliverables</th>
                  <th>Saved</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {savedSessions.map((session) => (
                  <tr key={session.id}>
                    <td>
                      <strong>{session.title || "Untitled RFP"}</strong>
                    </td>
                    <td className="mono">
                      {session.budgetMaximum} {session.currency}
                    </td>
                    <td className="mono">
                      {session.deadlineDays
                        ? `${session.deadlineDays} ${session.deadlineUnit}`
                        : "Not set"}
                    </td>
                    <td>{session.requiredDeliverables.length} items</td>
                    <td className="mono">
                      {new Date(session.updatedAt).toLocaleString()}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => onDeleteSession(session.id)}
                        aria-label={`Delete ${session.title || "RFP draft"}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export function ProvidersView({ providers }: { providers: ProviderReference[] }) {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Provider Network Directory</h1>
          <p>
            Four independent fictional demo provider sites configured in{" "}
            <code className="mono">allowed_peers</code> with{" "}
            <code className="mono">peer_policy.mode: &quot;closed&quot;</code>.
            Each exposes read-only catalog and quote actions via{" "}
            <code className="mono">bridge/bridge-actions.js</code>. Contact happens
            only after you approve the runtime consent card.
          </p>
        </div>
      </div>

      <div className="notice" role="note">
        <div className="notice-left">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>
            All four entries below are <strong>fictional demo providers</strong>{" "}
            hosted locally on <code className="mono">localhost:4181–4184</code>{" "}
            (separate host from buyer <code className="mono">127.0.0.1:4173</code>{" "}
            so BYOK key cookies never reach provider origins). Replace with HTTPS
            origins before public deployment.
          </span>
        </div>
      </div>

      <div className="grid-2">
        {providers.map((provider) => (
          <div key={provider.id} className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 10,
                marginBottom: 8,
              }}
            >
              <div>
                <h2 style={{ marginBottom: 4 }}>{provider.displayName}</h2>
                <span className="field-hint">Fictional demo provider · Quote-only</span>
              </div>
              <StatusBadge variant="info" icon={<Globe size={12} aria-hidden="true" />}>
                Consent required
              </StatusBadge>
            </div>
            <p style={{ marginBottom: 12 }}>{provider.personaSummary}</p>
            <dl className="kv-list">
              <dt>Network URL</dt>
              <dd className="mono">{provider.networkUrl}</dd>
              <dt>Front agent</dt>
              <dd className="mono">{provider.frontAgent}</dd>
              <dt>Origin</dt>
              <dd className="mono">{provider.origin}</dd>
              <dt>Shared bridge reads</dt>
              <dd className="mono">{provider.sharedCapabilities.join(", ")}</dd>
              <dt>Provider page</dt>
              <dd>
                <a href={provider.pageUrl} target="_blank" rel="noreferrer">
                  {provider.pageUrl}
                </a>
              </dd>
            </dl>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>Serve Buyer + All 4 Providers Locally</h2>
        <p style={{ marginBottom: 10 }}>
          Run this helper to start all 5 independent origins using the official{" "}
          <code className="mono">serve_site.mjs</code> CORS server, then ask the
          Buyer Agent Runtime to request quotes (e.g.,{" "}
          <em>
            &ldquo;Ask SwiftMark, PixelNest, Northstar, and OpenCanvas for a logo
            and compact brand kit quote.&rdquo;
          </em>
          ).
        </p>
        <pre className="mono" style={{ margin: 0, padding: 12, background: "var(--bg-base)", borderRadius: 6, overflowX: "auto" }}>
{`node scripts/serve-all.mjs`}
        </pre>
      </div>
    </>
  );
}

export function ActivityView({ events }: { events: AgentEventRecord[] }) {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Activity Log</h1>
          <p>
            Real runtime, local site-action, storage, and consent events stored in
            IndexedDB. API keys, authorization headers, and private context are
            never recorded.
          </p>
        </div>
      </div>

      <div className="card">
        {events.length === 0 ? (
          <p style={{ color: "var(--text-muted)" }}>
            No events recorded yet. Events appear automatically when the official
            runtime boots or when real local actions execute.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Event</th>
                  <th>Source</th>
                  <th>Destination</th>
                  <th>Status</th>
                  <th>Safe Summary</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="mono">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="mono">{ev.eventType}</td>
                    <td className="mono">{ev.sourceAgent}</td>
                    <td className="mono">{ev.destinationOrigin}</td>
                    <td>
                      <StatusBadge
                        variant={
                          ev.status === "ok"
                            ? "ok"
                            : ev.status === "error"
                              ? "err"
                              : ev.status === "needs_input"
                                ? "info"
                                : "warn"
                        }
                      >
                        {ev.status}
                      </StatusBadge>
                    </td>
                    <td>{ev.safeSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

interface SettingsViewProps {
  storeCounts: Record<string, number>;
  onClearLocalData: () => Promise<void>;
}

export function SettingsView({
  storeCounts,
  onClearLocalData,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);

  const handleConfirmClear = async () => {
    setClearing(true);
    setClearedMsg(null);
    try {
      await onClearLocalData();
      setConfirmClear(false);
      setClearedMsg("All AgentContract IndexedDB stores have been cleared.");
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Settings &amp; Local Storage</h1>
          <p>
            Open Agentic Web runtime details, BYOK security boundaries, and
            browser-local IndexedDB management.
          </p>
        </div>
      </div>

      <div className="card">
        <h2>BYOK LLM Credentials &amp; Isolation</h2>
        <div className="notice notice-info" style={{ marginTop: 10 }}>
          <div className="notice-left">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>
              Configure and delete your API key directly inside the official
              runtime&apos;s <strong>⚙ AI model settings</strong> panel in the
              Buyer Agent Runtime pane on the right. Keys are never duplicated into
              AgentContract&apos;s IndexedDB or activity logs, and are never sent to
              provider origins. Browser storage is not a secure vault against
              malicious same-origin scripts; use a low-limit key for testing.
            </span>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Specification &amp; Runtime Lock</h2>
        <dl className="kv-list" style={{ marginTop: 12 }}>
          <dt>Reference repository</dt>
          <dd className="mono">cognizant-ai-labs/agentic-web</dd>
          <dt>Pinned commit</dt>
          <dd className="mono">a5efcf59148eebb7f37a97874532f9f6d03637df</dd>
          <dt>Protocol name</dt>
          <dd className="mono">nsdeploy</dd>
          <dt>Runtime location</dt>
          <dd className="mono">public/runtime/ (copied unchanged)</dd>
          <dt>Default manifest router</dt>
          <dd className="mono">https://api.otari.ai/api/v1 (BYOK)</dd>
        </dl>
      </div>

      <div className="card">
        <h2>Browser-Local Storage (IndexedDB)</h2>
        <dl className="kv-list" style={{ marginTop: 12 }}>
          {Object.entries(storeCounts).map(([store, count]) => (
            <div key={store} style={{ display: "contents" }}>
              <dt className="mono">{store}</dt>
              <dd>{count} record(s)</dd>
            </div>
          ))}
        </dl>

        {clearedMsg && (
          <div className="form-feedback ok" style={{ marginTop: 14 }} role="status">
            {clearedMsg}
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          {!confirmClear ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Clear local data</span>
            </button>
          ) : (
            <div className="btn-row">
              <span style={{ fontSize: 13, color: "var(--status-err-fg)" }}>
                Delete all local RFP drafts and event logs?
              </span>
              <button
                type="button"
                className="btn btn-danger"
                disabled={clearing}
                onClick={handleConfirmClear}
              >
                {clearing ? "Clearing…" : "Confirm clear local data"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={clearing}
                onClick={() => setConfirmClear(false)}
              >
                Keep my data
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
