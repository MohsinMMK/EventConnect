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
| fflate | 0.4.9 | 0.8.3 (compatible compression APIs verified) |
| @vitest/coverage-v8 | Missing | 4.1.11 (matches Vitest) |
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
propagation and continued report generation. Four additional tests verify the
PostHog compression APIs against Node zlib for empty, Unicode, and replay payloads:
`node --test scripts/security-audit.test.mjs scripts/security-dependencies.test.mjs`.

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

## Application and release-check repairs

- Stripe Connect status/link refresh now require an authenticated vendor and reject
  a mismatched identity before database or Stripe access. Existing RLS already
  restricts vendor profile reads; a deployed cross-vendor exploit was not proven.
  The onboarding `connected=true` query selects a step, while only server-confirmed
  charges/payout status marks verification complete.
- Async review/message loaders ignore obsolete responses and preserve retries,
  pagination, conversation state, and booking eligibility. Reduced-motion
  subscriptions use the React external-store API; internal navigation uses Link.
- Refunds retain existing percentages and rounding, but retained funds are derived
  from total minus refund so odd minor-unit amounts cannot create extra money.
- Booking submission now passes full vendor UUIDs and awaits a confirmed server
  result. The cart preserves items on failure/rejection, prevents duplicate clicks
  while pending, and removes only the submitted snapshot after success. Six new
  regressions cover these behaviors without external booking calls.
- Existing tests now match hour-based refund policy and current authentication,
  cancellation, validation, and result contracts. Meaningful negative and boundary
  tests were added. No test was excluded to obtain a passing result.
- CI installs Node 22 consistently, the matching V8 coverage provider, and both
  configured Playwright browsers plus Linux system dependencies. Coverage artifacts
  survive a failed threshold check. Coverage thresholds remain unchanged.
- Browser checks attach XSS dialog detection before navigation and use independent
  request contexts for concurrent reads instead of cancelling page navigations.
  Anonymous route/public-render checks are named for what they actually test;
  they do not claim authenticated role separation or CSRF mutation coverage.
  Customer/vendor tests use current accessible UI names, routes, and the inline
  cart; two data-dependent skips are replaced by explicit fixture requirements.

## Verification and remaining release gates

Node 22 and Bun 1.3.14 were used. Frozen Bun installation, eight audit/compression
checks, **234 Vitest tests across 19 files**, ESLint, TypeScript, production build,
and actionlint 1.7.12 pass locally.

Coverage executes but fails existing thresholds: lines 13.36%, statements 13.17%,
functions 13.92%, branches 9.33%; required 70%, 70%, 70%, 60%. This requires broad
additional application coverage; the gate is retained. CI has no running Supabase
fixture service, and Playwright's positive customer/vendor flows require seeded
accounts/data; `auth.setup.ts` is not configured as a project dependency. Those
flows cannot establish authenticated end-to-end release readiness in the current
fixture environment. No migrations or real account provisioning were performed.
The isolated Chromium security smoke suite passes 6/6; the complete local suite
still fails its nine positive authenticated/fixture flows and retains the existing
expiration skip. That skip was not introduced by this patch. Lifecycle prototypes
still do not exercise vendor acceptance/payment, real cancellation/refund, or
persisted 12-hour expiry. Cancellation UI currently contains a placeholder
callback; completing these product/fixture flows requires separately scoped work,
not a relabelled pass.

On commit b687132, both hosted secret scans passed. CodeQL extracted successfully,
but upload failed on repository entitlement; its preserved SARIF contains zero
results. The completed OWASP scan produced all eight report formats and flagged
fflate 0.4.9: the NVD range includes that version even though the reviewed
[GHSA-px8p-9vwx-vf98](https://github.com/advisories/GHSA-px8p-9vwx-vf98)
identifies it as fixed. The installed package is now 0.8.3, outside that NVD range,
with no suppression file or lower CVSS gate. The completed follow-up on bbf8482
scanned 22,717 dependencies with zero vulnerabilities and zero suppressions; all
eight OWASP reports were preserved. Its CodeQL PR diff-informed SARIF also had
zero results, with upload still blocked by entitlement. PostHog's three imported
compression APIs are compatible and regression-tested; its prebuilt embedded bundle is not
rewritten. Hosted follow-up results must be checked for the exact PR head.

A replacement for Next's fast-glob dependency was investigated but rejected:
substituting a different glob engine changes directory matching and could change
lint coverage. The supported upstream dependency chain and its failing advisory
gate are retained until a compatible reviewed fix is available.

For this personally owned private repository, CodeQL enablement requires an owner
entitlement decision. Official guidance requires an organization on Team or
Enterprise with GitHub Code Security for private repositories. Code Security is
listed at $30 USD per active committer per month, plus the underlying plan; see
[GitHub security plans](https://github.com/security/plans) and
[GitHub billing guidance](https://docs.github.com/en/billing/concepts/product-billing/github-advanced-security).
Settings → Security and quality → Advanced Security → Code Security is the relevant
owner control. Do not enable default setup alongside this advanced workflow.
No repository transfer, visibility change, paid feature, or account setting was changed.

PR #1 is not included or merged. It changes runner assignments in these same
workflow files and must be rebased/reviewed separately. This change retains
GitHub-hosted runners. Its [existing P1 review](https://github.com/MohsinMMK/EventConnect/pull/1#discussion_r2926654293)
warns against executing untrusted PR code on a persistent self-hosted machine.

This patch does not deploy, migrate data, change secrets, or enable paid security
features. Remote scanner execution and exact-head checks must be assessed on
the draft PR; local audit success does not prove those hosted checks completed.
