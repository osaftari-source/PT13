# PortOS implementation instructions

The parent Codex session is A01. Start by reading [Lead](docs/agents/portos_lead.md),
[Workflow](docs/development/WORKFLOW.md), [Authority](docs/development/AUTHORITY.md),
[Handoff](docs/development/HANDOFF.md) and [Acceptance](docs/development/ACCEPTANCE.md).
Stop implementation on any preflight mismatch, including a stale local baseline.

Use Mode B. Select roles from the Authority activation table. Explicitly read each
selected Markdown definition and pass its instructions with a bounded handoff to
a native built-in subagent. Require the specialist to read the same definition.

| Role | Definition | Maximum write authority within approved scope |
|---|---|---|
| A01 | [portos_lead](docs/agents/portos_lead.md) | Development branch implementation and integration |
| A02 | [portos_frontend](docs/agents/portos_frontend.md) | Assigned UI regions only |
| A03 | [portos_finance](docs/agents/portos_finance.md) | Read-only |
| A04 | [portos_qa](docs/agents/portos_qa.md) | Approved tests and synthetic fixtures only |
| A05 | [portos_security](docs/agents/portos_security.md) | Read-only |

Use at most two active specialists. No nested delegation. Only one writer,
including the Lead. Audit committed SHAs. Permissions are shared and restrictions
are instruction-based. If native delegation is unavailable, execute the roles
sequentially in the parent and disclose fallback. Never invent execution evidence.

Use synthetic data only. No real financial records, credentials, Sheets, Gmail,
live Apps Script, deployment settings, production merges or deployments. Assume
every tracked file is public. Report execution mode and outstanding checks.
Independent Claude review and separate owner release approval remain mandatory.
