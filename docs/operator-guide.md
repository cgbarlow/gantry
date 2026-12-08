# Operator Guide

This guide is for whoever runs Gantry for other people: on a server, in a container, or on a hosted platform. It covers the container image, where data is kept, every setting the server reads, and what the server needs from the network. To install Gantry on your own machine and try it, see the [README](../README.md#installation). For how to use Gantry once it's running, see the [User Guide](user-guide/index.md).

- [Settings at a glance](#settings-at-a-glance)
- [The container image](#the-container-image)
- [Deploying to a server](#deploying-to-a-server)
- [Access control](#access-control)
- [Persistence](#persistence)
- [Sharing workspaces with every visitor](#sharing-workspaces-with-every-visitor)
- [Library repos](#library-repos)
- [Blob containers](#blob-containers)
- [Port](#port)
- [Outbound network](#outbound-network)
- [AI Providers and the AI relay](#ai-providers-and-the-ai-relay)
- [Source documents from a web address](#source-documents-from-a-web-address)
- [Code repositories as Source documents](#code-repositories-as-source-documents)
- [What the server keeps on disk](#what-the-server-keeps-on-disk)
- [Health and restart](#health-and-restart)
- [Upgrading](#upgrading)

## Settings at a glance

Everything below is optional: `gantry serve` runs with none of it set. Where a setting takes a number, a value out of range stops `gantry serve` at startup with a line naming it. A switch (default *off*) is on when set to `1`, `true`, `yes` or `on`. A malformed JSON setting also stops startup with one line saying what's wrong, never with a stack trace.

| Setting | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | The port `gantry serve` listens on. `--port` wins over it. See [Port](#port). |
| `GANTRY_WORKSPACES_DIR` | `./workspaces` | The workspaces root the server and CLI read and write. `--workspaces-dir` wins over it. See [Persistence](#persistence). |
| `GANTRY_INSTANCES_DIR` | | Deprecated alias for `GANTRY_WORKSPACES_DIR`; still works, with a one-line notice. |
| `GANTRY_BOOTSTRAP_WORKSPACES` | | JSON array of remote workspaces registered at every startup. See [Persistence](#persistence). |
| `GANTRY_SHARED_WORKSPACE_PATS` | | JSON object of workspace id to PAT: workspaces any visitor can browse. See [Sharing workspaces](#sharing-workspaces-with-every-visitor). |
| `GANTRY_LIBRARY_PAT_AZURE_DEVOPS`, `GANTRY_LIBRARY_PAT_GITHUB`, `GANTRY_LIBRARY_PAT_GITLAB`, `GANTRY_LIBRARY_PAT_ATLASSIAN` | | The token the server reads library repos with, one per Provider. See [Library repos](#library-repos). |
| `GANTRY_LIBRARY_PAT` | | Deprecated alias for `GANTRY_LIBRARY_PAT_AZURE_DEVOPS`. |
| `GANTRY_BLOB_CONTAINERS` | | JSON array of Azure Blob containers server workspaces can be stored in. See [Blob containers](#blob-containers). |
| `GANTRY_AI_ALLOW_PRIVATE_URLS` | off | Lets the AI relay call private and loopback addresses. See [AI relay](#ai-providers-and-the-ai-relay). |
| `GANTRY_SOURCE_FETCH_DISABLED` | off | Turns off adding a Source document by web address. |
| `GANTRY_SOURCE_FETCH_ALLOW_PRIVATE_URLS` | off | Lets a Source document be fetched from a private address. See [Source documents from a web address](#source-documents-from-a-web-address). |
| `GANTRY_REPOSITORY_COPY_MEMORY_MB` | `512` (0 to 65536) | Memory all Repository copies together may take. See [Code repositories](#code-repositories-as-source-documents). |
| `GANTRY_REPOSITORY_COPY_LIMIT_MB` | `150` (1 to 65536) | The most one repository's copy may hold. |
| `GANTRY_REPOSITORY_COPY_IDLE_MINUTES` | `120` (1 to 10080) | How long an unused copy is kept. |
| `GANTRY_REPOSITORY_HEAD_RECHECK_SECONDS` | `60` (0 to 3600) | How long a branch's head is reused before asking again. |
| `GANTRY_REPOSITORY_ARCHIVE_TIME_LIMIT_SECONDS` | `300` (5 to 3600) | How long one archive download may take. |
| `GANTRY_REPOSITORY_SEARCH_TIME_LIMIT_SECONDS` | `30` (1 to 600) | How long a file-by-file search may take. |
| `GANTRY_REPOSITORY_SEARCH_PARALLEL_READS` | `8` (1 to 32) | How many files a file-by-file search reads at once. |
| `GANTRY_REPOSITORY_REQUEST_TIME_LIMIT_SECONDS` | `15` (1 to 300) | How long one request to a Provider may take. |
| `GANTRY_REPOSITORY_RETRIES` | `2` (0 to 5) | How many times a request that failed for a temporary reason is tried again. |
| `GANTRY_REPOSITORY_RETRY_WAIT_MILLISECONDS` | `500` (0 to 10000) | The wait before the first retry; each later one doubles. |
| `GANTRY_DEBUG` | | Set to anything, and a CLI failure prints the full stack as well as its one-line message. |

The Gantry MCP server is a separate service with its own settings (`GANTRY_MCP_BASE_URL`, `GANTRY_MCP_ACCESS_TOKEN`, `GANTRY_MCP_WORKSPACE_PATS`); see its [README](../mcp-server/README.md).

**Renamed settings.** Some settings were renamed without an alias: `GANTRY_BASE_URL` is now `GANTRY_MCP_BASE_URL`, `GANTRY_BOOTSTRAP_PATS` is now `GANTRY_SHARED_WORKSPACE_PATS`, and `GANTRY_WORKSPACE_PATS` is now `GANTRY_MCP_WORKSPACE_PATS`. An old name is ignored, so `gantry serve` logs a warning naming the new one at startup. It also warns about an MCP server setting set on the Gantry server by mistake, and suggests the right name for a `GANTRY_` variable it doesn't know that looks like a typo.

## The container image

A multi-stage `ContainerFile` at the repo root builds a runtime image (`node:24-slim` base) with Node.js 24, Pandoc, Git and unzip: everything needed to serve the web UI and render documents. Its `test`, `test-e2e` and `render` stages run the test suites and render the examples during the build; only the `runtime` stage is shipped. The image carries no headless Chromium, so a `gantry render` run inside it leaves Mermaid diagrams as source text and prints a warning (docs/adr/0055); the web UI draws them in the browser and is unaffected.

**Build it:**

```bash
docker build -f ContainerFile -t gantry .
```

Behind a TLS-intercepting proxy, pass the CA at build time (see also [Corporate proxy](#corporate-proxy-and-custom-ca-certificates)):

```bash
podman build --file ContainerFile \
  --volume /etc/ssl/certs/ca-certificates.crt:/certs/corporate-ca.pem:ro \
  --env NODE_EXTRA_CA_CERTS=/certs/corporate-ca.pem -t gantry .
```

**Run it:**

```bash
docker run -p 3000:3000 gantry
```

Open http://localhost:3000. The dashboard shows the bundled **Examples** workspace with three Instances: `kiwi-cover-mutual`, a fictitious insurer's design with content, diagrams and Source documents for every Stage; `gantry`, Gantry's own hosting proposal as a Full Solution on a Page (its identifiers are angle-bracket placeholders, not real resources); and `platform-engineer`, a hire on `recruitment-onboarding`. This uses the `workspaces/` folder baked into the image, with no volume and no settings.

**Run any other command.** The image's entrypoint is `node bin/gantry.js`, and its default command is `serve --port 3000`, so any `gantry` command can be passed instead:

```bash
docker run gantry instances
docker run gantry status kiwi-cover-mutual --workspaces-dir workspaces/examples
docker run gantry validate design

# Render the Solution on a Page and copy it to ./output on the host
docker run -v "$(pwd)/output:/app/workspaces/examples/kiwi-cover-mutual/out" gantry render kiwi-cover-mutual soap --workspaces-dir workspaces/examples
```

The rendered document is then at `./output/Kiwi Cover Mutual - Solution on a Page.docx`. A rendered document is named `<Instance name> - <document title>.docx` unless its Artefact sets a `filename:` pattern of its own (docs/adr/0045).

**Common changes:**

| Change | How |
|---|---|
| Port | `docker run -p 8080:3000 gantry` maps a different host port; see [Port](#port) to change the port inside the container |
| Workspaces directory | `-e GANTRY_WORKSPACES_DIR=/data -v gantry-data:/data` (see [Persistence](#persistence)) |
| Your own Definitions | `-v /path/to/definitions:/app/definitions`. This replaces the bundled `design` and `recruitment-onboarding`, so copy them into your folder if you still want them. Don't mount over `/app` itself: that hides the image's code and `node_modules`, and the container won't start |
| Custom CA certificates | `-v /etc/pki/tls/certs/ca-bundle.crt:/certs/ca-bundle.crt:ro -e NODE_EXTRA_CA_CERTS=/certs/ca-bundle.crt` |
| A shell in the container | `docker run -it --entrypoint sh gantry` |

### Corporate proxy and custom CA certificates

Behind a TLS-intercepting proxy (Zscaler, Netskope, a corporate firewall), mount your certificate chain into the container and tell Node.js to trust it with `NODE_EXTRA_CA_CERTS`:

```bash
docker run -d \
  --name gantry \
  --publish 3000:3000 \
  --volume /etc/ssl/certs/ca-certificates.crt:/certs/corporate-ca.pem:ro \
  --env NODE_EXTRA_CA_CERTS=/certs/corporate-ca.pem \
  gantry serve
```

`compose.yaml` has the same two lines commented out, ready to uncomment. For `npm install` failing behind a proxy on Windows itself, see the proxy note in the [README's Installation](../README.md#installation).

## Deploying to a server

For a long-running deployment, run a published image rather than building from source on the server. `azure-pipelines.release.yml` builds `ContainerFile --target runtime` on every push to `main` and pushes three tags:

- `gantry:<version>`: the `version` in `package.json` (for example `gantry:0.16.6`)
- `gantry:<short-sha>`: the first 8 characters of the commit that triggered the build
- `gantry:latest`: the most recent `main` build

Pin the version or short SHA where you want a deployment to stay put, and use `latest` where you want it to follow `main`. The pipeline needs a one-off setup in Azure DevOps (a registry service connection and two variables); the comments at the top of `azure-pipelines.release.yml` walk through it.

If you run from a source checkout on the host instead, `npm link` (or adding `bin/` to `PATH`) makes `gantry <command>` work, and `node bin/gantry.js <command>` always does.

Gantry is under active development and releases are frequent. Read [CHANGELOG.md](../CHANGELOG.md) before you upgrade, especially its **For operators** notes.

## Access control

Gantry has no sign-in of its own, by design. Each person supplies their own Personal Access Token in the browser, one per remote workspace with no global fallback (docs/adr/0038): the web UI stores each token in `localStorage`, scoped to the workspace it was entered for, and sends it with each request that needs it, and the server forwards it to that workspace's Provider (Azure DevOps, GitHub, GitLab or Atlassian) as HTTP Basic. There is no server-side session. (A browser that kept one global PAT from an older version copies it once into every workspace registered at the time, then removes the old entry.) The server holds a credential of its own only where you give it one: [shared workspaces](#sharing-workspaces-with-every-visitor), [library repos](#library-repos) and [Blob containers](#blob-containers).

Control who can reach Gantry at the network layer (VPN, private network, a reverse proxy with single sign-on, firewall rules). Treat Gantry as an internal tool that assumes the network has already authenticated the caller.

## Persistence

A container's disk is wiped on every redeploy, so something outside it has to hold your workspaces. There are three ways, and you can combine them:

| | Persistent volume | Blob container | Bootstrap remote workspaces |
| --- | --- | --- | --- |
| **What survives a redeploy** | Everything in the data folder: every server workspace stored on disk, the registries, library repo settings and their cache | The server workspaces stored in the container: their Instances, assets, Definitions and short numbers. Not the server's own folder (library repo settings and cache, the registries), which a volume or a restart rebuilds | Only the *registration* of each remote workspace you declare. The content lives in the Provider's repo anyway |
| **Can several servers run at once** | No. A volume attaches to one server. On Render that rules out zero-downtime deploys | Yes. Servers pointed at the same container share its workspaces and their short numbers, so a zero-downtime deploy is fine | Yes. Each server registers the same workspaces from the same setting |
| **What each needs** | A volume and `GANTRY_WORKSPACES_DIR` pointing at it | An Azure storage account, a container, and `GANTRY_BLOB_CONTAINERS` (see [Blob containers](#blob-containers)) | A Provider repo per workspace, and `GANTRY_BOOTSTRAP_WORKSPACES`; each person brings their own token (or you share one) |
| **Use it for** | Workspaces on the server's disk, and a server that runs one copy | Workspaces made in the wizard with **Store in** set to a Blob container | Workspaces whose Instances you want in Git, with branches and Pull Requests |

A Blob container keeps only the workspaces in it, so library repo settings (docs/adr/0036) still need a volume to survive a redeploy; without one, you add them again in Global Settings.

### A persistent volume

```bash
docker run -d \
  --name gantry \
  -p 3000:3000 \
  -e GANTRY_WORKSPACES_DIR=/data \
  -v gantry-data:/data \
  --restart unless-stopped \
  gantry
```

Or with Compose (`compose.yaml` at the repo root does exactly this):

```bash
GANTRY_IMAGE=gantry:<version> docker compose up -d
```

- `GANTRY_WORKSPACES_DIR` tells the server, and the CLI's `new`, `status`, `check`, `render` and `instances`, where server workspaces live: each one a folder with its own `workspace.json` and a folder per Instance. When it points elsewhere (such as `/data`), the image's own `/app/workspaces` is not used.
- So the bundled **Examples** workspace doesn't appear on a server using `/data`. That's expected. To start with something there, copy `workspaces/examples` into the volume, or create an Instance in the reserved `default` workspace: `docker exec gantry node bin/gantry.js new design my-instance` (it uses `GANTRY_WORKSPACES_DIR`, so it lands in `/data/default/my-instance`).
- The runtime image runs as `USER node` (uid 1000). A **named volume** (`gantry-data:/data`) gets the right ownership automatically.
- A **bind mount** (`-v "$PWD/my-data:/data"`) must be writable by uid 1000: `mkdir -p my-data && chown 1000:1000 my-data` (or `chmod 777 my-data` if `chown` isn't possible). Otherwise writes fail with `EACCES`.

### Bootstrapping remote workspaces from a setting

Set `GANTRY_BOOTSTRAP_WORKSPACES` to a JSON array of workspace declarations, and every `gantry serve` startup registers them again. It's idempotent: restarting creates no duplicates and keeps the same workspace ids, so an ephemeral disk stops mattering for the workspaces you name. Unlike a volume, it doesn't change `GANTRY_WORKSPACES_DIR`, so the bundled **Examples** workspace keeps working alongside. Each declaration is `{"provider", "location", "owner"}`; `provider` defaults to `azure-devops`, and an explicit `"id"` pins a workspace id instead of the one derived from provider and location.

```bash
docker run -d \
  --name gantry \
  -p 3000:3000 \
  -e GANTRY_BOOTSTRAP_WORKSPACES='[{"provider":"github","location":{"owner":"cgbarlow","repository":"gantry-workspace-testing"},"owner":"c.barlow"}]' \
  --restart unless-stopped \
  gantry
```

A workspace registered this way derives a stable id from its provider and location, so a `GANTRY_SHARED_WORKSPACE_PATS` or `GANTRY_MCP_WORKSPACE_PATS` entry keyed by that id survives a restart even with the registry file deleted. A malformed value (invalid JSON, an unknown `provider`, a declaration with no `location`) stops startup with one line saying so.

**To find those ids, use `gantry workspace-id`.** It needs no server and no registry, and computes the same id the server derives. Name a location on the command line, for any Provider:

```bash
gantry workspace-id --provider github --owner cgbarlow --repository gantry-workspace-testing
# 017ed5e6-a18c-573a-9621-4c91c47ab907
```

Or give it no location, and it reads the same `GANTRY_BOOTSTRAP_WORKSPACES` the server reads and prints one id per declaration. With `--json` it prints a ready-to-fill PAT map:

```bash
export GANTRY_BOOTSTRAP_WORKSPACES='[{"provider":"github","location":{"owner":"cgbarlow","repository":"gantry-workspace-testing"},"owner":"c.barlow"}]'

gantry workspace-id
# 017ed5e6-a18c-573a-9621-4c91c47ab907  github cgbarlow/gantry-workspace-testing

gantry workspace-id --json
# {
#   "017ed5e6-a18c-573a-9621-4c91c47ab907": ""
# }
```

It never reads, prints or logs a PAT. `gantry serve` also logs one line per bootstrapped workspace at startup with the id it's registered under (`gantry serve: bootstrapped workspace github cgbarlow/gantry-workspace-testing — id 017ed5e6-…`). Prefer that line when a server already has workspaces registered: `gantry workspace-id` prints the id a declaration *would* derive, while a workspace already registered at that location keeps the id it was first given. Bootstrapping never re-keys an existing workspace.

A bootstrapped workspace's Instances appear on the dashboard only once a request carries a credential for it. A remote workspace has no local folder to scan, so its Instances are found by listing `gantry-workspace/` in its repo, on the first authenticated request to `GET /api/instances` rather than at startup. Once found, they're registered like any other Instance.

## Sharing workspaces with every visitor

Set `GANTRY_SHARED_WORKSPACE_PATS` to a JSON object mapping workspace id to PAT, `{"<workspaceId>": "<pat>", ...}`, to let **anyone who can reach this deployment browse** those workspaces without a token of their own. Get the ids from `gantry workspace-id --json` or the startup log. It's off by default; turn it on only when you mean it (docs/adr/0047).

It does two things. At startup, `gantry serve` lists the Instances of every bootstrapped workspace that also has an entry here, so they're on the dashboard before anyone visits (useful for an unattended demo). After that, every request to `GET /api/instances` that carries no credential of its own for that workspace uses the shared one, for that workspace only; a visitor with their own PAT still uses their own.

This is a real trade-off: the server itself holds a read credential, which docs/adr/0038 avoids everywhere else. It is used for reads only, never for a write, which always needs the person's own credential. It is never returned by an API, written to a registry file or logged. A workspace whose shared PAT is missing, rejected or expired is simply left off the list, logged by workspace id only. A malformed value stops startup with one line saying so.

```bash
docker run -d \
  --name gantry \
  -p 3000:3000 \
  -e GANTRY_BOOTSTRAP_WORKSPACES='[{"provider":"github","location":{"owner":"cgbarlow","repository":"gantry-workspace-testing"},"owner":"c.barlow"}]' \
  -e GANTRY_SHARED_WORKSPACE_PATS='{"017ed5e6-a18c-573a-9621-4c91c47ab907":"<its-github-pat>"}' \
  --restart unless-stopped \
  gantry
```

## Library repos

A **library repo** is a repository whose `definitions/` folder the server reads as part of its library, alongside the bundled Definitions (docs/adr/0036). Authors add library repos in **Global Settings** (with **Advanced mode** on), refresh them there, copy from them on the Definitions page, and **Promote** a Definition from a workspace to one, which opens a Pull Request for the repo's owners to review rather than writing to it.

The list of library repos is kept in the server's workspaces root (`library-repos.json`, with a cache in `library-cache/`), not in a setting, so keep a volume if you want them to survive a redeploy. The server reads them, and opens Promote's Pull Requests, with a token you give it per Provider: `GANTRY_LIBRARY_PAT_AZURE_DEVOPS`, `GANTRY_LIBRARY_PAT_GITHUB`, `GANTRY_LIBRARY_PAT_GITLAB` and `GANTRY_LIBRARY_PAT_ATLASSIAN` (a Bitbucket token). `GANTRY_LIBRARY_PAT` still works as the Azure DevOps one. Anyone who can reach Promote can open a Pull Request (never merge one) on a configured library repo with that token, so scope it to those repos.

## Blob containers

**Server workspaces can be stored in Azure Blob Storage instead of on the server's disk.** Set `GANTRY_BLOB_CONTAINERS` (docs/adr/0070) to a JSON array with one entry per container. Each entry gives the container's `name`, its `url` (the container itself, with no query string) and the `credentialType` Gantry uses to reach it. Any secret goes in a *separate* environment variable, which the entry names in `secretEnv`:

| `credentialType` | Other fields | What `secretEnv` holds | What Gantry builds |
| --- | --- | --- | --- |
| `connection-string` | `secretEnv` | the storage account's connection string | the account's shared key |
| `sas` | `secretEnv` | a SAS token for the container (needs read, add, create, write, delete and list) | that token, nothing else |
| `managed-identity` | optional `clientId` for a user-assigned identity | (no secret) | `ManagedIdentityCredential` |
| `service-principal` | `tenantId`, `clientId`, `secretEnv` | the service principal's client secret | `ClientSecretCredential` |

Gantry builds exactly the declared credential type and never `DefaultAzureCredential`, so what authenticates a request never depends on whatever else is in the process. Render has no managed identity, so there use a service principal, a connection string or a SAS; Azure App Service and Container Apps can use managed identity (grant it **Storage Blob Data Contributor** on the container).

```bash
docker run -d \
  --name gantry \
  -p 3000:3000 \
  -e GANTRY_BLOB_CONTAINERS='[{"name":"main","url":"https://myaccount.blob.core.windows.net/gantry","credentialType":"service-principal","tenantId":"<tenant-id>","clientId":"<client-id>","secretEnv":"GANTRY_BLOB_MAIN_SECRET"}]' \
  -e GANTRY_BLOB_MAIN_SECRET='<client-secret>' \
  --restart unless-stopped \
  gantry
```

Unset, nothing changes. A malformed declaration, or a `secretEnv` variable that isn't set, stops startup with one line naming the problem (the variable's name, never its value). With containers declared, the **+ New Workspace** wizard offers **Store in** a container even with Advanced mode off, and Global Settings lists each container read-only, with whether the server can reach it right now and, if not, why. No credential is ever returned by an API or shown on a page. The tests run against the Azurite emulator, and `@azure/storage-blob` stays at 12.32.x until Azurite accepts newer service API versions.

**Which credential suits which host**

| Where Gantry runs | Use | Why |
| --- | --- | --- |
| Azure Container Apps | `managed-identity` | The app has an identity of its own and nothing to store or rotate. [Set one up](https://learn.microsoft.com/azure/container-apps/managed-identity) |
| Azure App Service | `managed-identity` | The same. [Managed identities in App Service](https://learn.microsoft.com/azure/app-service/overview-managed-identity) |
| Render | `service-principal` | Render has no managed identity. The client secret expires, so note its expiry date and rotate it |
| Anywhere else: another cloud, your own server, a laptop | `service-principal`, or `sas` for a short trial | A `connection-string` gives the whole storage account to whoever holds it; prefer a narrower credential |
| Azurite or a throwaway test | `connection-string` | Azurite's published key is not a secret |

In every case the identity needs **Storage Blob Data Contributor** on the container, and nothing broader.

**Azure Container Apps with a managed identity** (no secret anywhere):

```bash
# Give the app an identity, and let that identity use the container.
az containerapp identity assign --name gantry --resource-group my-rg --system-assigned
PRINCIPAL=$(az containerapp show --name gantry --resource-group my-rg --query identity.principalId -o tsv)
az role assignment create --assignee "$PRINCIPAL" --role "Storage Blob Data Contributor" \
  --scope "/subscriptions/<subscription-id>/resourceGroups/my-rg/providers/Microsoft.Storage/storageAccounts/myaccount/blobServices/default/containers/gantry"

# Declare the container. A user-assigned identity adds "clientId":"<its client id>".
az containerapp update --name gantry --resource-group my-rg \
  --set-env-vars 'GANTRY_BLOB_CONTAINERS=[{"name":"main","url":"https://myaccount.blob.core.windows.net/gantry","credentialType":"managed-identity"}]'
```

**Render with a service principal.** Create the principal once, scoped to the container, then put its three values in the service's environment (Render's dashboard, or `render.yaml` with the secret marked `sync: false`):

```bash
az ad sp create-for-rbac --name gantry-blob --role "Storage Blob Data Contributor" \
  --scopes "/subscriptions/<subscription-id>/resourceGroups/my-rg/providers/Microsoft.Storage/storageAccounts/myaccount/blobServices/default/containers/gantry"
# prints appId (the clientId), password (the secret) and tenant
```

```
GANTRY_BLOB_CONTAINERS=[{"name":"main","url":"https://myaccount.blob.core.windows.net/gantry","credentialType":"service-principal","tenantId":"<tenant>","clientId":"<appId>","secretEnv":"GANTRY_BLOB_MAIN_SECRET"}]
GANTRY_BLOB_MAIN_SECRET=<password>
```

With the workspaces in the container, the Render service needs no persistent disk, so it can run more than one instance and deploy without downtime.

**What is stored.** A workspace in a container is a folder laid out as a workspace is on disk: `workspace.json`, one folder per Instance (`instance.yaml`, `modules/`, `assets/`, and `sources/`, `reviews/` and `interview/` when used) and the workspace's own `definitions/`. Gantry also keeps three things of its own under `.gantry/` at the container's root: `registry.json`, which holds each workspace's and Instance's short number (`w2i3`); `locks/`, the short locks a Save takes; and `journal/`, the note a Save leaves of what it's changing while it runs. Gantry reads and writes the container directly and keeps no local copy, so a workspace made on one server shows on every server sharing the container, and a redeploy loses nothing.

A Save is all-or-nothing: it holds a short lock on the Instance and keeps a note of what it's changing, and a file changed behind its back is refused rather than overwritten. If a server dies part-way through a Save, its lock runs out on its own (within 30 seconds) and the next read or Save of that Instance puts the Stage back exactly as it was before; nothing needs clearing by hand. Two servers saving at once are served one after the other, and the second gets the same Field-by-Field check a person saving over someone else's changes gets (see [When someone else has saved the stage meanwhile](user-guide/index.md#when-someone-else-has-saved-the-stage-meanwhile)). A workspace in a container has no commits, branches or Pull Requests, and a render is handed to the browser rather than kept. The `gantry` command line works with workspaces on disk only; use the web UI or MCP for these.

**When a container can't be reached**, its workspaces show on the dashboard as unavailable, with the reason (the credential was rejected, the container doesn't exist, no answer within five seconds). Nothing in them is lost and the rest of Gantry carries on; they come back when the container does.

**Back up with versioning and soft delete.** Turn on blob versioning and soft delete for blobs and containers on the storage account. Gantry doesn't use them (it keeps no history, and Azurite has neither), but they are the way back from an accidental delete or overwrite, whether made in Gantry or in Storage Explorer.

**Copy a workspace in or out with azcopy.** The folder layout is the same on disk and in a container, so you move a workspace by copying its folder; Gantry has no move button. A folder copied into a container is found as a **new workspace, with a new id and new short numbers**, whatever the folder held before; the original is untouched.

```bash
# In: a workspace folder from a server's disk (or your own copy of one) into the container.
# The folder keeps its name, so ./risk-review becomes risk-review/ in the container.
azcopy login
azcopy copy './workspaces/risk-review' 'https://myaccount.blob.core.windows.net/gantry' --recursive

# Out: the same folder back to a local directory.
azcopy copy 'https://myaccount.blob.core.windows.net/gantry/risk-review' './restored' --recursive
```

`azcopy login` signs in with your own Azure identity (needing the same Storage Blob Data Contributor role); without it, add a SAS token to each URL (`...gantry?<sas>`). Azure Storage Explorer does the same by dragging a folder in or out. **Stop editing that workspace while you copy**: a Save that lands mid-copy leaves a copy that is a mixture of before and after. After copying in, the new workspace appears on the dashboard within a few seconds, with no restart.

## Port

Inside the container Gantry listens on `3000` (`EXPOSE 3000`, `CMD ["serve", "--port", "3000"]`). Map it to any host port with `-p`:

```bash
docker run -p 3000:3000 gantry          # host 3000 → container 3000
docker run -p 8080:3000 gantry          # host 8080 → container 3000
```

To change the port inside the container, set `PORT` or pass `--port`. The server takes the `--port` flag first, then `PORT`, then `3000`. The workspaces directory is resolved the same way: `--workspaces-dir`, then `GANTRY_WORKSPACES_DIR`, then the deprecated `--instances-dir` and `GANTRY_INSTANCES_DIR`, then `workspaces`.

```bash
docker run -e PORT=4000 -p 4000:4000 gantry serve
docker run -p 4000:4000 gantry serve --port 4000
```

`compose.yaml` maps `3000:3000`; change the left side to expose a different host port.

## Outbound network

For remote workspaces, the server makes outbound HTTPS calls to each workspace's Provider: `https://dev.azure.com` for Azure DevOps, `https://api.github.com` for GitHub, `https://gitlab.com` for GitLab, and `https://api.bitbucket.org` plus each workspace's own Jira Cloud site (`<site>.atlassian.net`) for Atlassian. Allow egress to whichever of these your workspaces use. `gantry serve` refuses a self-hosted address (Azure DevOps Server, GitHub Enterprise Server, a self-hosted GitLab) when a workspace is registered: the switch that would allow one exists in the code but isn't a setting yet, so only the public services above work today.

A code repository added as a Source document (see [Code repositories](#code-repositories-as-source-documents)) is read through the same Provider hosts, plus a few more. `raw.githubusercontent.com` serves a public GitHub repository's files read without a token. The server downloads a whole repository as one archive, and two Providers serve that download from a host of its own: `codeload.github.com` for GitHub and `bitbucket.org` for Bitbucket (whose API is at `api.bitbucket.org`). If those hosts aren't allowed, nothing breaks: the repository is read file by file instead.

AI Providers and Source documents fetched from a web address need egress to their own hosts; see the next two sections.

If that egress goes through a TLS-intercepting proxy, mount the corporate CA and set `NODE_EXTRA_CA_CERTS` as in [Corporate proxy](#corporate-proxy-and-custom-ca-certificates), or uncomment the matching lines in `compose.yaml`:

```yaml
# in compose.yaml, uncomment inside the gantry service:
# environment:
#   - NODE_EXTRA_CA_CERTS=/certs/corporate-ca.pem
# volumes:
#   - /etc/ssl/certs/ca-certificates.crt:/certs/corporate-ca.pem:ro
```

## AI Providers and the AI relay

Each architect sets up their own **AI Providers** (Anthropic, OpenAI, OpenRouter, Ollama, LM Studio, or any OpenAI-compatible service) in their own browser, under Global Settings, and the keys stay there: the browser sends the key with each request, and `gantry serve` never stores or logs it (docs/adr/0061). Every AI call except one to a local model on the architect's own computer goes through the server's relay, `POST /api/ai/relay`, which forwards it to the AI Provider's address and streams the answer back. It follows no redirects, forwards only `GET` and `POST` and a short list of headers, and needs no configuration, but it does need outbound HTTPS to whichever AI Providers your architects use.

**`GANTRY_AI_ALLOW_PRIVATE_URLS`** (off by default): by default the relay **refuses private and loopback addresses**, both an address written that way (`localhost`, `127.0.0.1`, `10.x.x.x`, `172.16-31.x.x`, `192.168.x.x`, `169.254.x.x`, `::1` and the like, plus names ending `.local`, `.internal` or `.lan`) and a public name that *resolves* to one. Otherwise a hosted Gantry could be pointed at its own internal network or a cloud metadata service. Turn it on only when an AI Provider really lives on the server's own network, such as an Ollama or LM Studio the architects registered as running on **The Gantry server**, and only on a deployment you trust every visitor to. It has no effect on an Ollama or LM Studio registered as running on **This computer**: the browser calls those directly, and the architect allows the Gantry page in `OLLAMA_ORIGINS` (Ollama) or the CORS setting (LM Studio).

## Source documents from a web address

An architect, or an outside agent over MCP, can add a **Source document** by giving its web address (docs/adr/0071). The server fetches it with `POST /api/sources/fetch` and hands the bytes back to be stored like an upload; it keeps a snapshot, never a live link. It follows at most 5 redirects, gives up after 30 seconds, takes at most 25 MB, and sends a fixed `User-Agent` and `Accept` and nothing else (no cookies, no credentials, so a page behind a sign-in can't be fetched). It needs outbound HTTPS to the sites your architects cite. Uploads are unaffected by both settings below: they never leave the architect's machine to be read.

**`GANTRY_SOURCE_FETCH_DISABLED`** (off by default): turns adding by address off, for a locked-down deployment that must not make outbound requests on an architect's behalf. The editor, the Interview page and the MCP server then don't offer it, and the route refuses with a message saying to save the page as a PDF and upload it.

**`GANTRY_SOURCE_FETCH_ALLOW_PRIVATE_URLS`** (off by default): by default the fetch **refuses private and loopback addresses** exactly as the AI relay does, at **every redirect hop** and on what a public name resolves to, so a public page can't bounce the server into its own network. Turn it on to let architects cite an intranet page the server can reach. It's a setting of its own: it never opens the AI relay to private addresses, and `GANTRY_AI_ALLOW_PRIVATE_URLS` never opens Source document fetches. Cloud metadata addresses (`169.254.169.254`, `metadata.google.internal` and the like) stay refused even with it on.

## Code repositories as Source documents

An architect, or an outside agent over MCP, can add a **code repository** on GitHub, Azure DevOps, GitLab or Bitbucket as a Source document (docs/adr/0072). Nothing from the repository is stored in the Instance: it keeps a pointer (Provider, repository, branch, optional folders), and the server reads it live, read-only, through `POST /api/sources/repository` whenever the AI asks. It uses the token the architect gives in their browser (none for a public repository); over MCP, the token the MCP server already holds for the workspace. When a Provider's rate limit is used up, architects are told so and when it resets, never that they can't read the repository. It accepts only the public Provider addresses (see [Outbound network](#outbound-network)).

**How a repository is searched** (docs/adr/0074). The first find, search, listing or read at a commit downloads the repository at that commit as one archive, in one request to the Provider, and keeps it in the server's memory as a **Repository copy**. Vendored code, build output, binaries and files over 1 MB are left out as it's unpacked. Later calls at that commit use the copy, so the AI, or an outside agent over MCP, works the way a developer does on a checkout: it finds files by name (`**/*.tf`), searches what every file contains (plain text, or a regular expression held to a short time budget), narrows by folder or file type, sees a few lines around each match, and reads a file or a range of its lines. Results come in pages (50 matching lines, or 200 paths) that say how many there are in all; nothing is cut short. A copy is never stale, because a commit's content never changes: a new commit on the branch means a new copy. The branch's head is asked for at most once a minute, so a burst of searches costs one request against a token-less rate limit; Out of date always asks fresh.

A copy is shared, one per repository and commit, by everyone who can read the repository: a public one read without a token outright, and otherwise only by callers who have shown, within the last few minutes and with their own token, that they can read its code (one cheap request to the Provider: the top folder at that commit). Seeing the repository is not enough: a GitHub token with only *Metadata: read*, or a GitLab Guest on a private project, gets nothing from a copy. Nobody reaches content they couldn't read themselves. A copy is never written to disk, never offered for download, and gone on restart.

A download that takes more than a few seconds is answered "preparing", and the browser (or the MCP server) asks again every few seconds until it's ready, so no request is held open long enough for a proxy to give up. The interview says so meanwhile (*Preparing Billing API… 12.4 MB*), and starting an interview or Bring up to date starts the download straight away. Each poll, and each later page of a search or find, asks at the commit the first answer named, so a branch that moves on meanwhile neither starts a second download nor mixes two commits' results. An archive download is tried once, not again after a temporary failure, and an archive host that can't be reached is remembered for a few minutes for everyone, so a firewall that drops the connection costs one wait, not one per architect.

**`GANTRY_REPOSITORY_COPY_MEMORY_MB`** (default `512`, from `0` to `65536`): how much memory all copies together may take, downloads under way included. Each download reserves the per-repository limit below before it starts, and gives back what it doesn't need once it's a copy. When room is needed, the copy used least recently is dropped. With no room even then (the default allows three downloads at once), or when one caller already has two downloads under way, a read is file by file this time and says so. While a copy is unpacked, its archive (held to the per-repository limit too) is also in memory, so allow up to about twice this for the container. `0` keeps no copies: every repository is read file by file.

**`GANTRY_REPOSITORY_COPY_LIMIT_MB`** (default `150`, from `1` to `65536`): the most text one repository's copy may hold, and the largest archive downloaded for one. A bigger repository narrowed to folders is copied for those folders only on GitLab and Azure DevOps, which can download one folder; otherwise it's read file by file.

**`GANTRY_REPOSITORY_COPY_IDLE_MINUTES`** (default `120`, from `1` to `10080`): how long a copy nobody uses is kept.

**`GANTRY_REPOSITORY_HEAD_RECHECK_SECONDS`** (default `60`, from `0` to `3600`): how long the server goes on using a branch's head before asking for it again. `0` asks on every read.

**`GANTRY_REPOSITORY_ARCHIVE_TIME_LIMIT_SECONDS`** (default `300`, from `5` to `3600`): how long one archive download may take before it counts as a temporary failure. The download runs on the server, not in anyone's request, so this can be longer than your proxy's limit.

**Reading file by file.** A repository too big for a copy, or whose download can't be made (a blocked `codeload.github.com` or `bitbucket.org`, say), is read one file per Provider request. A find or search then says why, and the AI is told to search within a folder to cover all of it. A search read this way reads several files at once and stops at a time limit, counted from when the request arrived (including any brief wait on a copy being prepared), well under the 100 seconds a Cloudflare Tunnel (and many proxies) waits for an answer. It then returns the matches found so far, marked `truncated`, with `truncatedReason` saying why (`stopped after 30 seconds, 180 of 400 files searched`), and the AI, or an outside agent over MCP, is told to narrow the search or read a file. A search whose caller has gone (the browser or the proxy gave up) stops reading files, so it doesn't keep spending the Provider's rate limit.

**`GANTRY_REPOSITORY_SEARCH_TIME_LIMIT_SECONDS`** (default `30`, from `1` to `600`): how long one search may take before it returns what it has found. Keep it under your proxy's own limit.

**`GANTRY_REPOSITORY_SEARCH_PARALLEL_READS`** (default `8`, from `1` to `32`): how many files one search reads at once. More finishes a search sooner over a slow link, and spends a Provider's rate limit faster.

**Temporary failures** (#336). Every request the server makes to a Provider while reading a repository (check, list, read, the file reads of a search, Out of date's compare) has its own time limit, so one that never answers can't hold a request open until a proxy gives up. A request that fails for a temporary reason (a dropped or reset connection, one that ran out of time, a 502, 503 or 504) is tried again, with a short wait that doubles each time. A definite answer is never tried again: a used-up rate limit (it still says when the limit resets), no access, not found, no such branch. A read still failing after its retries is refused as `timed-out` (*GitHub took too long to answer a read of acme/billing-api …*) or `unreachable`, and it fails only that read: in an interview the repository isn't set aside, the AI is told it can try again or try something narrower, and Out of date says the repository *was not checked*, never that it changed. An outside agent over MCP gets the same retries and time limits. The browser also asks once more when its request is cut off; cut off again, the interview says the read *took too long or was cut off*, and says the Gantry server *can't be reached* only when no answer has come from it recently.

**`GANTRY_REPOSITORY_REQUEST_TIME_LIMIT_SECONDS`** (default `15`, from `1` to `300`): how long one request to the Provider may take, answer included, before it counts as a temporary failure.

**`GANTRY_REPOSITORY_RETRIES`** (default `2`, from `0` to `5`): how many more times a request that failed for a temporary reason is tried. `0` never tries again.

**`GANTRY_REPOSITORY_RETRY_WAIT_MILLISECONDS`** (default `500`, from `0` to `10000`): the wait before the first retry; each later one waits twice as long (by default 0.5 and then 1 second). With the defaults, a Provider that never answers fails a request within about 47 seconds. Keep the time limit times one more than the retries under your proxy's own limit (100 seconds on a Cloudflare Tunnel).

## What the server keeps on disk

The workspaces root (`GANTRY_WORKSPACES_DIR`) holds the server workspaces stored on disk, each a folder with a `workspace.json` and one folder per Instance (`instance.yaml`, `modules/`, and, when used, `assets/`, `sources/`, `interview/`, `reviews/` and `out/`, the rendered documents). Next to them sits the server's own state, which is gitignored:

- `instance-registry.json`: which workspace each Instance is in.
- `workspace-registry.json`: each registered workspace's Provider, location, owner and whether it's archived.
- `number-registry.json`: the short numbers of workspaces and Instances (docs/adr/0024).
- `discovered-empty-workspaces.json`: remote workspaces found to hold no Instances yet.
- `library-repos.json` and `library-cache/`: the library repos added in Global Settings, and what was last read from them.

An older registry record is read forward into the current shape the first time it's touched, and rewritten in that shape on the next write; there is no migration step to run. Local workspaces leave nothing on the server at all.

## Health and restart

The `runtime` stage declares a `HEALTHCHECK`:

```
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
```

Docker (or an orchestrator) marks the container `healthy` once `GET /` returns 200. Use `--restart unless-stopped` (or `restart: unless-stopped` in Compose) so the container comes back after a reboot. Check health with:

```bash
docker inspect --format '{{.State.Health.Status}}' gantry
```

## Upgrading

Read the new version's section of [CHANGELOG.md](../CHANGELOG.md) first, especially its **For operators** notes. Then replace the container, keeping the same volume:

```bash
docker pull gantry:<version>          # or gantry:latest, or gantry:<short-sha>
docker rm -f gantry
docker run -d --name gantry \
  -p 3000:3000 \
  -e GANTRY_WORKSPACES_DIR=/data \
  -v gantry-data:/data \
  --restart unless-stopped \
  gantry:<version>
```

Or with Compose:

```bash
GANTRY_IMAGE=gantry:<version> docker compose up -d
```

Recreating the container against the same named volume keeps every Instance; Instance data is plain files on the volume. Your architects' Instances keep rendering the same across an upgrade, because a published Definition version never changes.
