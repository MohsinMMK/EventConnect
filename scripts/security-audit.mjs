import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

// Run every audit even when another reports vulnerabilities or cannot reach its
// registry. Bun reports and gates all severities; npm retains all findings and
// uses high as its failure threshold.
mkdirSync("reports/audit", { recursive: true });
const audits = [
  ["bun", ["audit", "--json"], "bun"],
  ["npm", ["audit", "--json", "--include=dev", "--audit-level=high"], "npm-full"],
  ["npm", ["audit", "--json", "--omit=dev", "--audit-level=high"], "npm-production"],
];
let failed = false;
for (const [command, args, name] of audits) {
  const result = spawnSync(command, args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  writeFileSync(`reports/audit/${name}.json`, result.stdout ?? "");
  const diagnostics = `${result.stderr ?? ""}${result.error ? `${result.error.message}\n` : ""}`;
  writeFileSync(`reports/audit/${name}.stderr.log`, diagnostics);
  process.stdout.write(result.stdout ?? "");
  process.stderr.write(diagnostics);
  const status = result.status ?? 1;
  console.log(`${name} audit exit status: ${status}`);
  if (status !== 0) failed = true;
}
process.exitCode = failed ? 1 : 0;
