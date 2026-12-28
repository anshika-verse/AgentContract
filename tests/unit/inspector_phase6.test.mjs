import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PKG_SRC = path.join(ROOT, "packages", "agentic-handshake-inspector", "src", "index.ts");

async function loadInspector() {
  const esbuild = await import("esbuild");
  await esbuild.build({
    entryPoints: [PKG_SRC],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: path.join(ROOT, "tests", ".tmp-verifier", "inspector.js"),
    write: true,
  });
  return import("../.tmp-verifier/inspector.js");
}

function mockJsonResponse(body, { status = 200, url, allowOrigin = "*" } = {}) {
  const headers = new Headers();
  if (allowOrigin) headers.set("access-control-allow-origin", allowOrigin);
  return {
    ok: status >= 200 && status < 300,
    status,
    url,
    headers,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

test("standalone inspector validates real AgentContract buyer manifest and network", async () => {
  const inspector = await loadInspector();
  const buyerManifest = JSON.parse(
    await readFile(path.join(ROOT, "public", "agent-manifest.json"), "utf8"),
  );
  const buyerNetwork = JSON.parse(
    await readFile(path.join(ROOT, "public", "agentcontract.network.json"), "utf8"),
  );

  const seenInit = [];
  const res = await inspector.inspectAgentSite("https://agentcontract.example/agentcontract", {
    fetchImpl: async (url, init) => {
      seenInit.push({ url, init });
      if (url.endsWith("agent-manifest.json")) {
        return mockJsonResponse(buyerManifest, { url });
      }
      if (url.endsWith("agentcontract.network.json")) {
        return mockJsonResponse(buyerNetwork, { url });
      }
      return mockJsonResponse("not found", { status: 404, url });
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.validation.agentCount, 5);
  assert.ok(res.capabilities.websiteActions.includes("website_get_workspace_state"));
  assert.equal(res.capabilities.partnerNetworkUrls.length, 4);
  assert.equal(res.corsStatus.manifestAllowOrigin, "*");
  // Security: every fetch omits credentials (no cookies or Authorization header).
  for (const req of seenInit) {
    assert.equal(req.init.credentials, "omit");
  }
  const report = inspector.createInspectionReport(res);
  assert.match(report.summary, /SCHEMA-VALID/);
});

test("inspector enforces consent denial, redirect re-check, size caps, and exact network match", async () => {
  const inspector = await loadInspector();

  // 1. Denied origin MUST NOT be fetched.
  let fetchCalled = false;
  const denied = await inspector.inspectAgentSite("https://untrusted.example/net", {
    onBeforeFetch: () => false,
    fetchImpl: async () => {
      fetchCalled = true;
      throw new Error("Should never be called");
    },
  });
  assert.equal(fetchCalled, false);
  assert.equal(denied.ok, false);
  assert.equal(denied.issues[0].code, "CONSENT_DENIED");

  // 2. Redirect to a different origin must trigger consent again and fail if denied.
  const redirectRes = await inspector.inspectAgentSite("https://origin-a.example/net", {
    onBeforeFetch: ({ origin }) => origin === "https://origin-a.example",
    fetchImpl: async () =>
      mockJsonResponse({ networks: [] }, { url: "https://evil-redirect.example/agent-manifest.json" }),
  });
  assert.equal(redirectRes.ok, false);
  assert.equal(redirectRes.issues[0].code, "CONSENT_DENIED");

  // 3. Oversized response fails closed.
  const bigRes = await inspector.fetchManifest("https://big.example/", {
    maxBytes: 64,
    fetchImpl: async (url) => mockJsonResponse({ networks: [{ name: "x".repeat(200) }] }, { url }),
  });
  assert.equal(bigRes.ok, false);
  assert.equal(bigRes.code, "RESPONSE_TOO_LARGE");

  // 4. resolveNetwork never falls back to a different network name.
  const missing = inspector.resolveNetwork(
    { networks: [{ name: "real_net", front_man: "agent", hocon: "./real.json" }] },
    "wrong_net",
    "https://site.example/",
  );
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "NETWORK_NOT_FOUND");
});

test("validateNetwork catches unresolved substitutions, wildcard sly_data, and missing front_man", async () => {
  const inspector = await loadInspector();
  const bad = inspector.validateNetwork(
    {
      tools: [
        {
          name: "bad_agent",
          instructions: "Use model ${MODEL}",
          allow: { to_downstream: { sly_data: "*" } },
        },
      ],
    },
    { frontMan: "missing_front_man" },
  );
  assert.equal(bad.valid, false);
  assert.ok(bad.issues.some((i) => i.code === "UNRESOLVED_SUBSTITUTION"));
  assert.ok(bad.issues.some((i) => i.code === "WILDCARD_SLY_DATA"));
  assert.ok(bad.issues.some((i) => i.code === "NETWORK_SCHEMA_INVALID"));
});
