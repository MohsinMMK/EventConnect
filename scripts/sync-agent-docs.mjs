#!/usr/bin/env node
import { watch } from "node:fs";
import { access, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const agentPath = path.join(root, "AGENT.md");
const claudePath = path.join(root, "CLAUDE.md");
const watchMode = process.argv.includes("--watch");

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function ensureBothFilesExist() {
  const hasAgent = await exists(agentPath);
  const hasClaude = await exists(claudePath);

  if (!hasAgent && !hasClaude) {
    throw new Error("Missing both AGENT.md and CLAUDE.md. Create one of them first.");
  }

  if (hasAgent && !hasClaude) {
    const content = await readFile(agentPath, "utf8");
    await writeFile(claudePath, content, "utf8");
  }

  if (!hasAgent && hasClaude) {
    const content = await readFile(claudePath, "utf8");
    await writeFile(agentPath, content, "utf8");
  }
}

async function syncOnce(reason = "manual") {
  await ensureBothFilesExist();

  const [agentStats, claudeStats] = await Promise.all([stat(agentPath), stat(claudePath)]);
  const agentContent = await readFile(agentPath, "utf8");
  const claudeContent = await readFile(claudePath, "utf8");

  if (agentContent === claudeContent) {
    console.log(`[docs:sync] already in sync (${reason})`);
    return;
  }

  const sourcePath = agentStats.mtimeMs >= claudeStats.mtimeMs ? agentPath : claudePath;
  const targetPath = sourcePath === agentPath ? claudePath : agentPath;
  const sourceContent = sourcePath === agentPath ? agentContent : claudeContent;

  await writeFile(targetPath, sourceContent, "utf8");
  console.log(`[docs:sync] updated ${path.basename(targetPath)} from ${path.basename(sourcePath)} (${reason})`);
}

async function main() {
  await syncOnce();

  if (!watchMode) {
    return;
  }

  let timer;
  let syncing = false;

  const triggerSync = (reason) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (syncing) {
        return;
      }

      syncing = true;
      try {
        await syncOnce(reason);
      } catch (error) {
        console.error(`[docs:sync] ${String(error)}`);
      } finally {
        syncing = false;
      }
    }, 120);
  };

  const watcherA = watch(agentPath, () => triggerSync("watch:AGENT"));
  const watcherB = watch(claudePath, () => triggerSync("watch:CLAUDE"));

  console.log("[docs:sync] watching AGENT.md and CLAUDE.md");

  const stop = () => {
    watcherA.close();
    watcherB.close();
    process.exit(0);
  };

  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((error) => {
  console.error(`[docs:sync] ${String(error)}`);
  process.exit(1);
});
