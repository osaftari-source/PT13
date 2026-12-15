# PortOS Staging

INFRA-001 · OS v13.0.6.6 · owner Osman

[Approved spec](https://github.com/osaftari-source/agent-sandbox/blob/9d13f03a6508e10daabe8c0cfc30c2aa344c84a4/infra-001-staging/SPEC.md) · [spec review](https://github.com/osaftari-source/agent-sandbox/pull/24#issuecomment-7721257660)

## Run locally

Use a clean committed checkout of osaftari-source/PT13 on infra/portos-staging,
Node 22 or newer and Python 3. Run from the repository root.

```sh
npm ci --prefix staging --ignore-scripts --no-audit
node staging/build.mjs --local
python3 -m http.server 8041 --bind 127.0.0.1 --directory staging/dist
```

Open http://127.0.0.1:8041/ in a fresh profile on a dedicated port.
Verify STAGING, version, branch and the first 12 characters of git rev-parse HEAD.
Use fictional entries only. No credentials are needed. Use Record activity for
transactions, Dashboard for reconciliation, Monthly for reports, Portfolio for
scenarios and values, and Settings for theme and masking. Reset Test Data
asks for confirmation, clears only three portos-stage keys and reloads.
Close other tabs first. Storage is local per origin. The branch alias retains
edits across builds, so reset before testing each candidate or new calendar month.
An immutable deployment URL has separate storage.

## Isolation and maintenance

Only serve staging/dist, never the checkout. The local static server exercises
the meta CSP. The test server also applies the Pages response headers.
Scripts, CSS, manifest, images and worker use the staging origin only. Data
images and inline styles support the existing UI. All connections, forms,
base overrides and inline scripts are blocked. Headers also deny framing.
Chart.js is installed by npm at build time. No runtime CDN or API is required.
The worker cleans only obsolete portos-stage:v1: caches and never serves
cached content. Offline use and production PWA updates are outside this preview.

The build replaces authentication, connection settings and transport in memory.
The fixture generator uses invented amounts and the app's institution labels.
Mock calls use a private object copy and save successful writes locally.
The build extracts only reviewed row handlers, action dispatch, schemas and
value helpers from the digest-pinned backend. It does not execute Apps Script
or include Google entry points or services. Review ranges and the digest on
backend changes. Reallocation is a staging extension because the frontend
submits it but the pinned backend validator omits it. No concurrency, bank
integration, server locks or live authentication are simulated.

GitHub Pages still uploads the repository. Added paths are .gitignore and
staging/{README.md,build.mjs,fixture.mjs,mock-api.txt,package.json,
package-lock.json,test.py}. These sources contain no staging page or worker.
Generated output and dependencies are ignored. Never force-add them or run
this build inside the production workflow. The generated app also rejects
production hosts. A production upload allowlist would reduce source exposure
and needs a separate approved change. No workflow change is included here.

## Cloudflare Pages settings plan — inactive

After independent PASS and explicit owner authorization only, use a free
Git-integrated Pages project named portos-staging with the following settings.
If the slug is unavailable, review the host guard before proceeding. If setup
would trigger an uncontrolled initial build, stop before connecting Git.

| Setting | Required value |
| --- | --- |
| Source | GitHub osaftari-source/PT13 only, no fork builds or deploy hooks |
| Production branch | reserved portos-staging-disabled, automatic production deployments off |
| Preview branches | Custom, include only literal infra/portos-staging, exclude main, no wildcard includes |
| Build | repository root, Node 22+, npm ci --prefix staging --ignore-scripts --no-audit && node staging/build.mjs |
| Output | staging/dist |
| Secrets, bindings, custom domains, analytics | none |

Verify settings before enabling preview pushes. Require a clean checkout,
matching origin, CF_PAGES_BRANCH and CF_PAGES_COMMIT_SHA equal to Git HEAD
for the SHA and the allowed branch for the ref. Detached checkouts rely on
Pages for the branch association. Never supply --local to Pages. A Git branch
can change its own build code, so provider restrictions are essential.
Review every allowlist expansion in both the project settings and build guard.

After authorization capture settings evidence, compare an allowed push to
its deployment SHA and URL, verify subsequent pushes refresh the alias and
inspect deployment history for excluded branches and forks. Check CSP headers
and repeat device tests on Galaxy S24 Ultra. Disable preview builds to stop
updates. No production DNS, GitHub Pages or main change is required.

## Acceptance evidence

Run python3 staging/test.py after dependency installation with Python Playwright
and /usr/bin/chromium available. The test builds the committed HEAD and
serves only the output on a random loopback port. Tested on Chromium
156.0.8078.79, 412 × 915 CSS pixels, Node 24.22.3, December 2026.

| Section 11 | Observed local result |
| --- | --- |
| 1–3 | Dashboard opened directly. Settings had no endpoint, token or PIN controls. Mock writes made no external requests. |
| 4–5 | Scoped getItem guard passed. Synthetic local and session canaries survived confirmed reset. Original transactions restored. |
| 6–7 | Unknown action rejected. Malformed stored data removed the app. Deliberately aborting app.js left it hidden with an unavailable notice. |
| 8 | Python compared bytes for every one of 75 baseline paths against git show at 4ae3f2b9e07f6d453609ea27349391c6e0b29f85. All matched, including runtime, icons, backend and workflow. |
| 9 | Old staging cache removed, another-app retained. |
| 10 | Reviewed fixture provenance and scanned text output and staging sources for Google endpoints and common credential markers. No matches. Marker scanning cannot prove absence of all secrets. |
| 11 | Local Pages simulation accepted matching metadata only. Missing branch, missing SHA, wrong SHA, main and fork/topic rejected. Live provider enforcement awaits activation. |
| 12 | Playwright intercepted requests. Zero external URLs. Only loopback /, app.js, chart.js, styles.css, service-worker.js and test setup Chart-LICENSE.md observed. |

Section 12 passed locally. Mobile navigation rendered all four pages.
Guaranteed-only scenario and return to base, dark/light and masking toggles
worked. Tests open forms using app functions, submit through Chromium and
check state for expense create/edit/delete, split and reimbursement, investment,
reallocation, bank and wallet counts including automatic shortfall expense,
valuation confirmation, full Monthly Report preview and reset. Additional
adapter calls exercised receivable creation, metadata, settlement and snapshots.
The test uses a fresh browser context with Chromium sandbox disabled in the
container. Physical device, live provider and independent implementation
review results remain pending.
