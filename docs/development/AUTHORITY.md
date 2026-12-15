# Authority and activation

[Master role limits](../../AGENTS.md) apply to every assignment. A01 coordinates,
implements and integrates approved development work, pushes the candidate and
submits review. Financial formulas and staging infrastructure require explicit
task authorization and A01 implementation. Backend work requires separate scope.
A02 may edit assigned frontend regions only, never financial formulas. A03 and
A05 audit read-only. A04 may edit only approved tests and synthetic fixtures.

All roles may inspect approved source and run authorized tests. Read-only roles
must avoid state changes. Route artifact-producing tests to an authorized writer
through A01. No role may access real financial records, credentials, Google Sheets,
Gmail or live Apps Script endpoints, modify deployed Apps Script, Cloudflare or
deployment settings, merge production or deploy.

## Required specialists in addition to A01

| Task | Specialists |
|---|---|
| Visual redesign | A02, A03, A04, A05 |
| Minor CSS correction | A02, A04 |
| Financial calculation correction | A03, A04 |
| Transaction functionality | A02, A03, A04, A05 |
| Forecast or portfolio logic | A03, A04, A05 |
| Staging infrastructure | A04, A05 |
| Documentation only | None |
| Separately authorized backend modification | A03, A04, A05 |

Combine requirements for mixed tasks. Schedule in waves of at most two.
The [INFRA-002 exercise](ACCEPTANCE.md) is an exception to the documentation
row. It requires two read-only specialists for this test only.
Activation alone grants no write access. A01 always performs the final security
and authorization check.
