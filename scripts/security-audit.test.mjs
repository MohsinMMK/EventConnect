import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./security-audit.mjs", import.meta.url));
for (const [name, bunStatus, npmStatus, expected] of [
  ["clean audits pass", 0, 0, 0],
  ["Bun findings fail even when npm passes", 1, 0, 1],
  ["npm failures fail even when Bun passes", 0, 1, 1],
  ["registry/tool failures fail closed", 2, 2, 1],
]) {
  test(name, () => {
    const cwd = mkdtempSync(join(tmpdir(), "eventconnect-audit-"));
    try {
      const bin = join(cwd, "bin");
      mkdirSync(bin);
      for (const [command, status] of [["bun", bunStatus], ["npm", npmStatus]]) {
        writeFileSync(join(bin, command), `#!/bin/sh\nprintf '{"tool":"${command}"}\n'\nexit ${status}\n`, { mode: 0o755 });
      }
      const result = spawnSync(process.execPath, [script], { cwd, env: { ...process.env, PATH: bin }, encoding: "utf8" });
      assert.equal(result.status, expected, result.stderr);
      for (const report of ["bun", "npm-full", "npm-production"]) {
        assert.ok(JSON.parse(readFileSync(join(cwd, "reports/audit", `${report}.json`), "utf8")).tool);
        assert.match(result.stdout, new RegExp(`${report} audit exit status:`));
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
}
