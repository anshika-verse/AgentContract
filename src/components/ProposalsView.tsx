import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Scale,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import {
  sortVerifiedProposals,
  statusDisplayLabel,
  type SortPreference,
} from "../features/proposals/comparison";
import type {
  ProposalOverallStatus,
  VerifiedProposalEntry,
} from "../features/proposals/types";
import type { RfpDraft } from "../types/domain";

interface ProposalsViewProps {
  draft: RfpDraft;
  entries: VerifiedProposalEntry[];
  onLoadExampleRfp: () => void;
  onLoadOfflineFixtures: () => Promise<void>;
  onImportProposalJson: (rawJson: string) => Promise<{ ok: boolean; message: string }>;
  onReviewAgreement: (proposalId: string) => void;
  onDeleteProposal: (id: string) => Promise<void>;
  onClearProposals: () => Promise<void>;
}

function statusBadgeMeta(status: ProposalOverallStatus) {
  switch (status) {
    case "meets_constraints":
      return { variant: "ok" as const, icon: <CheckCircle2 size={12} aria-hidden="true" /> };
    case "fails_constraint":
      return { variant: "err" as const, icon: <XCircle size={12} aria-hidden="true" /> };
    case "needs_clarification":
      return { variant: "warn" as const, icon: <HelpCircle size={12} aria-hidden="true" /> };
    case "not_verified":
      return { variant: "info" as const, icon: <AlertTriangle size={12} aria-hidden="true" /> };
  }
}

