# Security remediation evidence

Base commit: `41a01a29ea571c1e75dc4bb30b85c53e89e1fb0c`.
Advisories and npm registry checked on 2026-10-09 UTC.

## Dependency changes

| Dependency | Original lock | Remediated lock |
| --- | --- | --- |
| Next.js / bundle analyzer / ESLint config | 16.1.6 | 16.3.8 |
| Sentry Next.js / Node | 10.39.0 | 10.76.2 |
| PostHog JS | 1.350.0 | 1.388.0 |
| Vitest | 4.0.18 | 4.1.11 |
| Happy DOM | 20.6.2 | 20.14.6 |
| Sharp | 0.34.5 | 0.35.5 |
| Undici | 7.22.0 | 7.30.0 |
| DOMPurify | 3.3.1 | 3.4.16 |
| PostCSS | 8.5.6 | 8.5.23 |
| Vite | 7.3.1 | 7.3.7 |
| protobufjs | 7.5.4 | Removed from telemetry dependency tree |

Compatible transitive security updates were applied with npm audit fix (without
force), then the framework/tooling versions were aligned and Bun's lockfile was
regenerated from the npm lockfile. The scoped brace-expansion 1.x override selects
1.1.21; the separate 2.x and 5.x trees retain compatible versions. No Next.js
downgrade or advisory suppression was applied.

[Next.js September security release](https://nextjs.org/blog/september-2026-security-release)
identifies 16.3.8 as patched. EventConnect explicitly enables AVIF optimization,
making the [image-processing advisory](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4)
relevant. The [protobufjs code-generation advisory](https://github.com/advisories/GHSA-xq3m-2v4x-88gg)
requires attacker-controlled schemas; no application schema-loading code was
found. Dependency findings are not proof of successful exploitation.

## Fresh audit results

| Lockfile audit | Before | After |
| --- | --- | --- |
| npm, production | 45: 2 critical, 18 high, 24 moderate, 1 low | 0 |
| npm, full | 59: 3 critical, 27 high, 27 moderate, 2 low | 5 high |
| Bun, full | Multiple vulnerable packages | One direct advisory: braces |

All five remaining npm package findings describe one dependency chain:
eslint-config-next → @next/eslint-plugin-next → fast-glob → micromatch → braces.
[GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) affects
braces through 3.0.3 and has **no published patched version**. This is development
lint tooling, absent from the production audit. Keep its high-severity gate
failing until an upstream fix or reviewed replacement is available. npm's
suggested force downgrade to Next ESLint config 14.2.35 is not a safe fix for this
Next.js 16 project.

`bun run security:audit` runs Bun, full npm, and production npm audits even when
another fails. JSON and diagnostic artifacts go to `reports/audit/`. npm reports
all severities and fails on high/critical; Bun gates all severities. Tool/registry
errors fail the command. Four isolated subprocess tests validate failure
propagation and continued report generation: `node --test scripts/security-audit.test.mjs`.

## Scanner changes and remaining setup gate

- Both workflows remove swallowed audit failures, isolate secret scanning from
  audit failures, and preserve reports with always-run artifact uploads.
  Bun is pinned to 1.3.14; Codecov moves to v5 for a supported action runtime.
- TruffleHog is pinned to 3.99.2 with full Git history. Its event-aware default
  ref selection replaces explicit base/head values that were equal on schedules.
  The existing verified-secret coverage is retained; debug output is removed.
- OWASP Dependency-Check 13.0.0 is pinned by image digest. Its legacy Node Audit
  endpoint is replaced by mandatory modern npm/Bun audits, covering development
  dependencies. [Upstream endpoint issue](https://github.com/dependency-check/DependencyCheck/issues/8422).
  Yarn Audit is disabled because there is no Yarn lockfile. Node Package,
  RetireJS, and NVD analysis remain enabled. NVD data is refreshed from the
  official DependencyCheck Builder feed. CVSS >= 7 fails the job; all report
  formats are saved even after a failure.
- CodeQL retains GitHub upload and its failure, while preserving SARIF artifacts.
  The previous extraction succeeded; upload failed because code scanning is not
  enabled for this private repository. An owner must review the repository
  feature/entitlement and enable it if approved. No account setting was changed.
  [GitHub enablement guidance](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/private-repository-enablement).

## Regression baseline

Node 22 and Bun 1.3.14 were used. Frozen Bun installation and four audit-runner
tests pass. Original Vitest has 168 passed and 14 failed; the updated tree has
the exact same failed test names and counts. Original and updated typecheck have
the same ten test-only diagnostics. Original lint has three errors and six
warnings; updated lint has seven errors and six warnings because newer React
Hooks rules expose four additional existing effect patterns. These source/test
issues are outside this dependency/scanner patch and remain release gates.
The Next.js 16.3.8 production bundle compiled successfully; the build then
failed its TypeScript stage on those same ten test diagnostics.
Both workflows pass actionlint 1.7.12. Executing the pinned OWASP Docker image
with `--version` confirms Dependency-Check 13.0.0 and its CLI entrypoint; a full
OWASP/NVD scan still requires hosted execution.

PR #1 is not included or merged. It changes runner assignments in these same
workflow files and must be rebased/reviewed separately. This change retains
GitHub-hosted runners. Its [existing P1 review](https://github.com/MohsinMMK/EventConnect/pull/1#discussion_r2926654293)
warns against executing untrusted PR code on a persistent self-hosted machine.

This patch does not deploy, migrate data, change secrets, or enable paid security
features. Remote scanner execution and exact-head checks must be assessed on
the draft PR; local audit success does not prove those hosted checks completed.
