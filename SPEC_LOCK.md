# Spec Lock — AgentContract (Open Agentic Web Challenge 2026)

- **Official repository:** `https://github.com/cognizant-ai-labs/agentic-web`
- **Pinned commit:** `a5efcf59148eebb7f37a97874532f9f6d03637df`
- **Commit date:** `2026-12-26 17:30:56 -0800`
- **Commit summary:** `Merge pull request #435 from NGrey9/patch-1`
- **Protocol name:** `nsdeploy` (per `skills/agentify-website/runtime/README.md`)
- **Runtime copy location:** `public/runtime/` (copied verbatim, unmodified from `skills/agentify-website/runtime/`)
- **Source license:** Reference runtime is Apache-2.0 (`public/runtime/LICENSE.txt`).

## Rules Observed
1. No edits to `public/runtime/`, generated `public/agentcontract.network.json`, `public/agent-mcp.json`, `public/.well-known/*`, or generated `public/bridge/*` files.
2. Buyer HOCON source of truth: `src/agents/agentcontract.hocon`.
3. Rebuild command:
   ```powershell
   node <agentic-web>\skills\agentify-website\scripts\build_network.mjs src\agents\agentcontract.hocon --manifest public\agent-manifest.json --runtime public\runtime --out public\agentcontract.network.json
   ```
4. No custom manifest format or custom REST endpoint pretending to be the Open Agentic Web standard.
5. Application schemas (`RfpRequest`, `Proposal`, `VerificationResult`, `AgentEvent`, `AgreementSnapshot`) remain strictly separate from the official manifest and `.network.json`.
