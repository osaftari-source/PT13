# PortOS development workflow

## Step 05 — implementation

1. Verify owner authorization, origin, remote main SHA, local HEAD, clean status
   including untracked files, approved development branch, exact specification
   commit and corresponding independent Claude specification PASS. Use git
   ls-remote origin refs/heads/main, git rev-parse HEAD, git branch --show-current
   and git status --porcelain. Start the authorized branch at the approved SHA
   only after approval and PASS. For resumed work verify the approved base and
   authorized intervening commits. Stop on mismatch until locally reconciled
   and verified. Connector access alone cannot correct a stale checkout.
2. Apply [Authority](AUTHORITY.md) and issue bounded [handoffs](HANDOFF.md).
   Inspect baseline behavior and plan synthetic tests before edits.
3. Serialize implementation and test changes. Commit the integrated candidate.
   Run required audits on that SHA and execute authorized regressions.
4. Resolve in-scope findings, escalate scope changes, repeat final audits and
   regressions after revisions. A01 checks authorization, security and the full
   diff. Freeze exact candidate SHA, binary-capable Git patch from baseline,
   patch SHA-256, inventory, test evidence, execution mode and specialist reports.
   Push only the authorized development branch and open the implementation PR.

## Step 06 — independent Claude review

Use osaftari-source/agent-sandbox, base dot-review-inbox, non-draft PR beginning
[Dot review], branch dot-review/<task-id>/<phase>/<round> with spec or code and
r1 or r2. Code r1 links the same-task spec PASS and exact spec SHA. Supply
baseline, candidate, exact patch and SHA-256, inventory, integrity checks, tests,
findings and limitations. Verify the verdict against the submitted revision.
Only a BLOCKED r1 permits r2 with prior review link and blocker IDs. Escalate
unresolved r2 blockers to the owner. Internal audits cannot replace Claude PASS.

## Release boundary

Apply [Acceptance](ACCEPTANCE.md). Staging promotion and production merge each
require separate owner authorization. Require an owner-approved final audit
before production. A main merge automatically republishes the repository root
via GitHub Pages. INFRA-002 needs no Cloudflare build.

For the first real pilot, v13.0.6.7 Visual Monthly Command Centre, assess native
execution evidence, financial integrity, regression coverage, coordination cost
and internal findings within the approved release scope.
