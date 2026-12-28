import type { AgentEventRecord, RuntimeBootState } from "../types/domain";

export interface RuntimeConsentInfo {
  kind?: string;
  peerLabel?: string;
  peerOrigin?: string;
  requestText?: string;
}

interface BootedEngine {
  mockLLM?: boolean;
  publisherFundedLLM?: boolean;
  byokKey?: string;
  onConsent?: (info: RuntimeConsentInfo) => Promise<string>;
}

interface BootResult {
  engine: BootedEngine;
}

interface RuntimeCallbacks {
  onStateChange: (state: RuntimeBootState, message: string) => void;
  onEvent: (event: Omit<AgentEventRecord, "id" | "sessionId" | "timestamp">) => void;
}

const GREETING =
  "I can read your current workspace state, structure your service requirement into the RFP form, list the configured fictional demo providers, and save drafts locally in your browser. External provider origins are connected in Phase 3.";

let bootStarted = false;

function needsKey(engine: BootedEngine): boolean {
  return (
    !engine.mockLLM &&
    !engine.publisherFundedLLM &&
    (!engine.byokKey || engine.byokKey === "demo")
  );
}

function focusConsentCard(): void {
  const cards = document.querySelectorAll("#ns-msgs .ns-consent");
  const card = cards[cards.length - 1];
  const title = card?.querySelector(".ns-consent-title") as HTMLElement | null;
  if (!card || !title) return;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", title.textContent ?? "External origin consent");
  const active = document.activeElement;
  if (active && active !== document.body && !active.closest("#agent-app")) return;
  title.tabIndex = -1;
  title.focus();
}

function keepFocusInChat(): void {
  if (document.activeElement === document.body || document.activeElement === null) {
    (document.querySelector("#ns-input") as HTMLElement | null)?.focus();
  }
}

/**
 * Boots the unchanged official Open Agentic Web browser runtime copied into public/runtime/.
 * Guarantees the React workspace stays usable if boot fails or no BYOK key is configured yet.
 */
export async function bootAgentRuntime(callbacks: RuntimeCallbacks): Promise<void> {
  if (bootStarted) return;
  bootStarted = true;

  const siteBase = new URL("./", window.location.href).href;
  const runtimeUrl = new URL("runtime/index.js", siteBase).href;
  const workerUrl = new URL("runtime/sandbox-worker.js", siteBase).href;

  callbacks.onStateChange("booting", "Loading the official browser runtime…");
  callbacks.onEvent({
    eventType: "runtime.boot",
    sourceAgent: "ui",
    destinationOrigin: window.location.origin,
    networkName: "agentcontract",
    actionName: "boot",
    status: "ok",
    safeSummary: "Booting official Open Agentic Web runtime from ./runtime/index.js.",
  });

  try {
    // Runtime ES module lives verbatim in public/runtime/ (not bundled by Vite).
    const mod = (await import(/* @vite-ignore */ runtimeUrl)) as {
      boot: (
        selector: string,
        opts: { originUrl: string; sandboxWorkerUrl: string },
      ) => Promise<BootResult>;
    };

    const booted = await mod.boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: workerUrl,
    });

    const defaultConsent = booted.engine.onConsent;
    booted.engine.onConsent = async (info: RuntimeConsentInfo) => {
      const originLabel = String(info.peerOrigin ?? "unknown-origin");
      callbacks.onEvent({
        eventType: "consent.requested",
        sourceAgent: "buyer_coordinator",
        destinationOrigin: originLabel,
        networkName: "agentcontract",
        actionName: "consent",
        status: "needs_input",
        safeSummary: `Consent requested before contacting ${originLabel} (${String(info.peerLabel ?? "peer")}).`,
      });
      const answerPromise = defaultConsent
        ? defaultConsent(info)
        : Promise.resolve("decline");
      focusConsentCard();
      const decision = await answerPromise;
      callbacks.onEvent({
        eventType: "consent.decision",
        sourceAgent: "buyer",
        destinationOrigin: originLabel,
        networkName: "agentcontract",
        actionName: "consent",
        status: decision === "decline" ? "warning" : "ok",
        safeSummary: `Buyer answered "${decision}" for origin ${originLabel}.`,
      });
      keepFocusInChat();
      return decision;
    };

    const missingKey = needsKey(booted.engine);
    if (missingKey) {
      callbacks.onStateChange(
        "needs_key",
        "Runtime ready. Add your own LLM API key in AI model settings below to run live turns.",
      );
      callbacks.onEvent({
        eventType: "runtime.needs_key",
        sourceAgent: "runtime",
        destinationOrigin: window.location.origin,
        networkName: "agentcontract",
        actionName: "byok_check",
        status: "needs_input",
        safeSummary:
          "No BYOK LLM credential configured yet. Credentials stay with your selected router only.",
      });
    } else {
      const firstBot = document.querySelector("#ns-msgs .ns-msg.bot");
      if (firstBot) firstBot.textContent = GREETING;
      callbacks.onStateChange("ready", "Assistant connected to this workspace.");
      callbacks.onEvent({
        eventType: "runtime.ready",
        sourceAgent: "runtime",
        destinationOrigin: window.location.origin,
        networkName: "agentcontract",
        actionName: "boot",
        status: "ok",
        safeSummary: "Official browser runtime connected to buyer network 'agentcontract'.",
      });
    }
  } catch (error) {
    bootStarted = false;
    const detail = error instanceof Error ? error.message : String(error);
    callbacks.onStateChange(
      "error",
      "The assistant runtime could not load. You can still use the workspace directly.",
    );
    callbacks.onEvent({
      eventType: "runtime.error",
      sourceAgent: "runtime",
      destinationOrigin: window.location.origin,
      networkName: "agentcontract",
      actionName: "boot",
      status: "error",
      safeSummary: `Runtime boot failed: ${detail.slice(0, 240)}`,
    });
    console.error("Assistant startup failed", error);
  }
}
