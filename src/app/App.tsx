import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  FileSignature,
  FileText,
  Globe,
  LayoutDashboard,
  Scale,
  SearchCode,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { AgreementView } from "../components/AgreementView";
import { AssistantPanel } from "../components/AssistantPanel";
import { InspectorView } from "../components/InspectorView";
import { ProposalsView } from "../components/ProposalsView";
import { StatusBadge } from "../components/StatusBadge";
import {
  buildAgreementSnapshot,
  type FullAgreementSnapshot,
} from "../features/agreement/snapshot";
import { normalizeProposal } from "../features/proposals/normalizer";
import { sortVerifiedProposals } from "../features/proposals/comparison";
import type { VerifiedProposalEntry } from "../features/proposals/types";
import { FICTIONAL_DEMO_PROVIDERS } from "../features/providers/demoProviders";
import {
  applyRfpDraftPatch,
  createEmptyRfpDraft,
  createExampleScenarioDraft,
  validateRfpForSave,
} from "../features/rfp/defaults";
import { verifyProposal } from "../features/verification/verifier";
import {
  ActivityView,
  OverviewView,
  ProvidersView,
  RfpView,
  SettingsView,
} from "../pages/WorkspaceViews";
import { bootAgentRuntime } from "../services/runtimeMount";
import {
  appendAgentEvent,
  clearAllLocalData,
  clearProposalsAndChecks,
  deleteAgreementSnapshot,
  deleteProposalAndChecks,
  deleteRfpSession,
  getStoreCounts,
  listAgentEvents,
  listAgreementSnapshots,
  listProposals,
  listRfpSessions,
  putAgreementSnapshot,
  putProposal,
  putRfpSession,
  putVerificationChecks,
} from "../storage/indexedDb";
import { loadUiPreferences, saveUiPreferences } from "../storage/preferences";
import type {
  AgentEventRecord,
  NavTab,
  PageController,
  ProposalRecord,
  RfpDraft,
  RfpSession,
  RuntimeBootState,
  UiPreferences,
  WorkspaceStateSnapshot,
} from "../types/domain";
import fixtureValidPixelnest from "../../tests/fixtures/valid_pixelnest.json";
import fixtureOverBudget from "../../tests/fixtures/over_budget.json";
import fixtureDeadlineMismatch from "../../tests/fixtures/deadline_mismatch.json";
import fixtureRightsMissing from "../../tests/fixtures/commercial_rights_missing.json";
import fixtureInvalidCurrency from "../../tests/fixtures/invalid_currency.json";
import fixtureMalformed from "../../tests/fixtures/malformed_proposal.json";
import fixtureUndeclaredCap from "../../tests/fixtures/capability_not_declared.json";
import fixtureMathMismatch from "../../tests/fixtures/line_item_math_mismatch.json";
import fixtureSourceMissing from "../../tests/fixtures/source_files_missing.json";

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  phaseBadge?: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "rfp", label: "New RFP", icon: FileText },
  { id: "providers", label: "Provider Network", phaseBadge: "P3", icon: Globe },
  { id: "proposals", label: "Proposals", phaseBadge: "P4", icon: Scale },
  { id: "agreement", label: "Agreement", phaseBadge: "P5", icon: FileSignature },
  { id: "inspector", label: "Spec Inspector", phaseBadge: "P6", icon: SearchCode },
  { id: "activity", label: "Activity Log", icon: Activity },
  { id: "settings", label: "Settings", icon: Settings },
];

