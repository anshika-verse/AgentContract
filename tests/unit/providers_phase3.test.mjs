import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PROVIDERS_DIR = path.join(ROOT, "providers");

const EXPECTED = [
  { id: "swiftmark", frontAgent: "swiftmark_provider", basePrice: 450, days: 3, commBase: true },
  { id: "pixelnest", frontAgent: "pixelnest_provider", basePrice: 350, days: 5, commBase: true },
  { id: "northstar", frontAgent: "northstar_provider", basePrice: 390, days: 7, commBase: true },
  { id: "opencanvas", frontAgent: "opencanvas_provider", basePrice: 340, days: 5, commBase: false },
];

for (const spec of EXPECTED) {
  test(`provider ${spec.id}: manifest, network, and read-only bridge conform`, async () => {
    const dir = path.join(PROVIDERS_DIR, spec.id);
    const manifest = JSON.parse(await readFile(path.join(dir, "agent-manifest.json"), "utf8"));
    const network = JSON.parse(await readFile(path.join(dir, `${spec.id}.network.json`), "utf8"));
    const bridgeManifest = JSON.parse(
      await readFile(path.join(dir, "bridge", "agent-manifest.json"), "utf8"),
    );

    assert.equal(manifest.networks[0].name, spec.id);
    assert.equal(manifest.networks[0].front_man, spec.frontAgent);
    assert.equal(manifest.peer_policy.mode, "closed");
    assert.deepEqual(manifest.actions.agentTools, [
      "get_service_catalog",
      "get_quote_policy",
      "create_quote",
    ]);
    assert.ok(network.tools.some((t) => t.name === spec.frontAgent));
    assert.equal(bridgeManifest.actions.module, "./bridge-actions.js");

    // Verify bridge exposes ONLY read-only actions (no write, book, pay, or sign).
    const bridgeMod = await import(
      pathToFileURL(path.join(dir, "bridge", "bridge-actions.js")).href
    );
    const registered = [];
    bridgeMod.registerActions({
      register(def) {
        registered.push(def);
      },
    });
    const runtimeActions = await import(
      pathToFileURL(path.join(dir, "runtime", "actions.js")).href
    );
    assert.equal(registered.length, 3);
    for (const action of registered) {
      assert.equal(action.effect, "read");
      assert.equal(action.availability, "bridge");
      assert.deepEqual(action.callerOrigins, ["*"]);
      runtimeActions.checkSchema(action.inputSchema);
    }
  });

  test(`provider ${spec.id}: deterministic quote output matches persona`, async () => {
    const dataMod = await import(
      pathToFileURL(path.join(PROVIDERS_DIR, spec.id, "provider-data.js")).href
    );
    const quote = dataMod.createDeterministicQuote({ category: "brand_identity" });
    assert.equal(quote.ok, true);
    assert.equal(quote.fictional_demo, true);
    assert.equal(quote.binding, false);
    assert.equal(quote.currency, "USD");
    assert.equal(quote.total_price, spec.basePrice);
    assert.equal(quote.delivery.value, spec.days);
    assert.equal(quote.commercial_rights.included, spec.commBase);
    assert.equal(quote.source_files.included, true);

    if (spec.id === "opencanvas") {
      // Explicit commercial rights add-on (+$95) brings OpenCanvas total to $435 USD.
      const commQuote = dataMod.createDeterministicQuote({
        category: "brand_identity",
        includeCommercialRights: true,
      });
      assert.equal(commQuote.total_price, 435);
      assert.equal(commQuote.commercial_rights.included, true);
      assert.ok(quote.clarifications_needed.length > 0);
    }

    // Unsupported category fails closed.
    const refused = dataMod.createDeterministicQuote({ category: "legal_services" });
    assert.equal(refused.ok, false);
  });
}

test("no API keys or secret tokens appear in any provider artifact", async () => {
  const secretPattern = /(sk-[a-zA-Z0-9]{16,}|otk_[a-zA-Z0-9_-]{10,}|AIza[0-9A-Za-z_-]{20,})/;
  for (const spec of EXPECTED) {
    const dir = path.join(PROVIDERS_DIR, spec.id);
    for (const file of [
      "agent-manifest.json",
      `${spec.id}.network.json`,
      "links.json",
      "provider-data.js",
      "site-actions.js",
      "bridge/bridge-actions.js",
    ]) {
      const content = await readFile(path.join(dir, file), "utf8");
      assert.doesNotMatch(content, secretPattern, `Unexpected secret in ${spec.id}/${file}`);
    }
  }
});
