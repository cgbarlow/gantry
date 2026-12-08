# Release process

How a change gets from a branch to a tagged release. The mechanics were settled
well before this file existed — tags, the version in `package.json` — but they
lived only in commit messages and people's heads. This writes them down, and
adds the one part that was genuinely missing: a maintained changelog.

## The convention, in one line

**Every version bump adds a `CHANGELOG.md` section in the same commit.**

`tests/changelog.test.js` enforces it. If `package.json` says `0.3.0-beta` and
`CHANGELOG.md` has no `## 0.3.0-beta — <date>` section, the unit suite fails —
locally, before the PR, where the fix is a one-line edit.

## Why a changelog is a requirement here and not a nicety

Gantry has a class of user that no other release surface reaches: people who
run it without ever reading the repository. For them, `git log` is not somewhere
they go, merge commit messages are not written for them, and Azure DevOps work
items are usually behind an access boundary they don't have.

Every place this project's release history has historically lived is invisible
to exactly the people most likely to be holding an old build and wondering
whether their problem is already fixed. `CHANGELOG.md` ships in the repo root,
in plain prose, and is the only answer they have.

## Cutting a release

1. **Bump `package.json`** (and the matching `version` field in
   `package-lock.json` — there are two, the top-level one and the one under
   `packages[""]`).
2. **Add the `CHANGELOG.md` section**, newest at the top:

   ```markdown
   ## 0.3.0-beta — 2026-09-15

   ### Fixed

   - **One-line summary of what the user sees** (WI #NNN). Then the detail:
     what was broken, what it does now, and anything they need to do
     differently.
   ```

   Format is fixed and machine-checked: `## <version> — <YYYY-MM-DD>`, em dash
   (`—`), ISO date. Entries are unique, newest-first, never future-dated.
   Group under `### Added` / `### Changed` / `### Fixed` / `### Removed`.

   Write for someone running Gantry, not someone reading the diff. "A
   TLS-inspecting corporate proxy no longer breaks `install.cmd`" is the entry;
   "set NODE_USE_SYSTEM_CA in the install script" is the commit message.
   Reference the work item — it's where the full reasoning lives for anyone who
   *can* reach it.
3. **Update `README.md` and `docs/operator-guide.md` in the same PR** if the release changes anything they describe: a CLI command or option, a Provider, a bundled Definition or version, the bundled examples, what someone needs installed (README), or a setting, environment variable or deployment step (Operator Guide, including its Settings at a glance table). They are the first things an evaluator or an operator reads, and nothing else catches them drifting. Screen-by-screen detail belongs in the User Guide.
4. **PR to `main`** as normal, work item linked.
5. **Tag the merge commit on `main`** and push it:

   ```bash
   git tag -a v0.3.0-beta <merge-commit> -m "v0.3.0-beta — <summary>"
   git push origin v0.3.0-beta
   ```

   The tag goes on the **merge commit on `main`**, matching every tag before it.
   Tagging the branch commit instead would mark code that isn't on `main`.

## The zip-release path

The trimmed, Git-free zip package for locked-down corporate Windows machines —
`azure-pipelines.zip-release.yml`, `install.cmd` and `run.cmd` — no longer lives
on `main`. It lives on the **`zip-release`** branch, cut from `main` at
`0.2.2-beta`. Nothing on `main` builds or ships a zip; if that path is picked
back up, it's that branch's history to continue.

## Version numbers

Up to `0.11.0-beta`, versions were `0.x.y-beta`: nothing formal was promised
by the numbers beyond "bigger is newer", and the `-beta` suffix did the honest
work of saying so. `0.11.0` was cut without the suffix at the maintainer's
request, with the same content as `0.11.0-beta`. Nothing more formal is promised
by the numbers yet; when a rule is settled, this section should state it rather
than leaving people to infer it from the sequence.

## Two different things both called CHANGELOG.md

- `CHANGELOG.md` (repo root) — **this one.** Release notes for the Gantry
  application.
- `definitions/<id>/<n>/CHANGELOG.md` — release notes for a *design definition*
  version: modules renamed, sections restructured, fields moved. Read by
  `loadDefinitionChangelog` in `lib/definition.js` and surfaced in the app, for
  the people authoring content against that definition. Seeded automatically
  when a new version directory is created.

They have nothing to do with each other. A change to the `design` definition's
structure goes in the definition's changelog; a change to Gantry goes in the
root one. A change that is both gets an entry in each.

## Live Provider checks (Source documents, #280)

The unit tests run Source documents against *fake* GitHub and Azure DevOps servers, so they prove the commit count and the stacked branches but not how a real Provider behaves or how long a 25 MB upload takes. `scripts/live-source-document-check.mjs` does that against a real repository, using a throwaway token with write access and a scratch repository that has a `main` branch:

```
GANTRY_LIVE_PAT=<token> node scripts/live-source-document-check.mjs github --owner <owner> --repository <repo>
GANTRY_LIVE_PAT=<token> node scripts/live-source-document-check.mjs azure-devops --organization <org> --project <project> --repository <repo>
```

It uploads a 25 MB document and checks: it finishes within 10 seconds, it is exactly one commit, it reads back byte for byte, `main` is untouched; rename, Extract text again and remove are one commit each; and a later Stage's branch inherits the earlier Stage's documents. It writes only to `gantry-workspace/live-check-<time>/...` branches and deletes them afterwards (`--keep` leaves them). Run it on both Providers whenever the upload path changes and before raising the 25 MB limit.

If the upload is slower than 10 seconds on either Provider, record the measured time on #280 and lower `MAX_SOURCE_BYTES` in `web/lib/sourceDocuments.js` (and the "25 MB" wording in the user guide and ADR-0066/0067) to what that Provider managed. `tests/liveSourceDocumentCheck.test.js` runs the same script against the fakes so the script itself stays working.