export function ProposalsView({
  draft,
  entries,
  onLoadExampleRfp,
  onLoadOfflineFixtures,
  onImportProposalJson,
  onReviewAgreement,
  onDeleteProposal,
  onClearProposals,
}: ProposalsViewProps) {
  const [sortPref, setSortPref] = useState<SortPreference>("price_asc");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rawJsonInput, setRawJsonInput] = useState("");
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [showImport, setShowImport] = useState(false);

  const sorted = useMemo(
    () => sortVerifiedProposals(entries, sortPref),
    [entries, sortPref],
  );

  const selected = sorted.find((e) => e.proposal.id === selectedId) ?? sorted[0] ?? null;

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onImportProposalJson(rawJsonInput);
    setImportFeedback(res);
    if (res.ok) setRawJsonInput("");
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Proposals &amp; Comparison</h1>
          <p>
            Side-by-side comparison governed strictly by{" "}
            <strong>deterministic TypeScript + Ajv JSON Schema checks</strong>.
            Natural-language LLM summaries can never override a failed hard
            constraint.
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn"
            onClick={() => void onLoadOfflineFixtures()}
          >
            Load offline test fixtures
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowImport((prev) => !prev)}
          >
            <Upload size={14} aria-hidden="true" />
            <span>{showImport ? "Hide JSON import" : "Import proposal JSON"}</span>
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void onClearProposals()}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Clear proposals</span>
            </button>
          )}
        </div>
      </div>

      {/* Active RFP constraint summary */}
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2 style={{ marginBottom: 4 }}>Active Hard Constraints Being Checked</h2>
            <p className="field-hint">
              Budget:{" "}
              <strong>
                {draft.budgetAmount !== null
                  ? `<= ${draft.budgetAmount} ${draft.currency}`
                  : "Not set"}
              </strong>{" "}
              · Deadline:{" "}
              <strong>
                {draft.deadlineDays !== null
                  ? `<= ${draft.deadlineDays} ${draft.deadlineUnit}`
                  : "Not set"}
              </strong>{" "}
              · Deliverables: <strong>{draft.requiredDeliverables.length}</strong>{" "}
              · Mandatory terms: <strong>{draft.mandatoryTerms.length}</strong>
            </p>
          </div>
          {draft.budgetAmount === null && (
            <button type="button" className="btn btn-primary" onClick={onLoadExampleRfp}>
              Load §1.9 example RFP ($400 / 5d)
            </button>
          )}
        </div>
      </div>

      {showImport && (
        <div className="card">
          <h2>Import &amp; Verify Raw Proposal JSON</h2>
          <p style={{ marginBottom: 10 }}>
            Paste any structured proposal JSON (e.g., returned by a provider&apos;s{" "}
            <code className="mono">website_create_quote</code>) to validate it
            against <code className="mono">src/schemas/proposal.schema.json</code>{" "}
            and your active RFP constraints.
          </p>
          <form onSubmit={(e) => void handleImportSubmit(e)} className="field">
            <label htmlFor="proposal-json-input">Proposal JSON payload</label>
            <textarea
              id="proposal-json-input"
              className="mono"
              style={{ minHeight: 140 }}
              placeholder='{"proposal_id":"...", "provider_id":"...", "total_price": 350, ...}'
              value={rawJsonInput}
              onChange={(e) => setRawJsonInput(e.target.value)}
            />
            {importFeedback && (
              <div
                className={`form-feedback ${importFeedback.ok ? "ok" : "err"}`}
                role={importFeedback.ok ? "status" : "alert"}
              >
                {importFeedback.message}
              </div>
            )}
            <div className="btn-row" style={{ marginTop: 6 }}>
              <button type="submit" className="btn btn-primary">
                Validate &amp; record proposal
              </button>
            </div>
          </form>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="empty-state">
          <Scale size={28} aria-hidden="true" />
          <h2>No proposals stored yet</h2>
          <p>
            Request quotes through the <strong>Buyer Agent Runtime</strong> (with
            providers running via <code className="mono">node scripts/serve-all.mjs</code>
            ), import a raw quote JSON above, or click{" "}
            <strong>Load offline test fixtures</strong> to run the deterministic
            verifier against static positive &amp; negative fixtures (no fake
            network calls).
          </p>
        </div>
      ) : (
        <>
          <div className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginBottom: 12,
                flexWrap: "wrap",
              }}
            >
              <h2 style={{ margin: 0 }}>
                Comparison Table ({sorted.length})
              </h2>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <label htmlFor="sort-pref" className="field-hint">
                  Tie-breaker within status:
                </label>
                <select
                  id="sort-pref"
                  value={sortPref}
                  onChange={(e) => setSortPref(e.target.value as SortPreference)}
                  style={{
                    background: "var(--bg-base)",
                    color: "var(--text-primary)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 6,
                    padding: "5px 9px",
                    fontSize: 12.5,
                  }}
                >
                  <option value="price_asc">Lowest price first</option>
                  <option value="delivery_asc">Fastest delivery first</option>
                </select>
              </div>
            </div>

            <div className="notice notice-info" style={{ marginBottom: 12 }}>
              <div className="notice-left">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  Ranking order is deterministic and transparent: hard-constraint
                  matches first, then needs clarification, not verified, and fails
                  constraint. <strong>No hidden LLM score is used.</strong>
                </span>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Total</th>
                    <th>Delivery</th>
                    <th>Deliverables</th>
                    <th>Comm. Rights</th>
                    <th>Source Files</th>
                    <th>Revisions</th>
                    <th>Evidence</th>
                    <th>Constraint Result</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(({ proposal, report }) => {
                    const meta = statusBadgeMeta(report.overallStatus);
                    const isSelected = selected?.proposal.id === proposal.id;
                    const includedDeliv = proposal.deliverables.filter(
                      (d) => d.included,
                    ).length;

                    return (
                      <tr
                        key={proposal.id}
                        style={
                          isSelected
                            ? { background: "rgba(14, 116, 144, 0.14)" }
                            : undefined
                        }
                      >
                        <td>
                          <strong>{proposal.providerLabel}</strong>
                          <div className="field-hint">
                            {proposal.fictionalDemo ? "Fictional demo · " : ""}
                            {proposal.sourceMode === "offline_test_fixture"
                              ? "Offline test fixture"
                              : proposal.sourceMode === "live_provider_response"
                                ? "Live provider response"
                                : "Manual import"}
                          </div>
                        </td>
                        <td className="mono">
                          {proposal.totalPrice !== null
                            ? `${proposal.totalPrice} ${proposal.currency}`
                            : "missing"}
                        </td>
                        <td className="mono">
                          {proposal.delivery.value !== null && proposal.delivery.unit
                            ? `${proposal.delivery.value} ${proposal.delivery.unit === "calendar_days" ? "cal d" : "bus d"}`
                            : "missing"}
                        </td>
                        <td>
                          {includedDeliv}/{proposal.deliverables.length}
                        </td>
                        <td>
                          {proposal.commercialRights.included === true
                            ? "Yes"
                            : proposal.commercialRights.included === false
                              ? "No"
                              : "Missing"}
                        </td>
                        <td>
                          {proposal.sourceFiles.included === true
                            ? "Yes"
                            : proposal.sourceFiles.included === false
                              ? "No"
                              : "Missing"}
                        </td>
                        <td>{proposal.revisionsIncluded ?? "—"}</td>
                        <td>
                          <StatusBadge
                            variant={
                              report.evidenceCompleteness === "complete"
                                ? "ok"
                                : report.evidenceCompleteness === "partial"
                                  ? "warn"
                                  : "neutral"
                            }
                          >
                            {report.evidenceCompleteness}
                          </StatusBadge>
                        </td>
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            <StatusBadge variant={meta.variant} icon={meta.icon}>
                              {statusDisplayLabel(report.overallStatus)}
                            </StatusBadge>
                            {report.llmOverridePrevented && (
                              <StatusBadge
                                variant="warn"
                                icon={<ShieldAlert size={11} aria-hidden="true" />}
                              >
                                LLM override blocked
                              </StatusBadge>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="btn-row">
                            <button
                              type="button"
                              className="btn"
                              onClick={() => setSelectedId(proposal.id)}
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => onReviewAgreement(proposal.id)}
                            >
                              Review
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger"
                              aria-label={`Remove ${proposal.providerLabel} proposal`}
                              onClick={() => void onDeleteProposal(proposal.id)}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {selected && <ProposalDetailsCard entry={selected} />}
        </>
      )}
    </>
  );
}

