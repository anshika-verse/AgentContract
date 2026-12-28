# AgentContract — Deployment & Devpost Submission Pack

**Open Agentic Web Challenge 2026** (Submission deadline noted in project docs: 11 January 2027, 8:00 AM PT — always re-verify on Devpost).

---

## 1. Static Hosting Deployment (5 Distinct HTTPS Origins)

Every site is 100% static and includes both `_headers` (Cloudflare Pages / Netlify) and `vercel.json` (Vercel) with:
- `Access-Control-Allow-Origin: *` on public static artifacts only (`agent-manifest.json`, `<network>.network.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`)
- Restrictive `Content-Security-Policy` on `/runtime/sandbox-worker.js`
- No `X-Frame-Options` blocking `bridge/action-bridge.html`

Deploy these 5 folders to **5 distinct public HTTPS origins** (different subdomains or domains — **not** subpaths on one origin):

| Site | Publish Folder | Suggested Origin |
|---|---|---|
| Buyer (`agentcontract`) | `dist/` (after `npm run build`) | `https://agentcontract.yourdomain.com` |
| SwiftMark Studio (fictional demo) | `providers/swiftmark/` | `https://swiftmark.yourdomain.com` |
| PixelNest Independent (fictional demo) | `providers/pixelnest/` | `https://pixelnest.yourdomain.com` |
| Northstar Creative (fictional demo) | `providers/northstar/` | `https://northstar.yourdomain.com` |
| OpenCanvas Collective (fictional demo) | `providers/opencanvas/` | `https://opencanvas.yourdomain.com` |

### Swap Localhost URLs to Public HTTPS Origins

```bash
node scripts/configure-origins.mjs \
  --swiftmark https://swiftmark.yourdomain.com \
  --pixelnest https://pixelnest.yourdomain.com \
  --northstar https://northstar.yourdomain.com \
  --opencanvas https://opencanvas.yourdomain.com

# Rebuild buyer .network.json
node <agentic-web>/skills/agentify-website/scripts/build_network.mjs \
  src/agents/agentcontract.hocon \
  --manifest public/agent-manifest.json \
  --runtime public/runtime \
  --out public/agentcontract.network.json

# Rebuild buyer dist/
npm run build
```

Then re-deploy `dist/` and verify:

```bash
# Verify each provider origin from buyer origin
node <agentic-web>/skills/agentify-website/scripts/check_partner.mjs \
  https://swiftmark.yourdomain.com/swiftmark --origin https://agentcontract.yourdomain.com

# Full live Stage 1 conformance check (use a separate low-limit test key!)
CONFORMANCE_OTARI_API_KEY=<low-limit-key> \
  node <agentic-web>/conformance/check_site.mjs https://agentcontract.yourdomain.com/
```

---

## 2. Devpost Project Description (Copy-Ready Draft)

**Tagline:** Compare independent service agents. Verify their published capabilities. Approve the agreement yourself.

**What it does:**  
AgentContract is an open-source, browser-native procurement workspace built on the Open Agentic Web MVP standard (`agent-manifest.json` + resolved Neuro SAN HOCON `.network.json` + unchanged official browser runtime). A buyer describes a service requirement once, reviews and approves per-origin consent cards before contacting independent provider agent networks, compares structured quotes verified by deterministic TypeScript + JSON Schema (Ajv 2020-12) checks, and exports an immutable local acceptance snapshot with a SHA-256 digest.

**How it works (no custom standard):**  
- Peer provider networks run **inside the buyer's browser** under the buyer's active router/model policy — not as remote server-to-server RPC.
- The buyer's BYOK LLM API key is sent **only** to their chosen router, never to provider origins.
- Deterministic code verifies currency, line-item arithmetic, budget, deadline, deliverables, commercial usage rights, source files, expiry, and declared capabilities. Natural-language LLM text can **never** override a failed deterministic check.
- Includes four independent **fictional demo provider sites** (`SwiftMark Studio`, `PixelNest Independent`, `Northstar Creative`, `OpenCanvas Collective`) with read-only catalog/quote bridges (`bridge/bridge-actions.js`) that expose zero booking or payment writes.
- Ships **`@agentcontract/agentic-handshake-inspector`**, a zero-dependency open-source library and UI tab that inspects and validates Open Agentic Web manifests and `.network.json` files without an LLM key, executing no peer code and sending no credentials (`credentials: "omit"`).

**Honest limitations:**  
- Demo providers are fictional sample sites, not real businesses.
- Schema validation verifies artifact structure and consistency, not real-world business identity or truthfulness.
- Exported agreement snapshots are marked `local_buyer_acceptance_record_only` — not legally binding e-signatures or payments.

---

## 3. Demo Video Storyboard (105–115 seconds, public YouTube, your voice)

- **0:00–0:10** — Problem: repeating RFPs across vendor sites, hidden exclusions, unverified claims. AgentContract's open-web approach.
- **0:10–0:25** — Open **New RFP**, click **Load example scenario** (\$400 USD max, 5 calendar days, commercial rights + source files).
- **0:25–0:40** — Show **Provider Network** (4 independent fictional demo origins) and the runtime consent card asking permission before contacting a provider origin.
- **0:40–1:05** — Allow quotes through the real browser runtime (or show recorded quotes + read-only bridge results).
- **1:05–1:25** — Open **Proposals & Comparison**: show PixelNest meeting hard constraints, SwiftMark failing budget (\$450), Northstar failing deadline (7d), and OpenCanvas failing commercial rights **with LLM override blocked**.
- **1:25–1:40** — Open **Agreement** (explicit unchecked box, SHA-256 snapshot export labeled local acceptance record only) and **Spec Inspector** (works with zero LLM key!).
- **1:40–1:55** — Explain: peer networks run in the buyer browser, BYOK stays with the selected router, and `@agentcontract/agentic-handshake-inspector` is Apache-2.0 open source.

---

## 4. Final Pre-Submission Checklist

- [ ] Buyer and all 4 fictional demo provider sites deployed on 5 distinct public HTTPS origins.
- [ ] `scripts/configure-origins.mjs` run with real HTTPS origins; `agentcontract.network.json` and `dist/` rebuilt.
- [ ] `check_partner.mjs` returns `OK` for all 4 HTTPS providers with `--origin <buyer-origin>`.
- [ ] Official `conformance/check_site.mjs https://<buyer-origin>/` returns `Result: PASS` (with `S2` HTTPS passing and live `P2` tested using a low-limit key if desired).
- [ ] Verified in a fresh **incognito window**: no stored key, consent prompt appears before external fetch, denied origin is not contacted, snapshot export works, zero leaked secrets in DevTools.
- [ ] Public GitHub repo pushed with Apache-2.0 `LICENSE` and `README.md` (and `node_modules/` / `.env.local` gitignored).
- [ ] At least one crisp screenshot uploaded to Devpost.
- [ ] Public YouTube demo video under 2 minutes recorded in your own voice.
- [ ] **Mozilla Otari note:** Include your Otari account email + 1–2 honest sentences of feedback **only** if you actually used Otari during testing/demo.
