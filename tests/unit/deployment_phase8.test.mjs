import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PROVIDERS = ["swiftmark", "pixelnest", "northstar", "opencanvas"];

test("buyer and all 4 providers ship _headers and vercel.json with required CORS and worker CSP", async () => {
  const sites = [
    { dir: path.join(ROOT, "public"), networkFile: "agentcontract.network.json" },
    ...PROVIDERS.map((id) => ({
      dir: path.join(ROOT, "providers", id),
      networkFile: `${id}.network.json`,
    })),
  ];

  for (const site of sites) {
    const headers = await readFile(path.join(site.dir, "_headers"), "utf8");
    assert.match(headers, /\/agent-manifest\.json[\s\S]*Access-Control-Allow-Origin:\s*\*/);
    assert.match(headers, new RegExp(`/${site.networkFile.replace(".", "\\.")}[\\s\\S]*Access-Control-Allow-Origin:\\s*\\*`));
    assert.match(headers, /\/runtime\/sandbox-worker\.js[\s\S]*Content-Security-Policy:/);
    assert.doesNotMatch(headers, /Access-Control-Allow-Credentials/i);
    assert.doesNotMatch(headers, /X-Frame-Options/i);

    const vercel = JSON.parse(await readFile(path.join(site.dir, "vercel.json"), "utf8"));
    assert.ok(Array.isArray(vercel.headers) && vercel.headers.length >= 3);
    const serialized = JSON.stringify(vercel);
    assert.match(serialized, /Access-Control-Allow-Origin/);
    assert.match(serialized, /sandbox-worker/);
    assert.doesNotMatch(serialized, /Access-Control-Allow-Credentials/i);
  }
});

test("configure-origins.mjs accepts distinct HTTPS origins in dry-run and refuses http://", async () => {
  const script = path.join(ROOT, "scripts", "configure-origins.mjs");

  const okRun = await execFileAsync(process.execPath, [
    script,
    "--swiftmark", "https://swiftmark.example",
    "--pixelnest", "https://pixelnest.example",
    "--northstar", "https://northstar.example",
    "--opencanvas", "https://opencanvas.example",
    "--dry-run",
  ]);
  assert.match(okRun.stdout, /\[dry-run\] Would update public\/agent-manifest\.json/);

  // Must refuse insecure http:// origin.
  await assert.rejects(() =>
    execFileAsync(process.execPath, [
      script,
      "--swiftmark", "http://swiftmark.example",
      "--pixelnest", "https://pixelnest.example",
      "--northstar", "https://northstar.example",
      "--opencanvas", "https://opencanvas.example",
      "--dry-run",
    ]),
  );

  // Must refuse duplicate origin across two providers.
  await assert.rejects(() =>
    execFileAsync(process.execPath, [
      script,
      "--swiftmark", "https://same.example",
      "--pixelnest", "https://same.example",
      "--northstar", "https://northstar.example",
      "--opencanvas", "https://opencanvas.example",
      "--dry-run",
    ]),
  );
});
