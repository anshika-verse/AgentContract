import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FIXTURES_DIR = path.join(ROOT, "tests", "fixtures");

async function loadJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

test("proposal.schema.json validates valid fixture and catches malformed proposal", async () => {
  const schema = await loadJson(path.join(ROOT, "src", "schemas", "proposal.schema.json"));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);

  const valid = await loadJson(path.join(FIXTURES_DIR, "valid_pixelnest.json"));
  assert.equal(validate(valid), true, JSON.stringify(validate.errors));

  const malformed = await loadJson(path.join(FIXTURES_DIR, "malformed_proposal.json"));
  assert.equal(validate(malformed), false);
  assert.ok(validate.errors.length >= 3);
});

test("Phase 4 fixtures encode every required negative check case", async () => {
  const overBudget = await loadJson(path.join(FIXTURES_DIR, "over_budget.json"));
  assert.ok(overBudget.total_price > 400);

  const late = await loadJson(path.join(FIXTURES_DIR, "deadline_mismatch.json"));
  assert.ok(late.delivery.value > 5);

  const noRights = await loadJson(path.join(FIXTURES_DIR, "commercial_rights_missing.json"));
  assert.equal(noRights.commercial_rights.included, false);
  assert.ok(noRights.llm_summary.length > 0);

  const badCurrency = await loadJson(path.join(FIXTURES_DIR, "invalid_currency.json"));
  assert.equal(badCurrency.currency, "XYZ");

  const undeclared = await loadJson(path.join(FIXTURES_DIR, "capability_not_declared.json"));
  assert.equal(undeclared.capability_evidence[0].capability, "website_instant_book_and_charge");

  const mathBad = await loadJson(path.join(FIXTURES_DIR, "line_item_math_mismatch.json"));
  const sum = mathBad.line_items.reduce((acc, i) => acc + i.amount, 0);
  assert.notEqual(sum, mathBad.total_price);

  const noSource = await loadJson(path.join(FIXTURES_DIR, "source_files_missing.json"));
  assert.equal(noSource.source_files.included, false);
});

test("deterministic verifier catches every negative fixture and blocks LLM override", async () => {
  // Bundle our TS verifier cleanly through Vite SSR/esbuild or run assertions via esbuild.
  const esbuild = await import("esbuild");
  const built = await esbuild.build({
    entryPoints: [
      path.join(ROOT, "src", "features", "verification", "verifier.ts"),
      path.join(ROOT, "src", "features", "proposals", "normalizer.ts"),
      path.join(ROOT, "src", "features", "proposals", "comparison.ts"),
    ],
    bundle: true,
    platform: "node",
    format: "esm",
    outdir: path.join(ROOT, "tests", ".tmp-verifier"),
    packages: "external",
    write: true,
  });
  assert.equal(built.errors.length, 0);

  const { normalizeProposal } = await import("../.tmp-verifier/proposals/normalizer.js");
  const { verifyProposal } = await import("../.tmp-verifier/verification/verifier.js");
  const { sortVerifiedProposals } = await import("../.tmp-verifier/proposals/comparison.js");

  const rfp = {
    budgetAmount: 400,
    currency: "USD",
    deadlineDays: 5,
    deadlineUnit: "calendar_days",
    requiredDeliverables: [
      "Primary logo",
      "Color palette",
      "Typography pairing",
      "Mini brand guide",
      "Editable source files",
    ],
    mandatoryTerms: [
      "Commercial usage rights included",
      "Editable source files included",
    ],
  };

  const runFixture = async (name) => {
    const raw = await loadJson(path.join(FIXTURES_DIR, name));
    const norm = normalizeProposal(raw, { sourceMode: "offline_test_fixture" });
    const report = verifyProposal(norm, rfp, { nowIso: "2026-12-28T00:00:00.000Z" });
    return { proposal: norm, report };
  };

  const valid = await runFixture("valid_pixelnest.json");
  assert.equal(valid.report.overallStatus, "meets_constraints");
  assert.equal(valid.report.failedCount, 0);

  const overBudget = await runFixture("over_budget.json");
  assert.equal(overBudget.report.overallStatus, "fails_constraint");
  assert.equal(
    overBudget.report.checks.find((c) => c.code === "BUDGET_MAX").status,
    "fail",
  );

  const deadline = await runFixture("deadline_mismatch.json");
  assert.equal(deadline.report.overallStatus, "fails_constraint");
  assert.equal(
    deadline.report.checks.find((c) => c.code === "DEADLINE_MAX").status,
    "fail",
  );

  // Critical test: attractive $340 price + positive llm_summary CANNOT override missing commercial rights!
  const rights = await runFixture("commercial_rights_missing.json");
  assert.equal(rights.report.overallStatus, "fails_constraint");
  assert.equal(
    rights.report.checks.find((c) => c.code === "COMMERCIAL_RIGHTS").status,
    "fail",
  );
  assert.equal(rights.report.llmOverridePrevented, true);

  const currency = await runFixture("invalid_currency.json");
  assert.equal(currency.report.overallStatus, "fails_constraint");
  assert.equal(
    currency.report.checks.find((c) => c.code === "CURRENCY_MATCH").status,
    "fail",
  );

  const malformed = await runFixture("malformed_proposal.json");
  assert.equal(malformed.report.overallStatus, "fails_constraint");
  assert.equal(
    malformed.report.checks.find((c) => c.code === "PROPOSAL_SCHEMA").status,
    "fail",
  );

  const undeclared = await runFixture("capability_not_declared.json");
  assert.equal(undeclared.report.overallStatus, "fails_constraint");
  assert.equal(
    undeclared.report.checks.find((c) => c.code === "CAPABILITY_EVIDENCE").status,
    "fail",
  );

  const mathBad = await runFixture("line_item_math_mismatch.json");
  assert.equal(mathBad.report.overallStatus, "fails_constraint");
  assert.equal(
    mathBad.report.checks.find((c) => c.code === "LINE_ITEM_MATH").status,
    "fail",
  );

  const sourceMissing = await runFixture("source_files_missing.json");
  assert.equal(sourceMissing.report.overallStatus, "fails_constraint");
  assert.equal(
    sourceMissing.report.checks.find((c) => c.code === "SOURCE_FILES").status,
    "fail",
  );

  // Missing capability evidence must be "not_verified", NEVER "meets_constraints".
  const rawNoEvidence = {
    ...(await loadJson(path.join(FIXTURES_DIR, "valid_pixelnest.json"))),
    proposal_id: "fixture-no-evidence",
    capability_evidence: [],
  };
  const noEvNorm = normalizeProposal(rawNoEvidence);
  const noEvReport = verifyProposal(noEvNorm, rfp, { nowIso: "2026-12-28T00:00:00.000Z" });
  assert.equal(noEvReport.overallStatus, "not_verified");
  assert.equal(noEvReport.evidenceCompleteness, "missing");

  // Ranking puts meets_constraints strictly ahead of cheaper failing proposals.
  const ranked = sortVerifiedProposals([rights, overBudget, valid], "price_asc");
  assert.equal(ranked[0].proposal.proposalId, "fixture-valid-pixelnest");
});
