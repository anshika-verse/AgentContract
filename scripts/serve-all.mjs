// Launches the buyer site (127.0.0.1:4173) and all 4 independent fictional demo provider
// sites (localhost:4181..4184) using the official serve_site.mjs CORS helper.
// Separate hostnames (127.0.0.1 vs localhost) ensure the runtime's local key cookie never
// reaches any provider origin.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_SERVE_SITE =
  "C:\\Users\\This PC\\.gemini\\antigravity\\brain\\6c67945a-7e2b-4fc9-beb5-c0b551d03630\\scratch\\agentic-web\\skills\\agentify-website\\scripts\\serve_site.mjs";
const serveSiteScript = process.env.AGENTIC_WEB_SERVE_SCRIPT || DEFAULT_SERVE_SITE;

const SITES = [
  { name: "agentcontract (buyer)", dir: path.join(ROOT, "dist"), port: "4173", openAs: "127.0.0.1" },
  { name: "swiftmark (demo)", dir: path.join(ROOT, "providers", "swiftmark"), port: "4181", openAs: "localhost" },
  { name: "pixelnest (demo)", dir: path.join(ROOT, "providers", "pixelnest"), port: "4182", openAs: "localhost" },
  { name: "northstar (demo)", dir: path.join(ROOT, "providers", "northstar"), port: "4183", openAs: "localhost" },
  { name: "opencanvas (demo)", dir: path.join(ROOT, "providers", "opencanvas"), port: "4184", openAs: "localhost" },
];

const children = SITES.map((site) => {
  console.log(`Starting ${site.name} -> http://${site.openAs}:${site.port}/`);
  return spawn(
    process.execPath,
    [serveSiteScript, site.dir, "--port", site.port, "--open-as", site.openAs],
    { stdio: "inherit" },
  );
});

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
