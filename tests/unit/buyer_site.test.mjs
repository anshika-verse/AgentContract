import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PUBLIC_DIR = path.join(ROOT, "public");

test("agent-manifest.json conforms to buyer Phase 2 contract", async () => {
  const manifest = JSON.parse(
    await readFile(path.join(PUBLIC_DIR, "agent-manifest.json"), "utf8"),
  );
  assert.equal(manifest.networks.length, 1);
  assert.equal(manifest.networks[0].name, "agentcontract");
  assert.equal(manifest.networks[0].front_man, "buyer_coordinator");
  assert.equal(manifest.networks[0].hocon, "./agentcontract.network.json");
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(manifest.allowed_peers, [
    "http://localhost:4181",
    "http://localhost:4182",
    "http://localhost:4183",
    "http://localhost:4184",
  ]);
  assert.equal(manifest.deployment.mode, "static");
  assert.equal(manifest.linking.protocol, "nsdeploy-link/v1");
  assert.equal(manifest.agent_mcp.protocol, "nsdeploy-agent-mcp/v1");
  assert.deepEqual(manifest.actions.agentTools, [
    "get_workspace_state",
    "update_rfp_draft",
    "save_rfp_draft",
    "record_proposal",
    "get_comparison_summary",
  ]);
});

test("resolved agentcontract.network.json has 5 agents and 3 toolbox agents", async () => {
  const net = JSON.parse(
    await readFile(path.join(PUBLIC_DIR, "agentcontract.network.json"), "utf8"),
  );
  const names = net.tools.map((t) => t.name);
  assert.ok(names.includes("buyer_coordinator"));
  assert.ok(names.includes("rfp_structurer"));
  assert.ok(names.includes("provider_requester"));
  assert.ok(names.includes("proposal_analyst"));
  assert.ok(names.includes("agreement_summarizer"));
  assert.ok(names.includes("website_get_workspace_state"));
  assert.ok(names.includes("website_update_rfp_draft"));
  assert.ok(names.includes("website_save_rfp_draft"));
  assert.ok(names.includes("website_record_proposal"));
  assert.ok(names.includes("website_get_comparison_summary"));
});

test("site-actions.js registers declared actions and fails closed when unmounted", async () => {
  const mod = await import(
    pathToFileURL(path.join(PUBLIC_DIR, "site-actions.js")).href
  );
  const registered = [];
  mod.registerActions({
    register(def) {
      registered.push(def);
    },
  });
  assert.deepEqual(
    registered.map((a) => [a.name, a.effect]),
    [
      ["get_workspace_state", "read"],
      ["update_rfp_draft", "write"],
      ["save_rfp_draft", "write"],
      ["record_proposal", "write"],
      ["get_comparison_summary", "read"],
    ],
  );

  // Every registered action schema must pass the official runtime's checkSchema().
  const runtimeActions = await import(
    pathToFileURL(path.join(PUBLIC_DIR, "runtime", "actions.js")).href
  );
  for (const action of registered) {
    runtimeActions.checkSchema(action.inputSchema);
  }

  // Without a mounted page controller, every action fails closed without throwing.
  delete globalThis.__agentContractPage;
  assert.equal(registered[0].execute().ok, false);
  assert.equal(registered[1].execute({ title: "Test" }).ok, false);
  assert.equal((await registered[2].execute()).ok, false);
  assert.equal((await registered[3].execute({ proposalJson: "{}" })).ok, false);
  assert.equal(registered[4].execute().ok, false);

  // With a mock controller, actions delegate cleanly.
  globalThis.__agentContractPage = {
    getState: () => ({ ok: true, networkName: "agentcontract" }),
    updateRfpDraft: (args) => ({ ok: true, updated: args }),
    saveRfpDraft: async () => ({ ok: true, id: "saved-1" }),
    recordProposal: async (args) => ({ ok: true, recorded: args.proposal }),
    getComparisonSummary: () => ({ ok: true, count: 0, proposals: [] }),
  };
  try {
    assert.deepEqual(registered[0].execute(), {
      ok: true,
      networkName: "agentcontract",
    });
    assert.deepEqual(registered[1].execute({ budgetAmount: 400 }), {
      ok: true,
      updated: { budgetAmount: 400 },
    });
    assert.deepEqual(await registered[2].execute(), {
      ok: true,
      id: "saved-1",
    });
    assert.deepEqual(await registered[3].execute({ proposalJson: JSON.stringify({ id: "p1" }) }), {
      ok: true,
      recorded: { id: "p1" },
    });
    assert.equal((await registered[3].execute({ proposalJson: "{bad json" })).ok, false);
    assert.deepEqual(registered[4].execute(), {
      ok: true,
      count: 0,
      proposals: [],
    });
  } finally {
    delete globalThis.__agentContractPage;
  }
});

test("published public artifacts contain no obvious API keys or secret markers", async () => {
  const files = [
    "agent-manifest.json",
    "agentcontract.network.json",
    "links.json",
    "agent-mcp.json",
    "site-actions.js",
  ];
  const secretPattern = /(sk-[a-zA-Z0-9]{16,}|otk_[a-zA-Z0-9_-]{10,}|AIza[0-9A-Za-z_-]{20,})/;
  for (const file of files) {
    const content = await readFile(path.join(PUBLIC_DIR, file), "utf8");
    assert.doesNotMatch(content, secretPattern, `Unexpected key pattern in ${file}`);
  }
});
