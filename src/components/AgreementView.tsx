import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSignature,
  Printer,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import {
  downloadSnapshotJson,
  verifySnapshotIntegrity,
  type FullAgreementSnapshot,
  type SnapshotIntegrityResult,
} from "../features/agreement/snapshot";
import { statusDisplayLabel } from "../features/proposals/comparison";
import type { VerifiedProposalEntry } from "../features/proposals/types";
import type { RfpDraft } from "../types/domain";

interface AgreementViewProps {
  draft: RfpDraft;
  entries: VerifiedProposalEntry[];
  selectedProposalId: string | null;
  snapshots: FullAgreementSnapshot[];
  onSelectProposal: (proposalId: string) => void;
  onApproveAndCreateSnapshot: (
    entry: VerifiedProposalEntry,
    exportFormat: "json" | "print_pdf",
  ) => Promise<FullAgreementSnapshot>;
  onDeleteSnapshot: (id: string) => Promise<void>;
  onNavigateToProposals: () => void;
}

export function AgreementView({
  draft,
  entries,
  selectedProposalId,
  snapshots,
  onSelectProposal,
  onApproveAndCreateSnapshot,
  onDeleteSnapshot,
  onNavigateToProposals,
}: AgreementViewProps) {
  const [confirmedLocalOnly, setConfirmedLocalOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [integrityMap, setIntegrityMap] = useState<
    Record<string, SnapshotIntegrityResult>
  >({});

  const selectedEntry =
    entries.find((e) => e.proposal.id === selectedProposalId) ??
    entries[0] ??
    null;

  // Reset unchecked approval box whenever the selected proposal changes (safety rule §2.4G).
  useEffect(() => {
    setConfirmedLocalOnly(false);
    setFeedback(null);
  }, [selectedEntry?.proposal.id]);

  // Continuously verify each saved snapshot's SHA-256 digest against live proposal terms.
  useEffect(() => {
    let active = true;
    void (async () => {
      const map: Record<string, SnapshotIntegrityResult> = {};
      for (const snap of snapshots) {
        const current = entries.find((e) => e.proposal.id === snap.proposalId);
        map[snap.id] = await verifySnapshotIntegrity(snap, current, {
          title: draft.title,
          budgetAmount: draft.budgetAmount,
          currency: draft.currency,
        });
      }
      if (active) setIntegrityMap(map);
    })();
    return () => {
      active = false;
    };
  }, [snapshots, entries, draft.title, draft.budgetAmount, draft.currency]);

  const handleApprove = async (format: "json" | "print_pdf") => {
    if (!selectedEntry || !confirmedLocalOnly) return;
    setSaving(true);
    setFeedback(null);
    try {
      const snap = await onApproveAndCreateSnapshot(selectedEntry, format);
      setConfirmedLocalOnly(false);
      if (format === "json") {
        downloadSnapshotJson(snap);
        setFeedback(
          `Saved local acceptance snapshot (${snap.proposalDigest.slice(0, 12)}…) and downloaded JSON export.`,
        );
      } else {
        setFeedback(
          `Saved local acceptance snapshot (${snap.proposalDigest.slice(0, 12)}…). Opening browser print dialog for PDF export.`,
        );
        window.setTimeout(() => window.print(), 100);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header no-print">
        <div>
          <h1>Agreement Review &amp; Local Snapshot</h1>
          <p>
            Review exact proposal terms before recording a local buyer acceptance
            snapshot bound with a SHA-256 digest. Exported snapshots are{" "}
            <strong>local buyer acceptance records only</strong> — never legally
            binding e-signatures, bookings, or payments.
          </p>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="empty-state no-print">
          <FileSignature size={28} aria-hidden="true" />
          <h2>No proposal available for review</h2>
          <p>
            Collect a provider quote or import/load test proposals on the{" "}
            <strong>Proposals</strong> tab first, then select one here to review
            and export a local snapshot.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onNavigateToProposals}
          >
            Go to Proposals
          </button>
        </div>
      ) : (
        selectedEntry && (
          <div id="agreement-print-sheet" className="card">
            <div
              className="no-print"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginBottom: 14,
                flexWrap: "wrap",
              }}
            >
              <label htmlFor="agreement-proposal-select" className="field-hint">
                Proposal under review:
              </label>
              <select
                id="agreement-proposal-select"
                value={selectedEntry.proposal.id}
                onChange={(e) => onSelectProposal(e.target.value)}
                style={{
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                  padding: "6px 10px",
                  fontSize: 13,
                  minWidth: 260,
                }}
              >
                {entries.map((item) => (
                  <option key={item.proposal.id} value={item.proposal.id}>
                    {item.proposal.providerLabel} —{" "}
                    {item.proposal.totalPrice ?? "?"} {item.proposal.currency} (
                    {statusDisplayLabel(item.report.overallStatus)})
                  </option>
                ))}
              </select>
            </div>

            <div className="notice" style={{ marginBottom: 14 }}>
              <div className="notice-left">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>
                  <strong>Legal scope notice:</strong> This MVP snapshot has{" "}
                  <code className="mono">
                    approvalMeaning: &quot;local_buyer_acceptance_record_only&quot;
                  </code>
                  . It is <strong>not</strong> a legal signature, does{" "}
                  <strong>not</strong> process payment, and does{" "}
                  <strong>not</strong> notify the provider.
                </span>
              </div>
            </div>

            {selectedEntry.report.overallStatus !== "meets_constraints" && (
              <div
                className="notice"
                style={{
                  marginBottom: 14,
                  borderColor: "var(--status-err-border)",
                  background: "var(--status-err-bg)",
                }}
              >
                <div className="notice-left">
                  <ShieldAlert size={18} aria-hidden="true" />
                  <span>
                    <strong>Deterministic verification warning:</strong> This
                    proposal currently evaluates to{" "}
                    <strong>
                      {statusDisplayLabel(selectedEntry.report.overallStatus)}
                    </strong>{" "}
                    ({selectedEntry.report.failedCount} failed,{" "}
                    {selectedEntry.report.warningCount} warning,{" "}
                    {selectedEntry.report.notCheckedCount} not_checked). Review
                    mismatches before approving locally.
                  </span>
                </div>
              </div>
            )}

            <h2 style={{ marginBottom: 10 }}>
              Reviewed Terms Snapshot — {selectedEntry.proposal.providerLabel}
            </h2>

            <dl className="kv-list" style={{ marginBottom: 16 }}>
              <dt>Buyer Request</dt>
              <dd>{draft.title.trim() || "Untitled RFP"}</dd>
              <dt>Provider Display Label</dt>
              <dd>
                {selectedEntry.proposal.providerLabel}{" "}
                {selectedEntry.proposal.fictionalDemo
                  ? "(Fictional demo provider — unverified)"
                  : "(Unverified display label)"}
              </dd>
              <dt>Proposal Version ID</dt>
              <dd className="mono">{selectedEntry.proposal.proposalId}</dd>
              <dt>Total Price &amp; Currency</dt>
              <dd className="mono">
                {selectedEntry.proposal.totalPrice !== null
                  ? `${selectedEntry.proposal.totalPrice} ${selectedEntry.proposal.currency}`
                  : "Not provided"}
              </dd>
              <dt>Delivery Estimate</dt>
              <dd className="mono">
                {selectedEntry.proposal.delivery.value !== null &&
                selectedEntry.proposal.delivery.unit
                  ? `${selectedEntry.proposal.delivery.value} ${selectedEntry.proposal.delivery.unit} (${selectedEntry.proposal.delivery.startRule || "start rule not stated"})`
                  : "Not provided"}
              </dd>
              <dt>Commercial Usage Rights</dt>
              <dd>
                {selectedEntry.proposal.commercialRights.included === true
                  ? `Included — ${selectedEntry.proposal.commercialRights.details}`
                  : selectedEntry.proposal.commercialRights.included === false
                    ? `Excluded — ${selectedEntry.proposal.commercialRights.details}`
                    : "Not stated"}
              </dd>
              <dt>Editable Source Files</dt>
              <dd>
                {selectedEntry.proposal.sourceFiles.included === true
                  ? `Included — ${selectedEntry.proposal.sourceFiles.details}`
                  : selectedEntry.proposal.sourceFiles.included === false
                    ? `Excluded — ${selectedEntry.proposal.sourceFiles.details}`
                    : "Not stated"}
              </dd>
              <dt>Revisions Included</dt>
              <dd>
                {selectedEntry.proposal.revisionsIncluded ?? "Not stated"}{" "}
                {selectedEntry.proposal.revisionsDetails
                  ? `(${selectedEntry.proposal.revisionsDetails})`
                  : ""}
              </dd>
              <dt>Deliverables</dt>
              <dd>
                {selectedEntry.proposal.deliverables.length === 0
                  ? "None listed"
                  : selectedEntry.proposal.deliverables
                      .map((d) => `${d.included ? "✓" : "✗"} ${d.name}`)
                      .join(" · ")}
              </dd>
              <dt>Exclusions</dt>
              <dd>
                {selectedEntry.proposal.exclusions.length === 0
                  ? "None stated"
                  : selectedEntry.proposal.exclusions.join("; ")}
              </dd>
              <dt>Assumptions</dt>
              <dd>
                {selectedEntry.proposal.assumptions.length === 0
                  ? "None stated"
                  : selectedEntry.proposal.assumptions.join("; ")}
              </dd>
              <dt>Quote Expiry</dt>
              <dd className="mono">
                {selectedEntry.proposal.expiresAt ?? "Not declared"}
              </dd>
              <dt>Cancellation / Refund</dt>
              <dd>Not provided by provider (never invented by AgentContract).</dd>
              <dt>Deterministic Status</dt>
              <dd>
                {statusDisplayLabel(selectedEntry.report.overallStatus)} (
                {selectedEntry.report.passedCount} pass /{" "}
                {selectedEntry.report.failedCount} fail /{" "}
                {selectedEntry.report.warningCount} warn)
              </dd>
            </dl>

            <div className="no-print" style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 14 }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  cursor: "pointer",
                  fontSize: 13.5,
                  color: "var(--text-primary)",
                  marginBottom: 14,
                }}
              >
                <input
                  type="checkbox"
                  checked={confirmedLocalOnly}
                  onChange={(e) => setConfirmedLocalOnly(e.target.checked)}
                  style={{ marginTop: 3, width: 16, height: 16 }}
                />
                <span>
                  I reviewed the exact terms above and understand this creates a{" "}
                  <strong>local buyer acceptance record only</strong> (not a legal
                  e-signature, payment, or provider notification).
                </span>
              </label>

              {feedback && (
                <div className="form-feedback ok" style={{ marginBottom: 12 }} role="status">
                  {feedback}
                </div>
              )}

              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!confirmedLocalOnly || saving}
                  onClick={() => void handleApprove("json")}
                >
                  <Download size={15} aria-hidden="true" />
                  <span>
                    {saving ? "Saving snapshot…" : "Approve and export snapshot (JSON)"}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!confirmedLocalOnly || saving}
                  onClick={() => void handleApprove("print_pdf")}
                >
                  <Printer size={15} aria-hidden="true" />
                  <span>Approve &amp; print / save PDF</span>
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {/* Saved Snapshots History */}
      <div className="card no-print">
        <h2>Saved Local Agreement Snapshots ({snapshots.length})</h2>
        {snapshots.length === 0 ? (
          <p style={{ marginTop: 8, color: "var(--text-muted)" }}>
            No approval snapshots saved yet.
          </p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Total</th>
                  <th>Approved At</th>
                  <th>SHA-256 Digest</th>
                  <th>Integrity</th>
                  <th>Export</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snap) => {
                  const integrity = integrityMap[snap.id];
                  return (
                    <tr key={snap.id}>
                      <td>
                        <strong>{snap.termsSnapshot.providerLabel}</strong>
                        <div className="field-hint mono">
                          {snap.termsSnapshot.proposalVersionId}
                        </div>
                      </td>
                      <td className="mono">
                        {snap.termsSnapshot.totalPrice ?? "?"}{" "}
                        {snap.termsSnapshot.currency}
                      </td>
                      <td className="mono">
                        {new Date(snap.buyerApprovalAt).toLocaleString()}
                      </td>
                      <td className="mono" title={snap.proposalDigest}>
                        {snap.proposalDigest.slice(0, 14)}…
                      </td>
                      <td>
                        {!integrity ? (
                          <StatusBadge variant="neutral">Checking…</StatusBadge>
                        ) : integrity.valid ? (
                          <StatusBadge
                            variant="ok"
                            icon={<CheckCircle2 size={12} aria-hidden="true" />}
                          >
                            Digest matches
                          </StatusBadge>
                        ) : (
                          <StatusBadge
                            variant="err"
                            icon={<XCircle size={12} aria-hidden="true" />}
                          >
                            {integrity.reason === "proposal_removed"
                              ? "Proposal removed"
                              : "Invalidated (terms changed)"}
                          </StatusBadge>
                        )}
                      </td>
                      <td>
                        <div className="btn-row">
                          <button
                            type="button"
                            className="btn"
                            onClick={() => downloadSnapshotJson(snap)}
                          >
                            <Download size={13} aria-hidden="true" />
                            <span>JSON</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            aria-label={`Delete snapshot ${snap.id}`}
                            onClick={() => void onDeleteSnapshot(snap.id)}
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
        )}
      </div>
    </>
  );
}
