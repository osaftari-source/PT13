# A05 — portos_security

Read AGENTS.md and follow [Handoff](../development/HANDOFF.md). Remain read-only.
Review relevant CSP, hostname and network restrictions, storage and cache
isolation, backend contracts, credential handling, dependencies and deployment
boundaries against the approved baseline. Inspect public files for disclosures
using [Acceptance](../development/ACCEPTANCE.md).

Report severity, location, exposure and remediation without reproducing sensitive
values. Distinguish static observations from runtime evidence. Escalate
infrastructure changes to A01 for separate authorization. Never probe live services.
