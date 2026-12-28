import { QUOTE_POLICY, SERVICE_CATALOG } from "./provider-data.js";

function renderPage() {
  const catalogEl = document.querySelector("#catalog-list");
  if (catalogEl) {
    catalogEl.innerHTML = SERVICE_CATALOG.map(
      (s) => `<article class="svc">
        <strong>${s.name}</strong>
        <p class="svc-meta">${s.basePrice} ${s.currency} · ${s.deliveryDays} ${s.deliveryUnit} · Commercial rights: ${s.commercialRightsIncluded ? "Included" : "Excluded (add-on)"} · Source files: ${s.sourceFilesIncluded ? "Included" : "Excluded"} · Revisions: ${s.revisionsIncluded}</p>
        <p>${s.description}</p>
      </article>`,
    ).join("");
  }
  const policyEl = document.querySelector("#policy-body");
  if (policyEl) {
    policyEl.innerHTML = `<p class="svc-meta">Non-binding quotes only. No payments, escrow, or legal signatures.</p>
      <ul>${QUOTE_POLICY.exclusions.map((e) => `<li>Exclusion: ${e}</li>`).join("")}</ul>`;
  }
}

renderPage();

const statusEl = document.querySelector("#assistant-status");
const siteBase = new URL("./", import.meta.url).href;
try {
  const { boot } = await import("./runtime/index.js");
  await boot("#agent-app", {
    originUrl: siteBase,
    sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
  });
  if (statusEl) {
    statusEl.textContent = "Assistant ready. Configure your BYOK key in AI model settings to ask PixelNest Independent.";
  }
} catch (error) {
  if (statusEl) {
    statusEl.textContent = "Assistant could not load. The public catalog above remains usable.";
  }
  console.error(error);
}
