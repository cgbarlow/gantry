# Changelog

Release notes for Gantry itself — one section per tagged release, newest first.
Written for the people who *run* Gantry, including anyone who never reads the
repository and has no Azure DevOps access to read instead.

Not to be confused with `definitions/<id>/<n>/CHANGELOG.md`, which is a different
thing entirely: those describe changes to a *design definition* (modules renamed,
sections restructured) for the people authoring against it, and are surfaced in
the app. This file describes changes to the application.

**Maintaining it is a release requirement, not a courtesy.** Every version bump
adds a section here in the same commit, and `tests/changelog.test.js` fails the
build if the version in `package.json` has no entry. See
`docs/agents/release-process.md` for the full convention.

Versions are the `package.json` version; each is tagged `v<version>` on its merge
commit on `main`.

## 0.17.2 — 2026-12-08

The Instance editor's header reads properly on a laptop.

### Fixed

- **The instance's name is no longer squeezed into a narrow column.** On a laptop-sized window the editor's header put the name, its badges and all of its buttons on one line, so a name like "Kiwi Cover Mutual — design" was broken over five lines and the buttons wrapped inside themselves. The name and its badges now keep their line, and the buttons (Switch instance, User Guide, Settings, AI interview, Bring in review comments) move together to a line of their own when they don't fit beside it. The User Guide's screenshots of the editor show the new header.

## 0.17.1 — 2026-12-08

The User Guide no longer describes settings Gantry doesn't have, and its screenshots show the app as it is now.

### Fixed

