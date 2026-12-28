import { Bot } from "lucide-react";

interface AssistantPanelProps {
  statusMessage: string;
}

/**
 * Persistent mount for the unchanged official Open Agentic Web browser runtime.
 * Keeping this component mounted across navigation preserves the active chat session
 * and runtime BYOK configuration.
 */
export function AssistantPanel({ statusMessage }: AssistantPanelProps) {
  return (
    <aside
      id="assistant"
      className="assistant-pane"
      aria-labelledby="assistant-heading"
    >
      <div className="assistant-head">
        <h2 id="assistant-heading">
          <Bot size={16} aria-hidden="true" />
          <span>Buyer Agent Runtime</span>
        </h2>
        <p className="assistant-note">
          Runs <code className="mono">agentcontract</code> locally in your browser
          using the official runtime. Messages and local workspace state are sent
          only to the LLM router you configure below.
        </p>
        <p id="assistant-status" className="assistant-status" role="status">
          {statusMessage}
        </p>
      </div>

      <div id="agent-app">
        <div data-ns-slot="header" />
        <div className="assistant-panels">
          <div data-ns-slot="chat" />
          <div data-ns-slot="agents" />
        </div>
        <div data-ns-slot="settings" />
      </div>
    </aside>
  );
}
