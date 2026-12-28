# @agentcontract/agentic-handshake-inspector

A small, zero-dependency, browser- and Node-compatible library for discovering, fetching, validating, and summarizing public **Open Agentic Web** `agent-manifest.json` and resolved Neuro SAN HOCON `.network.json` files.

> **Important:** These function names (`inspectAgentSite`, `fetchManifest`, `resolveNetwork`, `validateNetwork`, `summarizeCapabilities`, `createInspectionReport`) are AgentContract package APIs — **not** replacements for the official Open Agentic Web protocol.

## Security Guarantees
- **No secret handling:** Every fetch uses `credentials: "omit"` and never sends `Authorization` headers or cookies.
- **No peer code execution:** Reads and validates JSON data only; never executes remote scripts, `eval()`, or dynamic imports.
- **Consent callback:** Supply `onBeforeFetch` to require explicit user confirmation before contacting an origin (re-invoked on cross-origin redirects).
- **Bounded reads:** Configurable `timeoutMs` (default `10000`) and `maxBytes` (default `2 MiB`).
- **Honest trust labels:** Valid JSON and declared capabilities do **not** prove real-world business identity, legitimacy, or honesty.

## Quick Start

```ts
import { inspectAgentSite, createInspectionReport } from "@agentcontract/agentic-handshake-inspector";

const result = await inspectAgentSite("https://your-site.example/your_network", {
  timeoutMs: 8000,
  onBeforeFetch: async ({ origin, purpose }) =>
    confirm(`Allow fetching ${origin} to ${purpose}?`),
});

console.log(createInspectionReport(result));
```

## Examples
- [examples/vanilla.html](./examples/vanilla.html) — standalone browser usage with no framework.
- [examples/react-usage.md](./examples/react-usage.md) — minimal React hook integration.

## License
Apache-2.0.
