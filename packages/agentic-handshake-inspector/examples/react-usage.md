# React Usage Example

```tsx
import { useState } from "react";
import {
  inspectAgentSite,
  createInspectionReport,
  type InspectionResult,
} from "@agentcontract/agentic-handshake-inspector";

export function QuickInspector() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<InspectionResult | null>(null);

  async function run() {
    const res = await inspectAgentSite(url, {
      timeoutMs: 8000,
      onBeforeFetch: async ({ origin, purpose }) =>
        window.confirm(`Allow GET to ${origin} for ${purpose}?`),
    });
    setResult(res);
  }

  return (
    <div>
      <input value={url} onChange={(e) => setUrl(e.target.value)} />
      <button onClick={run}>Inspect</button>
      {result && <pre>{createInspectionReport(result).summary}</pre>}
    </div>
  );
}
```
