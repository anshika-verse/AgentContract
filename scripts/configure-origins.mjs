// Replaces the 4 local development provider origins (http://localhost:4181-4184)
// with your deployed public HTTPS origins across:
//   - public/agent-manifest.json (allowed_peers + peer_policy.note)
//   - src/agents/agentcontract.hocon (link_labels + provider_requester.tools)
//   - src/features/providers/demoProviders.ts (networkUrl, pageUrl, origin)
//
// Usage:
//   node scripts/configure-origins.mjs \
//     --swiftmark https://swiftmark.example \
//     --pixelnest https://pixelnest.example \
//     --northstar https://northstar.example \
//     --opencanvas https://opencanvas.example \
//     [--dry-run]
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const LOCAL_MAP = [
  { key: "swiftmark", oldOrigin: "http://localhost:4181" },
  { key: "pixelnest", oldOrigin: "http://localhost:4182" },
  { key: "northstar", oldOrigin: "http://localhost:4183" },
  { key: "opencanvas", oldOrigin: "http://localhost:4184" },
];

function parseArgs(argv) {
  const args = { dryRun: false, origins: {} };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      args.dryRun = true;
    } else if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const val = argv[i + 1];
      if (!val) throw new Error(`Missing value for ${arg}`);
      args.origins[key] = val;
      i += 1;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }
  return args;
}

function validateHttpsOrigin(label, raw) {
  if (!raw) throw new Error(`Missing required flag --${label} <https://origin>`);
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid URL for --${label}: ${raw}`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`--${label} must use https:// for public deployment (got ${raw})`);
  }
  if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new Error(`--${label} must be a bare origin without path/query/hash (got ${raw})`);
  }
  return parsed.origin;
}

async function main() {
  const { dryRun, origins } = parseArgs(process.argv.slice(2));
  const resolved = {};
  const uniqueOrigins = new Set();
  for (const item of LOCAL_MAP) {
    const clean = validateHttpsOrigin(item.key, origins[item.key]);
    if (uniqueOrigins.has(clean)) {
      throw new Error(`Each provider must have a distinct HTTPS origin (duplicate: ${clean}).`);
    }
    uniqueOrigins.add(clean);
    resolved[item.key] = clean;
  }

  const files = [
    "public/agent-manifest.json",
    "src/agents/agentcontract.hocon",
    "src/features/providers/demoProviders.ts",
  ];

  for (const rel of files) {
    const fullPath = path.join(ROOT, rel);
    let text = await readFile(fullPath, "utf8");
    for (const item of LOCAL_MAP) {
      text = text.replaceAll(item.oldOrigin, resolved[item.key]);
    }
    if (rel === "public/agent-manifest.json") {
      text = text.replace(
        "Replace localhost URLs with public HTTPS origins before deployment.",
        "Configured for distinct public HTTPS provider origins.",
      );
    }
    if (rel === "src/features/providers/demoProviders.ts") {
      text = text.replaceAll("local_cross_origin_phase_3", "local_cross_origin_phase_3");
    }
    if (dryRun) {
      console.log(`[dry-run] Would update ${rel}`);
    } else {
      await writeFile(fullPath, text, "utf8");
      console.log(`Updated ${rel}`);
    }
  }

  console.log("\nNext steps after updating origins:");
  console.log("1. Rebuild buyer network JSON with official build_network.mjs");
  console.log("2. Run: npm run build");
  console.log("3. Deploy dist/ to your buyer HTTPS origin and each providers/<id>/ to its HTTPS origin");
  console.log("4. Run check_partner.mjs on each provider origin with --origin <buyer-https-origin>");
  console.log("5. Run CONFORMANCE_OTARI_API_KEY=<low-limit-key> node <agentic-web>/conformance/check_site.mjs <buyer-https-origin>/");
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
