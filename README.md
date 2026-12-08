# Introduction

**Gantry turns the evidence you gather into the documents a gated process asks for. You bring good inputs; the AI interview drafts from them, asks you about the gaps and contradictions, and holds the work to the process's standards; you decide what is saved.**

## Quick start

You need [Node.js 24 or later](https://nodejs.org/en/download) and [Git](https://git-scm.com/downloads).

```bash
git clone https://github.com/cgbarlow/gantry.git
cd gantry
npm install
npx gantry serve
```

Open http://localhost:3000. The **Examples** workspace has finished instances to look around. To have the AI interview draft your own, add an AI Provider under **Global Settings → AI Providers**, then use **+ New Workspace**. [Try it](#try-it) walks through those steps, and [Installation](#installation) covers each platform, putting `gantry` on your PATH, optional extras and a fix for corporate proxies.

**More:** [User Guide](docs/user-guide/index.md) · [Operator Guide](docs/operator-guide.md) (run it for a team or in a container) · [Executive Summary](docs/exec-summary.md) (the short version)

## What Gantry does

Most people use Gantry through its web UI and its **AI interview**. Your job is to gather high-quality inputs (a client brief, requirements, meeting notes, an earlier design, a web page, the code itself) and give them to Gantry as **Source documents**. The AI interview reads them, drafts each Stage's Fields, cites the document every fact came from, and asks you about whatever is missing or doesn't agree. It holds the draft to the process's quality bar: what each Gate requires, how much to write in each Field, a source for every figure, and a Key decision only where there is a real trade-off.

You stay in the driver's seat. You answer the questions, edit the drafts and save. Nothing the AI writes is saved until you confirm it, AI-written content stays `draft` until a person agrees it, and the AI never passes a Gate that needs a person's approval. The AI does the transcribing; you do the judging.

Underneath is one idea: Gantry separates the *content* of a process from the *documents* it produces. A process is described once as a **Definition** (its stages, its gates, its modules), each initiative's content is captured once as **Modules**, and every document a gate asks for (a Solution on a Page, a business case, a handover pack) is rendered from that data on demand. There is one set of data, not five documents that drift apart.

Gantry itself knows nothing about design, recruitment or anything else. Every use case is a Definition, and Definitions are configuration. Gantry ships with two, `design` and `recruitment-onboarding`.

The web UI and the AI are not the only way in. Modules are plain Markdown files you can edit by hand, the `gantry` CLI checks and renders them, and an outside agent such as Claude Code can do what the web UI does through the Gantry MCP server (see [Working with agents](#working-with-agents)).

The thinking behind Gantry is set out in [*The Organisation as Code*](https://agentics.org.nz/blog/the-organisation-as-code/), an essay on running work the way good software is built. Gantry is one of its worked examples.

![The AI interview on the SOAP Stage of the gantry example: four Source documents in the left rail, the AI's summary and a round of two question cards in the centre, each with a recommended answer and the reason for it, and the live draft of the Stage's Modules on the right](docs/images/readme-ai-interview.png)

## The problem this solves

Most governance processes accrete documents. Each gate demands its own artefact, each artefact re-states 60% of the last one in a slightly different shape, and every one of them is a separate Office file living in a separate library with a separate owner. Six months in, nobody can tell you which version is true.

The usual response is to rationalise the document set. That works for about a year.

Gantry attacks the coupling instead. The document is a *view*. The data is the thing. If a gate needs a two-page summary and the delivery team needs a detailed spec, those are two renderings of the same underlying modules, not two documents to keep in sync.

The other cost is the writing itself. Someone reads the brief, the minutes and the last design and transcribes them into each template, and the gaps and contradictions between those inputs surface late, in review. The AI interview does the transcribing from the evidence you give it, and puts the gaps and contradictions to you as questions while the stage is still being written, each with the document it rests on.

Because the shape of that problem is not unique to any one process, the engine is deliberately empty. Anything with stages, gates and repeated content is a candidate.

## How it works

```
  inputs                  AI interview              you                    documents
  Source documents ──►    drafts each Field,  ──►   answer, edit,   ──►    rendered at each
  (files, web pages,      asks about gaps and       save; a person         Gate from the
   code repositories)     contradictions, holds     agrees and passes      saved Modules
          ▲               the Definition's bar      the Gate
          │                                            │
          └──── an input changes: its Fields are flagged Out of date ──► Bring up to date
```

1. **Gather the inputs.** Add Source documents to an Instance: upload files (Word, PowerPoint, spreadsheets, PDFs, Markdown, text and images), add a web page by its address (the server keeps a snapshot), or point at a code repository on GitHub, Azure DevOps, GitLab or Bitbucket, which the AI reads live.
2. **Run the AI interview.** Connect an AI Provider (its key stays in your browser) and open **✦ AI interview** on a Stage. The AI drafts every Field the inputs support into a live preview, asks question cards in rounds, settles preferred terms, offers Key decisions and records open questions. It works to the Definition's own Interview instructions and to Gantry's rules, which no Definition can override.
3. **Decide and save.** Choose answers, edit drafts by hand, keep what is already saved or take the AI's version. Saving writes the Stage's Modules and its decisions log together. A Stage moves on once its Gate passes; in a remote workspace, only once its Pull Request is approved, one Stage at a time in order.
4. **Keep it current.** When a Source document is replaced, removed or read again with different text, or a file the AI drew on in a code repository changes, the Fields that drew on it are flagged **Out of date**. **Bring up to date** works through exactly those Fields with you, a card each.
5. **Render at the gate.** Render the documents the Gate asks for, to Word and Markdown, whenever you need them. They are derived from the Modules, so you change the Modules and render again rather than edit the document. When a reviewer sends a Word document back with comments, bring it in as a **Reviewed copy** and work through the comments with the AI.

In a remote workspace, Git is the audit trail: each Stage's work is committed to its own branch and approved through a Pull Request, so who changed what, when, and why is a `git log`, not a version-history table nobody maintains.

The [User Guide](docs/user-guide/index.md) walks through all of this, starting with [The AI interview](docs/user-guide/index.md#the-ai-interview) and [Source documents](docs/user-guide/index.md#source-documents).

## Concepts

The terms below are the ones the app uses. [`CONTEXT.md`](CONTEXT.md) has the full glossary.

| Term | What it is |
|---|---|
| **Definition** | A reusable, versioned description of a process: its Stages, Gates, Modules and the documents it renders. Each version is a numbered folder (`definitions/<id>/<n>/`), and a published version never changes. |
| **Stage** | A phase of the process. Stages are ordered, and each ends at a Gate. |
| **Gate** | The decision point at the end of a Stage. It passes when one of the Artefacts that count toward it has every Field it requires filled in. |
| **Module** | A self-contained piece of the process's content, such as Background or Non-functional requirements, made up of Fields. Modules are the source of truth. |
| **Instance** | One run of a Definition for one initiative, such as one project or one hire. It has its own Modules, current Stage, Source documents and settings. |
| **Workspace** | Where Instances' data lives: a **remote** workspace (a repository on a Provider), a **server** workspace (a folder on the Gantry server, or in an Azure Blob container), or a **local** workspace (a folder on your own machine). |
| **Provider** | The suite a remote workspace's repository and work items both come from: Azure DevOps, GitHub, GitLab or Atlassian (Bitbucket and Jira). Each Stage in a remote workspace is approved through a Pull Request (a Merge Request on GitLab). |
| **AI Provider** | The AI service the interview uses: Anthropic, OpenAI, OpenRouter, Ollama, LM Studio or any OpenAI-compatible service. It is set up in your own browser and has nothing to do with a Provider. |
| **Source document** | Evidence an Instance's content is drawn from: an uploaded file, a snapshot of a web page fetched from its address, or a pointer to a code repository the AI reads live. Content cites it, and each document lists what it cites in a Sources appendix. |
| **AI interview** | Drafting a Stage with an AI from its Source documents. The AI asks question cards about gaps and contradictions and works to the Definition's rules; nothing is saved until you confirm the Stage. |
| **Key decisions** | A Module Gantry provides for the decisions that matter: hard to reverse, surprising without their context, and a real trade-off. Each keeps the number it was given (`AD01`, `AD02`, …). |
| **Decisions log** | Each Stage's record of what was decided in the interview, with your answers in your own words. It is saved with the Stage's content, as `interview/<stage>.yaml`, and never printed in a document. |
| **Out of date** / **Bring up to date** | A Field is Out of date when something it drew on has changed: a Source document replaced, removed or read again, or a file it used in a code repository. Bring up to date works through those Fields with you, one card each. |
| **Artefact** | A document rendered from the Modules for a Gate, such as a Solution on a Page, as Word (`.docx`) and Markdown. It is generated, never hand-edited. |
| **Reviewed copy** | A Word document Gantry rendered that came back with comments and tracked changes. Brought into the Instance, its comments are worked through with the AI, and a Review response list goes back to the reviewers. |
| **Stage advancement** | In a local or server workspace, a Stage moves on self-serve once its Gate passes. In a remote workspace it moves on only when its Pull Request is approved on the Provider, and approvals go in Stage order (see [Working with Instances](#working-with-instances)). |

The key rule: **artefacts are derived, modules are authored.** If you find yourself editing a rendered artefact, something is wrong with the module spec.

## Principles

**Data over documents.** If content lives in two places, one of them is a rendering.

**The AI drafts; people decide.** The AI interview works from the evidence you give it and marks every fact with where it came from. It changes saved content only through a question you answer, and nothing it writes can pass a Gate that needs approval.

**Flat files, no database.** Git gives history, review, branching, access control and offline work for free. A database would give you a migration problem and a backup schedule.

**Proportionate by design.** The definition declares what each gate genuinely requires. Completeness is checked against that, not against the full module set.

**Process-agnostic engine.** Nothing in Gantry knows what a SOAP is. Design is a definition, and definitions are configuration.

**Several front ends, one store.** The web UI, a text editor, the CLI and an outside agent over MCP all read and write the same Module files. There is no synchronisation step, because there is nothing to synchronise.

---

# Getting Started

## Try it

1. **Install and start Gantry** (see [Installation](#installation)): [clone the repository](https://github.com/cgbarlow/gantry), run `npm install` and `npm link`, then `gantry serve`, and open the address it prints.
2. **Look at a finished example.** The Workspaces page shows the bundled **Examples** workspace. Open `gantry`, Gantry's own hosting proposal written as a Full Solution on a Page on `design` version 4, or `kiwi-cover-mutual`, a fictitious insurer's design that also shows the interview's evidence: four Source documents, citations, a decisions log on every Stage and a Reviewed copy. A third, `platform-engineer`, is a hire on `recruitment-onboarding`. See [Example instances](docs/user-guide/index.md#example-instances) in the User Guide.
3. **Connect an AI Provider.** Under **Global Settings → AI Providers**, add Anthropic, OpenAI, OpenRouter, Ollama, LM Studio or any OpenAI-compatible service, and press **Test connection**. The key stays in your browser. See [AI Providers](docs/user-guide/index.md#ai-providers) in the User Guide.
4. **Start your own.** **+ New Workspace** creates an Instance, by default in a folder on your own machine (a local workspace, which needs Chrome or Edge). Turn on **Advanced mode** in Global Settings for a workspace on the server or on a Provider. Add your Source documents, then open **✦ AI interview**.

## Installation

Gantry runs anywhere Node.js does, including Windows, without WSL. It's built and tested on Linux, so WSL is the safer choice on Windows if you want the exact environment the tests run in.

**1. Install Node.js 24 or later.**

- **Linux (Debian/Ubuntu):**
  ```bash
  curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
  sudo apt-get install -y nodejs
  ```
- **Windows:** download the 64-bit **Windows Installer (`.msi`)** from https://nodejs.org/en/download and run it, then open a new terminal so `node` and `npm` are on your `PATH`. With winget: `winget install OpenJS.NodeJS.LTS`.

**2. Install Git.** You need it to clone Gantry. Gantry also uses it to name the commit a document was rendered from, for Instances kept on the server's own disk.

- **Linux (Debian/Ubuntu):** `sudo apt-get install -y git`
- **Windows:** download the 64-bit standalone installer from https://git-scm.com/download/win and run it.

**3. Optional: install Pandoc 3.x.** The web UI renders Word documents with a copy of Pandoc that runs in your browser, so it doesn't need this. You need Pandoc installed only to use the `gantry render` command, or to switch the web UI to the server's own Pandoc in Global Settings (it also falls back to that if the in-browser copy fails to load).

- **Linux (Debian/Ubuntu):** `sudo apt-get install -y pandoc`, or the latest `.deb` from the [Pandoc releases page](https://github.com/jgm/pandoc/releases/latest) if your distribution's is old.
- **Windows:** download `pandoc-<version>-windows-x86_64.msi` from https://github.com/jgm/pandoc/releases/latest and run it. With winget: `winget install --exact --id JohnMacFarlane.Pandoc`.

**4. Clone and install Gantry** (the same on every platform):

```bash
git clone https://github.com/cgbarlow/gantry.git
cd gantry
npm install
npm link             # puts the `gantry` command on your PATH
```

`npm install` fetches everything, including the libraries the web UI loads in the browser. Gantry serves those straight from `node_modules/`, so keep that folder wherever `gantry serve` runs (don't `npm prune --production` it away).

> **Behind a corporate proxy on Windows?** If `npm install` fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` for `registry.npmjs.org`, `github.com` or both, your network inspects HTTPS (Zscaler, Netskope, a corporate firewall) with a certificate Windows trusts but Node doesn't. Tell Node to use the Windows certificate store with `setx NODE_USE_SYSTEM_CA 1`, then open a **new terminal** (`setx` only affects new ones, which is the usual reason it seems not to work) and run `npm install` again. For one session only: `set NODE_USE_SYSTEM_CA=1` (cmd) or `$env:NODE_USE_SYSTEM_CA=1` (PowerShell). If it still fails, the proxy's certificate isn't in the Windows store: ask IT for a PEM copy and point `NODE_EXTRA_CA_CERTS` at it.

**5. Optional: let `gantry render` draw Mermaid diagrams.** The web UI draws diagrams in your browser and needs nothing extra. The `gantry render` command draws them in a headless Chromium (docs/adr/0055):

```bash
npx playwright install chromium          # on Linux, add --with-deps to install the system libraries too
npm install --include=optional           # only if you installed Gantry with --omit=optional
```

Without it, `gantry render` still works: it leaves each diagram as Mermaid source text and prints a warning with these commands.

**6. Run it.** `gantry serve`, then open the address it prints (http://localhost:3000 by default).

To run Gantry in a container or for a team instead, see the [Operator Guide](docs/operator-guide.md).

### What Gantry needs

| Dependency | Version | Needed for |
|---|---|---|
| Node.js | 24+ (`engines.node` in `package.json`) | Everything |
| Git | 2.x+ | Cloning Gantry; naming the commit in documents rendered from a server workspace on disk. Remote workspaces don't need it: Gantry reaches every Provider over its web API |
| Pandoc | 3.x | Only `gantry render`, or the web UI's server-rendering option |
| Playwright's headless Chromium | the `playwright` version in `optionalDependencies` | Only Mermaid diagrams in `gantry render` |
| Chrome or Edge | current | Only local workspaces, which use the browser's File System Access API |

A remote workspace needs nothing else installed: no Azure CLI, no `gh`, no local Git. It needs a Personal Access Token for that workspace, entered in the browser when first asked; the [User Guide](docs/user-guide/index.md#choosing-a-provider) lists the permissions each Provider's token needs. Checking a rendered `.docx` visually during development also needs LibreOffice (`soffice`) and Poppler (`pdftoppm`); using Gantry doesn't.

## Releases

Release notes are in [CHANGELOG.md](CHANGELOG.md), one section per release, newest first. Gantry is under active development and releases come often, so read it before you upgrade, especially its **For operators** notes. Your content is protected from that churn by Definition versioning: a published Definition version never changes, so an Instance keeps rendering the same until you move it with **Move to v<N>…** in its Instance Settings, which shows first what the move removes (see [Definition versions](docs/user-guide/index.md#definition-versions-and-the-definitions-page)).

## Working with Instances

**The web UI and the AI interview are the main path.** `gantry serve` opens a dashboard of every Instance the server knows about, in any kind of workspace. Opening one walks you through the process Stage by Stage, with each Field's guidance inline. Add Source documents, run the AI interview, edit and save, then render. Under the hood it writes the same files a person editing by hand would; there is no second store and no import or export step. The [User Guide](docs/user-guide/index.md) covers every screen.

**Where an Instance lives** is chosen when you create it with **+ New Workspace**:

| Workspace | Data is kept | Moving to the next Stage | More |
|---|---|---|---|
| **Local** (the default) | In a folder on your own machine, which you pick in the browser. The server keeps no record of it, and editing and saving work with no server at all; rendering a document still uses the server | **Advance to next stage** once the Gate passes | [Local workspaces](docs/user-guide/index.md#local-workspaces) |
| **Server** (Advanced mode, or when the operator has set up a Blob container) | In a folder on the Gantry server's disk, or in an Azure Blob container | **Advance to next stage** once the Gate passes | [Server workspaces](docs/user-guide/index.md#server-workspaces) |
| **Remote** (Advanced mode) | In a repository on a Provider, under `gantry-workspace/<slug>/`, with a branch per Stage | The Stage's Pull Request is approved on the Provider, then **Check status** merges it | [Choosing a Provider](docs/user-guide/index.md#choosing-a-provider), [Approval workflow](docs/user-guide/index.md#approval-workflow) |

Local and server workspaces have no work items, branches or Pull Requests. A remote workspace has all three, and each person uses their own Personal Access Token for it, kept in their browser and never stored by the server (docs/adr/0038).

**How far each Provider has got:**

| Provider | Repository and work items | Status |
|---|---|---|
| Azure DevOps | Repos and Boards | Complete |
| GitHub | Repositories and Issues | Complete |
| GitLab | Projects and Issues (gitlab.com) | You can register a workspace, and Instances already in its Project are found; their stage branches, Merge Request sign-off, work items and reviewers work. The wizard can't create an Instance in one yet, and saving Modules from the editor doesn't work yet, so there are no Source documents, AI interview or decisions log on GitLab so far |
| Atlassian | Bitbucket Cloud and Jira Cloud | You can register a workspace and add an Atlassian library repo; a workspace can't hold an Instance yet |

**Approval in a remote workspace** (docs/adr/0014, 0034, 0063). Each Stage's work goes on its own branch, `gantry-workspace/<slug>/<stage>`, stacked on the previous Stage's branch while that one awaits approval, so work carries on meanwhile; `main` only ever holds approved Stages. A Save commits the changed Module files; documents are committed when you press **Render**. **Request Sign-off** opens the Stage's Pull Request once its Gate passes, the Owner approves or asks for changes on the Provider, and **Check status** reads the vote and, once approved, merges the Pull Request and moves the Instance on. Approvals go in Stage order: a later Stage that is ready while an earlier one is still pending shows as **approval queued**, and its Pull Request opens once the earlier one merges. **Request Review** asks colleagues for informal, non-gating feedback at any point, as one work item (or GitHub issue) per reviewer. The User Guide's [Approval workflow](docs/user-guide/index.md#approval-workflow) covers all of it, including re-opening a signed-off Stage and re-approving content a later Stage changed.

**Work items in a remote workspace.** When you create an Instance in a remote workspace, the wizard can link it to a parent work item (an Azure DevOps work item or a GitHub issue), and Gantry creates one child under it per Stage: on GitHub a native sub-issue where the repository has them, otherwise a task-list entry in the parent and a `Part of #<n>` line in the child (docs/adr/0040). Linking happens only at creation. Each Stage's work item shows on its Work Item Detail card, and **Check status** checks the Stage's gate and, once you confirm, moves the work item on, to a state the work item type really has on Azure DevOps (docs/adr/0011). The review status (Requested, In review, Changes requested, Approved, Rejected) is a custom field on Azure DevOps (docs/adr/0024) and a `gantry:review/<status>` label on GitHub. On GitHub, a Pull Request review of `APPROVED` or `CHANGES_REQUESTED` counts; `COMMENTED` and `DISMISSED` count as still pending. A work item is for tracking only: the Pull Request is what approves a Stage.

**Clone and write.** The Modules are flat Markdown files. Clone the repository holding them, read the Definition, and fill in the module files in your editor. Every module carries its own spec and guidance, so you're not guessing at what "Background" is supposed to contain. The [CLI](#cli) checks and renders what you wrote.

**An outside agent over MCP.** An agent such as Claude Code can do what the web UI does, including running a whole AI interview, through the Gantry MCP server (see [Working with agents](#working-with-agents)).

None of these is the "real" one. They're front ends onto the same data.

## Your first instance from the command line

```bash
gantry new design my-initiative                 # start an instance
gantry status my-initiative                     # what does the current stage need?
gantry check my-initiative --gate business-case # does it pass the gate? (any gate, not just the current stage's)
gantry serve                                    # fill it in through the web UI, or edit the files by hand
gantry render my-initiative soap                # produce the document
```

`gantry new` creates the Instance in the reserved `default` workspace under `./workspaces`, so a listing names it `default/my-initiative`. Every command that takes a `<slug>` accepts the bare slug or that workspace-qualified form; the qualified one matters only when two workspaces have the same slug, where a bare slug reports the ambiguity rather than guessing.

---

# Reference

## CLI

| Command | Does |
|---|---|
| `gantry definitions [--json]` | List the Definitions available, with their stages and versions |
| `gantry instances [--json]` | List Instances, with the workspace each lives in, its Definition and current stage |
| `gantry new <definition> <slug> [--owner <name>] [--assignee <name>] [--size <size>] [--classification <marking>] [--definition-version <n>]` | Create an Instance in the reserved `default` workspace. `--owner` sets each first-stage module file's `owner`; `--assignee` the Instance's assignee; `--size` (`small`, `medium` or `large`) and `--classification` its Instance settings, where the Definition declares them; `--definition-version` (alias `--version`) pins a version, by default the latest published |
| `gantry status <slug> [--json]` | Current stage, module completeness, what's outstanding |
| `gantry check <slug> [--gate <id>] [--json]` | Check an Instance against a gate's requirements (any gate, not just the current stage's): PASS or FAIL, with a matching exit code |
| `gantry render <slug> <artefact> [--dry-run]` | Render a document to the Instance's `out/`. Draws Mermaid diagrams when the optional headless Chromium is installed |
| `gantry serve [slug] [--port <port>]` | Serve the web app (default port 3000). `[slug]` only sets a default for API requests that don't name one; the dashboard always shows every Instance |
| `gantry validate <definition> [--version <n>] [--json]` | Report every structural problem with a Definition in one pass; the latest published version unless `--version` (alias `--definition-version`) names another |
| `gantry workspace-id [--provider <id>] [<location options>] [--json]` | Print the id a remote workspace gets from its Provider and location, with no server needed: the key for shared and MCP PAT maps (see the [Operator Guide](docs/operator-guide.md#bootstrapping-remote-workspaces-from-a-setting)) |
| `gantry backfill-numeric-refs` | One-off, repeatable: give short numbers (docs/adr/0024) to workspaces and Instances created before they existed |

Every command that reads Instance data takes `--workspaces-dir <path>` (or `GANTRY_WORKSPACES_DIR`) to use a workspaces root other than `./workspaces`. A failure prints one line saying what went wrong; set `GANTRY_DEBUG=1` to get the full stack too.

**Where Definitions come from.** Definitions ship with Gantry, so every command finds them wherever you run it. If the working directory has a `definitions/` folder of its own it wins, so a checkout keeps working on its own Definitions; `--definitions-dir <path>` names one explicitly. Instance data is the opposite, and stays relative to where you are, which is why the two have separate flags.

**Checking your work.** `gantry validate` reports every structural problem with a Definition in one pass (a missing module reference, an invalid field type, a `required`/`required-at` conflict, an artefact `gate` or `required-at` entry that names no stage's gate, a stage whose artefacts all set `satisfies-gate: false`, a malformed `cover-page`, `table-of-contents`, `cover-classification`, `cover-purpose` or `instance-settings`) instead of making you fix one, rerun and hit the next. `gantry check` lists each of the gate's artefacts with its completeness and whether it counts toward the gate (an artefact with `satisfies-gate: false` never passes the gate on its own; docs/adr/0051), and on FAIL names the closest artefact to passing. `gantry render <slug> <artefact> --dry-run` resolves the template without writing anything, and fails with a clear error if the Definition is malformed.

## Definition schema

**`definitions/design/4/definition.yaml`**, abridged: the current `design` version (`definitions/<id>/<n>/definition.yaml` in general). Interview instructions, guidance and most `requires` entries are left out; read the file for the whole thing.

```yaml
id: design
version: 4
status: published
title: Solution Design
description: >
  Design content for an initiative, from shaping through HLD approval,
  build-ready detailed design, and operational handover.
interview: >
  These documents are read by architects, delivery teams and the governance board ...

instance-settings:
  classification:
    choices: [UNCLASSIFIED, IN-CONFIDENCE, SENSITIVE, RESTRICTED]

standard-modules:            # Gantry's own Glossary, Open questions and Key decisions
  - id: glossary
    version: 1
  - id: open-questions
    version: 1
  - id: key-decisions
    version: 1
    prefix: AD
    style: why

stages:
  - id: shape
    title: SOAP
    gate: business-case
    modules: [background, introduction, design-basis, solution-definition, team-and-estimates, dependencies, soap-full-details, open-questions]

  - id: hld-define
    title: High-level Design
    gate: hld-arb-approved
    modules: [hld-submission, background, introduction, proposed-solution, alternatives-considered, open-questions, nfrs, risks, security, dependencies]

  - id: detailed-design
    title: Detailed Design
    gate: build-ready-checklist
    modules: [introduction, design-basis, architecture, key-decisions, integration, data, nfrs, security, ...]

  - id: handover
    title: Operational Handover
    gate: operational-handover
    modules: [glossary, introduction, design-basis, key-decisions, as-built-notes, recovery-plan, data-security-controls, nfrs]

artefacts:
  - id: soap
    title: Solution on a Page
    template: templates/soap.md.tmpl
    gate: business-case
    cover-page: true
    table-of-contents: true
    source-appendix: true          # end the document with the Source documents it cites
    requires:
      [
        background.problem,
        background.affected-domains,
        design-basis.assumptions?,   # in scope, but blocks the gate only if required on its own
        solution-definition.high-level-requirements,
        ...
        team-and-estimates.estimates,
      ]

  - id: soap-full            # heavier variant sharing the business-case gate
    title: Full Solution on a Page
    template: templates/soap-full.md.tmpl
    gate: business-case
    requires: [...]

  # hld renders at hld-arb-approved, sad and ssad at build-ready-checklist,
  # as-built at operational-handover, each with its own field-level requires list.
```

Every `definition.yaml` has an `id:`, an integer `version:` and a `status:` (`draft` or `published`). Each version is a numbered folder (`definitions/<id>/<n>/`) with its own `definition.yaml`, `modules/`, `templates/` and `CHANGELOG.md`. The latest `published` version is the default for new Instances; a `draft` version can be chosen in the New Workspace wizard's version picker.

A stage may also list `read-only-modules:`, a subset of its own `modules` it mounts only so its documents can render and its gate can be checked, carried forward from an earlier stage (docs/adr/0050). The editor shows those modules read-only, naming the nearest earlier stage that mounts them editably, and the server refuses writes to them at that stage. An id not in the stage's `modules` is a validation error. `design` uses none.

A gate passes when *at least one* of its gate-matching artefacts has its own `requires` complete, not when a stage's whole `modules` list is filled in (docs/adr/0019). `requires` entries can be whole module ids or `module.field` references, so a heavier artefact (`soap-full`, `sad`, `ssad`) can reuse a module without dragging in every field a lighter artefact on the same gate leaves optional (docs/adr/0020, 0021). A field reference may end in `?` (`module.field?`): the field is still in the artefact's scope (rendered, and shown in the editor), but it blocks the gate only when it is required there by its own `required` or `required-at`. A bare `module.field` always blocks the gate when empty; `?` on a whole-module entry is a validation error.

The [Definitions page](docs/user-guide/index.md#definition-versions-and-the-definitions-page) (`/definitions`) edits all of this in the browser: a published version is read-only, with **View template** on each artefact, and a draft is editable, with drag-and-drop between stages, artefacts and modules, a live problems count using the same validation as `gantry validate`, and Publish.

![The Definitions page on design version 4, published and read-only, in Map view: each Stage is a column of its Modules, and the Library panel below lists the recruitment-onboarding Definition's Stages](docs/images/readme-definitions-page.png)

## Module specs

**`definitions/design/4/modules/background.yaml`**, abridged (one Field's guidance and two Fields left out):

```yaml
id: background
title: Background and context
purpose: >
  Describe why this initiative exists and what it is responding to. Give a reader with
  no prior knowledge enough context to understand the situation quickly, stated clearly
  enough that a reviewer can judge the fit of the solution without inferring it.

fields:
  - id: problem
    title: Problem statement
    type: markdown
    target-words: { small: 50, medium: 130, large: 260 }
    required-at: [business-case, hld-arb-approved]
    guidance: >
      The current state — what is wrong, missing, or binding right now: the
      legislative, operational, commercial, or technical constraint that makes
      this necessary. Open with a one-line summary before the fuller narrative.

  - id: affected-domains
    title: Affected domains
    type: list
    target-words: { small: 15, medium: 30, large: 50 }
    required: true
```

Modules can be shared between definitions where the content genuinely is the same thing, and should not be where it merely looks similar.

**Requiredness that differs by gate.** A module can be required at more than one gate (`nfrs` at both `hld-arb-approved` and `build-ready-checklist`, say), with a field filled in progressively: light at the earlier gate, complete by the later one. `required: true|false` can't express that, because it's one value wherever the module appears. For such a field, use `required-at`: a list of the gate ids at which it becomes required, optional at any other gate the module is required at. Each id must be one of the stages' `gate` values, and the value must be a list even for one gate. `required` and `required-at` are mutually exclusive; most fields need only `required`. From `definitions/design/4/modules/nfrs.yaml`:

```yaml
  - id: disaster-recovery-and-backup
    title: Disaster recovery and backup
    type: markdown
    required-at: [build-ready-checklist, operational-handover]
```

Where a field's *content* changes shape across gates, rather than just gaining depth, model it as two fields instead of one field with `required-at`. In `design`'s `dependencies` module, `dependencies-overview` (narrative, required at the earlier gate) and `dependency-list` (structured, required at the later gate) answer the same question in two shapes.

**Target size** (docs/adr/0054). A markdown or list field can state how much to write for each size:

```yaml
  - id: performance
    title: Performance
    type: markdown
    target-words: { small: 25, medium: 65, large: 130 }
```

An Instance of a Definition that sets any `target-words` has a size, `small`, `medium` or `large`, stored as `size:` in its `instance.yaml`. It defaults to the Definition's own default (`instance-settings: { size: { default: small } }`) or else `medium`, and is chosen in the wizard or with `gantry new --size`, changed in Instance Settings, or set by MCP `create_instance`. The editor shows each field's target with a live word count, and a save over target returns a note. It's advisory only: the gate check and the renderer never read it. All three sizes must be positive whole numbers; `gantry validate` reports anything else as `invalid-target-words`.

**Classification** (docs/adr/0058). A Definition can give its documents a security marking, declared as an Instance setting:

```yaml
instance-settings:
  classification:
    choices: [UNCLASSIFIED, IN-CONFIDENCE, SENSITIVE, RESTRICTED]
    default: IN-CONFIDENCE   # optional
```

Each Instance's marking is stored as `classification:` in its `instance.yaml` (chosen in the wizard or with `gantry new --classification`, changed in Instance Settings, or set by MCP `create_instance`) and printed on every cover and page header; blank prints none. A marking outside the list, or one on a Definition that declares none, is refused. A declaration with no choices, a blank or repeated marking, or a default that isn't one of them is reported by `gantry validate` as `invalid-instance-settings`, as is a `size` declaration with choices of its own or a default other than `small`, `medium` or `large`.

## Instance module files

**`workspaces/<workspace>/my-initiative/modules/background.md`**: what someone (or the AI interview) actually writes, abridged from the bundled `kiwi-cover-mutual` example:

```markdown
---
module: background
status: agreed
owner: p.natarajan
---

# Background and context

## Problem statement

Kiwi Cover Mutual (KCM) cannot settle a straightforward home or motor claim in under twelve working days ...
Median time to payment is 12.4 working days against a member expectation of five [Client brief, p. 1](source:client-brief).

## Affected domains

- Claims handling (register, accept, valuate, pay)
- Policy administration
- Customer contact and CRM
```

Module files are Markdown so they're readable, diffable and editable anywhere. Frontmatter carries the machine-readable state. A citation such as `[Client brief, p. 1](source:client-brief)` names a Source document by its id; in Word it prints as a footnote, and a document whose Artefact sets `source-appendix: true` ends with a Sources appendix listing what it cites.

Headings follow one scale (docs/adr/0016): the module's title is `#`, each field heading `##`, and an author's own headings start at `###`, so they can never collide with a field boundary. Files written before this scale existed are migrated on first read.

An Instance's folder holds `instance.yaml`, `modules/`, and, when used, `assets/`, `sources/`, `interview/`, `reviews/` and `out/` (rendered documents). The layout is the same in every kind of workspace, so a local workspace's folder can be a plain `git clone` of a remote workspace's repository.

## The design definition

Design is the first definition, and the reason Gantry exists. It replaces a document set in which the Solution on a Page, High Level Design, Solution Architecture Document, Solution Support Architecture Document and detailed design each restated overlapping content in a different template, at a different gate, owned by a different group.

In Gantry these become artefact declarations over one module set. The SOAP renders the shaping modules for a business case audience. The detailed design renders the same architecture and integration modules at greater depth for the build team. Nothing is transcribed from one to the other, because there is nothing to transcribe. A small, familiar change completes fewer modules, because the definition marks which are needed per gate rather than requiring the full set every time.

`design` has four published versions. **Version 4 is the default** for a new Instance; each earlier one stays published and unchanged, so an Instance on it keeps rendering exactly as it did:

- **[v1](definitions/design/1/CHANGELOG.md)**: the first version: four Stages (SOAP, High-level Design, Detailed Design, Operational Handover) and six documents (SOAP, Full SOAP, HLD, SAD, SSAD, As-built) over one module set.
- **[v2](definitions/design/2/CHANGELOG.md)**: a layout revision: each document's Fields in the reading order of its reference template, duplicate Fields merged, the HLD trimmed to its template's sections, and the HLD gate renamed from TAC to ARB (`hld-arb-approved`).
- **[v3](definitions/design/3/CHANGELOG.md)**: built for the AI interview and for production Word output: Interview instructions, Gantry's Glossary, Open questions and Key decisions standard modules, a Sources appendix on every document, a Classification marking, and a cover page and table of contents.
- **[v4](definitions/design/4/CHANGELOG.md)**: v3 without the References section, which only repeated what the Sources appendix lists.

Gantry ships a second definition, **`recruitment-onboarding`** (versions 1 to 4, v4 the default): turning a vacancy into a starter who can work on day one, from requisition through selection, approval, and offer, contract and payroll to provisioning. Its bundled `platform-engineer` example is a worked hire. See each version's `CHANGELOG.md` under `definitions/recruitment-onboarding/`.

Read the design definition before writing your own: not because your process resembles design, but because it shows how to decompose a document set into modules without smuggling the old templates back in.

## Working with agents

**The Gantry MCP server is the main way for an outside agent to work with Gantry.** An agent such as Claude Code can do over MCP what a person does in the web UI, and while it runs an interview it is held to the same rules as Gantry's own AI:

- **Read the evidence and add to it.** List and read Source documents (a page at a time, or a picture as a picture), each Stage's decisions log and each Reviewed copy's comments by Field; upload a Source document, add one from a web address, point at a code repository and search it; bring in a Reviewed copy.
- **Run an AI interview session.** Get the same interview brief the in-app AI gets, then start, pause and resume a "run until Stage X" session. It asks its questions in its own chat and saves once, as one commit, passing the Stage version it read so it never overwrites a colleague's changes unseen. It never passes a Gate: in a remote workspace it requests approval and waits for the Owner, in Stage order. Every entry it records in the decisions log is stamped **recorded by an outside agent**.
- **Everything else.** Create workspaces and Instances, check Gates, render documents, request reviews and approvals, and author and publish Definitions.

The MCP server is a separate package in [`mcp-server/`](mcp-server/README.md), deployed as its own service and talking to a running `gantry serve` with the same per-workspace tokens the browser uses (docs/adr/0043). Its README covers setup, credentials and the tools; the User Guide's [Using an outside agent](docs/user-guide/index.md#using-an-outside-agent) covers what it's like to work with one. It can't reach a local workspace.

**Working on the files directly** is the second path. The Definition is the contract: because every module carries a machine-readable purpose, field list and guidance, an agent can be pointed at an Instance and told to complete a module without further prompting. The spec *is* the prompt.

- `gantry status --json` and `gantry check --json` let an agent see what's missing and act on it.
- Modules are independent files, so parallel agents can work on separate modules without conflict.
- Keep agent output in the module files, never in rendered documents: an agent editing `out/` is editing a build artefact.
- Frontmatter `status:` (`draft`, `review`, `agreed`) records whether a person has agreed a module's content. The gate check doesn't read it, so it's for the people reviewing the Instance.

## Repository layout

```
gantry/
├── bin/gantry.js            # the CLI (see "CLI" above)
├── lib/                     # the engine and the web server: definitions, instances, gates, render,
│                            # the Provider clients, stage branches and sign-off, Source documents,
│                            # decisions logs, Blob storage
├── web/                     # the web UI, served as-is by `gantry serve` (no build step)
│   ├── app.js               # the dashboard, the Stage editor and the routes
│   ├── pages/               # the New Workspace wizard, Settings, the Definitions page, the User Guide
│   ├── lib/                 # the editor, the AI interview, AI Providers, Source documents, Out of date
│   └── interview-skills/    # the interviewing skills the AI follows, bundled at a pinned release
├── definitions/             # the bundled Definitions, one numbered folder per version
├── workspaces/examples/     # the bundled Examples workspace
├── mcp-server/              # the Gantry MCP server, a separate package and service
├── docs/
│   ├── user-guide/          # the User Guide, also served in the app at /user-guide
│   ├── operator-guide.md    # running Gantry for a team
│   ├── adr/                 # architecture decision records
│   ├── agents/              # how this repo is worked on: issue tracker, release process
│   └── images/              # this README's screenshots
├── site/                    # the project's splash page
├── scripts/                 # maintenance: the examples' evidence, screenshots, live checks
├── tests/                   # unit, integration and Playwright browser tests
├── ContainerFile            # the container image, with its test and render stages
├── ContainerFile.demo       # the demo image: the runtime stage without the test gates
├── compose.yaml             # run the image with a data volume
└── CHANGELOG.md             # release notes for people running Gantry
```

Definitions sit side by side, and adding one needs no change to the engine.

---

# Running Gantry for a team

Gantry runs as one Node.js process (`gantry serve`), usually from the container image:

```bash
docker build -f ContainerFile -t gantry .
docker run -p 3000:3000 gantry
```

The [Operator Guide](docs/operator-guide.md) covers the rest: [every setting at a glance](docs/operator-guide.md#settings-at-a-glance), [published images](docs/operator-guide.md#deploying-to-a-server), [access control](docs/operator-guide.md#access-control), [keeping data across redeploys](docs/operator-guide.md#persistence) (a volume, Azure Blob containers, or remote workspaces registered at startup), [sharing a workspace with every visitor](docs/operator-guide.md#sharing-workspaces-with-every-visitor), [library repos](docs/operator-guide.md#library-repos), [the network access Gantry needs](docs/operator-guide.md#outbound-network), the [AI relay](docs/operator-guide.md#ai-providers-and-the-ai-relay), [Source documents from the web](docs/operator-guide.md#source-documents-from-a-web-address) and [from code repositories](docs/operator-guide.md#code-repositories-as-source-documents), [health checks](docs/operator-guide.md#health-and-restart) and [upgrading](docs/operator-guide.md#upgrading).

Gantry has no sign-in of its own: each person brings their own tokens in their browser, so control who can reach it at the network layer.

---

# Build and Test

## Build

```bash
npm install
```

There is no build step: the CLI and engine (`bin/`, `lib/`) run directly as Node ESM, and the web app (`web/`) is served as-is by `gantry serve`.

## Test

```bash
npm run test:unit      # engine unit and integration tests (node --test, no Playwright)
npm run test:e2e       # Playwright browser tests of the web UI
npm test               # every *.test.js, Playwright included
```

`npm run test:unit:ci` runs the unit suite with coverage gates (80% lines, 75% branches, 70% functions over `lib/`, `bin/` and `web/`) and writes JUnit XML and LCOV; `npm run test:e2e:ci` does the same for the Playwright suite.

## Continuous integration

`azure-pipelines.yml` has no triggers of its own (`trigger: none`, `pr: none`): it runs when an Azure DevOps branch policy calls it. It does one `docker build` of `ContainerFile`, whose stages run `npm run test:unit:ci`, `npm run test:e2e:ci` and `npm run render:examples` (rendering the Examples workspace's `kiwi-cover-mutual` as `soap`, `hld`, `sad`, `ssad` and `as-built`, and its `gantry` as `soap` and `soap-full`). Failing tests or a failing render fail the build. The container build's test stages use the repository's own `.git` folder for the tests that need a Git history, rather than a dedicated fixture.

Releases are tagged `v<version>` on their merge commit on `main`, and every version bump adds a CHANGELOG section in the same commit (`tests/changelog.test.js` fails the build otherwise). The full process is in [`docs/agents/release-process.md`](docs/agents/release-process.md).

---

# Contribute

**New definitions are the most useful contribution.** If you have a staged, gated process that currently runs on a set of Office templates, it is a candidate: write the definition and the module specs, and see whether the artefacts fall out of it. If they don't, that usually tells you something interesting about the process.

To propose one:

1. Open an issue describing the process, its stages and its gates, before writing the YAML. The decomposition is the hard part, and it's much cheaper to argue about in prose.
2. Add `definitions/<id>/1/` with a `definition.yaml`, module specs and at least one artefact template.
3. Add an example instance so CI can render it.
4. Run `gantry validate <id>` and `npm test`, then raise a pull request.

For engine changes, one rule governs: **if supporting a new process requires changing the engine, treat that as a design problem first.** Sometimes the engine genuinely is missing something; conditional stages and cross-module dependencies are known gaps. More often the definition is trying to encode a document rather than a process, and the fix belongs in the definition.

Conventions:

- Module ids are lower-kebab-case and name the *content*, not the section of a document it used to live in.
- Guidance text in module specs is written for the person filling it in, not for a reviewer.
- Never add a field that exists only to satisfy a template's layout.
- Prose (code comments, `CONTEXT.md`, `docs/adr/`) is written one paragraph per line, not hard-wrapped (docs/adr/0015).

Gantry is released under the [MIT License](LICENSE).