- **The User Guide is corrected** (#384).
  - **Self-hosted Providers.** It said an administrator could let a workspace use GitHub Enterprise Server or a self-hosted GitLab. `gantry serve` doesn't support a self-hosted GitHub, GitLab or Azure DevOps Server yet, for a workspace or a code repository, and the guide now says so.
  - **Local workspaces.** Checking the gate works in the browser with no server; only **Render** needs the Gantry server.
  - **Settings.** The "default ticketing system" and a workspace's ticketing override, which no longer exist, are gone from the guide.
  - **Screenshots.** The Definitions page, the Workspaces page, the editor toolbar and the Render dialog are retaken from the current app, at a laptop's 1440 pixels.
- **Escape closes an enlarged screenshot in the User Guide straight away** (#384). Pressed just after opening a large one, it used to do nothing.

## 0.17.0 — 2026-12-08

OpenAI AI Providers now talk to OpenAI's Responses API, so GPT-6 and later use Gantry's tools natively with the reasoning effort you set.

### Changed

- **An OpenAI AI Provider uses the Responses API** (#379, #380, from #376; docs/adr/0075).
  - **What changes.** An AI Provider of type **OpenAI** sends its requests to `<address>/responses` instead of
    `<address>/chat/completions`. Question cards, drafting, the decisions log and every other tool work as native tool
    calls there, and the **Reasoning effort** is kept with them. GPT-6.1-sol on Azure AI Foundry, which on Chat
    Completions refused tools together with a reasoning effort, now runs the interview natively with its reasoning.
  - **Addresses without it.** If an OpenAI AI Provider's address doesn't offer the Responses API (an older
    OpenAI-compatible gateway, say), Gantry sends the same request to Chat Completions and remembers, in this browser,
    that this model at this address uses it. Nothing needs setting.
  - **Settings no longer sent.** The Responses API has no frequency or presence penalty and no stop sequences, so an
    OpenAI AI Provider no longer sends those Advanced settings. Temperature is still left out when a reasoning effort
    is set.
  - **What stays the same.** OpenRouter, Ollama, LM Studio and Custom AI Providers use Chat Completions, and Anthropic
    uses its own API, as before. Keys stay in your browser, and Gantry asks the AI Provider to keep nothing between
    calls (`store: false`): every request carries the conversation, as before.
  - **If you use an OpenAI AI Provider.** Press **Test** on it once. One that fell back to text question cards because
    of a reasoning effort moves to native.

## 0.16.7 — 2026-12-08

A model that refuses Gantry's tools together with a reasoning effort, such as gpt-6.1-sol on Azure AI Foundry, keeps native question cards
instead of falling back to text, and an interview on one no longer fails every turn.

### Fixed

- **A reasoning effort no longer costs question cards on models that refuse it alongside tools** (#378, from #376).
  - **What went wrong.** With **Reasoning effort** set under an AI Provider's Advanced settings, some models refuse a
    request that carries tools as well, with a message such as *Function tools with reasoning_effort are not supported
    for gpt-6.1-sol in /v1/chat/completions*. **Test connection** read that as "this model can't use tools" and chose the
    text fallback, which is less reliable for every tool, not only question cards. Worse, an AI Provider tested before
    the reasoning effort was set failed every interview turn with that error.
  - **What it does now.** Gantry sends such a request again with reasoning effort `none` and the same tools, and
    remembers, in this browser, that this model at this address refuses the two together, so later calls that carry
    tools send `none` from the start, after a reload too. The interview's status line says *Trying again without the
    reasoning effort setting…* while it does. Test connection reports native question cards and says reasoning effort
    is switched off for tool calls with this model.
  - **What stays the same.** Calls without tools keep the reasoning effort you chose, your saved settings are not
    changed, no key is kept with the memory, and any other refusal is reported as before.
  - **If you hit this before.** Press **Test** again on the AI Provider to move it from text fallback to native.

## 0.16.6 — 2026-11-12

The New Workspace wizard stops offering an Instance form it can't fulfil on a GitLab or Atlassian workspace, and the
Definitions page fits a laptop screen, with the whole Map on show and its details a click away.

### Fixed

- **The New Workspace wizard no longer offers to create an Instance on GitLab or Atlassian** (#370).
  - **What went wrong.** After you registered a GitLab or Atlassian workspace, or picked one that was already
    registered, the wizard went on to its create-Instance form, which neither Provider can fulfil yet. Asked to create
    one anyway, the server gave an Azure DevOps error, or quietly created the Instance in the server's default
    workspace instead.
  - **What it does now.** However you reach such a workspace (registering it, picking it from the list, a
    `?workspace=` link, or coming back to a wizard step you left), the wizard says the workspace is registered and
    explains, naming the Provider, what it can do so far. On GitLab, any Instances already in the Project appear on the
    Workspaces page, and a new one can't be created there yet. On Atlassian, the workspace can't hold an Instance yet,
    but its repository can still be a Library repo. The screen has **Back** and **Go to Workspaces**.
  - **The server refuses it by name.** A request to create an Instance in a GitLab or Atlassian workspace, over the API
    say, is refused with a message such as *A new Instance can't be created in a GitLab workspace yet.* It doesn't
    mention Azure DevOps, and nothing is created anywhere.
  - **The pick screen's hint is corrected.** The hint by the repo URL field now promises to detect and adopt existing
    instance data only on GitHub and GitLab, and says Atlassian has none to adopt.
  - **What stays the same.** Azure DevOps, GitHub, Local and server workspaces work exactly as before.

### Changed

- **The Definitions page fits a laptop screen** (#371).
  - **What changes.** The page now uses up to 1,760 pixels of a wide screen, and the Map's columns share its width. At
    1440×900, Solution Design v4's Map shows all seven of its columns side by side: its four Stages, **Not in any
    stage**, **Instance settings** and **Interview**. A 1920 screen shows the whole Map with room to spare.
  - **No scrolling inside the Map.** The Map is as tall as its longest column, up to the height of the window, so
    scrolled to the Map you see a Stage as long as Detailed Design (16 Modules and its Gate's artefacts) whole. The
    focus pane and the Library now sit below the Map, and you scroll the page to reach them.
  - **Picking something takes you to its details.** When the details are out of sight, picking a Module, a Stage, an
    artefact, one of the **+** buttons or a jump to a problem in the Map scrolls the page down to them. When they are
    already on show, or the Map is expanded, the page stays where it is.
  - **It says when columns run off a side.** A definition with more columns than fit fades at that edge, and a cue
    above the columns, such as **2 more columns →**, scrolls to them. The cue stays at the top of the window while you
    scroll down the Map and never covers a column's heading.
  - **The Library's dropdowns show their full labels.** In Map view the Library is wider, and its definition and
    version dropdowns sit one above the other at full width, so a name like *Recruitment and Onboarding
    (recruitment-onboarding)* shows in full. In Outline view they stay side by side. In both views each dropdown shows
    its full label as a tooltip.
  - **The way back from an expanded Map is easy to see.** When the Map is expanded, **Show the detail and Library
    panes** sits where the panes were.

### Notes

- Outline view is also wider on a big screen, because the page's new width applies to both views. Its layout is
  otherwise unchanged.

## 0.16.5 — 2026-11-11

Gantry has a favicon.

### Added

- **The gantry mark in your browser tab** (#364). Gantry's tabs, bookmarks and history entries now show the gantry arch
  from the app header. It is dark in a light browser and light in a dark one. Browsers and bookmark tools that ask for
  `/favicon.ico` get a small icon of the same mark too, instead of nothing.

## 0.16.4 — 2026-11-09

Design v4 drops the References section, which only repeated what the Sources appendix already lists, and new design
Instances start on it. An Instance's Settings now move it to a newer Definition version in one step, and the Sources
appendix says when a cited document has been replaced by a newer one.

### Changed

- **Design v4 has no References section** (#359).
  - **What changes.** The SOAP, Full SOAP, SAD and SSAD no longer print References, because it listed the same
    documents as the Sources appendix at the end of each document. The Full SOAP's Gate no longer asks for it. The
    Sources appendix, the other Fields, the Stages and Gates, the Word reference documents and the logo are v3's.
    Detailed Design still shows Teams required and Estimates.
  - **New design Instances start on v4.** v4 is the latest published version, so it is what a new design Instance is
    created on.
  - **Your v1, v2 and v3 Instances render as before**, References included. Those versions are unchanged and nothing
    is migrated: an Instance keeps its version until you move it.
  - **Moving an Instance to v4.** Use **Move to v4…** in the Instance's Settings (below). Anything in References that
    the documents should still name belongs in Sources: upload it as a Source document and cite it where the content
    draws on it. If you move by hand and leave the References section in `team-and-estimates.md`, Gantry keeps it as
    an added section that no document prints and no Gate asks for.
  - **The bundled examples are on v4.** `kiwi-cover-mutual` and `gantry` have their References lists removed and pass
    the same Gates they passed on v3.
- **An Instance's Settings offer Move to v<N>…** (#362).
  - **What changes.** When the Instance's Definition has a newer published version, Settings show *v<N> is available*
    under the Version, with a **Move to v<N>…** button. Only the latest published version is offered, so a design v2
    Instance is offered v4. An Instance already on the latest version shows nothing extra.
  - **What the dialog shows.** Before anything changes, it lists the Fields the move **removes** that this Instance has
    content in (for design v3 to v4, References), the Fields that are **new or now required** by a Gate the Instance
    still has to pass (nothing is added for these; they are listed so you know what the next Gate will want), and the
    Fields whose **type changed**, whose content Gantry leaves as it is. Below the list is the new version's own
    CHANGELOG section. A Field in the same Module under the same title counts as the same Field, so a design v2
    Instance keeps its Glossary and Open questions and sees Key decisions listed as new.
  - **What the move does.** On confirm, Gantry takes the removed Fields' sections out of the Module files, sets
    `definitionVersion` in `instance.yaml`, and records the move in the current Stage's decisions log, for example
    *Moved from v3 to v4. Removed: References (…)*. It is one change: one commit on the Stage's branch on Azure DevOps,
    GitHub or GitLab, one save on a server workspace (on the server's disk or in a Blob container), and the folder's
    own files on a Local workspace. If any part fails, nothing is changed and the dialog says why.
  - **It waits for approval.** On a Provider workspace, while the current Stage is awaiting approval the button is
    greyed out with a sentence saying why: the move would change content its Pull Request asks the Owner to approve.
  - **It replaces the manual steps.** Moving no longer means editing the Module files and `instance.yaml` yourself.
    design v4's CHANGELOG keeps the manual steps for reference.
- **The Sources appendix marks a document that a newer one replaces** (#360).
  - **What changes.** A cited document that has been replaced reads *<title> (replaced by <newer title>)*, for example
    *Gantry_Two_pager (replaced by Gantry - Two pager)*, in Word and in the exported .md, on every workspace. When the
    newer copy has the same title, as a page added by **Fetch again** does, the mark reads *(replaced by a newer copy)*
    and the date column tells the two rows apart. A removed document that has also been replaced shows *(replaced by
    …)* in place of *(removed)*. In a chain, each row names the document that directly replaces it, as the Source
    documents panel does.
  - **Both rows while both are cited.** Fields written before the newer copy arrived still cite the old one, so both
    are listed. Once **Bring up to date** has moved every citation to the new copy, the old one is no longer cited and
    drops off the list by itself.
  - **It relies on This replaces… or Fetch again.** Gantry only knows a document replaces another when it was uploaded
    with **This replaces…** chosen, or added by **Fetch again**. A newer version uploaded as an ordinary upload is just
    another document, with no mark on the old one.
  - **Unchanged.** Footnotes and in-text citations.

### Notes

- A Local workspace render now sends the server one more item for each cited document that has been replaced: the
  newer document's title. Nothing else of the newer document is sent, not its id, filename or link.
- On a design v3 Instance, **Populate example text** leaves References empty, because the example it fills from is now
  on v4. v3's Full SOAP Gate still asks for References, so write it yourself.
- The decisions log line for a move does not name who made it. Moving is in the browser only; the MCP server has no
  tool for it.
- On a Provider workspace, a move that fails after the Stage's branch was opened leaves that branch in place, with the
  same content as before.

## 0.16.3 — 2026-11-09

Key decisions are read the way the AI actually writes them, so the interview stops looping on a warning nobody can
clear. A finished AI interview run says it is finished, and Bring up to date always leaves you with a next step and a
run plan that lists the Stages you are working through.

### Fixed

- **Key decisions read a part's label however it is laid out** (#356).
  - **What went wrong.** Gantry only recognised a decision's parts, such as *Facing* or *Decision*, when they were
    written exactly as `**Facing:** …`. An AI that wrote plain labels (`Facing: …`) had every part ignored, was warned
    that none of the parts were written, rewrote the decision the same way and was warned again.
  - **What it does now.** A part's or link's label at the start of a line counts whether it is plain, bold with the
    colon inside or outside, italic, or a `-`, `*` or `+` bullet, in any letter case. This works for every part and
    link of whichever decision style the Definition uses (default or WH(Y)). A decision header can also be a Markdown
    heading such as `### AD01: Title`, as long as it uses the Field's own prefix and two-digit number, so an ordinary
    heading inside a decision stays text.
  - **The AI is told the exact form.** The Field's guidance now shows a header line and one line per part, in the
    style's order and under the Definition's prefix, with an example decision. The *none of the parts written* warning
    shows the same layout, using the decision's own number and title.
  - **What stays the same.** Gantry and the editor still write the one standard `**Label:** …` form. A line of your own
    words that happens to start like a label, such as *Decision: revisit it every year.*, comes back as you typed it,
    in the editor and in Word. The Stage editor shows the decision cards without the AI's layout instructions above
    them.
- **When the AI interview's run is done, the bar says so** (#355).
  - **What went wrong.** After the run's last Stage was saved, the bar under the thread still offered *Pause* and
    *Finish with your recommendations*, as if there were more to do.
  - **What it does now.** Once the run is done the bar offers **Open in the editor** and **Re-open <Stage>**. The chat
    box is greyed out with a line saying the Stage is saved and the run is done, and that Re-open is how to change
    something. This also applies to a run of a single Stage. On a Local or Server-hosted workspace, reloading the page
    shows the same bar with a *Saved. The run is done.* card. On Azure DevOps and GitHub the bar shows Open in the
    editor, and the page shows where approval stands, as before.
  - **What stays the same.** A run saved and stopped before its last Stage still offers *Resume the run*. Bringing a
    Stage up to date or answering review comments with the AI no longer makes a paused run look done.
- **Bring up to date always gives you a way to answer every Out of date Field** (#357).
  - **What went wrong.** Bring up to date could open on a page with nothing to press: a session kept from earlier with
    nothing left to answer or save hid the kickoff, and while a code repository was still being compared the page said
    *Nothing on <Stage> is Out of date* with the button greyed out.
  - **What it does now.** A kept session with nothing left to do is dropped and the page starts afresh from the current
    flags. A session with answers waiting for *Save the round?* is kept. While the flags load, the page says it is
    checking and names the repository, and the button comes on when they arrive. On Azure DevOps and GitHub it says it
    is reading the Instance again. When a Stage has nothing flagged, the main button is **Go to <Stage>** for the next
    Stage that does, or **Back to the editor** if none does. Code-changed Fields on an earlier, finished Stage are
    asked about on that Stage, Stage by Stage.
- **In Bring up to date, the run plan lists the Stages to work through** (#358).
  - **What went wrong.** The run plan showed a run's *target* and struck later Stages through as *beyond target*, which
    means nothing in Bring up to date.
  - **What it does now.** Every Stage with Out of date Fields is listed in order with its count. The Stage on screen
    reads *bringing up to date*, other flagged Stages read *to bring up to date*, and a Stage whose round is saved reads
    *done*, also on the next Stage's page. While the check is still running the Stage on screen reads *checking…*. On
    Azure DevOps and GitHub a Stage awaiting approval, or queued for it, still says so with its Pull Request link.
    Review comments get the same plan, worded *working through comments* and *comments to work through*. Starting a new
    round from the editor starts the plan afresh.
  - **What stays the same.** A normal AI interview run's plan, and a Stage sent back for revision, still show the run's
    target.

### Notes

- A Key decisions Field saved before 0.16.3 that has a plain-label line inside a part, such as *Decision: …* in the
  middle of a part's words, may now read that line as a new part. One pass through the editor's decision cards puts it
  right. The bundled example reads and renders as before.
- A Stage brought up to date with the AI before 0.16.3 may still open its interview showing *Saved. The run is done.*
  even if the run was paused. **Re-open** puts it right.

## 0.16.2 — 2026-11-08

Word stops repeating the same footnote. A Source document reference cited more than once in a document now has one
footnote, and every later citation of it shows that footnote's number.

### Fixed

- **A repeated Source document citation reuses its Word footnote number** (#353).
  - **What went wrong.** Since 0.16.1 every citation in a Word render made a new footnote, even for the same reference.
    One document's foot of page was mostly the same few words, with *Gantry Two pager* as fifteen different footnotes
    and the numbers climbing into the twenties for a handful of sources.
  - **What it does now.** The first citation of a reference makes its footnote as before. Each later citation of the
    same reference shows that footnote's number instead of adding another. The number is a real Word cross-reference
    to the first footnote: it is right as soon as the document opens, with no field update and no prompt, and Word
    keeps it right if the footnotes are renumbered. The count includes footnotes you wrote yourself, in either the
    `^[...]` or `[^1]` style.
  - **The same reference means the same printed words.** Two citations share a footnote only when their footnotes would
    read exactly alike. *Gantry hosting* and *Gantry hosting, Constraints* stay separate footnotes, so a different
    section of a document still gets its own, and so does a repository file read at two different commits.
  - **What stays the same.** A reference cited only once comes out exactly as in 0.16.1. A citation that prints as plain
    words, in a list label, a table cell or a heading, still does, and doesn't count as the first footnote. The browser
    and server renders give the same footnotes and numbers. The Sources appendix, the exported `.md`, the editor
    preview and the AI interview are unchanged.
- **A stray backtick no longer hides the citations after it** (#353).
  - **What went wrong.** A lone backtick (`` ` ``) in a Field, such as one typed for an apostrophe, could hide every
    Source document citation in the paragraphs after it, from Word, the editor's citation list and the Sources appendix.
  - **What it does now.** Those citations are found and printed as usual.

### Notes

- The bundled example shows this: its SAD, Full SOAP and HLD reuse footnote numbers across Modules.
- A reference first cited inside a footnote you wrote yourself gets its footnote where it is next cited in the text,
  and your footnote shows that number. A reference cited *only* inside your own footnotes still doesn't appear in Word,
  as before: Word has no footnote inside a footnote.
- Rare case: a `^[` inside an indented (four-space) code block is counted as a footnote, so later repeated citations
  can show a number one too high until Word updates its fields.

## 0.16.1 — 2026-11-06

The AI interview no longer leaves you guessing. A reply cut off at the AI Provider's output limit is recovered, a turn
that ends with nothing to show says so, and a Stage that isn't ready yet says what's missing, to you and to the AI.
The AI's replies are formatted, new AI Providers start with room to draft several Fields at once, and Word prints a
Source document citation as a real footnote.

### Added

- **A Not ready yet card says what keeps a Stage from its stage-end card** (#350).
  - **What went wrong.** Every Field could look drafted, the AI's turn would end, and no stage-end card came. Nothing
    said what was missing.
  - **What it does now.** Once something has been drafted and the AI's turn ends with the Stage not ready, a *Not ready
    yet* card takes the stage-end card's place. It lists what the Gate check still needs, then each Field that isn't
    done with the reason, for example *Scope notes · Body: 5 words, needs about 24 to 40*. Each Field's name takes you
    to it in the live draft preview.
  - **Two ways on.** *Ask the AI to finish these* (recommended) sends the list as your message. *Save and stop here*
    saves the drafts and the decisions log, the same Save as Pause: the run stays paused, the Modules stay draft, and
    nothing is advanced or sent for approval, so no Pull Request is opened. The card goes, and the stage-end card comes,
    as soon as the Stage is ready.
  - **When the AI can't finish them.** If everything this Stage drafts is done and the Gate waits only on Fields
    outside it, the card says the AI can't finish them here and offers just *Save and stop here*. While *Carry on* is
    offered, the card waits until that turn ends.

### Changed

- **New AI Providers start with room to draft several Fields in one reply** (#346).
  - **What changes.** A new OpenAI, Anthropic, OpenRouter, Ollama or LM Studio AI Provider starts with **Max tokens**
    at 16,000 instead of 4,096. Where Gantry knows the chosen model allows less, the form starts there and says so:
    Anthropic and OpenRouter state each model's limit, and OpenAI's older chat models (gpt-3.5, gpt-4, gpt-4-turbo and
    the first gpt-4o) stop at 4,096. Where the model has a small context window, it starts at half of it, leaving the
    rest for the conversation.
  - **Custom starts blank.** A **Custom** (OpenAI-compatible) AI Provider starts with Max tokens empty, so the service's
    own limit applies, because services such as vLLM refuse a figure above their limit.
  - **Anthropic left blank.** An Anthropic AI Provider with Max tokens left blank now sends 16,000 instead of 4,096,
    and the form says so.
  - **Your saved AI Providers keep their Max tokens**, including when you edit them. To give an existing one more room,
    raise it under **AI Providers** on **Global Settings**.
- **The AI's replies in the interview are formatted** (#347).
  - **What changes.** Bold, lists, headings, tables and code in the AI's replies show as they do in the module editor's
    preview, not as raw Markdown, both while the reply arrives and after. A Source document citation is a link that
    opens the document; a removed document keeps the AI's words, marked *(removed)*. A Mermaid diagram is drawn once
    the reply has finished arriving.
  - **Unchanged.** Your own messages and Gantry's lines in the thread stay plain text, as typed. At phone width a wide
    table or code block scrolls inside the reply rather than across the page.
- **Word prints a Source document citation as a real footnote** (#351).
  - **What changes.** Where a citation was, a small number sits against the word before it, and the footnote at the
    foot of the page holds the citation's words, or the document's title if the words are empty. A code repository's
    footnote also names the file and the short commit, for example *gantry, README.md, at commit de62a9e*. Word numbers
    the footnotes in the reference document's **Footnote Text** and **Footnote Reference** styles.
  - **No more doubled brackets.** Brackets that hold nothing but citations go, so the *((Gantry_Two_pager))* seen on
    0.16.0 is gone. Two citations with a comma or semicolon between them keep it, as *four systems¹, ²*.
  - **Where it stays plain.** A citation that labels a list item or a table cell, as in a References list, prints its
    words as plain text, with no brackets and no footnote. So does a citation in a heading.
  - **Unchanged.** The exported .md, the editor preview and the Sources appendix. This applies to the server render, a
    Local Workspace's render and *Re-render onto this stage* alike.

### Fixed

- **A reply cut off at the output limit no longer quietly ends the turn** (#344).
  - **What went wrong.** When the AI's reply reached the AI Provider's output limit part-way through a draft, the turn
    just stopped.
  - **What it does now.** The cut-off draft is not used. The AI is told its reply reached the limit and asked to send
    fewer Fields per reply, or a shorter one, and the interview carries on. Meanwhile the status line reads *Reply cut
    off at the output limit. Asking for a shorter one…*. Drafts the AI finished before the cut-off, and its text, are
    kept.
  - **Twice in a row.** If the next reply is cut off too, one line in the thread says so and names the fix: raise
    **Max tokens** for that AI Provider under **AI Providers** on **Global Settings**.
- **A turn that ends with nothing to show says so** (#345).
  - **What went wrong.** The AI could read some files and then stop without a word, and the interview looked stalled.
  - **What it does now.** The thread says *The AI stopped without replying.*, or, when the AI used all 24 rounds of
    tool calls it gets in a turn, *The AI used up its 24 rounds of tool calls for this turn and stopped.* Either line
    has a **Carry on** button that sends *go on* as your message. Screen readers hear the line once, and after Carry on
    the keyboard focus moves to the conversation, then back to the chat box when the turn ends.
- **The token figures are right after Start this stage over** (#348).
  - **What went wrong.** After a start over, the Tokens block still counted the session you had ended.
  - **What it does now.** It shows three figures. **This session** counts only the running session and goes back to
    nothing on a start over. **Earlier sessions** is what the Stage used before it. **Context** is how full the AI's
    conversation is now, for example *9k of 32k (28%)*, and drops after *Compact now*. The run plan's total for a
    Stage is the two sessions added together.
  - **Nothing is lost from the record.** A start over now begins a new session in the decisions log; the session it
    ended keeps its own line, marked *started-over*, with every token it used. Reloading the page, even straight
    after a start over, keeps all three figures.
- **The AI is told what keeps the Stage from its stage-end card** (#349).
  - **What went wrong.** When the AI's turn ended with the Stage not ready, it didn't know why, so asking it "so now
    what?" got a guess.
  - **What it does now.** Gantry tells the AI what the Gate check still needs and each unfinished Field with the
    reason, and the AI carries on in the same turn, redrafting what it can and asking you only for the rest. This
    happens at most once a turn, so a Stage only you can settle never loops. It is held back while *Finish with your
    recommendations* asks its last round, and when the AI has just asked you something.
  - **Its rules are corrected.** A Field is held back only by an unanswered or held-back question card. Logging an
    open question just records it.

### Notes

- A reference document you uploaded yourself that has no **Footnote Text** or **Footnote Reference** style gets Word's
  plain default for footnotes. Every bundled reference document has both.
- Decisions logs now record interview rules version 5 (#349).

## 0.16.0 — 2026-11-05

The AI searches a code repository Source document the way a developer searches a checkout: every file, complete
results, nothing cut short by a time limit. And the AI interview always shows what it is doing, so a long pause no
longer looks like a hang.

### Added

- **A code repository is searched from a copy** (#338, ADR-0074).
  - **What changes.** The first read at a commit downloads the repository as one archive and keeps it in the server's
    memory for a while. Every later search, find, folder listing and file read at that commit uses the copy, so a
    search covers every file and finishes in well under a second, without spending the Provider's rate limit. A new
    commit on the branch means a new copy, and results never mix two commits.
  - **New tools for the AI** (and for an outside agent over MCP): *find files by name*; *search contents* as plain
    text or, when asked, a regular expression, within a folder or file type, with up to 5 lines of context or just the
    matching files; *list a folder*; and *read a file*, whole or by line range. Results come a page at a time (50
    lines or 200 paths) and say the total, so the AI decides how far to read. Citations are unchanged.
  - **"Preparing…".** A big repository can take a while to download. The thread shows *Preparing Billing API…
    12.4 MB* meanwhile, and the AI's search simply finishes once the copy is ready. No request is held open long
    enough for a proxy to drop it. Starting an interview, or Bring up to date, starts the download straight away.
  - **Whose code, unchanged.** One copy per repository and commit is shared, but a colleague uses it only after showing,
    with their own token, that they can read the repository's code. Seeing that the repository exists is not enough.
    A public repository read without a token is shared outright. Out of date still asks the Provider fresh.
  - **When a copy can't be made.** A repository over the size limit, a download that fails, or a blocked archive
    host: on GitLab and Azure DevOps a repository narrowed to folders is copied for just those folders. Otherwise
    it is read file by file as in 0.15.1, and the AI is told why and to search within a folder.

### Fixed

- **The AI interview always shows what it is doing** (#341).
  - **What went wrong.** After the AI finished a sentence and began a long draft, nothing on screen moved, sometimes
    for a minute. It looked like the interview had stopped.
  - **What it does now.** One status line sits at the foot of the thread the whole time the AI is busy, and says
    what it is doing: *Waiting for the AI… 12 s*, *Writing…*, *Drafting Scope notes…*, *Reading Client brief…*,
    *Searching Billing API for "retry"…*, *Preparing Billing API…*, *Compacting the conversation…*. Screen readers
    hear each new activity once.
  - **A refused temperature setting is remembered.** When a model refuses the temperature (or top_p / top_k)
    setting, Gantry tries again without it, and the status line says so. Your browser now remembers that refusal for
    that AI Provider and model, so the next call, even after a reload, goes straight through. Your saved AI Provider
    settings are not changed.
  - **Start this stage over** now asks for confirmation beside its button and moves the focus there. Once confirmed,
    the kickoff reads *Start interview* and the stage starts fresh instead of resuming from the decisions log.

### For operators

- **Two more outbound hosts.** The whole-repository download comes from `codeload.github.com` for GitHub (on GitHub
  Enterprise Server, `codeload.<host>` or the server's `/codeload/` path) and from `bitbucket.org` for Bitbucket.
  If they aren't allowed, nothing breaks: those repositories are read file by file, as before.
- **Memory.** Copies are held in memory only, never written to disk, and gone on restart. By default they take up to
  512 MB together, and a download in progress counts toward that. While a copy is unpacked its archive is in memory
  too, so allow up to about twice the setting for the container. Unpacking a very large repository can pause the
  server for a few seconds.
- **New settings**, all optional, all described in the README's code-repository section. Each takes a whole number,
  and a value out of range stops `gantry serve` at startup with a line naming it.
  - `GANTRY_REPOSITORY_COPY_MEMORY_MB` (default `512`): how much memory all copies together may take. `0` keeps no
    copies, and every repository is read file by file.
  - `GANTRY_REPOSITORY_COPY_LIMIT_MB` (default `150`): the most one repository's copy, or its archive, may take.
  - `GANTRY_REPOSITORY_COPY_IDLE_MINUTES` (default `120`): how long a copy nobody uses is kept. When room is needed,
    the least recently used copy goes first.
  - `GANTRY_REPOSITORY_HEAD_RECHECK_SECONDS` (default `60`): how long a branch's head is trusted before it is asked
    for again. `0` asks every time.
  - `GANTRY_REPOSITORY_ARCHIVE_TIME_LIMIT_SECONDS` (default `300`): how long one archive download may take. It runs
    on the server, not in anyone's request, so it can be longer than your proxy's limit.

### Notes

- #337 (remembering files already read) is superseded by the copy and will not be built.

## 0.15.1 — 2026-11-05

Reading a code repository holds up on a large repository and over a slow or unreliable link. Before this, a search
could be dropped by a proxy in front of Gantry, and one dropped read made the AI stop using the repository for the
rest of the interview.

### Fixed

- **A code repository search finishes in good time** (#335).
  - **What went wrong.** A search read up to 400 files one after another. On a large repository, or over a slow link, it
    could run past the 100 seconds a Cloudflare Tunnel (and many proxies) waits, and the request was dropped. The
    interview then said the Gantry server couldn't be reached.
  - **What it does now.**
    - A search reads 8 files at once.
    - It stops after 30 seconds and returns the matches found so far, marked as cut short, with the reason (*stopped
      after 30 seconds, 180 of 400 files searched*).
    - The AI, or an outside agent over MCP, is told the search was cut short, and to search a folder, search for
      something more exact, or read the file it expects to matter.
    - A search the browser or proxy has given up on stops reading files, so it no longer uses up the Provider's rate limit.
- **Reading a code repository survives a temporary failure** (#336).
  - **Time limits and retries.** Each request the server makes to GitHub, Azure DevOps, GitLab or Bitbucket now has its
    own time limit. A dropped connection, a request that ran out of time, or a 502, 503 or 504 is tried again, twice,
    with a short wait. Your browser also asks the server once more if its request is cut off on the way.
  - **Never retried.** A used-up rate limit is never tried again: it still says when the limit resets. Neither is any
    other definite answer: no access, not found, no such branch.
  - **One failed read is just one failed read.** A read that still fails no longer sets the repository aside for the
    rest of the interview: the AI is told it can try again or read something narrower. Only a definite answer still
    sets it aside: no access, a used-up limit, a missing branch, or an address your server doesn't take.
  - **Clearer wording.** The thread says a read *took too long or was cut off* when that's what happened. It says the
    Gantry server *can't be reached* only when it really can't be, for example a Local Workspace with no server running.
  - **Out of date.** Its repository check gets the same retries, and a temporary failure still shows as "couldn't check",
    not as a change.

### For operators

- **New settings**, all optional, and all described in the README's code-repository section. Each takes a whole number,
  and a value out of range stops `gantry serve` at startup with a line naming it.
  - `GANTRY_REPOSITORY_SEARCH_TIME_LIMIT_SECONDS` (default `30`): how long one search may take before it returns what it
    has found. Keep it under your proxy's own limit.
  - `GANTRY_REPOSITORY_SEARCH_PARALLEL_READS` (default `8`): how many files a search reads at once.
  - `GANTRY_REPOSITORY_REQUEST_TIME_LIMIT_SECONDS` (default `15`): how long one request to a Provider may take.
  - `GANTRY_REPOSITORY_RETRIES` (default `2`): how many more times a request that failed for a temporary reason is tried.
  - `GANTRY_REPOSITORY_RETRY_WAIT_MILLISECONDS` (default `500`): the wait before the first retry. Each later retry waits
    twice as long.
- With the defaults, a Provider that never answers fails a single read within about 47 seconds, under a Cloudflare
  Tunnel's 100. If you raise the request time limit or the retries, keep the request time limit × (retries + 1) under
  your proxy's limit.

### Notes

- **The AI will search a whole repository** (#338, ADR-0074). Instead of reading it file by file, the server will
  download the repository once per commit and search every file. Results will be paged and never cut short. That
  supersedes #337 (remembering files already read), which will not be built.

## 0.15.0 — 2026-11-04

Cheaper, longer AI interviews, and more say over where a run is heading. Each call now costs a fraction of what it did,
a long interview can compact its conversation instead of running out of room, the architect can brief the AI before it
starts, and a run that spans several Stages aims each Stage at an Artefact chosen for it.

### Added

- **An opening message for the AI** (#331). The interview's start screen has an optional box, "Anything the AI should
  know before it starts?". What the architect types goes to the AI as their own words, right after Gantry's opening, and
  is shown in the thread as theirs. It never becomes part of Gantry's rules or the Definition's Interview instructions.
  - It is offered on a normal interview, Bring up to date and Work through review comments (after their cards are answered).
  - Every Stage a run reaches starts with the same words, including after a pause or in another browser.
  - The box starts blank every time; nothing is remembered between interviews. Left empty, nothing changes.
  - The words are kept in the decisions log as typed, so don't paste keys or passwords into it.
- **An Artefact for each Stage of a run** (#332). The single "Artefact to aim for" drop-down is replaced by an
  **Artefact for each Stage** block: one row per Stage from the current one to **Run until**, each listing the Artefacts
  that can pass that Stage's Gate.
  - The lightest is pre-selected and marked "(lightest)". A Stage with only one possible Artefact shows it greyed out.
  - Changing **Run until** adds or removes rows and keeps the choices already made.
  - Each Stage aims for its own choice when the run carries on, drafts ahead, or is resumed, including in a fresh browser.
    A Stage's Artefact is fixed while its interview runs, and can be chosen again on the start screen when resuming.
- **Compacting a long conversation** (#329). When an interview's conversation passes about 60% of the model's context
  window, a card offers **Compact now** or **Not now**. The rail's Tokens block also has a **Compact now** button at any time.
  - Compacting asks the AI for a short "where we are" summary and carries on from that, keeping every message the
    architect typed word for word, the unsaved drafts and the decisions log. The AI's earlier replies and the text of what
    it read are dropped; it can read them again.
  - It never happens mid-turn or while a round of cards is open; it waits until the round is answered.
  - If the AI Provider refuses a request as too long, Gantry compacts without asking and tries once more. If it is
    refused again, the message suggests a model with a larger context window, or **Start this stage over**.
  - The thread shows one line, for example "Conversation compacted (612k → 38k tokens)". Nothing else on screen changes.

### Changed

- **AI interviews cost far less per call** (#328).
  - On Anthropic, and on Anthropic models through OpenRouter, the conversation so far is now read from the AI Provider's
    cache on each call, instead of being paid for in full every time. Other AI Providers are unchanged.
  - A document, file or search the AI read more than three of its turns ago is shortened to a one-line note in the
    conversation; the AI is told it can read it again. Citations, Out of date and the decisions log are unaffected.
  - On a long test interview this sends about 95% fewer uncached input tokens. Real savings depend on the interview.
- **Outside agents (MCP)**: `start_interview_session` takes `artefacts: { stageId: artefactId }` for the run's Stages,
  and `resume_interview_session` keeps (or takes new) choices. `get_interview_brief` lists each Stage's candidates and now
  refuses an `artefactId` that can't pass the Stage's Gate, instead of briefing towards it anyway.

### For operators

- No configuration changes. Expect lower bills from Anthropic and OpenRouter for long interviews.

## 0.14.1 — 2026-11-04

A fix for code repositories as Source documents. Operators should allow outbound HTTPS to one more GitHub address.

### Fixed

- **A public GitHub repository is no longer refused as "you can't read it without a token"** (#325).
  - **What went wrong.** GitHub lets a server make only 60 requests an hour without a token, counted per server address, and a hosted server often shares that address. One search by the AI could use the whole allowance. GitHub's "limit reached" answer was then shown as if the repository couldn't be read.
  - **Fewer requests.** Without a token, Gantry now reads a public repository's files from GitHub's raw-file address, which that limit doesn't count. A search lists the whole repository in one request instead of one per folder.
  - **The real reason.** When a GitHub, Azure DevOps, GitLab or Bitbucket limit is used up, the interview, the Source documents row (**LIMIT REACHED**) and Out of date now say so, with the time it resets. They also say that a token raises the limit; for a public GitHub repository, a fine-grained token with **Public repositories** access and no permissions is enough.

### For operators

- **Allow `raw.githubusercontent.com`.** The server reads public GitHub repositories from there as well as from `api.github.com`. If outbound traffic is restricted, allow both.

## 0.14.0 — 2026-11-04

More to draw on, and less in the way. An architect can now add a Source document from a web address,
or point at a code repository the AI reads live. A new **Sources & decisions** button in the editor
toolbar puts the Source documents, Review comments and Decisions log on a screen of their own, so the
Fields aren't crowded.

**What you need to do:** nothing to keep working. Adding by address is on by default and needs
outbound HTTPS to the sites your architects cite. Code repositories need outbound HTTPS to the
Providers they live on. Two new optional settings are described below and in the README.

### Added

- **Add a Source document from a web address** (#318, ADR-0071). Next to Upload, in the editor's
  Source documents panel and on the Interview page, an architect pastes an address. The Gantry server
  fetches it, and the browser reads it as it would an upload. A web page becomes Markdown, without its
  images or scripts. From then on it is a Source document like any other: it can be cited, renamed,
  downloaded, zipped and removed, on every kind of workspace. Gantry keeps a snapshot and records
  where it came from and when, so the list shows the address and "fetched <date>". The Sources
  appendix prints the title, the address and "retrieved <date>".
  - **Fetch again** is always by hand. If the page hasn't changed, nothing is added ("unchanged since
    <date>") and no commit is made. If it has, the new copy replaces the old one under its title, and
    the Fields that drew on it are flagged **Out of date**.
  - Each failure has its own plain message: an address that can't be reached, an error from the
    site, a time-out after 30 seconds, over 25 MB, an unsupported type, too many redirects, and a
    page behind a sign-in. For a sign-in page the message says to save it as a PDF and upload it.
    Gantry never sends cookies or credentials to other sites.
  - Outside agents over MCP get `add_source_document_from_address` and `fetch_source_document_again`,
    which follow the same rules.
- **A code repository as a Source document** (#319, ADR-0072). **+ Add a code repository** takes a
  repository on GitHub, Azure DevOps, GitLab or Bitbucket, a branch (the default branch if left blank)
  and, optionally, some folders. It is a **pointer**, not a copy: nothing from the repository is kept
  with the Instance.
  - **Reading.** In the AI interview the AI lists, searches and reads the repository live, skipping
    vendored code, build output and binaries. Every citation names the file and the commit it was read
    at.
  - **Out of date.** A Field is flagged only when a file it actually drew on has changed, and the flag
    names the files.
  - **Access.** The repository is read with the architect's own token, kept in their browser like a
    workspace token. A public repository needs none. Anyone who can't read it (a teammate, another
    browser) sees **CAN'T READ** with a plain reason, and can give their own token with **Your token**.
    Over MCP it is read with the token the MCP server holds for the workspace; the new tools are
    `add_repository_source_document`, `list_repository_folder`, `search_repository` and
    `read_repository_file`.
  - **Download and appendix.** **Download** opens the repository on its Provider. **Download all
    (.zip)** adds `Code repositories.txt`, which lists each repository's address, branch and cited
    commits but no code. The Sources appendix lists the title, address, branch and commits cited.
- **Sources & decisions toggle** (#320). A new button to the right of **Navigation** in the editor
  toolbar.
  - **On:** shows only the Source documents, Review comments and Decisions log under the toolbar.
  - **Off:** shows the Fields with their status panels (Re-open stage, merged approval, Out of date,
    Changed since approval and Synced fields).
  - **Count:** a number on the button shows what needs attention: review comment threads not yet
    answered, plus open questions.
  - **When it switches:** it is off whenever the editor opens. Choosing a place in Navigation switches
    it off, and clicking a citation switches it on. Unsaved edits and your scroll position survive any
    number of switches. When there is nothing to show, the button is disabled and says why.

### For operators

- **`GANTRY_SOURCE_FETCH_DISABLED`** (new, off by default). Switches adding by address off in the
  editor, the Interview page and MCP, for a deployment that must make no outbound requests on an
  architect's behalf. Uploads are unaffected.
- **`GANTRY_SOURCE_FETCH_ALLOW_PRIVATE_URLS`** (new, off by default). The fetch refuses private and
  loopback addresses at every redirect, just as the AI relay does. Set this to let architects cite
  intranet pages the server can reach. It is separate from `GANTRY_AI_ALLOW_PRIVATE_URLS`, and neither
  setting opens the other. Cloud metadata addresses stay refused even with it on.
- **Code repositories have no switch.** They accept exactly the Provider addresses a workspace may
  use. A self-hosted GitHub Enterprise, Azure DevOps Server or GitLab address works only where the
  matching workspace setting already allows one.
- **The new routes `POST /api/sources/fetch` and `POST /api/sources/repository` need no sign-in**,
  like the AI relay. Anyone who can reach the server can have it fetch a public page, up to 25 MB, or
  read a public repository. Set `GANTRY_SOURCE_FETCH_DISABLED` if that isn't acceptable.

## 0.13.2 — 2026-11-03

A fix for the newest Claude models in the AI interview. No setup changes.

### Fixed

- **Claude Sonnet 5.5 (and other models that refuse a temperature setting) no longer show as unable
  to use tools** (#316). These models reject the temperature a new AI Provider starts with (0.3),
  answering with an error. Gantry read that error as "this model doesn't support tools" and fell
  back to asking questions in text, which is less reliable. It now tries again without the sampling
  settings the model refused, remembers that for the model, and keeps your saved settings. Test
  connection also says what the AI Provider answered when it falls back to text. If you saw "This
  model can't use tools" on a Claude model, press **Test connection** again.

## 0.13.1 — 2026-11-03

A small fix to adding an AI Provider. No setup changes.

### Fixed

- **Choosing Ollama or LM Studio no longer makes Chrome ask for local network access without
  warning** (#314). On a hosted Gantry, picking a local type in **Add AI Provider** started
  contacting `localhost` at once, and Chrome answered with "wants to access other apps and services
  on this device" before you had asked for anything. A model that runs on this computer now lists
  its models only when you press **Load models**, and the dialog says that Chrome may ask. Cloud
  types, and local models the Gantry server calls, still load their list automatically.

## 0.13.0 — 2026-11-03

The AI interview. An architect can now start from Source documents (briefs, contracts, scanned
pages, previous designs), and an AI of their choosing drafts the current Stage with them: it asks
questions in rounds, shows which Fields are done, and the architect edits, saves and carries on.
Nothing the AI writes can pass an approval or review Gate, and AI-written Modules stay `draft`
until a person agrees them. The release also adds server workspaces stored in Azure Blob Storage,
a Field-by-Field check on every Save, and re-approval when a later Stage changes an earlier one.

**What you need to do:** nothing to keep working. To use the AI interview, add an AI Provider in
Global Settings; the key stays in your browser and is never kept by the server. To keep server
workspaces in Blob Storage, the operator declares the containers (see the user guide). v1 and v2
documents render as before; re-render an Instance to pick up the new Field bookmarks in Word.

### Added

- **The AI interview** (#285, #286, #287, #288, #289, #290, #291, #292, #293, #294). Open it from
  the module editor: pick an AI Provider and an Artefact, drop in Source documents, and watch the
  AI draft every Field the documents support into a live preview. It asks question cards in
  rounds, settles preferred terms, offers Key decisions and records open questions. Pause and it
  resumes where it stopped, in any browser. "Run until" carries one interview across Stages. Token
  use is shown, prompt caching is always on, and each Stage's decisions log is committed with the
  Save.
- **AI Providers in Global Settings** (#277, #278): add, edit and delete them, with a Test
  connection that checks the key, model, question cards and image reading.
- **Source documents** (#279, #280, #281, #263): add, list, rename and remove them on local, server
  and Provider-backed workspaces. Cite them in Module content, with an optional Sources appendix.
  GitHub and Azure DevOps now read, overwrite and delete binary files up to 100 MB.
- **Interview instructions and standard modules** (#282, #283, #284): a Definition can carry
  instructions for the AI, and can mount Gantry's Glossary, Open questions and Key decisions
  modules. design v3 and recruitment-onboarding v4 are published with them (#308, #309); the
  bundled kiwi-cover-mutual example shows Source documents, decisions logs and a Reviewed copy
  (#310).
- **Keeping drafts current** (#295, #296, #297, #298, #299, #300): the interview works on GitHub
  and Azure DevOps workspaces and requests approval in Stage order; the AI drafts ahead while an
  earlier Stage waits; Fields that drew on a changed Source document are flagged Out of date and
  brought up to date with the architect; when an Owner sends a Stage back, the AI revises it with
  you from the Pull Request comments.
- **Reviewed copies** (#301, #302, #303, #304): every Word render is tagged with a bookmark around
  each printed Field. Bring a reviewed copy back in and its comment threads come up by Field as a
  focused interview round, then download a Review response list.
- **Server workspaces in Azure Blob Storage** (#267, #268, #269, #265, #271): the operator declares
  containers, Settings shows whether each can be reached, the New Workspace wizard creates a real
  server workspace, and a Save to Blob is all-or-nothing across servers.
- **The Gantry MCP server** (#305, #306, #307): an outside agent can read and upload Source
  documents, read decisions logs and Reviewed copies, and run a whole AI interview session, held
  to the same rules as the in-app AI. Every content write is checked Field by Field.
- **Changed since approval** (#273, #274, #275, #276): an approved Stage is flagged wherever status
  shows when a later Stage edits a Field it prints; "Restore approved text" puts the wording back;
  a later Stage's Pull Request re-approves the earlier Stage it changed; and you re-render before
  re-approving, with the earlier approved documents kept.

### Changed

- **Saves check what changed since you read the Stage, Field by Field** (#270, #272). A colleague's
  save is merged, and a dialog asks only when you both changed the same Field. Over MCP, pass the
  Stage version you read; a stale one is refused and names the Fields that differ.
- **Approvals go in Stage order** (#266, #144): Request approval and Check status refuse a Stage
  that isn't current. A Stage whose Pull Request merged on the Provider now says so and offers to
  record the approval; it never records it by merely opening the page.

### Fixed

- **A Module a Stage doesn't mount is refused** (#168) with a 400 naming the Stage.
- **The local Definition editor no longer keeps a stale read-only entry** (#171) when a Module is
  taken off a Stage.
- **New Workspace no longer flashes a stale "New Instance" step** (#76) after an Instance Switcher
  visit.
- **Flaky browser tests** (#72). Explicit waits in the browser tests now stretch with the machine's
  load in CI instead of overriding it, and the fake Provider servers no longer drop idle
  connections. Two `editor-local-workspace` tests can still time out on a machine that is
  overloaded several times over. This only affects people running Gantry's own test suite.

## 0.12.1 — 2026-10-28

The design v3 documents now read as matched sets: the As-built follows the Solution Architecture
Document (SAD), the SOAP follows the Full SOAP, and the last heading differences between the SAD
and the SSAD are gone. There is nothing new to write and no Gate is stricter: no Field was added
to or removed from a document, and none became required. v3 is still a draft; v1 and v2
documents render exactly as before. Re-render a v3 document to pick up the new layout.

**If you have design v3 Instances other than the bundled examples:** retitle their "Operational
accounts and licenses" heading to "Operational accounts and licences" (see #233 below), or the
SSAD will find that Field empty at `build-ready-checklist`.

### Changed

- **The As-built follows the SAD's order and headings** (#231). Someone reviewing the SAD, SSAD
  and As-built together at Operational Handover now finds each thing in the same place, under the
  same name. The As-built reads Overview, Design basis, As-built design, Failure and recovery,
  Security, Appendix, Changes from the agreed design, Acceptance criteria, Operational notes,
  Handover confirmation and Glossary. "Recovery plan" is now "Failure and recovery", with the
  recovery approach before the backup policy. The data security controls sit under the SAD's
  "Security" headings, and "Terms & Definitions" is now "Glossary", at the end. Design basis lists
  Assumptions before Constraints. The Executive summary, when filled, now opens the As-built's
  Overview as it does in the SAD. It's optional and was already available at Operational
  Handover. See ADR-0060 for the rule.
- **The SOAP follows the Full SOAP** (#232). The two business-case documents are rendered from
  the same data, often for the same reader, and now put each Field under the same heading in the
  same order. The Full SOAP keeps its order, but "Introduction" is now **Overview**, "Questions"
  is now **Open questions** (the HLD's heading), and "High level" is hyphenated, **High-level**,
  as in the SAD. The SOAP now reads Overview, Design basis (Assumptions, when filled), High-level
  requirements, High-level solution overview, Teams required, Estimates and References (when
  filled), under the Full SOAP's names: "Background and context" is now "Overview", "High-level
  solution design" is "High-level solution overview", "Teams and contact persons" is "Teams
  required" and "High-level estimates" is "Estimates". Affected domains, Process flow and Feature
  breakdown stay in the SOAP, beside their nearest neighbours. Because the solution overview now
  comes first, the SOAP's diagram numbers change: the claims view is Diagram 1 and the process
  flow Diagram 2.
- **SAD and SSAD tidy-up** (#233). The SSAD's "Support handover readiness" section is now
  "Operational readiness", the SAD's heading for the same Field. Both documents, and the editor,
  now spell "Operational accounts and licences" the New Zealand way. An Instance file finds each
  Field by its title, so a v3 Instance written before this change shows its old "Operational
  accounts and licenses" list as a separate section, and the Field as empty, until you retitle
  the heading in the module file (or move the list across). The Field's id is unchanged, the
  bundled Kiwi Cover Mutual example is already retitled, and v1 and v2 Instances keep the old
  title.

## 0.12.0 — 2026-10-28

Instance settings: the choices a Definition asks every Instance to make once, for the whole
Instance rather than at a gate (#223). Target size, Classification and the header logo now sit
together under one **Instance settings** heading, wherever you meet them. Definitions without any
of them (design v1/v2, recruitment-onboarding) behave and render exactly as before.

**If you have design v3 Instances other than the bundled examples:** choose their classification
again in Instance Settings. A marking chosen in the old "Document handling" Field is no longer
read, and no migration was built because v3 is still a draft.

### Added

- **One Instance settings heading** (#219). In the "+ New Workspace" wizard and in Instance
  Settings, Target size, Classification and Logo appear together under **Instance settings**, with
  one Save. This works in a Local Workspace and on Azure DevOps, GitHub and GitLab, where a change
  is saved on the stage branch as before. The Definitions page (server and Local Workspace) has a
  matching **Instance settings** section, and MCP `get_instance` returns an `instanceSettings`
  list. Size itself works as before.
- **Edit Instance settings on a draft's Definitions page** (#221). A Definition author can add,
  rename, reorder and remove classification markings, pick an optional default (or None), or stop
  declaring Classification altogether. This is how an organisation swaps the NZ PSR markings for
  its own scheme. Size's Small / Medium / Large are fixed, but its default can be changed. A
  published version shows the section read-only. A default that isn't one of the choices, a blank
  or repeated marking, or an empty marking list is a Definition problem: the server's Save and
  every Publish refuse it, and `gantry validate` and a Local Workspace report it too. A Local
  Workspace's Save still keeps a draft that has problems, as it does for every other problem.
- **Replace a Definition's header logo with one upload** (#222). A new **Logo** control on the
  Definitions page shows the picture in the page header of the Definition's reference documents,
  with **Download**, and on a draft **Replace**. Replace takes a PNG or JPEG and writes it into
  every reference document of that draft at once, so you no longer edit seven Word files by hand.
  The logo keeps its proportions within the space the old one took up, and its alt text is
  "Organisation logo". A Local Workspace's Definition editor has the same control. Design v3 still
  ships the Contoso logo by default. A reference document uploaded later under **Reference docx**
  keeps whatever logo it carries.
- **An Instance can have its own header logo** (#224). One Gantry can now produce documents for
  different organisations or clients from one Definition. Upload a logo under Instance settings in
  the "+ New Workspace" wizard, or later in Instance Settings, which shows whether the Instance uses
  its own logo or the Definition's and offers **Replace**, **Download** and **Remove**. The header
  shows the Instance's logo if it has one, else the Definition's, on every render path, and the
  Definition's files are never changed. It is offered only when the Definition's reference
  documents have a header picture, and only PNG and JPEG are accepted. MCP `get_instance` reports
  whether the Instance has its own logo; uploading one over MCP isn't supported.

### Changed

- **Classification is an Instance setting, and leaves the gates in design v3** (#220). A
  Definition lists its markings, and optionally a default, under `instance-settings:` in
  `definition.yaml`. You pick the marking once, in the wizard or Instance Settings, or with
  `gantry new --classification` or MCP `create_instance`. It is optional: **None** prints no
  marking. Covers and page headers print the Instance's marking. Design v3 declares the four NZ PSR
  markings with no default and drops its `document-handling` Module, so no gate shows a "Document
  handling" section any more. The bundled examples still render IN-CONFIDENCE. A marking that
  isn't in the Definition's list is refused. A Definition that declares no markings keeps printing
  the Field its `cover-classification` names, so your own Definitions keep working; the Definitions
  page no longer offers that pointer for new ones.
- **Size's default is the Definition's** (#221). An Instance with no stored size now works to the
  Definition's default size (`instance-settings: { size: { default: small } }`), in the editor's
  word targets, MCP `get_instance`, over-budget notes and the wizard's pre-selection. A Definition
  that sets no default still uses Medium, so existing Definitions are unchanged.

## 0.11.0 — 2026-10-28

The same Gantry as 0.11.0-beta, released without the `-beta` suffix at the maintainer's request.
Nothing changed between the two: see 0.11.0-beta below for what's new. The design v3 SSAD now
follows the SAD's order and headings (#213), and opens with its Overview paragraph and Design
basis (#214).

## 0.11.0-beta — 2026-10-28

The design v3 Solution Support Architecture Document (SSAD) now reads like the Solution
Architecture Document (SAD) rendered beside it. v3 is still a draft; v1 and v2 documents render
exactly as before.

### Changed

- **The SSAD follows the SAD's order and headings** (#213). The SSAD used to follow its old
  reference document, opening with the logical components and risks, with everything else packed
  into one long "Solution overview". It now has the SAD's chapters in the SAD's order: Overview,
  Business architecture, Solution overview, Open issues, Risks, Logical components view and
  Technology architecture. All the support-team material then stays together in one "Support and
  operations" chapter, from environments and backup to release procedures and handover
  readiness. Shared sections take the SAD's names, so "Disaster recovery and backup" is now
  "Backup and archiving policy" and "Logical components" is "Logical components view".
  "Stakeholders and support contacts" keeps its name. The fields and the gate are unchanged. See
  ADR-0057 for why consistency with the SAD won over the reference here.
- **The SSAD opens with the Overview paragraph and Design basis** (#214). Like the SAD, the SSAD's
  Overview chapter now includes the Overview paragraph, followed by a Design basis chapter
  (Assumptions, Constraints) when either is filled. There's nothing new to write: the SAD already
  requires the Overview paragraph at the same gate, and the Design basis fields are optional.

## 0.10.2-beta — 2026-10-27

### Changed

- **The classification shows only in the page header** (#209). A design v3 document printed its
  classification twice on the first page: above the cover's title and in the page header. It
  now shows only in the header of every page, the cover included. The cover's classification
  line is still in the document, because the header copies its text from it, but it prints
  invisibly. A previewer that doesn't refresh Word fields, which already showed an empty header,
  now shows the classification nowhere; open the document in Word to see it. To bring the line
  back above the title, give the `Cover Classification` style a visible size and colour in your
  reference documents. v1 and v2 documents are unchanged.

## 0.10.1-beta — 2026-10-27

Three follow-ups to the design v3 Word output, from rendering a real Solution Architecture
Document on 0.10.0-beta. v3 is still a draft; v1 and v2 documents render exactly as before.

### Added

- **The classification in the page header of every page** (#207). Every design v3 document now
  prints its classification centred in the page header, on every page including the cover, the way
  a protectively marked Word document normally carries it. It comes from the same Classification
  field as the cover. Leave it blank and the header stays empty. Word fills the header in as it
  lays the document out; a previewer that doesn't refresh Word fields shows an empty header, never
  a wrong marking, and the cover always shows the classification. The marking is a style
  (`Header Classification`) an organisation can restyle in its reference documents. Word's own
  Sensitivity (Microsoft Purview) label is not set; apply it in Word if your organisation uses one.

### Changed

- **The cover's purpose line is written for the reader** (#205). The cover used to print the
  Artefact's purpose, which is an instruction to the author ("Describe the complete solution
  architecture…"). It now prints a separate `cover-purpose`, a statement for whoever reads the
  document ("This document describes the complete solution architecture…"). All six design v3
  documents have one. Edit it on the Definitions page, next to the Cover page checkbox. A
  definition of your own that already uses `cover-page` shows no purpose line on its cover until
  you give its Artefacts a cover purpose.
- **The table of contents is filled in when the document is rendered** (#206). It used to hold
  only "Open this document in Word, or update this field…" until Word rebuilt it. It now lists
  every level 1–3 heading with its number, linked to the heading, so it reads in any viewer or
  previewer. Page numbers still come from Word, which refreshes the list when it opens the
  document.

## 0.10.0-beta — 2026-10-27

### Added

- **A draft design v3 that produces review-ready Word documents** (#192, #193). A new `design` v3
  draft carries everything below. It stays a draft until a process owner publishes it, so new
  design instances still start on v2. v1 and v2 are unchanged, and documents already written on
  them render exactly as before. The bundled Kiwi Cover Mutual and Gantry hosting examples now run
  on v3, and "Populate example text" fills from them.
- **Cover page and table of contents** (#194, #196). A definition can give any Artefact a cover
  page and a table of contents, switched on per Artefact (`cover-page`, `table-of-contents`). Both
  are off unless a definition turns them on. Every design v3 document now opens with a cover, then
  Document Control, then a Table of Contents, then section 1. The cover shows the classification,
  the solution's display name, the document type, version, status, author (the Assignee) and
  purpose. Word fills in the table of contents when you open the document, and may ask first.
- **A Classification on every design v3 document** (#196). A new optional field offers the NZ
  Protective Security Requirements markings: UNCLASSIFIED, IN-CONFIDENCE, SENSITIVE and RESTRICTED.
  It prints on the cover. Organisations elsewhere can swap in their own scheme. v3 headings no
  longer show the instance's internal slug.
- **Production Word styles in design v3** (#197). Sections are numbered 1 / 1.1 / 1.1.1 to match
  the table of contents, and the front matter is unnumbered. Headings, captions and diagrams stay
  with what follows them, so nothing is stranded at the bottom of a page. Every table has the same
  dark header row with white bold text and the same font size. Rows don't split across pages, and
  header rows repeat. All of this lives in v3's reference Word documents, so you can swap in your
  own house style. The User Guide explains how.
- **Diagram captions** (#195). Give a Mermaid diagram a caption on its fence
  (```` ```mermaid {caption="Security architecture"} ````), or give an image alt text, and an
  Artefact that switches captions on renders it as "Diagram N. <title>" under the figure, on the
  same page. Diagrams and images share one numbering sequence, and the caption is used as the
  picture's alt text. design v3 switches captions on. Other definitions are unchanged unless their
  definition switches them on.
- **`gantry render` draws Mermaid diagrams** (#198). The CLI now produces the same diagram pictures
  and captions as the browser export, using the browser's own drawing code in headless Chromium.
  Chromium is optional: run `npx playwright install chromium` once to get pictures (see the
  README's install steps). Without it, rendering still succeeds, warns once and leaves diagrams as
  source, as before. The server and its container image don't install Chromium.
- **Target size: Small, Medium or Large** (#202, #203). An instance now has a target size, Medium
  by default, that tells authors and AI agents how much to write. Each budgeted field shows
  "Target ~N words (Medium)" with a live count that turns amber when you go over. It is advice only
  and never blocks a save, a gate or a render. Choose it in the new-instance wizard or Instance
  Settings, through MCP `create_instance`, or with `gantry new --size`. Over MCP, `get_instance`
  returns each field's target, and `update_instance_modules` notes fields that are over target
  without refusing the write. Every design v3 field has a budget. At Medium, a v3 SAD is about half
  the length of today's examples, and the bundled examples have been condensed to match.
  Definitions without budgets show none of this.

### Changed

- **design v3 guidance steers authors, including AI agents, toward content reviewers trust**
  (#199, #200, #201). The guidance and the worked example now show:
  - a short pattern for each diagram: introduce it, caption it, then explain it
  - architecture labelled as current, interim, target or enduring
  - each component's status (existing, implemented, in delivery, planned, future)
  - unconfirmed owners marked "(interim)"
  - design decisions as an AD | Decision | ADR table, with an ADR only where governance
    endorsement is actually needed, and an explicit note not to assume ARB endorsement
  - every figure carrying its source or "(target assumption)"
  - a glossary of preferred terms
  - architecture names used by default, contracted product names only where verified
  - table columns named for what the rows are.

  The MCP server's instructions now tell AI agents to follow each field's guidance and the
  example's conventions, and never to invent figures or names.

## 0.9.26-beta — 2026-09-24

### Fixed

- **The MCP server finds instances in GitHub, GitLab and Azure DevOps workspaces again** (#189).
  After Gantry restarted, it only knew about a Provider-backed workspace's instances once someone
  listed that workspace with a credential that could read it. The MCP server's `list_instances`,
  its lookups by slug and `list_workspaces` sent no credential. So those instances were missing
  from `list_instances`, a lookup by slug failed with "No instance … at workspaces/…", and
  `list_workspaces` reported `hasRegisteredInstances: false`. The MCP server now lists once with
  each PAT in `GANTRY_MCP_WORKSPACE_PATS`, which makes Gantry discover those instances, and retries
  a slug lookup afterwards. Looking up by `ref` already worked and is unchanged.

## 0.9.25-beta — 2026-09-24

### Fixed

- **Check reads a GitHub or GitLab stage's saved work** (#188). Your edits to a stage are saved to
  that stage's own branch until its Pull Request (or Merge Request) merges, but **Check** read
  `main`, so every field you had filled in still showed as outstanding. It now reads the stage's
  branch, as it already did for Azure DevOps. Request Sign-off was never affected.
- **Linking a work item after work has started now shows on the instance** (#188). The link was
  saved only to `main`, while the instance page reads the stage branch you're working on, so the
  instance kept saying it wasn't linked. The link is now written to every open stage branch too.
- **An instance keeps its reference (such as `w1i3`) across server restarts** (#188). References
  were stored only on the server's own disk. A host that wipes its disk on each redeploy, like the
  hosted demo, handed them out again in whatever order they were next requested. An old bookmark or
  shared ref could then open a different instance. A new instance now records its number in its own
  `instance.yaml`, and the server numbers workspaces in a fixed order when it starts. Instances
  created before this release have no recorded number. They keep being numbered as before, but can
  no longer take a number a newer instance has recorded.
- **The MCP server reports a redirect instead of silently turning a change into a read** (#188).
  If `GANTRY_MCP_BASE_URL` pointed at an address that redirects, requests that change something
  (`create_instance`, `validate_definition`, `request_approval` and the rest) reached Gantry as
  reads. `create_instance` then "succeeded" with a list of instances and created nothing. The MCP
  server now stops at the redirect and names the address to use instead.

## 0.9.24-beta — 2026-09-24

### Fixed

- **A workspace whose instances are all archived shows as an empty workspace** (#187). The
  dashboard used to say "Can't read this workspace" and ask for a credential, because the archived
  instances counted as content it couldn't show. It now shows the workspace like any other empty
  one, with "No instances in this workspace yet." and the **+ New Instance** button, and no
  credential prompt. A workspace with instances you genuinely can't read still says so.

## 0.9.23-beta — 2026-09-24

### Changed

- **Recruitment and Onboarding v3 is published** (#186). v3 was a draft; it is now the latest
  published version, so new recruitment-onboarding instances can be created on it. It carries out
  the v2 field review: an executive approval before any offer, a candidate-facing Offer Pack and
  Appointment Confirmation, a Manager Handover and Starter Readiness written for their readers,
  earlier stages' content read-only later, and privacy-safe guidance throughout (see the v3
  changelog on the Definitions page). v2 stays published and unchanged, so existing v2
  instances keep working exactly as before.
- **The bundled Platform Engineer example now runs on v3** (#186). The worked hire in the Examples
  workspace has moved to v3: its contract signatures are now two dates, it has a user ID and a
  standard-device choice, and it passes all five v3 gates, including the new executive approval.
  Open it to see every v3 document, the Offer Pack and Appointment Confirmation included.

## 0.9.22-beta — 2026-09-23

### Added

- **A "+ New Instance" button beside the workspace you're looking at on the dashboard** (#185).
  Select a workspace and the button sits next to its name; it opens the New Instance step already
  pointed at that workspace, so you no longer go through "+ New Workspace" and pick it again. It
  appears for workspaces connected to Azure DevOps, GitHub, GitLab or Atlassian (including one with
  nothing in it yet) and for a local workspace once its folder is open. The bundled Examples
  workspace doesn't show it, because new instances can't be created there.

## 0.9.21-beta — 2026-09-23

### Changed

- **The recruitment-onboarding v3 draft keeps the Offer Pack, trimmed to the offer** (#184). The
  v3 draft had dropped the Offer Pack in favour of the Appointment Confirmation, but the candidate
  still needs a document when the offer is made, before any contract. v3 now has both: the Offer
  Pack, sent when the offer is extended, carries only the role, the engagement and the offer
  terms, and says what happens next; the Appointment Confirmation still follows once the contract
  is signed and payroll validates. Neither has the Document Control or sign-off tables, and
  neither counts toward the onboarding gate. The offer terms give the band and position in band,
  not the salary figure, so add the figure to the copy you send. v2 is unchanged, and v3 is still
  a draft.

## 0.9.20-beta — 2026-09-23

### Changed

- **Expand map stays on while you click around the Map.** Picking a document, stage or module in
  the expanded Map used to switch Expand map off and bring the panes below back. Now the Map stays
  expanded: what you pick is highlighted there, and picking a document still switches every module
  to that document's field counts. Adding a stage with **+ Stage** keeps it expanded too. Turn
  Expand map off whenever you want to edit, and the pane below shows whatever you last picked.

## 0.9.19-beta — 2026-09-23

### Fixed

- **A completed stage's screen now says so, and saving there can no longer recreate its branch**
  (#142). Browsing a stage the instance has already advanced past used to look exactly like a live
  editable one — a shared module reworded on the current stage's branch would look untouched here,
  because the screen was silently showing the approved content on `main` instead. It now shows a
  banner naming that fact, and names the other stage when it holds unmerged changes to a module
  shown here. Editing and saving are switched off on a completed stage — Re-open it to make further
  edits — closing a hazard where a stray save recreated an already-merged-and-cleaned-up stage
  branch, which then made a later re-open of that stage fail with "branch already exists".

## 0.9.18-beta — 2026-09-23

### Added

- **Instance display names now show throughout the web form, not just rendered documents** (#145).
  If an instance's `instance.yaml` sets `name:`, that display name now appears in the editor
  header (with the slug moved to a small badge alongside the instance reference), the instance
  switcher, and the dashboard/swimlane cards — everywhere an instance used to show only its slug.
  An instance with no `name:` set looks exactly as it always has.

## 0.9.17-beta — 2026-09-23

### Changed

- **The Render dialog now says which stage — and branch, where one exists — it renders from and
  commits to** (#143). Render has always committed to the instance's *current* stage no matter
  which stage tab you're browsing, which is useful (a re-opened stage's revised content flows
  into another stage's artefacts) but was previously invisible. The dialog now names that stage
  plainly, and when the stage you're browsing isn't the current one, it says so explicitly rather
  than leaving you to guess from the artefact list alone.

## 0.9.16-beta — 2026-09-23

### Fixed

- **The Azure DevOps stage-sync advisory no longer reports a stage branch's own edits as "behind
  main"** (#140). Resolving review comments — or making any other edit — on a re-opened stage
  used to trip the "Sync to pull the latest" banner and list every file the stage itself had just
  changed, even when main hadn't moved. The advisory, and "Sync from main"'s own choice between a
  fast-forward and a pull request, now agree on the true ahead/behind direction and list only the
  files main actually changed since the stage branch diverged from it.

## 0.9.15-beta — 2026-09-23

### Fixed

- **A shared credential now finds a workspace's designs no matter how that workspace was
  registered.** Configuring `GANTRY_SHARED_WORKSPACE_PATS` for a workspace used to only trigger
  discovery if the same workspace was also listed in `GANTRY_BOOTSTRAP_WORKSPACES` at startup — a
  workspace added through the New Workspace wizard, or already known to Gantry some other way, never
  had its designs discovered at all, with nothing in the UI to explain why. Gantry now discovers a
  shared workspace's designs the first time any request reaches it, and a shared workspace whose repo
  genuinely holds no designs is checked once rather than on every page load. (#133)

## 0.9.14-beta — 2026-09-23

### Fixed

- **Unmatched or wrong-method `/api/` requests now get a real JSON 404, not the web app's HTML.**
  Previously, a typo'd API path, a retired endpoint, or a route called with the wrong HTTP
  method silently returned a 200 `index.html`, which made a failing integration (an MCP client
  call, a `/api/version` health check) look like it had succeeded. Every request under `/api/`
  that no route recognizes now gets a JSON error body with a 404 status instead. (#141)

## 0.9.13-beta — 2026-09-23

### Added

- **Recruitment-onboarding v3 draft: carried-forward fields are required only at the stage
  that first asks for them** (#159). A field carried forward from an earlier stage — the role
  description, the engagement type, the vetting outcome, and similar — no longer nags a later
  stage to re-fill it. Every later stage now shows the modules it only carries forward as
  read-only, and names the stage to reopen to change them.
- **The v3 draft's Hire Record now follows the process's true five-stage order** — Requisition,
  Selection, Appointment, Offer/Contract/Payroll, Provisioning — and its closing section is
  retitled "Questions still open at sign-off" (#160).

### Fixed

- **The v3 draft's Appointment Case and Onboarding Case no longer count the engagement type
  against their own completeness bar**, even though it's only carried there for reference
  (#159). Their gates drop from 5→4 and 9→8, matching the draft's specified 8/9/4/8/13 table.

### Changed

- **The v3 draft's Hire Record and Provisioning stage now say to request approval only once
  the record is complete**, confirmed first with `gantry check` or `check_gate` (#160).

## 0.9.12-beta — 2026-09-23

### Changed

- **Recruitment-onboarding v3 draft: the Manager Handover is now a document the hiring manager
  can act on** (#158), and it no longer counts toward ready-to-start — Starter Readiness or the
  Hire Record still has to. It opens with a derived headline, "Everything is in place for the
  start date." or "Some items are not yet in place. See below.", and prints only the starter's
  role and start date, the manager's own actions and first day, and what Technology has in
  place: the user ID, the device, its build status, entitlements, and anything not in place by
  the start date.
- **The credential step is now the hiring manager's own action, stated once** (#158). Sending
  the starter's credentials, and any open question the manager personally owes, now belong in
  the manager's action list, which can also record an action already done by sign-off — so the
  handover can no longer say credentials were sent while also listing sending them as still to
  do.
- **Provisioning's purpose (v3 draft) now says to render and send the Manager Handover as soon
  as the account exists, and re-send it at sign-off** (#158).

### Removed

- **The v3 draft Manager Handover drops the reporting line, Technology's account, propagation
  and credential-history detail, access setup, open questions, and its Document Control and
  Review & sign-off tables** (#158). All of it still lives in Starter Readiness and the Hire
  Record; the handover now carries only what its reader, the hiring manager, needs.

## 0.9.11-beta — 2026-09-23

### Changed

- **The candidate's Appointment Confirmation replaces the Offer Pack** in the recruitment-onboarding
  v3 draft. Sent once onboarding is approved, it tells the new starter their role, manager, start
  date, terms and what happens next — and nothing else. It carries no Document Control or
  sign-off table, and completing it alone can never pass the onboarding-approved gate; only the
  internal Onboarding Case can. Dropped entirely from the candidate's view: the offer terms and
  status, both signature dates, start-date changes, Payroll's raw validation outcome and its
  request/rework history, and any open question. v3 is still a draft; v1 and v2 are unaffected.
  (#156)

## 0.9.10-beta — 2026-09-23

### Added

- **An Artefact can be kept from passing its Stage's Gate** (#151). Set `satisfies-gate: false` on
  that Artefact in `definition.yaml`, or untick its new **Completing this artefact passes its gate**
  checkbox on the Definitions page. Use this for a document written for someone outside the process,
  such as a candidate's confirmation letter: it can then carry only what its reader needs without
  becoming the easy way through the Gate. It's still written in the editor, where the Artefact
  selector marks it "doesn't count toward the gate", and once complete it's still rendered and
  linked in the sign-off request beside the document the Gate actually passed on, so the approver
  sees what will be sent. Completing it alone never passes the Gate. The checkbox is editable on a
  draft and read-only once published, and the Local Workspace definition editor has the same
  checkbox. Existing Definitions behave exactly as before. See ADR-0051, which amends ADR-0019.
- **`gantry check` lists every Artefact at the Gate** (#151), with whether it's complete, what it's
  missing, and whether it counts toward the Gate. On FAIL it now also names the Artefact the Gate is
  waiting on. `gantry check --json` carries the same as `satisfiesGate` on each Artefact, and the MCP
  `check_gate` tool's description explains it.
- **A Stage whose Artefacts all opt out of its Gate is reported as a problem** (#151), because that
  Gate could never pass. `gantry validate` and a Local Workspace report it, the Definitions page
  marks the Stage, and it blocks Save and Publish. A Definition an existing instance already uses
  keeps loading. A Stage with no Artefacts at all isn't flagged.

### Changed

- **A failed Gate now names an Artefact that can actually pass it** (#151). The messages from
  **Check**, **Advance to next stage**, **Request Sign-off**, `gantry check` and the approval
  request point at the closest incomplete Artefact that counts toward the Gate. They never name one
  that doesn't count, however close to complete it is.

## 0.9.9-beta — 2026-09-23

### Added

- **A Stage can show earlier Stages' Modules read-only** (#152). A Definition can now list, under a
  Stage's new `read-only-modules:`, the Modules that Stage only needs so its documents render and its
  Gate can be checked. The instance editor shows them as saved content with no editing controls and
  no required markers, plus a note naming the earlier Stage where each one is edited ("carried
  forward from Appointment"). Gantry refuses a save of one at that Stage, whether it comes from the
  editor, the API or the MCP server's `update_instance_modules`, on local and Provider-backed
  instances alike, and the error names the Stage to edit it at. Nothing is written when a save is
  refused, not even the editable Modules sent with it. Gates and rendered documents are unaffected: a
  read-only Module still counts toward its Gate and still prints.
- **A "read-only" checkbox for each Module a Stage lists on the Definitions page** (#152). Tick it
  on a draft to mark the Module read-only at that Stage. The marking survives Save and Publish, and a
  published version shows it without the checkbox. Removing a Module from a Stage also clears its
  read-only marking. Validation flags a read-only entry for a Module the Stage doesn't list, or a
  `read-only-modules:` that isn't a list, as a marker on the Stage, and blocks Save, Publish and
  `gantry validate` until it's fixed. An instance whose Definition already has such an entry keeps
  loading.

It's opt-in: `design` and `recruitment-onboarding` v1 and v2 don't use it and behave exactly as
before. The reasons for listing read-only Modules explicitly, rather than inferring them from Stage
order, are recorded in ADR-0050.

### Fixed

- **A module save naming a Stage the Definition doesn't have is refused before it writes** (#152).
  On a local instance, a save to `PUT /api/instance/modules` or `/api/instance/modules/<id>` with a
  `?stage=` the Definition doesn't have used to write the Modules and then fail with a server error.
  It now returns a 400 naming the missing Stage and writes nothing, as Provider-backed instances
  already refused it before writing.

## 0.9.8-beta — 2026-09-23

### Added

- **Gantry now catches a gate id that points at no Stage** (#149). A mistyped Artefact `gate:`,
  or a mistyped entry in a Field's `required-at:`, used to switch that requirement off with no
  warning: the Artefact never counted toward any Gate, or the Field was never required anywhere.
  `gantry validate`, Save and Publish on the Definitions page, publishing to a Provider, and a
  Local Workspace now report these as problems, and so does an Artefact with no gate at all. So
  does a `required-at:` written as a single string instead of a list: a bare string used to match
  any gate whose id merely contained it. Each problem shows as a marker on the Artefact or Module
  it belongs to. An instance already running on a Definition that has one of these problems keeps
  loading, so fix the Definition in a new draft when it suits you. Every bundled Definition passes.

### Changed

- **Pick an Artefact's gate from a list on the Definitions page** (#149). The Gate field is now a
  dropdown of the Stages' gates. A new Artefact starts on the first Stage gate instead of blank,
  and a new Stage starts with a placeholder gate (such as `new-stage-3-gate`) for you to rename.
  A gate that matches no Stage is labelled "(not a stage gate)" until you pick a real one. A
  Field's required-at checkboxes also list any gate that no longer exists, so you can untick it,
  and a `required-at:` written as a single string shows as required at the gate it names:
  ticking or unticking a gate saves it as a proper list. The Local Workspace Definition editor
  now offers an Artefact only its own Stages' gates, and a new Artefact starts on the first.

## 0.9.7-beta — 2026-09-23

### Added

- **One Artefact can now leave out the Document Control and Review & sign-off tables** (#150).
  Set `document-control: false` on that Artefact in `definition.yaml`, or untick its new
  **Document Control** checkbox on the Definitions page. That document then renders with its
  title and content only, while every other Artefact keeps both tables. Use this for documents
  that leave the organisation, such as a candidate's Offer Pack, where the commit hash,
  "Status: Draft" and an empty sign-off table used to need deleting by hand. It applies wherever
  the document is rendered: locally, on Azure DevOps, GitHub, GitLab or Bitbucket, in the
  browser, from `gantry render`, and in the automatic render when you request sign-off. The
  checkbox is editable on a draft and read-only once the version is published, and the setting
  survives save, new draft, clone, publish and promote. The Local Workspace definition editor has
  the same checkbox. Leaving out every document's tables at once with an empty
  `templates/_documentControl.md.tmpl` still works. Existing Definitions render exactly as
  before. See ADR-0049.
- **A `document-control` value other than `true` or `false` is reported as a problem** (#150),
  rather than being quietly read as "keep the tables". An unquoted `no` is the likeliest slip.
  `gantry validate` and a Local Workspace report it, the Definitions page marks it on a draft,
  and it blocks Save and Publish. A Definition that carries it won't load, and neither will its
  instances, until the value is fixed; the error names the Artefact and the value.

## 0.9.6-beta — 2026-09-23

### Changed

- **The recruitment-onboarding v3 draft now gets executive approval before any offer is made**
  (#155). v2's single Appointment stage couldn't be signed off until the contract was signed and
  payroll had validated, so the executive approval the process calls for had nowhere to happen.
  v3 splits it in two, giving five stages. **Appointment** (gate `approved-to-appoint`, owned by
  the requesting department) puts the Appointment Case to the approver: the candidate, why they
  were chosen, what vetting returned and the proposed offer terms, with "— not stated —" shown
  for a missing term or vetting condition. **Offer, Contract and Payroll** (gate
  `onboarding-approved`, HR with Payroll) follows, with a new internal **Onboarding Case**. It
  shows the offer terms as extended, a warning if the offer isn't Accepted, the contract and its
  variations from the offer, both signature dates and Payroll's confirmation. Process gaps can be
  written at both stages, and reserve finalists can still be recorded as released at the second.
- **v3's contract and payroll Fields are tighter** (#155). The contract's free-text Signatures
  Field is now two dates, manager signed and candidate signed, and a new optional Variations Field
  records how the contract differs from the accepted offer. Payroll's validation outcome is no
  longer required, since Payroll's confirmation already carries the gate; the Offer Pack and Hire
  Record print it only when filled. The Hire Record also prints the signature dates and any
  variations. The offer, contract and payroll guidance now steers authors to a pay band rather
  than a salary figure, away from attaching the signed contract, and to one line per payroll
  request. v1 and v2 are unchanged, and v3 stays a draft.

## 0.9.5-beta — 2026-09-23

### Changed

- **The recruitment-onboarding v3 draft works out the approval route from the engagement type
  instead of asking for it** (#154). The Requisition Brief and Hire Record now print "Standard
  approval route for this engagement type": Full approval chain for Fixed term or Permanent,
  Shortened approval chain for Vendor or Contractor, and "— not stated —" until a type is chosen.
  The separate Approval route Field is gone, so it can't contradict the type. A new optional
  **Route variation** Field records a delegation within the chain, or a deliberate change to the
  route, and who accepted it. It is printed under the route line only when filled.
- **v3's Requisition sign-off is now called the "Approved to Recruit" confirmation** (#154). The
  Stage and the Requisition Brief say that the approval chain decides first and role evaluation
  follows. The brief ends with a "How the role was evaluated" section.
- **v3's internal documents now show when something is missing** (#154). For any non-permanent
  engagement, the Requisition Brief and Hire Record always show the term, and print
  "— not stated —" when it is blank. For a "Cleared with conditions" vetting outcome, the
  Selection Report and Hire Record always show the conditions heading the same way, and the
  Selection Report warns when vetting reads Not cleared.
- **v3 vetting offers "Identity verification" as a check**, and reserve finalists released after
  the offer is accepted can be recorded later (#154). Process gaps can now be written at
  Requisition and Selection; they are still printed only in the Hire Record.
- **v3's first two Gates each owe one Field fewer** (#154): approved-to-recruit
  drops from 9 to 8 with the approval route gone, and candidate-selected from 10 to 9 because the
  Selection Report no longer owes the role summary, which Requisition already signed off. The
  Hire Record also owes one fewer at ready-to-start. v2 is unchanged, so Instances pinned to it
  are unaffected.

## 0.9.4-beta — 2026-09-23

### Changed

- **Recruitment-onboarding v3 draft: Starter Readiness is now written for Technology** (#157). It
  names the starter and the team they join, and records the user ID and whether the device is
  standard or non-standard as their own Fields. Build timing moves out of the device
  specification into new optional build notes. The manager's to-do list and first-day plan are no
  longer printed, though they still count toward ready-to-start. A warning appears when the
  device isn't Ready and nothing is listed as not in place by the start date, and a non-standard
  device with no recorded decision shows "— not stated —". The Hire Record prints the same new
  Fields.
- **"Outstanding at start date" is now "Not in place by the start date"** in the v3 draft (#157),
  and it covers the device and the identity as well as access. It is the one place to flag
  anything that won't be ready for the starter's first day: what is missing and when, not whose
  dependency it is.
- **The v3 draft asks for the role summary and team at approval to recruit** (#157), where they
  were simply required before. They are still owed there, and Starter Readiness now shows them
  without making ready-to-start owe them a second time.

### Removed

- **The v3 draft drops the separate readiness confirmation** (#157). Signing off the Provisioning
  Stage is itself the confirmation that the starter is ready, so the extra Field only repeated it.
  Starter Readiness and the Hire Record now owe the same Provisioning Fields, so neither document
  is the easier way through ready-to-start, and the bar stays at 13 Fields, as in v2. The Manager
  Handover loses the confirmation too; its fuller rework, including printing the user ID, comes
  in a later release. v2 is unchanged, so Instances pinned to it are unaffected.

## 0.9.3-beta — 2026-09-23

### Fixed

- **Publishing a Definition keeps where its Stages and Artefacts were copied from** (#148).
  Publishing a draft used to drop the "from <definition> v<n>" provenance on copied Stages and
  Artefacts, though it was kept on Modules and Fields. It now survives publish, a new draft
  version and clone, like every other key.
- **Library repo Definitions keep their filename patterns and select options** (#148). Reading a
  Definition from an Azure DevOps, GitHub, GitLab or Bitbucket repo lost each Artefact's
  `filename:` pattern and each select Field's `options`, `multiple` and `default`. So a Library
  copy of any Definition with select Fields, recruitment-onboarding included, failed to load, and
  publishing one in a Provider workspace was refused. All of them now come through intact.
  Publishing in a Provider workspace now also checks filename patterns, as a local workspace
  already did.

### Changed

- **Every Definition key now survives save, new draft, clone, publish, promote and Library
  load** (#148), in a local workspace's own Definition copy too. Three keys used by the upcoming
  recruitment-onboarding v3 (`document-control` and `satisfies-gate` on an Artefact,
  `read-only-modules` on a Stage) are now kept everywhere, though they don't change anything yet.
  Existing Definitions load and render exactly as before.

## 0.9.2-beta — 2026-09-23

### Added

- **A draft third version of Recruitment and Onboarding** (#153). `recruitment-onboarding/3` now
  appears as a draft next to the published v2. For now it is the same process as v2. The upcoming
  releases will reshape it from the field-by-field review of v2:
  - an executive approval before any offer;
  - a candidate-facing Appointment Confirmation;
  - a Manager Handover and Starter Readiness trimmed to their readers;
  - guidance that keeps personal data out of the repository.

  Its description now states that Instances of this process hold HR personal data and need
  HR-file access and retention controls wherever they are stored. Its changelog carries the full
  v2 and v1 history. It also corrects a v2 note that wrongly said a document's candidate-name
  reference didn't count toward its gate. v2 is unchanged, so Instances pinned to it are
  unaffected. v3 stays a draft until the process owner publishes it.

## 0.9.1-beta — 2026-09-23

### Added

- **Expand map: give the Map the whole Definitions page** (#161). In Map view, a new **Expand map**
  button next to Outline | Map hides the detail pane and the Library panel, so a large definition
  reads in full without scrolling inside the Map. Anything you were editing below is kept exactly
  as it was, and is there again when you collapse the Map. Picking something in the Map, or adding
  a new stage, module or artefact, brings the panes back so you can see and edit it. A copy started
  from the Map's own "From another definition…" picker confirms over the expanded Map and lands
  there, without collapsing it. The button works on draft and published versions, from the
  keyboard as well as the mouse, and is remembered per browser, like the Outline/Map choice.

## 0.9.0-beta — 2026-09-23

### Added

- **The Definitions page shows how many fields each module has, and how many of them a document
  uses** (#139). Every module, on both the Map and the Outline, now carries its field count, so
  "Offer 3" means the Offer module has three fields. Select a document and each module switches to
  how many of its fields that document asks for: with the Offer Pack selected, Offer reads 2/3 and
  Contract 4/5. Modules the document doesn't use at all are greyed out, so it's easy to spot a
  stage that loads a module none of its documents need, or a document that is quietly missing
  something. Hover over a count for the detail, including how many of the used fields are optional.
  A field counts as used whenever the document asks for it, even if it's only there to name the
  file: that's why the Offer Pack shows Selection 1/5 (the candidate's name). Select anything other
  than a document to go back to the plain totals.

### Fixed

- **Map module chips on a draft definition look and behave like the ones on a published one.** On
  a draft, every module chip on the Map lost its own styling and its tooltip to the drag handle it
  also carries, so drafts showed plain, borderless module names. They now keep their normal look,
  and their tooltip still mentions that they can be dragged onto a stage or document.

## 0.8.5-beta — 2026-09-23

### Fixed

- **The definition switcher on the Definitions page opens where you can see it again.** Clicking the
  definition name at the top of the page (for example "Solution Design ▾") appeared to do nothing, so
  there was no way to move to another definition. The menu was in fact opening, but just below the
  bottom edge of the window, where nobody would think to scroll. It had done this at every window
  size since the Definitions page was rebuilt. It now drops down directly beneath the button, like
  every other menu in Gantry (#138).
- **Long definition names in that switcher are no longer cut off.** Each name was squeezed into
  whatever width its version badges left over, so a longer name like "Recruitment and Onboarding"
  was clipped and partly hidden behind its badges. Each definition now shows its full name on its own
  line, with its version badges and Archive button beneath it.

## 0.8.4-beta — 2026-09-23

### Fixed

- **A workspace no longer goes blank for the rest of the page just because the server was still
  starting up.** After a redeploy, the dashboard's one attempt to read a workspace could land before
  the server had finished registering it. That attempt failed — and Gantry treated the failure as
  though it were an answer, concluding there was nothing to show and not asking again. The workspace
  stayed empty however many times the page re-rendered. Two things made it look like a credential
  problem when it never was: reloading the page a few times eventually produced an attempt that
  didn't lose the race, and re-entering the token happened to be the only action that cleared the
  stuck state. Gantry now tells the two situations apart. A turned-down token, or a workspace that
  genuinely holds nothing, is still a final answer and is still asked only once. A server that
  couldn't answer — still booting, briefly unreachable, temporarily overloaded — is retried shortly
  afterwards, a few times, and the workspace fills itself in without a reload or a re-typed token.

## 0.8.3-beta — 2026-09-23

### Fixed

- **A GitHub-linked design now shows the issue it hangs off, instead of an empty "#".** Gantry
  records the parent it links a design to using each provider's own vocabulary — an issue number for
  GitHub, a work item id for Azure DevOps — and has always written both correctly. Every screen that
  *displayed* one only knew the Azure DevOps spelling, so for a GitHub-linked design the Work item
  details panel showed a bare "#" with nothing after it, Instance Settings showed "#undefined"
  beneath an "Azure DevOps work item" heading and three blank rows, and the dashboard's "Track Work
  Item" link was hidden altogether. All four now read whichever the design actually has, link
  straight through to the issue, and label it the way that provider does — "Parent issue" over an
  owner and repository for GitHub, "Parent work item" over an organization and project for Azure
  DevOps. GitHub issues have no work-item type and no longer pretend to: that row is simply absent
  rather than blank. A design with no parent at all now reads as "—" rather than as a broken link.

## 0.8.2-beta — 2026-09-23

### Fixed

- **The dashboard no longer goes blank when a GitHub- or GitLab-backed workspace has designs to
  show.** With 0.8.1-beta, entering a credential finally made those designs reachable — and reaching
  them was the first time the dashboard had ever had to draw one. It couldn't: it looked for a display
  name on a field only a server-hosted workspace carries, found nothing, and threw while sorting the
  list, which took down every row on the page rather than mislabelling the one. The visible result was
  a workspace stuck reporting "Can't read this workspace" while the browser console filled with
  errors — the designs had in fact arrived, and the crash happened on the way to drawing them. A
  GitHub- or GitLab-backed workspace now shows its repository name, with its owner or namespace
  beneath, and a workspace shape this version has never seen falls back to something sortable instead
  of taking the page with it.

- **The MCP server builds and deploys again.** A check added in 0.8.1-beta, guarding against the
  renamed environment variables reappearing, read a file that is deliberately not copied into the
  container image. The check failed there for that reason alone, and because the MCP server's build
  runs its tests as a build step, the whole deploy failed with it. The check now skips a file that
  isn't present in a given build, while still failing loudly if it ends up with nothing at all to
  check.

- **Two equivalent checks in the Gantry image had been failing silently since 0.8.0-beta.** They read
  files the image deliberately excludes, and the Gantry image's test stage reports results rather than
  halting on them, so a broken check looked exactly like a passing one. Both now behave in a container
  the same way they do in a checkout.

## 0.8.1-beta — 2026-09-23

### Fixed

- **Entering a credential in the browser for a Provider-backed workspace now actually fills that
  workspace in on the main screen.** What you saw before: you opened the workspace's Settings, pasted
  a Personal Access Token, saved it — and went back to the dashboard to find the workspace still
  reporting that nothing was registered in it. Not briefly, either: it stayed that way through
  reloads, through re-entering the token, indefinitely, with nothing anywhere to say why. The reason
  was invisible from the outside. The dashboard's listing request asks for every workspace at once, so
  there is no single workspace whose credential it could attach, and it attached none — and with no
  credential the server can neither discover a Provider-backed workspace's designs nor read them back.
  Put plainly: until this release, a deployment with no shared credential configured could not show a
  Provider-backed workspace at all, whatever you typed into the browser. The dashboard now follows up
  with one extra listing request per workspace that it holds a credential for and could not otherwise
  show anything for — naming that workspace, carrying only that workspace's credential — and folds the
  designs it finds into the main listing, replacing the "nothing registered yet" row. A credential the
  Provider turns down is now reported as rejected in Settings rather than looking like an empty
  workspace, and correcting it re-tries immediately instead of needing a page reload. Nothing extra is
  requested for a purely local dashboard, for a deployment that already shares that workspace's
  credential, or for a workspace the main listing could already show.

- **A malformed credential-map environment variable no longer echoes part of its own value into the
  deploy log.** Set `GANTRY_SHARED_WORKSPACE_PATS` (Gantry) or `GANTRY_MCP_WORKSPACE_PATS` (the MCP
  server) to something that isn't valid JSON — pasting a bare token where the workspace-id-to-token
  map was expected being the easiest way to do it — and the startup error used to quote the JSON
  parser's own complaint, which embeds the first several characters of what it was given. On a hosted
  deployment that put a prefix of your token into whatever log your platform keeps. Both services now
  state the shape they expected instead, and say outright that the value is being withheld because it
  holds credentials.

### Changed

- **The MCP server's `GANTRY_WORKSPACE_PATS` and `GANTRY_BASE_URL` are renamed to
  `GANTRY_MCP_WORKSPACE_PATS` and `GANTRY_MCP_BASE_URL`, with no aliases for the old names.** These
  are the *MCP server's* variables, not the Gantry server's — the MCP server is a separate process
  with its own deployment and its own environment, and this rename changes nothing about the variables
  `gantry serve` itself reads. If you run the MCP server, you must rename these two wherever you set
  them before you upgrade it: the old names are not read at all, so the server exits at startup saying
  `GANTRY_MCP_BASE_URL` is missing, and if it gets past that, every Provider-backed workspace fails
  with `missing_workspace_pat`. The values and their shapes are unchanged, only the keys. The reason
  for the churn is the mistake the old names invited: they read as though they belonged to the Gantry
  web service, and an operator who set them there got no error, no warning and no effect at all —
  silence, and a workspace that never showed its designs. An alias would have kept the confusable name
  in circulation, which is the thing being fixed.

### Added

- **Each service now tells you at startup about any `GANTRY_`-prefixed variable it doesn't read.** One
  line per variable, in the deploy log, at the moment you are still looking at it. A variable that
  belongs to the other service is named as such — "it belongs to the Gantry MCP server, a separate
  process. Set it there instead." — and a name that has been retired is answered with the name that
  replaced it, which covers anyone upgrading past this release's rename or 0.8.0-beta's. A near-miss
  on a real name gets the name you probably meant. This is a warning and never anything more: it does
  not block startup, because setting your own variables on your own deployment is legitimate. It never
  prints a value, only a name — several of these variables hold credentials, and a startup check that
  leaked one would be worse than the silence it replaces. A correctly configured deployment prints
  nothing at all.

## 0.8.0-beta — 2026-09-22

### Changed

- **`GANTRY_BOOTSTRAP_PATS` is renamed to `GANTRY_SHARED_WORKSPACE_PATS`, with no alias for the old
  name.** If you already set `GANTRY_BOOTSTRAP_PATS` on a deployment, you must rename it to
  `GANTRY_SHARED_WORKSPACE_PATS` when you upgrade — the old name is not read any more, silently or
  otherwise, so a deployment left on the old name simply stops discovering and sharing that workspace.
  The value and shape are unchanged, only the key. The rename reflects what the variable now does: it
  used to be a boot-time discovery shortcut, and now it is also the credential a shared workspace is
  actually read with on every unauthenticated request — a bigger claim than the old name let on, so the
  name had to say so.

### Added

- **A workspace can be declared shared, so a deployment can serve it to visitors with no credential of
  their own.** Add its id to `GANTRY_SHARED_WORKSPACE_PATS` and anyone who opens that workspace with no
  PAT of their own still sees its designs and instances, read from the deployment's own stored
  credential rather than being turned away. This is reading only: every edit still resolves the
  visitor's own credential, and before an editing surface is offered at all, that credential is checked
  against the Provider and confirmed to actually carry write access there — a personal PAT that happens
  to be sitting in the browser but grants nothing on this particular repo is treated as read-only, not
  as license to edit. A rejected credential and a merely-read-only one are kept visibly distinct, so a
  visitor is never told their token is bad when it simply isn't a writer here.

- **Every registered workspace now shows up on the main screen, including ones nothing could be read
  from yet.** Previously a workspace with no readable instances — nothing registered in it yet, or
  nothing the current request's credential could read — was left off the dashboard entirely, silently,
  indistinguishable from a workspace that was never registered at all. It now gets its own row either
  way, labelled to match what's actually true of it — nothing registered yet, or registered but
  unreadable with the credential in hand — each paired with the action that fixes it: add a credential.

- **A workspace's Settings can now be opened directly, by its workspace id, rather than only by way of
  one of its instances.** `/settings/workspace?id=<workspaceId>` resolves straight to that workspace,
  which matters most for exactly the workspace that needs it most — one with no instance yet to route
  through, the same workspace this release's dashboard and shared-browsing changes now surface for the
  first time. The existing `?slug=<instance-slug>` entry point is unchanged and still wins for an
  instance's own "Workspace Settings" link.

- **Shared-workspace reads are now cached, kept fresh by detecting change rather than by a timer.** A
  shared workspace's content is served from a per-branch cache instead of calling the Provider on every
  visitor's every read, so Provider read traffic no longer scales with how many people are looking —
  only with how often the content actually changes. Freshness is a cheap check against the branch's
  current commit, not a wait: an architect's own edit updates the cache immediately from the write
  itself, and anything pushed outside Gantry is picked up the moment the branch ref moves. The
  boundary is structural, not incidental — a request that brings its own credential never touches this
  cache at all, and nothing about it changes how a write behaves.

### Fixed

- **A GitHub- or GitLab-backed instance could have several of its own routes silently read or write the
  wrong data, or fail outright.** The synced-fields panel, gate checks, work-item linking, tag repair
  and stage-advancement routes all used to recognise only "Azure DevOps, or else assume local" — so a
  GitHub- or GitLab-backed instance sharing a slug with an unrelated local directory could have that
  local directory read or written instead of its real data, and a genuinely unresolvable registry entry
  could be mistaken for an ordinary local one rather than reported as broken. These routes now dispatch
  by the instance's actual registered provider, the same way every other single-instance route already
  did.

## 0.7.9-beta — 2026-09-22

### Added

- **A Provider-backed workspace now shows its id in Settings, with a Copy button.** Open the
  workspace's settings and the id sits directly under the repository location, as selectable
  monospace text you can copy in one click. That id is the key both credential maps are keyed by —
  the server's `GANTRY_BOOTSTRAP_PATS` and the MCP server's `GANTRY_WORKSPACE_PATS` — so on a hosted
  deployment you can now read it off the screen and paste it into your platform's environment
  settings without a shell, without devtools, and without digging it out of a deploy log. It
  identifies the workspace and is not itself a credential, which the note beside it says plainly.
  If the browser refuses the copy — plain-http `gantry serve` is not a secure context, so the
  clipboard is simply unavailable there — it tells you so and points at the id, which never leaves
  the screen. This is the browser-only counterpart to 0.7.8-beta's `gantry workspace-id` command,
  for anyone who does have a shell. Local and server-directory workspaces have no registry id and
  need no credential-map entry, so nothing is shown for them rather than something invented.

- **Settings now reports which version of Gantry the server is actually running.** A quiet line at
  the foot of the global Settings page, answered by the server itself on each visit rather than
  baked into the page you may have cached, so it is the version of the build serving you right now.
  Two things that were previously guesswork: confirming a redeploy really went out, and telling
  whether a fix you have just read about in these notes is in the build you are on. A server that
  cannot read its own package version says exactly that instead of showing a placeholder number,
  because a confidently wrong version here would be worse than none.

## 0.7.8-beta — 2026-09-22

### Added

- **A workspace's id can now be read straight off the command line, without booting a server.**
  `GANTRY_BOOTSTRAP_PATS` and the MCP server's `GANTRY_WORKSPACE_PATS` are both keyed by workspace
  id, and until now the only way to find one was to set the workspace up, start the server, read
  the id back out of the API, then restart with the credential map filled in. `gantry workspace-id
  --provider github --owner <owner> --repository <repo>` prints that id directly — the same id the
  server derives, on any machine, with no server and no registry file involved. Run it with no
  location at all and it reads your existing `GANTRY_BOOTSTRAP_WORKSPACES` declaration and prints
  one id per workspace; add `--json` and it emits a ready-to-paste `GANTRY_BOOTSTRAP_PATS` skeleton
  that you only have to fill the tokens into. No PAT is read, printed, or logged by the command —
  it deals in ids only.

- **`gantry serve` now names each bootstrapped workspace and its id at startup.** One line per
  workspace, giving the provider, the location, and the id it is actually registered under — so on
  a hosted deployment where you have no shell, the deploy log alone is enough to key
  `GANTRY_BOOTSTRAP_PATS`. Prefer that line over the command on a server that already has
  workspaces registered: `gantry workspace-id` prints the id a declaration *would* derive, while a
  workspace already registered at that location keeps the id it was first registered under.

## 0.7.7-beta — 2026-09-22

### Added

- **A Provider-backed workspace can now be declared in the environment and re-registers itself on
  every server start.** The new `GANTRY_BOOTSTRAP_WORKSPACES` variable names a GitHub, GitLab or
  Azure DevOps workspace once; from then on, every time the server boots, that workspace is
  registered automatically rather than relying on whatever happened to survive in the registry.
  Its id is derived from the provider and repo location it was declared with, so it's the same id
  across restarts — a fully wiped registry comes back looking exactly like it did before, and
  anything that referenced the workspace by id keeps working. The bundled Examples workspace isn't
  a Provider-backed workspace and is unaffected either way.

- **A redeclared workspace's instances now find their way back on their own.** Once a workspace is
  registered — whether freshly bootstrapped or already there — its instances are discovered from
  its repo automatically the first time a request carrying a working credential for it arrives, so
  a restart no longer leaves a workspace looking empty until someone manually re-syncs it.

- **Optionally, instance discovery can also run at boot, not just on first request.** The new
  `GANTRY_BOOTSTRAP_PATS` variable is off by default; set it to map a bootstrapped workspace's id to
  a credential, and that workspace's instances are discovered at startup instead of waiting for the
  first authenticated visitor — useful for an unattended deployment, such as the hosted demo, where
  nobody logs in right after a restart. Deployments that don't set it see no change in behaviour.

## 0.7.6-beta — 2026-09-22

### Added

- **`recruitment-onboarding/2` is published.** 0.7.5-beta shipped it as a `draft`, pending
  process-owner sign-off on its new dropdown wording — that sign-off is given, and it's now the
  process's published, immutable second version. v1 stays published and unchanged, so Instances
  already in flight against it are unaffected.

- **The bundled `platform-engineer` example is now on v2.** Its content is migrated onto the new
  typed Fields — dropdowns, a candidate name, a start date — with every piece of its original
  detail kept, moved into whichever Field still takes prose where a typed Field replaced it. One
  value, an identity-verification check with no matching dropdown option, is kept and flagged
  rather than dropped, exactly as a hand-typed value outside a Field's option list always is.

- **The Gantry MCP server can list a Provider-backed workspace's own Definitions.**
  `list_definitions` now accepts an optional workspace, so an agent working against an Azure
  DevOps, GitHub or GitLab workspace can discover what Definitions live there instead of needing
  to already know a Definition's id.

## 0.7.5-beta — 2026-09-21

### Added

- **Dropdowns, single-line text and date pickers, as Field types a Definition can declare —
  including authoring them in the Definition editor.** Until now every Field was either a
  paragraph or a bullet list, even where the Definition's own guidance already named the only
  valid answers — an engagement type, an offer status, a vetting outcome. A Field can now be
  `type: select`, offering a dropdown of the answers a Definition author has decided are valid
  (optionally several at once, as tick-boxes, with an optional default), `type: text` for a short
  single-line fact such as a name, or `type: date` for a calendar date entered through your
  browser's own date picker rather than typed. The Definition editor's Field type picker offers
  all three directly — adding, reordering and removing a select's options is a few clicks, no YAML
  editing required. A value that no longer matches a select's option list — hand-edited, or left
  behind by a changed Definition — is kept and flagged rather than silently discarded.

- **Rendered documents can be named from their own content — and the editor helps you write the
  pattern.** An Artefact may now declare a `filename:` pattern such as
  `{selection.candidate-name} - Offer Pack - {contract.start-date}`, resolved against the
  Instance's own data at render time — so a document that leaves your organisation identifies
  itself (`Jane Smith - Offer Pack - 2026-11-03.docx`) instead of arriving named only after the
  process that produced it. An Artefact with no pattern renders exactly what it always has. The
  Definition editor shows which Fields are eligible as tokens for each Artefact and flags a
  pattern immediately if it references a Field that doesn't exist, isn't the right type, or isn't
  required by that Artefact. When a render's resolved name changes — a corrected candidate name, a
  moved start date, an Instance renamed — the previously rendered document under the old name is
  now removed automatically, so `out/` holds exactly one current document per Artefact rather than
  an accumulating pile of near-duplicates.

- **A second version of Recruitment and Onboarding**, `recruitment-onboarding/2`, built on both
  features above — seven Fields whose answers v1's own guidance already enumerated are now
  dropdowns, two become tick-box multi-selects, a candidate's name and a start date are split out
  of prose into their own typed Fields, and every rendered document is named from the Instance's
  own content. v1 is completely unmodified — Instances already in flight against it keep
  rendering exactly what they always did. v2 ships as a `draft`, not `published`: every option
  list it introduces is traceable to wording already in v1's own guidance, but confirming that
  wording with the process owner before locking it into an immutable published version is a
  manual follow-up, not part of this release.

### Notes

- **A Field's type is fixed by the Definition, not editable per Instance.** If a dropdown's
  choices look wrong, that's a change for whoever maintains the Definition, not something an
  Instance author can work around by typing something else.

## 0.7.4-beta — 2026-09-21

### Added

- **A second process definition ships with Gantry: Recruitment and Onboarding.** Until now the
  only definition in the box was Solution Design, which made Gantry look like a tool for
  architecture practices. It is not — the engine runs any staged, gated process, and this is the
  proof. One instance is one hire: it opens when a vacancy is identified and closes on the
  starter's first day, through four stages — Requisition, Selection, Appointment, Provisioning —
  each owned by a different part of the organisation and each with its own sign-off.

  It produces seven documents, from the requisition brief that makes the case for recruiting,
  through the selection report and the offer pack, to a complete hire record that is the file you
  keep. Create an instance from it the same way you would for a design initiative; nothing about
  running it is different.

- **A worked example you can read before you commit to anything.** The bundled Examples workspace
  now includes a completed hire — a Contoso Platform Engineer — filled in across all four stages,
  and the "Populate example text" button on every field draws from it. It is deliberately not a
  tidy run: payroll validation failed once and cost five days, the hardware was non-standard with
  no agreed way of deciding that, and the building pass turned up the day after the new starter
  did. That is what the definition is for.

### Notes

- **Recruitment and Onboarding records the process as it is, not as it should be.** Where the
  process has known weak points — payroll details requested by an email that nothing notices
  going unread, account credentials sent to a personal mailbox, two steps nobody has ever written
  down — the definition asks you to record what actually happened rather than quietly assuming
  the better version. Filling those fields in honestly is how the case for changing any of it
  gets made.

- **It does not ask for candidate bank details, and it never will.** Payroll fields record that
  details were requested, supplied and validated, and what went wrong if anything did — not the
  details themselves. Vetting records which checks applied and whether they cleared, not what
  they found. Instance content is stored as plain files in your repository, and none of that
  belongs there.

- **Approvals stay where they already are.** The definition has no "approved by" field for you to
  fill in. Approving a stage is what the sign-off on that stage already does, and that record is
  the one that counts.

## 0.7.3-beta — 2026-09-21

### Fixed

- **Pages no longer go blank, or load only partly, on a busy or constrained
  server.** Every page load asked the server to re-check all ~40 bundled
  third-party libraries, every single time — around forty separate requests
  fired off at once, on top of everything else the page needs. A server under
  any strain could drop some of them, and because the app is assembled from
  those pieces in the browser, losing even one left a blank screen with nothing
  to explain it. Those libraries are now downloaded once and kept, so a repeat
  visit asks for none of them. Gantry still picks up a new version
  immediately — upgrading changes what the browser asks for, so there is no
  stale-cache trap and no hard reload to remember. Nothing to do; it applies
  from the first page load after upgrading.

## 0.7.2-beta — 2026-09-19

### Changed

- **Renamed "TAC (Technical Architecture Committee)" to "ARB (Architecture Review Board)"** as the `design` definition's own name for the governance body that approves the HLD — a more generic, industry-recognisable term already used by some of the real source material. Updated everywhere gantry's own content and documentation named the committee: the HLD-approval gate, the glossary, the user guide, and the two bundled example instances. The actual real reference document's own title ("2026 TAC Architecture High Level Solution Design Template") is unchanged — that's a citation, not gantry's own vocabulary. See `definitions/design/2/CHANGELOG.md`'s "Round five" entry for the full scope.

## 0.7.1-beta — 2026-09-19

### Fixed

- **Settings and the "+ New Workspace" wizard no longer assume every workspace is on Azure DevOps.** The Advanced-mode description, the Workspace Settings "no workspace" message, and the wizard's adopt-by-URL guidance now speak generically across all four Providers instead of naming only Azure DevOps.
- **Removed the leftover "Default ticketing system" setting** (Settings, and its per-workspace override) — a pre-Provider-model control that only ever did anything for Azure DevOps and had become actively misleading now that Jira support genuinely exists through Atlassian. The Provider chosen per workspace has fully decided the work-item tracker since GitHub shipped; this setting was never cleaned up afterward.
- **The "+ New Workspace" wizard's parent-work-item link step is now reachable for GitHub, GitLab and Atlassian workspaces.** It was silently skipped for every Provider except Azure DevOps due to a check against the setting removed above — a real gap, not just stale copy.
- Removed the stale `Contoso-Production` placeholder pre-filled into the Organization field when registering a new Azure DevOps workspace.

## 0.7.0-beta — 2026-09-19

### Added

- **GitHub, GitLab and Atlassian (Bitbucket + Jira) as Providers** (docs/adr/0041, docs/adr/0042): alongside Azure DevOps, a workspace or library repo can now live on GitHub, on GitLab (gitlab.com or self-hosted CE/EE, with a configurable base URL), or on Atlassian (Bitbucket Cloud for the repo, Jira Cloud for work items). Each gets the full set of existing capabilities: stage branches, pull/merge-request-gated sign-off, work-item linking, Request Review, Promote to a library repo, and repo adoption. An Atlassian workspace is entered with two Personal Access Tokens (one for Bitbucket, one for Jira) rather than one, since they're separate products.
- **Reviewer/sign-off states are read natively per Provider**: GitHub's Approved/Changes Requested/Commented, GitLab's approve-toggle-plus-discussion-threads (with Premium/Ultimate Approval Rules honoured where configured), and Bitbucket's own Approved/Changes Requested states each map onto Gantry's own approved/changes-requested/pending reading, so "Request approval" and "Check status" behave consistently regardless of which Provider a workspace is on.

### Notes

- GitHub, GitLab and Atlassian support is new in this release and has not yet been fully exercised in UAT. Azure DevOps remains the most extensively used path. Teams adopting one of the three newer Providers should validate their own stage sign-off, work-item sync and Promote workflows before relying on them for anything business-critical, and report anything unexpected.

## 0.6.8-beta — 2026-09-14

### Added

- **Promote** (WI #387): a published workspace definition version can now be
  promoted back to any number of configured library repos in one step. For
  each repo you pick, Gantry opens a new `definition/<id>-v<n>` branch off
  its default branch, pushes the full version folder (definition, modules,
  templates, reference document, changelog) as a single commit, and opens a
  Pull Request with that repo's configured code owner attached as a required
  reviewer — Gantry never writes to a library repo directly; the code
  owner's own review and merge in Azure DevOps is what actually publishes
  it. Promoting to several repos at once is independent per repo, so one
  repo being unreachable doesn't stop the others. The Definitions page shows
  each promotion's Pull Request link and status underneath the definition,
  refreshed by a new **Check status** button rather than polled. Each
  library repo can now carry an optional **code owner** in Settings,
  editable at any time. This completes Feature #380 (First-class Definition
  Editor) across all seven phases.

## 0.6.7-beta — 2026-09-14

### Added

- **Local-workspace definitions** (WI #384): a local workspace (one opened
  straight from a folder on your own machine, with no gantry server
  involved in storing it) can now hold its own definitions alongside its
  instances, the same way a server or Azure DevOps workspace already could.
  Open a local workspace on the dashboard and follow its "Local
  definitions" link to create, edit and publish one — saved straight to
  that workspace's own `definitions/` folder as you go, never sent to or
  stored by the gantry server. The "+ New Instance" wizard now offers a
  local workspace's own definitions alongside the library when you pin an
  instance to one, and that instance's status, gate checks and renders all
  work exactly as they would for a library definition — validation,
  publish checks and rendering run through the same stateless, nothing-
  stored request the server already uses for local-workspace instances.
  Because the server can't see what other local workspaces are doing, a new
  definition's id is only checked against the shared library at creation
  time, not against other people's local workspaces — pick a distinctive
  id to avoid a same-id collision nobody but you can be warned about.

## 0.6.6-beta — 2026-09-14

### Added

- **Library repos** (WI #386): Global Settings can now list additional Azure
  DevOps repos as read-only sources for the server library, alongside the
  built-in `definitions/` directory. A definition from a library repo shows
  up everywhere the packaged library's own definitions do — the Definitions
  switcher (grouped by repo), the docked Library panel as a copy source, and
  as a pinnable target for a new instance — but it can't be edited directly:
  it's viewable, copyable-from, and clonable into a workspace, never
  archivable or publishable in place. Content is read with the server's own
  PAT and cached to disk; the cache is re-read at server startup, the moment
  a repo is added, and on the Definitions page's new Refresh button — never
  polled. If a library repo goes unreachable, anything already cached
  (including a running instance pinned to one of its definitions) keeps
  working from that cache rather than failing. If two sources define the
  same id, the first one configured wins and the clash is reported as a
  problem on the Definitions page rather than blocking everything else.

## 0.6.5-beta — 2026-09-14

### Added

- **Workspace definitions** (WI #383): a server workspace or an Azure DevOps
  workspace can now hold its own definitions, alongside — never instead of —
  the server library. A definition's home works exactly like the library
  already does: draft/published versions, an archive marker, the same
  editor. Definition ids are unique across the library and every workspace,
  so creating one with an id already in use elsewhere is refused rather than
  silently shadowing it. Saving or publishing a definition in an Azure
  DevOps workspace commits straight to that workspace's `main` — one commit
  per save, no review branch.
- The Definitions page switcher now groups definitions by home ("Server
  library" / "Workspace: `<name>`"), and creating a new definition lets you
  choose which one to create it in. Copying stages, artefacts, modules and
  fields between definitions (WI #382) now also offers other definitions in
  the *same* workspace as sources, alongside the library — other workspaces
  stay private. The "+ New Workspace" wizard's definition picker now also
  lists the definitions already available in the workspace you're creating
  an instance in.
- An instance pinned to a workspace definition resolves it from that
  workspace first, falling back to the library only if it isn't found
  there — matching how the server has always resolved an instance's own
  data.

## 0.6.4-beta — 2026-09-14

### Added

- **Replace and Download for an artefact's reference `.docx`**, from the
  artefact focus pane in the Definitions editor (WI #385). Previously the
  only way to change the Word styling template an artefact renders into was
  to edit the file directly in the definitions folder. Replace checks the
  upload really is a `.docx` (not just its file extension) before accepting
  it, and — like every other edit in the Definitions editor — only works on
  a draft; a published version offers Download only, with a clear error if
  something tries to replace it anyway. Currently covers definitions in the
  server library; workspace-hosted definitions (server/Azure DevOps and
  local) get the same treatment once those homes exist (WI #383/#384).
- **Copy elements from another definition, with provenance** (WI #382). The
  Definitions page's docked Library panel is no longer read-only: drag a
  stage, artefact, module or field out of it onto the outline, the map, or a
  focus-pane drop list, or use the new "From another definition…" option next
  to any "+ Add…" control. Before anything lands, a confirm panel shows
  exactly what's coming along — copying a stage brings the modules you don't
  already have, copying an artefact brings its template and every module its
  requirements need — and, if the id already exists in your definition,
  offers rename (keep both), replace, or merge, per element kind. A copied
  element is completely independent afterwards (never a live link back to
  where it came from) and carries a "from `<id>` v`<n>`" badge in the outline
  and focus pane so you can always see its origin.
- Dropping a field onto an artefact adds it as a requirement (bringing its
  module along too, if you don't have it yet) — the same "field visibility
  per artefact" model artefacts already use for their own fields.

## 0.6.3-beta — 2026-09-14

### Added

- **Definitions page rebuilt as a first-class editor** (WI #381), replacing the
  old rudimentary screen. One `/definitions` route (the "experimental"
  `/definition-editor` alias is gone) opens straight into an editor built
  around two switchable navigation views over one focus pane: **Outline**
  (the default) lists Stages, Artefacts and Modules as three flat groups;
  **Map** lays the pipeline out spatially, with each stage as a column of
  module chips and its gate's artefacts hanging underneath. Your choice is
  remembered next time.
- **Every field is directly editable on a draft** — no separate Edit mode.
  A module's fields are compact rows; click one to expand, edit and collapse
  it again, one at a time. Stages, artefacts, modules and fields can all be
  reordered, or moved between a stage/artefact/module, either by dragging or
  with an equivalent button (Move up/down, "+ Add module…", "+ Add
  requirement…", "Move to module…") — every drag has a working button next
  to it.
- **Live validation markers.** The toolbar shows a running problems count —
  checked against the exact same rules Save and Publish already enforce — and
  clicking it jumps straight to the affected stage, artefact or module, which
  also carries its own marker in the Outline or Map.
- **Template editing opens as its own view**, on a proper markdown editor
  instead of a plain textarea.
- **New definition: Blank or Clone**, from the definition switcher.
- **Save now follows the stage-editor convention**: one Save for everything
  changed since the last save, and a Save / Discard / Cancel prompt if you
  try to switch definition or version with unsaved changes still on screen.
- A docked **Library** panel lists another definition's elements for
  reference alongside whatever you're editing (still read-only — pulling
  items from it arrives in a later release).

## 0.6.2-beta — 2026-09-13

### Fixed

- **Mode, Artefact and Navigation open the same kind of list** (WI #379).
  Artefact used the browser's own list, which sat flush against the box and
  looked different; it now opens Gantry's menu, below its button with the same
  gap, border and shadow as Navigation, and Mode's list matches it too. The
  current choice is marked the same way in Mode and Artefact.
- **One text size across all three dropdowns**, both the buttons and their
  lists.
- **Only one dropdown is open at a time.** Opening one now closes any other,
  instead of leaving Navigation's list open underneath.

## 0.6.1-beta — 2026-09-13

### Fixed

- **The Save button lines up with Mode** (WI #377). It sat lower than the
  **Mode** dropdown beside it, with an oversized gap between them; it is now
  level with it, spaced like the rest of the toolbar.

### Changed

- **Mode, Artefact and Navigation look like one set of controls** (WI #378).
  Mode now has an upper-case **MODE** label to its left, like **ARTEFACT**, and
  its button shows just the current view (for example "Visual ▾"). The Artefact
  selector has the same button style as Mode and Navigation.

## 0.6.0-beta — 2026-09-13

### Changed

- **One Save button for the whole stage** (WI #376). A disk button now sits at
  the top left of the editor toolbar, beside **Mode**, and saves every module
  on the stage that has changed. It turns blue only while something differs
  from what's saved — undo back to the saved text and it greys out again.
  `Ctrl+S` (`⌘S` on a Mac) does the same. The Save button at the bottom of each
  module card is gone; each card still shows its "Saved — complete" or
  "Saved — outstanding" line.
- **You are asked before unsaved work is lost.** Switching stage, switching
  instance, following a header link or pressing browser Back with unsaved
  changes asks **Save / Discard / Cancel**, and so do **Render**, **Advance**
  and **Request Sign-off**. Closing or refreshing the tab shows the browser's
  own warning.
- **Saving no longer re-renders documents** on Azure DevOps-backed instances
  (ADR-0034). One Save is now one commit containing just the changed module
  files, instead of a commit per module plus two per document. Documents are
  rendered and committed only when you click **Render**, so render before
  requesting sign-off if the Pull Request should include up-to-date documents.

### Fixed

- **Horizontal rules show as a rule in Visual view** instead of `---`. The
  markdown still appears on the line your caret is on, so you can edit it.

## 0.5.1-beta — 2026-09-13

### Changed

- **You can always see which pane you are typing in** (WI #375). The editor
  pane that has focus now carries a thick frame — including while you are
  typing in one of its Visual table cells — and in Split view the other pane
  fades back, so it is obvious whether you are editing the Markdown or the
  Visual side.

## 0.5.0-beta — 2026-09-13

### Added

- **Visual view: edit a field the way it reads** (WI #374). Markdown fields now
  open in a new **Visual** view, where headings, bold and italic, code, quotes,
  links, images and Mermaid diagrams are drawn as they will appear and edited in
  place. Tables are real grids: click any cell to type, Tab between cells (Tab
  from the last cell adds a row), hover a table's top or left edge for column
  and row handles that insert, delete, re-align and — by dragging — move columns
  and rows, and use the corner handle to delete the whole table. A diagram's
  text is edited from an **Edit diagram text** pop-over. Nothing about how your
  content is stored changes: a field you open and save without editing is
  written back byte for byte, and editing one table cell changes only that row.
- **Undo and Redo on the formatting toolbar**, covering every change in a field
  whichever view it was made in.

### Changed

- **The view switcher is now a Mode ▾ dropdown: Visual, Split, Markdown**, with
  Visual the default. Split now shows the raw Markdown beside the Visual view,
  both editable, with one formatting toolbar that acts on whichever side you are
  working in. `Ctrl+Shift+V` cycles the three views in that order.
- **Rendered view is gone** — Visual replaces it. Editing controls are now hidden
  only on an archived instance, which is read-only in every view.
- In **Markdown** view the table button strip still appears while the caret is
  in a table; Visual and Split use the table's own handles instead.

## 0.4.10-beta — 2026-09-11

### Fixed

- **Gantry's commands now work wherever you run them** (WI #371). `gantry
  definitions` reported "No definitions found." and `gantry new design
  my-initiative` failed with "Definition "design" has no version 1" unless the
  directory you happened to be standing in was a copy of the Gantry source
  repository. The definitions that ship with Gantry are now found from any
  directory, the way `gantry serve` already found them. If the directory you're
  in has a `definitions/` folder of its own it still takes precedence, so
  working inside a Gantry checkout is unchanged, and `--definitions-dir <path>`
  names one explicitly.
- **A missing definitions folder says so** (WI #371), instead of reporting the
  definition itself as having no version 1 — which sent you looking at the
  definition when the problem was that Gantry never found a definitions folder
  at all.

## 0.4.9-beta — 2026-09-11

### Fixed

- **The command line can see your instances again** (WI #370). `gantry
  instances` reported "No instances found." in a directory that plainly had
  them, and `gantry status`, `gantry check` and `gantry render` failed outright
  on any instance you hadn't pointed them at by hand. Gantry 0.4 moved where
  instance data is stored — into a workspace folder, one level deeper than
  before — and the web app was taught the new layout while the command line was
  not, so the two disagreed about the very same directory. They now share one
  answer, and the command line lists exactly what the dashboard does.
- **An instance you create on the command line survives starting the web app**
  (WI #370). `gantry new` wrote its instance in the old location; the first
  `gantry serve` moved it to the new one; after that the command line could no
  longer find the instance it had just made. `gantry new` now creates instances
  where the web app already puts them, so nothing is moved and nothing goes
  missing. Instances made before this change are picked up automatically.
- **`gantry validate --version` and `gantry new --version` work again**
  (WI #370). Since 0.4.8-beta these were being read as a request for Gantry's
  own version number: the command printed `0.4.8-beta` and did nothing else.
  They once again mean the *definition* version, and `gantry --version` still
  reports the build you're running.
- **`gantry backfill-numeric-refs` now runs against the directory you point it
  at** (WI #370). It always used the pre-0.4 location regardless of
  `--workspaces-dir` or `GANTRY_WORKSPACES_DIR`, so it reported nothing to do
  while leaving real instances unnumbered.
- **Errors read like errors** (WI #370). A mistyped instance or definition name
  printed a page of internal Node detail. It now prints one line saying what
  was wrong — and, when an instance isn't found, which ones do exist. Set
  `GANTRY_DEBUG=1` if you want the full technical detail back.
- **`gantry serve` no longer leaves uncommitted changes behind** in a Git
  checkout of Gantry itself (WI #370).

### Added

- **`gantry definitions`** (WI #370) — previously a placeholder that printed
  "not yet implemented". It lists the definitions available to you with their
  stages and versions, and takes `--json` like the other listing commands.
- **Workspace-qualified names on the command line** (WI #370). Instances are
  now listed as `workspace/slug`, and any command taking an instance name
  accepts that form. It matters when the same name exists in two workspaces:
  previously one was picked silently, and now Gantry says which two it found
  and asks you to be specific.

## 0.4.8-beta — 2026-09-11

### Added

- **`gantry --version`** (WI #369). There was no way to ask Gantry which build
  you were running — the flag simply didn't exist — which made "did my upgrade
  take effect?" surprisingly hard to answer. `gantry --version` (or `-V`) now
  reports it, and reports it for the install actually being run, even when
  that's a symlink on your PATH invoked from somewhere else entirely.
  `gantry new --version` and `gantry validate --version` are unchanged and
  still refer to a *definition* version.

## 0.4.7-beta — 2026-09-11

### Fixed

- **Upgrading Gantry no longer leaves an open browser tab running the old
  version** (WI #368). If you had Gantry open in a tab, upgraded the server and
  carried on in that same tab, the page could keep running the *previous*
  version's code against the new server — with no sign anything was wrong, and
  no fix other than a hard reload nobody knew to do. It also made "did my
  upgrade actually take effect?" impossible to answer from the outside. Pages
  and scripts now tell the browser to check with the server before reusing
  them, so an upgrade is picked up on the next navigation. Unchanged files are
  still not re-downloaded, so this costs nothing in day-to-day use.

## 0.4.6-beta — 2026-09-11

### Fixed

- **Diagrams you upload are no longer missing from rendered Word documents**
  (WI #367). An image looked right in the Gantry preview but came out of the
  .docx blank — silently, with the render reporting success. Mermaid diagrams
  were unaffected, which made it look like a content problem rather than a
  rendering one. The cause was the browser-based render engine: it was told
  where each image lived on the *server's* disk, which means nothing inside a
  browser, so Word documents were built with the pictures left out. The images
  now travel to the browser with the document text. Nothing to change in your
  own instances, and anything you rendered without its diagrams just needs
  rendering again. This affected server-hosted instances from 0.4.1-beta
  onward, and Azure DevOps-backed instances for longer.

## 0.4.5-beta — 2026-09-11

### Fixed

- **Instances in different workspaces can now share a slug** (WI #366). Two
  workspaces each holding an instance with the same name used to break: the
  server looked a slug up by searching every workspace for it, and when more
  than one matched it gave up rather than choosing, so that instance could not
  be opened at all and there was no way to say which one you meant. The server
  now resolves an instance within the workspace it actually belongs to, so
  identical slugs in different workspaces are no longer a collision. Nothing to
  change in your own workspaces — existing links, bookmarks and numbered
  references keep working exactly as before.
- **The log no longer fills with deprecation notices you could not act on**
  (WI #366). Running Gantry logged `resolved via a bare, workspace-unqualified
  slug (deprecated, WI #356)` on essentially every request, recommending a
  `<workspace>/<slug>` form that the server did not actually accept. That form
  now works, the app uses it, and the notice is back to meaning what it says —
  something addressed the old way and can be moved to the new one.

## 0.4.4-beta — 2026-09-10

### Changed

- **The built-in "Gantry hosting" example now says what Gantry's own build
  pipeline does and does not check for security** (WI #365). This is the
  example text the Solution Design editor offers at the SOAP stage, so it is
  the wording other people start from. It previously said nothing about the
  assurance behind the container image the proposal runs, which invited the
  assumption that a pipeline-built image had been security reviewed. It has
  not been: the build gates every merge on the full test suite, coverage
  thresholds and a successful render, and performs no static analysis, no
  dependency vulnerability scan and no image scan. The example now states
  that plainly — including the hardening that *is* real (production
  dependencies only, non-root runtime, no public endpoint) — carries the
  missing scanning as an estimate caveat, and raises it as an open question
  owned by the network and security team rather than presenting it as
  something already done.

## 0.4.3-beta — 2026-09-10

### Fixed

- **The "Source:" citation under a diagram now opens the file it names**
  (WI #364). Clicking the citation beneath an embedded diagram appeared to do
  nothing useful: the address bar changed to the asset's file address, but the
  Workspaces home screen came up instead of the image — and any unsaved edits
  in the module you were in went with it. The click was never leaving the
  browser: the app was treating the link as a move to another screen, found no
  screen at that address, and fell back to the dashboard. The file itself was
  being served correctly the whole time. Citations now open in a new tab, so
  the file loads and you keep your place — and your unsaved edits — in the
  module editor. Any other link in a module's text behaves the same way; only
  in-page links to a heading still jump within the page.


## 0.4.2-beta — 2026-09-10

### Fixed

- **The Full Solution on a Page no longer carries the HLD's committee footer**
  (WI #363). Every page of a Full SOAP rendered to Word was footed
  "Technical Architecture Committee – High Level Solution Design" — a
  governance body that document never goes to, on a document people were
  circulating for a decision. The Full SOAP now uses the same neutral footer
  as the Solution on a Page (page number and the Contoso strapline); the HLD is
  still footed with the Technical Architecture Committee, which is correct
  for it. Re-render any Full SOAP you have already produced to pick up the
  corrected footer — the fix is in the template, not the document. This
  affects both the installed-Pandoc and the in-browser render, and both
  published versions of the Solution Design definition.
- **A new artefact can no longer silently inherit another artefact's footer.**
  The shared fallback template every artefact falls back to when it has no
  template of its own no longer names any committee, and the build now fails
  if an artefact is added without its own Word template — so the next
  artefact cannot repeat this.

## 0.4.1-beta — 2026-09-10

### Added

- **A docx/md toggle in the Render dialog** (WI #359). A new radio choice sits
  immediately left of the Render button, defaulting to docx. Choosing md
  renders only the Markdown — no `.docx` is produced at all — and choosing
  docx (the default) no longer leaves a stray `.md` file behind next to it;
  the Markdown is still compiled as an internal step (Pandoc needs it), but
  it's no longer written anywhere. This applies across every instance kind
  and both render engines. Mermaid diagrams keep rendering correctly either
  way — as an image in the docx, as the original fenced code in the md.

### Changed

- **Rendering a server-hosted instance now downloads the file to your browser
  instead of saving it into the repository** (WI #360). Previously, clicking
  Render on an instance stored under a `workspaces/<workspace>/` directory on
  the server wrote the result into that instance's own `out/` folder, the
  same way an Azure DevOps-backed instance's render is pushed to its repo.
  That made sense for Azure DevOps, where `out/` is the shared, durable
  record — but for a server-hosted instance there was no equivalent reason to
  persist it there, and it meant this second copy is what a browser download
  now replaces. Nothing changes for an Azure DevOps-backed instance (still
  pushed to the repo) or a local workspace opened in the browser (still
  written into the folder you picked) — this is specific to the server-
  hosted case introduced by the workspace-directories work (WI #355-358,
  0.4.0-beta).

## 0.4.0-beta — 2026-09-10

### Added

- **Server workspace directories** (WI #355/#356/#358, `docs/adr/0031-server-workspace-directories.md`).
  A server-hosted instance's data now lives inside a **server workspace** — a
  folder with its own `workspace.json` (the same format a Local workspace
  already uses, plus an optional `description`), holding one or more
  instances — instead of the old flat `instances/<slug>` layout with no
  grouping above it. Two different server workspaces can each have an
  instance with the same slug; the dashboard shows one row per workspace,
  with every instance — server workspace or Local workspace alike — getting
  the same full status card (stage, complete/incomplete badge, assignee,
  updated, Edit/Check).
- **`GANTRY_WORKSPACES_DIR` / `--workspaces-dir`** replace `GANTRY_INSTANCES_DIR`
  / `--instances-dir` as the primary way to point Gantry at its data,
  default `workspaces/`. The old names keep working everywhere, resolving
  to the same value with a one-line deprecation notice logged — nothing
  breaks for an existing install that hasn't switched yet.
- **Automatic migration.** The first time `gantry serve` starts against a
  pre-0.4 flat data directory, every bare instance directory it finds moves
  into a new, reserved `default` server workspace, preserving every
  instance's numbered reference and archived state exactly — a bookmarked
  or linked `w0i1`-style URL keeps working unchanged. `gantry migrate-workspaces
  --dry-run` shows the same mapping first, without touching anything.
- The bundled example data moves onto the new shape: `workspaces/examples/`
  now holds both `kiwi-cover-mutual` (the Kiwi Cover Mutual worked example,
  previously the single `examples` instance) and `gantry` (Gantry's own
  hosting SOAP, WI #354) — one workspace, two instances, matching what the
  dashboard shows.

### Changed

- CLI commands (`new`, `status`, `check`, `render`, `instances`, `serve`)
  all resolve their data directory through the new `--workspaces-dir` /
  `GANTRY_WORKSPACES_DIR` precedence, with `--instances-dir` /
  `GANTRY_INSTANCES_DIR` kept working as deprecated aliases.

## 0.3.1-beta — 2026-09-10

### Changed

- **The bundled `gantry` example now proposes Azure Container Apps instead of
  virtual machines** (WI #354). Engineering review pointed out that Container
  Apps provides the load balancing, health probing, always-on replicas,
  revision-based deployment and log collection that the VM design would have
  assembled by hand, so the Full SOAP's overview, topology diagrams, feature
  breakdown, dependencies, sequencing, caveats and open questions were rewritten
  around it. The VM design stays in the Alternatives sketch as the rejected
  option. No application behaviour changes in this release.

## 0.3.0-beta — 2026-09-10

### Added

- **Mermaid diagrams render in the preview and in exported Word documents**
  (WI #353). Put a fenced ```` ```mermaid ```` block in any markdown field
  and the editor preview shows the diagram instead of the source. When you
  Render with the default WASM engine, the `.docx` carries the diagram as an
  image; the `.md` written beside it keeps the Mermaid source so it stays
  editable. A block Mermaid cannot parse stays as source with a short error
  note under it, and never stops the rest of the render. Two limits to know
  about: the Native Pandoc engine and the `gantry render` command still
  export the block as source text, and HTML markup inside diagram labels is
  not supported.

## 0.2.3-beta — 2026-09-09

### Removed

- **The zip-release install path has moved off `main`** (WI #352). `install.cmd`,
  `run.cmd` and the pipeline that packaged them into a downloadable zip now live
  on the `zip-release` branch, cut from `main` at 0.2.2-beta. Nothing about a
  normal install changes: clone the repository, `npm install`, `npm link`, then
  `gantry serve` — the same on Windows, macOS and Linux. If you installed from a
  zip or used `install.cmd`/`run.cmd`, that copy keeps working and keeps getting
  fixes on the `zip-release` branch, but releases from `main` no longer produce a
  zip. The corporate-proxy guidance those scripts automated is still in
  README.md as the manual `NODE_USE_SYSTEM_CA` step.

## 0.2.2-beta — 2026-09-09

### Fixed

- **A TLS-inspecting corporate proxy no longer breaks `install.cmd`** (WI #350).
  Behind Zscaler, the installer downloaded the portable Node ZIP fine and then
  died on the first npm tarball with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`: the
  proxy re-signs every HTTPS response with a CA that Windows trusts but Node does
  not, and curl (which uses the Windows store) sailed through while npm did not.
  `install.cmd` and `run.cmd` now set `NODE_USE_SYSTEM_CA` themselves and export
  the Windows root stores to `.node-runtime\windows-ca.pem` for
  `NODE_EXTRA_CA_CERTS`, so the documented manual `setx` step is no longer
  needed — it was easy to apply and still have no effect, because `setx` only
  reaches processes started afterwards. Both mechanisms only *add* trust anchors;
  certificate verification stays on, and nothing is written to the user's
  persistent environment or the registry. `run.cmd` gets the same treatment
  because the same proxy would otherwise break Gantry's own Azure DevOps calls at
  runtime.

## 0.2.1-beta — 2026-09-08

### Fixed

- **Local instances render through WASM Pandoc rather than native Pandoc**
  (WI #349). A local instance's render went down the native path and failed with
  `spawnSync pandoc ENOENT` on a zip-release install, where no native Pandoc is
  present — despite the web UI defaulting to the in-browser WASM engine
  everywhere else.

## 0.2.0-beta — 2026-09-08

### Changed

- **The `examples` fixture is now a fully populated design v2 mock** — Kiwi Cover
  Mutual, exercising every diagram in the SAD template, with local-file asset
  citations (WI #348). Replaces the previous thin fixture, so the bundled example
  shows what a genuinely complete instance looks like.

## 0.1.2-beta — 2026-09-08

### Added

- **Definition Reference Guide (Contoso Solution Design)** in the in-app User Guide
  (WI #347).

## 0.1.1-beta — 2026-09-04

### Fixed

- Local-workspace asset images, plus two zip-release install bugs.
- The user guide reconciled against actual app behaviour.

### Changed

- Removed the redundant `slug=` query parameter from local instance URLs.

## 0.1.0 — 2026-09-03

Initial tagged release. Headline capabilities at this point:

- **Local workspaces** — instance data in a folder on the browser user's own
  machine via the File System Access API, alongside server-hosted (Azure DevOps)
  workspaces (ADR-0029).
- **Advanced mode** — hides the Azure DevOps surfaces for people who only ever
  work locally.
- **The `design` definition, version 2** — SOAP, HLD, SAD, SSAD and As-built
  artefacts with per-artefact field-level requirements.
- **WASM Pandoc as the default render path**, with a Settings toggle to native
  Pandoc and automatic fallback (WI #314).
- **`install.cmd` / `run.cmd`** — a no-admin-rights install and one-step launcher
  for locked-down corporate Windows machines, using Node's portable ZIP build
  (WI #327, #332, #335, #336, #337, #338, #339).
- **The zip-release pipeline** — a trimmed, runtime-only, Git-free package for
  machines that can't clone (WI #340).
