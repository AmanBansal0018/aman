# DocSync AI — Documentation Drift Detector

DocSync compares source-code changes with Markdown/text documentation and reports documentation sentences that may have become outdated. It is a prototype with heuristic parsing; it is not a compiler, full AST analyzer, or AI semantic model. All findings are intended for human review.


## Features in this build

- Manual old/new source comparison and documentation review in the browser.
- Public GitHub repository inspection (latest commit vs. its parent) from the web UI.
- Detection of simple JavaScript/Python function additions, removals, renames, parameter/signature changes, and configuration assignments added/removed/changed.
- Mapping of docs sentences/lines to changed symbols, parameter names, and values, with file/line evidence.
- Suggested corrections for common rename and literal-value changes.
- Pull Request automation using GitHub Actions: analyzes all changed supported source files against documentation on each PR update, emits GitHub warning annotations, and uploads a JSON report artifact.
- Historical commit replay CLI to run the checker over recent commit transitions and produce an aggregate JSON report.
- Findings are warnings, not CI failures by default, to keep ambiguous matches from blocking merges.

## Run locally

1. Install Node.js 18+.
2. Extract the ZIP and open the project folder in a terminal.
3. Run `npm install`.
4. Run `npm start`.
5. Visit `http://localhost:3000`.
6. Click **Load sample project**, then **Analyse documentation**.

## CI setup: automatic Pull Request check

The workflow is already included at `.github/workflows/docsync-pr.yml`.

1. Push this project to GitHub.
2. Ensure GitHub Actions is enabled for the repository.
3. Open or update a Pull Request.
4. The `DocSync documentation drift check` workflow runs automatically.
5. Review warning annotations in the PR **Files changed** / checks output.
6. Download the `docsync-pr-report` artifact for JSON details.

The workflow uses GitHub-hosted Node.js and `git` only. It does not need a DocSync server, API key, or secret. It currently reports warnings and does not fail the PR.


## CLI commands

### Run checker against a PR's base/head commits

```bash
DOCSYNC_BASE=origin/main DOCSYNC_HEAD=HEAD npm run check:pr
```

You can also pass refs positionally:


```bash
node scripts/pr-check.js origin/main HEAD
```

Output: `docsync-pr-report.json` plus GitHub Actions warning annotations. This command expects to run inside a git checkout with the base and head refs available.

### Historical replay

```bash
npm run replay -- 20
```

The number is the maximum recent commit transitions to evaluate. Output: `docsync-history-report.json`, containing per-commit counts and aggregate findings. This is a commit-history replay approximation; it does not fetch GitHub Pull Request metadata, PR review comments, or automatically label every result as a verified historical fix/false alarm.

## Detection and matching approach

The analyzer currently uses lightweight regular expressions and token matching. It detects code changes, then looks for related documentation lines using changed function names, parameter names, configuration names, and literal values. Common cases can be flagged as **outdated**; less certain matches are **needs review**. A match is not proof that documentation is wrong, and lack of a match is not proof documentation is complete.

## Known limitations

- The parser is heuristic and only handles common, simple JavaScript and Python patterns. Nested blocks, multiline complex declarations, overloads, decorators, class methods, and many language constructs may be missed or parsed incorrectly.
- Semantic documentation that does not share any names, parameter terms, or values with changed code may not be mapped.
- The browser GitHub integration still focuses on one selected source file and README; the PR workflow supports multiple changed code files and Markdown/text docs.
- Exact changed-code links in CI are file/line links when GitHub repository remotes are available; otherwise findings include evidence but no remote URL.
- Historical replay is a commit-transition test, not a curated benchmark of actual PRs with independently verified fix/false-alarm labels. It reports review findings as a proxy, not a true false-positive rate.
- Public repository inspection is unauthenticated and subject to GitHub API rate limits.

## Test

```bash
npm test
```

Unit tests cover function rename, configuration value drift, function signature changes, configuration additions/removals, and repository URL parsing.

## Security

Never commit API tokens, credentials, private keys, or `.env` files. The public GitHub URL integration only accepts `github.com` repositories. Review suggested documentation edits before applying them.

## Local setup (Windows / PowerShell)

Run these commands from the `docsync_inspect` project folder:

```powershell
npm install
npm run dev
```

The development script uses Node.js built-in watch mode and does not require `nodemon`. If you just want to start the server without watching for file changes, use `npm start`.



## Graftcode integration (added)

This project now includes a Graftcode Receiver module at `graftcode/receiver.js`.
It exposes these public methods through Graftcode Gateway:

- `DocSyncGraftcode.analyzeDocumentation(oldSource, newSource, documentation)`
- `DocSyncGraftcode.inspectRepository(url)`
- `DocSyncGraftcode.analyzeRepository(url)`
- `DocSyncGraftcode.getCapabilities()`

The Receiver reuses the existing DocSync analysis and GitHub services. The original
Express endpoints and frontend remain available and unchanged. Graftcode is an
additional integration surface; the current browser UI still uses the existing
Express REST routes until a generated Graft client is installed and configured.

### Run the Graftcode Gateway locally

Prerequisites: Docker and a running Docker daemon.

From the project root:

```bash
docker build -f Dockerfile.graftcode -t docsync-graftcode .
docker run --rm -p 8080:80 -p 8081:81 docsync-graftcode
```

Open `http://localhost:8081/GV` for Graftcode Vision. Inspect the published
`DocSyncGraftcode` methods and use Vision's **Try it out** feature. Copy the
actual generated npm install command and caller configuration from Vision;
package names and configuration should not be guessed.

### Deploy the Gateway as a separate Render service

Keep the existing website service running as-is. Create a **new Web Service**:

1. Select the same GitHub repository.
2. Choose **Docker** as the runtime.
3. Set **Dockerfile Path** to `./Dockerfile.graftcode`.
4. Leave the Docker build context at the repository root.
5. Add `GC_PROJECT_KEY` as a secret environment variable if you have a Graftcode
   Project Key. Without it, the standalone Gateway can be used for testing, but
   its generated package identity may not remain stable across restarts.
6. Deploy the service. Render's `PORT` environment variable is used for the
   Gateway WebSocket listener. The Vision HTTP listener uses port 81 and may not
   be publicly exposed by Render's single public HTTP port.

Use the deployed Gateway host as the remote host only after copying the exact
connection settings shown by Graftcode Vision. Do not use the package registry
URL as the Gateway host.

### Important integration notes

- The Gateway service is separate from the existing Express website so the
  current website deployment is not replaced or disrupted.
- Graftcode's generated client package is created from the running Receiver.
  Open Vision and copy the exact package-manager command and generated import
  names; they are specific to the Receiver and Gateway version.
- A Project Key is optional for a local proof-of-concept, but recommended for a
  stable registry identity and portal visibility.
- Keep `GC_PROJECT_KEY` in Render environment variables. Never commit it to Git.
- The existing heuristic analyzer remains a prototype; findings require human
  review, as described above.
