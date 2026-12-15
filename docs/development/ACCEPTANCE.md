# INFRA-002 acceptance

## Framework artifacts and exercise

For INFRA-002 only, compare the committed candidate with baseline
99c4bc8d599593497d737ee0dcc507d7bc0118f2. For future tasks use the approved
baseline, inventory and acceptance criteria for that task.

1. Compare git diff --name-status --no-renames between commits to the exact
   required additions below. Compare git ls-tree -r entries by path for all
   85 originals. Require identical modes and blob IDs and 95 total files.
   No TOML configuration or additional files.
2. Review all five roles against AGENTS.md, the authority matrix and all eight
   activation cases. Confirm stale checkout stop, Lead-inclusive single writer,
   two-specialist limit, no nested delegation, stable final audits, report fields
   and explicit native versus sequential execution.
3. Inspect all ten files manually and scan for private financial data, credentials,
   tokens, private configuration and sensitive links. Treat them as public Pages
   content. Record coverage and limitations. Stop on suspected disclosure.
4. In a fresh Codex task on the candidate verify HEAD and explicitly locate and
   read the master, five roles and four development guides. Report automatic
   loading separately only if independently demonstrated.
5. Under the [documentation exception](AUTHORITY.md), run two harmless native
   read-only specialists on the integrated SHA. Capture
   simultaneous running state and both [reports](HANDOFF.md) outside PT13.
   Mark unavailable checks NOT RUN. Confirm no production access or mutations.

Required additions, one per line

~~~text
AGENTS.md
docs/agents/portos_lead.md
docs/agents/portos_frontend.md
docs/agents/portos_finance.md
docs/agents/portos_qa.md
docs/agents/portos_security.md
docs/development/WORKFLOW.md
docs/development/AUTHORITY.md
docs/development/HANDOFF.md
docs/development/ACCEPTANCE.md
~~~

## Independent review gate

Record Claude code PASS separately for the exact candidate and patch under
[Step 06](WORKFLOW.md). Keep outstanding checks visible even after review.

## Release gate

Neither artifact acceptance nor review grants permission to merge or deploy.
Require the separate owner decisions and final audit in the workflow.
