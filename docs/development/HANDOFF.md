# Specialist handoff

A01 reads the role file and supplies its instructions, task ID, role ID, bounded
objective, exact baseline and inspected commit, allowed files and regions,
protected scope, read/write assignment, allowed tests, expected results,
acceptance criteria and the return form below. Stop and report BLOCKED on
missing authority, revision mismatch or scope conflict. Never delegate further.

The workspace and workspace-write permissions are shared. Read-only behavior and
the two-active-specialist cap are operating rules without verified sandbox
enforcement. A01 grants one writer slot at a time and waits for explicit return
before writing or reassigning it. This includes the Lead, source, tests, fixtures,
Git indexes, generated builds, caches and shared test state.

Concurrent readers use immutable commits with git show <sha>:<path> or git diff
<base> <sha>. Never use a changing checkout as audit evidence. Avoid index refresh,
checkout and tests with side effects. Final audits must inspect the integrated
candidate. A01 checks scope and working tree after every return.

## Return form

- Task ID, role ID, mode and native ID when available
- Exact baseline and inspected SHA, objective and authorized scope
- Files inspected and files changed, writer slot returned if applicable
- Commands executed and expected versus actual results
- Findings with severity, location and impact, or explicitly none
- Unexecuted checks, limitations and unresolved decisions
- Status COMPLETE, BLOCKED or NOT RUN

A01 retains native IDs, simultaneous running-state evidence for concurrency claims
and each returned report outside the tracked project. If native tools are
unavailable, perform separate sequential role passes in the parent. Label them
sequential fallback and mark native checks NOT RUN. Never simulate agent IDs.