function ProposalDetailsCard({ entry }: { entry: VerifiedProposalEntry }) {
  const { proposal, report } = entry;
  const [showRaw, setShowRaw] = useState(false);
  const meta = statusBadgeMeta(report.overallStatus);

  return (
    <div className="card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <div>
          <h2 style={{ marginBottom: 4 }}>
            Verification Report: {proposal.providerLabel}
          </h2>
          <span className="field-hint mono">
            proposal_id: {proposal.proposalId} · checks: {report.passedCount} pass /{" "}
            {report.failedCount} fail / {report.warningCount} warn /{" "}
            {report.notCheckedCount} not_checked
          </span>
        </div>
        <StatusBadge variant={meta.variant} icon={meta.icon}>
          {statusDisplayLabel(report.overallStatus)}
        </StatusBadge>
      </div>

      {report.llmOverridePrevented && proposal.untrustedNarrativeSummary && (
        <div className="notice" style={{ marginBottom: 14 }}>
          <div className="notice-left">
            <ShieldAlert size={18} aria-hidden="true" />
            <span>
              <strong>Untrusted LLM narrative blocked from overriding failed check:</strong>{" "}
              <em>&ldquo;{proposal.untrustedNarrativeSummary}&rdquo;</em>.
              Authoritative deterministic checks remain{" "}
              <strong>{statusDisplayLabel(report.overallStatus)}</strong>.
            </span>
          </div>
        </div>
      )}

      <div className="table-wrap" style={{ marginBottom: 16 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Check</th>
              <th>Status</th>
              <th>Expected</th>
              <th>Actual</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {report.checks.map((check) => (
              <tr key={check.code}>
                <td>
                  <strong className="mono">{check.code}</strong>
                  <div className="field-hint">{check.label}</div>
                </td>
                <td>
                  <StatusBadge
                    variant={
                      check.status === "pass"
                        ? "ok"
                        : check.status === "fail"
                          ? "err"
                          : check.status === "warning"
                            ? "warn"
                            : "neutral"
                    }
                  >
                    {check.status}
                  </StatusBadge>
                </td>
                <td className="mono">{check.expected ?? "—"}</td>
                <td className="mono">{check.actual ?? "—"}</td>
                <td>{check.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid-2" style={{ marginBottom: 14 }}>
        <div className="card card-elevated">
          <h2>Exclusions &amp; Assumptions</h2>
          <p className="field-hint" style={{ marginBottom: 6 }}>
            Exclusions:
          </p>
          <ul style={{ margin: "0 0 10px", paddingLeft: 18, fontSize: 13 }}>
            {proposal.exclusions.length === 0 ? (
              <li>None listed</li>
            ) : (
              proposal.exclusions.map((ex) => <li key={ex}>{ex}</li>)
            )}
          </ul>
          <p className="field-hint" style={{ marginBottom: 6 }}>
            Clarifications needed:
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
            {proposal.clarificationsNeeded.length === 0 ? (
              <li>None</li>
            ) : (
              proposal.clarificationsNeeded.map((c) => <li key={c}>{c}</li>)
            )}
          </ul>
        </div>

        <div className="card card-elevated">
          <h2>Line Items &amp; Expiry</h2>
          <ul style={{ margin: "0 0 10px", paddingLeft: 18, fontSize: 13 }}>
            {proposal.lineItems.length === 0 ? (
              <li>No line items</li>
            ) : (
              proposal.lineItems.map((item, idx) => (
                <li key={`${item.label}-${idx}`} className="mono">
                  {item.label}: {item.quantity} × {item.unitPrice} = {item.amount}{" "}
                  {proposal.currency}
                </li>
              ))
            )}
          </ul>
          <p className="field-hint">
            Valid until:{" "}
            <span className="mono">{proposal.expiresAt ?? "Not declared"}</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        className="btn"
        onClick={() => setShowRaw((prev) => !prev)}
      >
        {showRaw ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
        <span>{showRaw ? "Hide raw structured proposal JSON" : "Show raw structured proposal JSON"}</span>
      </button>

      {showRaw && (
        <pre
          className="mono"
          style={{
            marginTop: 10,
            padding: 12,
            background: "var(--bg-base)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 6,
            overflowX: "auto",
            maxHeight: 320,
          }}
        >
          {JSON.stringify(proposal.rawStructuredResponse, null, 2)}
        </pre>
      )}
    </div>
  );
}
