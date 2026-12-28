import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("Phase 5 agreement snapshot binds terms with SHA-256 and invalidates on any change", async () => {
  const esbuild = await import("esbuild");
  const built = await esbuild.build({
    entryPoints: [
      path.join(ROOT, "src", "features", "agreement", "snapshot.ts"),
      path.join(ROOT, "src", "features", "proposals", "normalizer.ts"),
      path.join(ROOT, "src", "features", "verification", "verifier.ts"),
    ],
    bundle: true,
    platform: "node",
    format: "esm",
    outdir: path.join(ROOT, "tests", ".tmp-verifier"),
    packages: "external",
    write: true,
  });
  assert.equal(built.errors.length, 0);

  const {
    buildAgreementSnapshot,
    verifySnapshotIntegrity,
    canonicalizeJson,
  } = await import("../.tmp-verifier/agreement/snapshot.js");
  const { normalizeProposal } = await import("../.tmp-verifier/proposals/normalizer.js");
  const { verifyProposal } = await import("../.tmp-verifier/verification/verifier.js");

  // Key order must not change canonical serialization.
  assert.equal(canonicalizeJson({ b: 2, a: 1 }), canonicalizeJson({ a: 1, b: 2 }));

  const rfp = {
    title: "Logo and compact brand kit",
    budgetAmount: 400,
    currency: "USD",
    deadlineDays: 5,
    deadlineUnit: "calendar_days",
    requiredDeliverables: ["Primary logo", "Editable source files"],
    mandatoryTerms: ["Commercial usage rights included"],
  };

  const validRaw = JSON.parse(
    await readFile(path.join(ROOT, "tests", "fixtures", "valid_pixelnest.json"), "utf8"),
  );
  const norm = normalizeProposal(validRaw, { sourceMode: "offline_test_fixture" });
  const report = verifyProposal(norm, rfp, { nowIso: "2026-12-28T00:00:00.000Z" });
  const entry = { proposal: norm, report };

  const snap = await buildAgreementSnapshot(entry, rfp, {
    id: "agr-test-1",
    nowIso: "2026-12-28T10:00:00.000Z",
    exportFormat: "json",
  });

  // Strict honesty & payload checks (§8 Phase 5 acceptance gate).
  assert.equal(snap.approvalMeaning, "local_buyer_acceptance_record_only");
  assert.match(snap.proposalDigest, /^[a-f0-9]{64}$/);
  assert.equal(snap.termsSnapshot.proposalVersionId, validRaw.proposal_id);
  assert.equal(snap.termsSnapshot.totalPrice, 350);
  assert.equal(snap.termsSnapshot.cancellationTerms, "not_provided_by_provider");
  assert.equal(snap.buyerApprovalAt, "2026-12-28T10:00:00.000Z");
  assert.ok(snap.verificationReport.checks.length >= 9);
  assert.match(snap.legalNotice, /NOT a legally binding/i);

  // Unchanged terms verify as valid.
  const okCheck = await verifySnapshotIntegrity(snap, entry, rfp);
  assert.equal(okCheck.valid, true);
  assert.equal(okCheck.reason, "matches_approved_terms");

  // Mutating price invalidates approval snapshot immediately.
  const priceChangedRaw = { ...validRaw, total_price: 355 };
  const changedNorm = normalizeProposal(priceChangedRaw);
  const changedReport = verifyProposal(changedNorm, rfp, { nowIso: "2026-12-28T00:00:00.000Z" });
  const tamperedPrice = await verifySnapshotIntegrity(
    snap,
    { proposal: changedNorm, report: changedReport },
    rfp,
  );
  assert.equal(tamperedPrice.valid, false);
  assert.equal(tamperedPrice.reason, "proposal_terms_changed");

  // Mutating commercial rights invalidates approval snapshot immediately.
  const rightsChangedRaw = {
    ...validRaw,
    commercial_rights: { included: false, details: "Changed silently" },
  };
  const rNorm = normalizeProposal(rightsChangedRaw);
  const rReport = verifyProposal(rNorm, rfp, { nowIso: "2026-12-28T00:00:00.000Z" });
  const tamperedRights = await verifySnapshotIntegrity(
    snap,
    { proposal: rNorm, report: rReport },
    rfp,
  );
  assert.equal(tamperedRights.valid, false);
  assert.equal(tamperedRights.reason, "proposal_terms_changed");

  // Removed proposal invalidates snapshot.
  const removed = await verifySnapshotIntegrity(snap, undefined, rfp);
  assert.equal(removed.valid, false);
  assert.equal(removed.reason, "proposal_removed");
});