function createEventId(): string {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `evt-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function App() {
  const [prefs, setPrefs] = useState<UiPreferences>(() => loadUiPreferences());
  const [draft, setDraft] = useState<RfpDraft>(() => createEmptyRfpDraft());
  const [savedSessions, setSavedSessions] = useState<RfpSession[]>([]);
  const [proposalRecords, setProposalRecords] = useState<ProposalRecord[]>([]);
  const [snapshots, setSnapshots] = useState<FullAgreementSnapshot[]>([]);
  const [selectedAgreementProposalId, setSelectedAgreementProposalId] = useState<string | null>(null);
  const [events, setEvents] = useState<AgentEventRecord[]>([]);
  const [storeCounts, setStoreCounts] = useState<Record<string, number>>({});
  const [runtimeState, setRuntimeState] = useState<RuntimeBootState>("idle");
  const [runtimeMessage, setRuntimeMessage] = useState<string>(
    "Connecting the official browser runtime…",
  );
  const [formFeedback, setFormFeedback] = useState<{
    kind: "ok" | "err";
    message: string;
  } | null>(null);

  const sessionIdRef = useRef<string>(createEventId());
  const draftRef = useRef<RfpDraft>(draft);
  const savedSessionsRef = useRef<RfpSession[]>(savedSessions);
  const proposalRecordsRef = useRef<ProposalRecord[]>(proposalRecords);
  const runtimeStateRef = useRef<RuntimeBootState>(runtimeState);

  draftRef.current = draft;
  savedSessionsRef.current = savedSessions;
  proposalRecordsRef.current = proposalRecords;
  runtimeStateRef.current = runtimeState;

  const verifiedEntries: VerifiedProposalEntry[] = proposalRecords.map((rec) => {
    const normalized = normalizeProposal(rec.rawStructuredResponse, {
      providerNetworkUrl: rec.providerNetworkUrl,
      sourceMode: rec.sourceMode ?? "manual_import",
      untrustedNarrativeSummary: rec.untrustedNarrativeSummary,
    });
    normalized.id = rec.id;
    normalized.receivedAt = rec.receivedAt;
    const report = verifyProposal(normalized, {
      budgetAmount: draft.budgetAmount,
      currency: draft.currency,
      deadlineDays: draft.deadlineDays,
      deadlineUnit: draft.deadlineUnit,
      requiredDeliverables: draft.requiredDeliverables,
      mandatoryTerms: draft.mandatoryTerms,
    });
    return { proposal: normalized, report };
  });

  const refreshCounts = useCallback(async () => {
    try {
      setStoreCounts(await getStoreCounts());
    } catch (error) {
      console.error("Failed reading IndexedDB counts", error);
    }
  }, []);

  const recordEvent = useCallback(
    (entry: Omit<AgentEventRecord, "id" | "sessionId" | "timestamp">) => {
      const record: AgentEventRecord = {
        ...entry,
        id: createEventId(),
        sessionId: sessionIdRef.current,
        timestamp: new Date().toISOString(),
      };
      setEvents((prev) => [record, ...prev].slice(0, 200));
      void appendAgentEvent(record)
        .then(() => refreshCounts())
        .catch((err) => console.error("Failed persisting event", err));
    },
    [refreshCounts],
  );

  // Persist non-sensitive UI preferences only.
  useEffect(() => {
    saveUiPreferences(prefs);
  }, [prefs]);

  // Hydrate real local state from IndexedDB.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [loadedSessions, loadedProposals, loadedSnapshots, loadedEvents, counts] =
          await Promise.all([
            listRfpSessions(),
            listProposals(),
            listAgreementSnapshots(),
            listAgentEvents(),
            getStoreCounts(),
          ]);
        if (!active) return;
        setSavedSessions(loadedSessions);
        setProposalRecords(loadedProposals);
        setSnapshots(
          loadedSnapshots.filter(
            (s): s is FullAgreementSnapshot =>
              typeof s.proposalDigest === "string" && s.termsSnapshot !== undefined,
          ),
        );
        setEvents(loadedEvents);
        setStoreCounts(counts);
      } catch (error) {
        console.error("Failed loading IndexedDB state", error);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const saveDraftNow = useCallback(
    async (sourceAgent: string) => {
      const current = draftRef.current;
      const check = validateRfpForSave(current);
      if (!check.ok) {
        setFormFeedback({ kind: "err", message: check.reason });
        recordEvent({
          eventType: "action.refused",
          sourceAgent,
          destinationOrigin: window.location.origin,
          networkName: "agentcontract",
          actionName: "save_rfp_draft",
          status: "warning",
          safeSummary: `save_rfp_draft refused: ${check.reason}`,
        });
        return check;
      }

      const now = new Date().toISOString();
      const session: RfpSession = {
        id: createEventId(),
        createdAt: now,
        updatedAt: now,
        title: current.title.trim() || "Untitled RFP",
        requestText: current.requestText.trim(),
        category: current.category,
        budgetMaximum: current.budgetAmount!,
        currency: current.currency,
        deadlineDays: current.deadlineDays,
        deadlineUnit: current.deadlineUnit,
        requiredDeliverables: [...current.requiredDeliverables],
        mandatoryTerms: [...current.mandatoryTerms],
        preferences: [...current.preferences],
        status: "draft",
        selectedProviderNetworkUrls: [],
      };

      await putRfpSession(session);
      const updatedList = await listRfpSessions();
      setSavedSessions(updatedList);
      await refreshCounts();

      setFormFeedback({
        kind: "ok",
        message: `Saved "${session.title}" locally in IndexedDB.`,
      });
      recordEvent({
        eventType: "storage.saved",
        sourceAgent,
        destinationOrigin: window.location.origin,
        networkName: "agentcontract",
        actionName: "save_rfp_draft",
        status: "ok",
        safeSummary: `Saved RFP draft "${session.title}" (${session.budgetMaximum} ${session.currency}) to IndexedDB.`,
      });

      return {
        ok: true as const,
        id: session.id,
        savedAt: now,
        totalSavedSessions: updatedList.length,
      };
    },
    [recordEvent, refreshCounts],
  );

  const persistAndVerifyProposal = useCallback(
    async (
      rawPayload: unknown,
      sourceMode: ProposalRecord["sourceMode"],
      providerNetworkUrl: string,
      untrustedNarrativeSummary: string | undefined,
      sourceAgent: string,
    ) => {
      const normalized = normalizeProposal(rawPayload, {
        providerNetworkUrl,
        sourceMode,
        untrustedNarrativeSummary,
      });
      const currentDraft = draftRef.current;
      const report = verifyProposal(normalized, {
        budgetAmount: currentDraft.budgetAmount,
        currency: currentDraft.currency,
        deadlineDays: currentDraft.deadlineDays,
        deadlineUnit: currentDraft.deadlineUnit,
        requiredDeliverables: currentDraft.requiredDeliverables,
        mandatoryTerms: currentDraft.mandatoryTerms,
      });

      const recordId =
        normalized.proposalId && normalized.proposalId !== "missing" && normalized.proposalId !== "unparseable"
          ? `${normalized.providerId}-${normalized.proposalId}`
          : createEventId();

      const record: ProposalRecord = {
        id: recordId,
        rfpSessionId: sessionIdRef.current,
        providerNetworkUrl,
        receivedAt: new Date().toISOString(),
        sourceMode,
        untrustedNarrativeSummary: normalized.untrustedNarrativeSummary,
        rawStructuredResponse: rawPayload,
      };

      await putProposal(record);
      await putVerificationChecks(
        report.checks.map((check) => ({
          id: `${recordId}:${check.code}`,
          proposalId: recordId,
          checkCode: check.code,
          status: check.status,
          message: check.message,
          checkedAt: check.checkedAt,
        })),
      );
      setProposalRecords(await listProposals());
      await refreshCounts();

      const failedChecks = report.checks
        .filter((c) => c.status === "fail")
        .map((c) => `${c.code}: ${c.message}`);

      recordEvent({
        eventType: "action.write",
        sourceAgent,
        destinationOrigin: window.location.origin,
        networkName: "agentcontract",
        actionName: "record_proposal",
        status: report.failedCount > 0 ? "warning" : "ok",
        safeSummary: `Verified ${normalized.providerLabel} (${normalized.proposalId}): ${report.overallStatus} (${report.passedCount} pass, ${report.failedCount} fail, ${report.warningCount} warn).`,
      });

      return {
        ok: true as const,
        proposalId: normalized.proposalId,
        overallStatus: report.overallStatus,
        failedChecks,
        passedCount: report.passedCount,
        failedCount: report.failedCount,
        warningCount: report.warningCount,
      };
    },
    [recordEvent, refreshCounts],
  );

  // Register the live page controller used by public/site-actions.js so UI and agent share
  // one deterministic set of rules and live React state.
  useEffect(() => {
    const controller: PageController = {
      getState: (): WorkspaceStateSnapshot => {
        const snapshot: WorkspaceStateSnapshot = {
          ok: true,
          phase: "phase_3_provider_sites",
          networkName: "agentcontract",
          frontAgent: "buyer_coordinator",
          runtimeState: runtimeStateRef.current,
          draft: draftRef.current,
          savedSessionCount: savedSessionsRef.current.length,
          savedSessionsSummary: savedSessionsRef.current.slice(0, 10).map((s) => ({
            id: s.id,
            title: s.title,
            budgetMaximum: s.budgetMaximum,
            currency: s.currency,
            status: s.status,
            updatedAt: s.updatedAt,
          })),
          proposalCount: proposalRecordsRef.current.length,
          fictionalDemoProviders: FICTIONAL_DEMO_PROVIDERS.map((p) => ({
            displayName: p.displayName,
            networkName: p.networkName,
            networkUrl: p.networkUrl,
            pageUrl: p.pageUrl,
            sharedCapabilities: p.sharedCapabilities,
            personaSummary: p.personaSummary,
            fictionalDemo: true,
            status: "not_contacted",
            note: "Fictional demo provider on an independent local origin. Requires explicit buyer consent card before contact.",
          })),
          externalNetworkNote:
            "Phase 3 buyer site allows only the 4 fictional demo provider origins in allowed_peers (peer_policy.mode='closed'). No provider is contacted without buyer consent.",
        };
        recordEvent({
          eventType: "action.read",
          sourceAgent: "buyer_coordinator",
          destinationOrigin: window.location.origin,
          networkName: "agentcontract",
          actionName: "get_workspace_state",
          status: "ok",
          safeSummary: `Read workspace state (${snapshot.savedSessionCount} saved draft(s), 0 proposals).`,
        });
        return snapshot;
      },
      updateRfpDraft: (args) => {
        const res = applyRfpDraftPatch(draftRef.current, args);
        if (!res.ok) {
          recordEvent({
            eventType: "action.refused",
            sourceAgent: "buyer_agent",
            destinationOrigin: window.location.origin,
            networkName: "agentcontract",
            actionName: "update_rfp_draft",
            status: "warning",
            safeSummary: `update_rfp_draft refused: ${res.reason}`,
          });
          return res;
        }
        draftRef.current = res.draft;
        setDraft(res.draft);
        setFormFeedback({
          kind: "ok",
          message: "Draft updated by the buyer agent.",
        });
        recordEvent({
          eventType: "action.write",
          sourceAgent: "buyer_agent",
          destinationOrigin: window.location.origin,
          networkName: "agentcontract",
          actionName: "update_rfp_draft",
          status: "ok",
          safeSummary: `Updated RFP draft fields: ${Object.keys(args).join(", ") || "none"}.`,
        });
        return { ok: true, draft: res.draft };
      },
      saveRfpDraft: () => saveDraftNow("buyer_agent"),
      recordProposal: async (args) =>
        persistAndVerifyProposal(
          args.proposal,
          "live_provider_response",
          args.providerNetworkUrl ?? "",
          args.untrustedNarrativeSummary,
          "buyer_agent",
        ),
      getComparisonSummary: () => {
        const currentDraft = draftRef.current;
        const computed = sortVerifiedProposals(
          proposalRecordsRef.current.map((rec) => {
            const norm = normalizeProposal(rec.rawStructuredResponse, {
              providerNetworkUrl: rec.providerNetworkUrl,
              sourceMode: rec.sourceMode ?? "manual_import",
              untrustedNarrativeSummary: rec.untrustedNarrativeSummary,
            });
            norm.id = rec.id;
            const rep = verifyProposal(norm, {
              budgetAmount: currentDraft.budgetAmount,
              currency: currentDraft.currency,
              deadlineDays: currentDraft.deadlineDays,
              deadlineUnit: currentDraft.deadlineUnit,
              requiredDeliverables: currentDraft.requiredDeliverables,
              mandatoryTerms: currentDraft.mandatoryTerms,
            });
            return { proposal: norm, report: rep };
          }),
        );
        return {
          ok: true,
          count: computed.length,
          proposals: computed.map(({ proposal, report }) => ({
            proposalId: proposal.proposalId,
            providerLabel: proposal.providerLabel,
            totalPrice: proposal.totalPrice,
            currency: proposal.currency,
            deliveryDays: proposal.delivery.value,
            deliveryUnit: proposal.delivery.unit,
            commercialRightsIncluded: proposal.commercialRights.included,
            sourceFilesIncluded: proposal.sourceFiles.included,
            overallStatus: report.overallStatus,
            failedChecks: report.checks
              .filter((c) => c.status === "fail")
              .map((c) => `${c.code}: ${c.message}`),
            warningChecks: report.checks
              .filter((c) => c.status === "warning")
              .map((c) => `${c.code}: ${c.message}`),
            llmOverridePrevented: report.llmOverridePrevented,
            sourceMode: proposal.sourceMode,
          })),
        };
      },
    };

    globalThis.__agentContractPage = controller;
    return () => {
      if (globalThis.__agentContractPage === controller) {
        globalThis.__agentContractPage = undefined;
      }
    };
  }, [persistAndVerifyProposal, recordEvent, saveDraftNow]);

  // Boot the official unchanged Open Agentic Web browser runtime once after mount.
  useEffect(() => {
    void bootAgentRuntime({
      onStateChange: (state, message) => {
        setRuntimeState(state);
        setRuntimeMessage(message);
      },
      onEvent: recordEvent,
    });
  }, [recordEvent]);

  const handleManualDraftChange = (patch: Partial<RfpDraft>) => {
    setFormFeedback(null);
    setDraft((prev) => ({
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleDeleteSession = async (id: string) => {
    await deleteRfpSession(id);
    setSavedSessions(await listRfpSessions());
    await refreshCounts();
  };

  const handleClearLocalData = async () => {
    await clearAllLocalData();
    setSavedSessions([]);
    setProposalRecords([]);
    setSnapshots([]);
    setSelectedAgreementProposalId(null);
    setEvents([]);
    await refreshCounts();
    recordEvent({
      eventType: "storage.cleared",
      sourceAgent: "buyer",
      destinationOrigin: window.location.origin,
      networkName: "agentcontract",
      actionName: "clear_local_data",
      status: "ok",
      safeSummary: "Cleared all local AgentContract IndexedDB stores.",
    });
  };

  const handleLoadOfflineFixtures = async () => {
    // Load the §1.9 example scenario if no budget constraint is set yet.
    if (draftRef.current.budgetAmount === null) {
      const example = createExampleScenarioDraft();
      draftRef.current = example;
      setDraft(example);
    }
    const fixtures = [
      fixtureValidPixelnest,
      fixtureOverBudget,
      fixtureDeadlineMismatch,
      fixtureRightsMissing,
      fixtureInvalidCurrency,
      fixtureMalformed,
      fixtureUndeclaredCap,
      fixtureMathMismatch,
      fixtureSourceMissing,
    ];
    for (const fixture of fixtures) {
      await persistAndVerifyProposal(
        fixture,
        "offline_test_fixture",
        "offline://tests/fixtures",
        undefined,
        "offline_fixture_loader",
      );
    }
  };

  const handleImportProposalJson = async (rawJson: string) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch (error) {
      return {
        ok: false,
        message: `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    const res = await persistAndVerifyProposal(
      parsed,
      "manual_import",
      "manual://pasted-json",
      undefined,
      "buyer",
    );
    return {
      ok: true,
      message: `Verified proposal "${res.proposalId}" → ${res.overallStatus} (${res.passedCount} pass, ${res.failedCount} fail, ${res.warningCount} warn).`,
    };
  };

  const navigate = (tab: NavTab) => {
    setPrefs((prev) => ({ ...prev, activeTab: tab }));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={18} />
          </div>
          <div>
            <p className="brand-title">AgentContract</p>
            <p className="brand-subtitle">
              Open Agentic Web Challenge 2026
            </p>
          </div>
        </div>

        <div className="topbar-meta">
          <StatusBadge variant="info">Consent before contact</StatusBadge>
          <StatusBadge
            variant={
              runtimeState === "ready"
                ? "ok"
                : runtimeState === "needs_key"
                  ? "warn"
                  : runtimeState === "error"
                    ? "err"
                    : "neutral"
            }
          >
            Runtime: {runtimeState}
          </StatusBadge>
          <button
            type="button"
            className="btn"
            onClick={() => navigate("settings")}
          >
            <Settings size={14} aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      <div className="body-grid">
        <nav className="nav-rail" aria-label="Workspace navigation">
          <div className="nav-section-label">Procurement</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = prefs.activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => navigate(item.id)}
              >
                <span className="nav-btn-left">
                  <Icon size={15} aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.phaseBadge && (
                  <span className="nav-pill">{item.phaseBadge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <main className="main-pane">
          {prefs.activeTab === "overview" && (
            <OverviewView
              runtimeState={runtimeState}
              savedSessions={savedSessions}
              providers={FICTIONAL_DEMO_PROVIDERS}
              events={events}
              showFictionalNotice={prefs.showFictionalNotice}
              onDismissNotice={() =>
                setPrefs((prev) => ({ ...prev, showFictionalNotice: false }))
              }
              onNavigate={navigate}
              onLoadExample={() => {
                setDraft(createExampleScenarioDraft());
                setFormFeedback({
                  kind: "ok",
                  message: "Loaded example scenario from documentation §1.9.",
                });
              }}
            />
          )}

          {prefs.activeTab === "rfp" && (
            <RfpView
              draft={draft}
              savedSessions={savedSessions}
              feedback={formFeedback}
              onChangeDraft={handleManualDraftChange}
              onLoadExample={() => {
                setDraft(createExampleScenarioDraft());
                setFormFeedback({
                  kind: "ok",
                  message: "Loaded example scenario from documentation §1.9.",
                });
              }}
              onResetDraft={() => {
                setDraft(createEmptyRfpDraft());
                setFormFeedback(null);
              }}
              onSaveDraft={() => void saveDraftNow("buyer")}
              onDeleteSession={(id) => void handleDeleteSession(id)}
            />
          )}

          {prefs.activeTab === "providers" && (
            <ProvidersView providers={FICTIONAL_DEMO_PROVIDERS} />
          )}

          {prefs.activeTab === "proposals" && (
            <ProposalsView
              draft={draft}
              entries={verifiedEntries}
              onLoadExampleRfp={() => setDraft(createExampleScenarioDraft())}
              onLoadOfflineFixtures={handleLoadOfflineFixtures}
              onImportProposalJson={handleImportProposalJson}
              onReviewAgreement={(proposalId) => {
                setSelectedAgreementProposalId(proposalId);
                navigate("agreement");
              }}
              onDeleteProposal={async (id) => {
                await deleteProposalAndChecks(id);
                setProposalRecords(await listProposals());
                await refreshCounts();
              }}
              onClearProposals={async () => {
                await clearProposalsAndChecks();
                setProposalRecords([]);
                await refreshCounts();
              }}
            />
          )}

          {prefs.activeTab === "agreement" && (
            <AgreementView
              draft={draft}
              entries={verifiedEntries}
              selectedProposalId={selectedAgreementProposalId}
              snapshots={snapshots}
              onSelectProposal={setSelectedAgreementProposalId}
              onApproveAndCreateSnapshot={async (entry, exportFormat) => {
                const snap = await buildAgreementSnapshot(entry, {
                  title: draft.title,
                  budgetAmount: draft.budgetAmount,
                  currency: draft.currency,
                }, { exportFormat });
                await putAgreementSnapshot(snap);
                const fresh = await listAgreementSnapshots();
                setSnapshots(
                  fresh.filter(
                    (s): s is FullAgreementSnapshot =>
                      typeof s.proposalDigest === "string" && s.termsSnapshot !== undefined,
                  ),
                );
                await refreshCounts();
                recordEvent({
                  eventType: "storage.saved",
                  sourceAgent: "buyer",
                  destinationOrigin: window.location.origin,
                  networkName: "agentcontract",
                  actionName: "create_agreement_snapshot",
                  status: "ok",
                  safeSummary: `Recorded local acceptance snapshot ${snap.id} (digest ${snap.proposalDigest.slice(0, 12)}…, local_buyer_acceptance_record_only).`,
                });
                return snap;
              }}
              onDeleteSnapshot={async (id) => {
                await deleteAgreementSnapshot(id);
                const fresh = await listAgreementSnapshots();
                setSnapshots(
                  fresh.filter(
                    (s): s is FullAgreementSnapshot =>
                      typeof s.proposalDigest === "string" && s.termsSnapshot !== undefined,
                  ),
                );
                await refreshCounts();
              }}
              onNavigateToProposals={() => navigate("proposals")}
            />
          )}

          {prefs.activeTab === "inspector" && (
            <InspectorView onEvent={recordEvent} />
          )}

          {prefs.activeTab === "activity" && <ActivityView events={events} />}

          {prefs.activeTab === "settings" && (
            <SettingsView
              storeCounts={storeCounts}
              onClearLocalData={handleClearLocalData}
            />
          )}
        </main>

        <AssistantPanel statusMessage={runtimeMessage} />
      </div>
    </div>
  );
}

export default App;
