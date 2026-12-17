# Contributing to Ordline

Use GitHub Issues for bugs and proposals. For a small fix, branch from `dev` and open a PR to the upstream `dev` branch with the problem and your verification. Use a fork if you do not have write access. Discuss changes to accounting behavior, stored data, access boundaries, or service contracts in an issue before starting a large PR.

Follow the [code of conduct](CODE_OF_CONDUCT.md) and [security reporting process](SECURITY.md). Use fabricated or sanitized records in issues, fixtures, screenshots, and videos.

## Run the workbench

From the repository root:

```sh
docker compose -f infra/docker-compose.yml up -d --build --wait
```

Open http://127.0.0.1:3000. Use example data in this loopback development stack. Provider credentials are optional for starting the stack and for deterministic checks. The embedding and model environment variables are declared in [Docker Compose](infra/docker-compose.yml).

Stop the stack with `docker compose -f infra/docker-compose.yml down`. This keeps the database volume.

## Run the checks

Use Python 3.12 and Node.js 22. Each Python service needs its own environment because each has a top-level `src` package. From the repository root in a POSIX shell:

```sh
for app in api ai connectors; do
  python -m venv "apps/$app/.venv" &&
    "apps/$app/.venv/bin/python" -m pip install -e "./apps/$app[dev]" || exit 1
done
make test lint
```

In PowerShell, run these commands in each of `apps/api`, `apps/ai`, and `apps/connectors`:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e '.[dev]'
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m ruff check src tests
```

From `apps/web`:

```sh
npm ci
npm run contracts:check
npm run lint
npm run design:check
npm run build
npm run typecheck
```

The contract check imports each Python application's OpenAPI schema using its local virtual environment. After changing an API request or response, run the matching generator from the web workspace and commit the generated types.

```sh
npm run generate:api
npm run generate:ai-api
```

## Open a pull request

1. Keep the change scoped to one problem and describe the user-visible outcome.
2. Include the checks you ran and which were blocked or skipped. For UI changes, add a screenshot with example data.
3. Flag migrations and finance-related behavior changes. Include an example input and expected result when it helps review.
4. Review and verify AI-assisted code before submitting it. See [AGENTS.md](AGENTS.md) for instructions shared across coding tools.

Open a draft for early feedback. A maintainer reviews and merges accepted contributions into `dev`.

## Branches and CI

- **`dev`** is the shared development branch. Contributor and maintainer feature branches and fixes land here through PRs.
- **`main`** is the release integration and production source. A maintainer promotes the upstream `dev` branch to `main` through a PR. Use a merge commit for promotion to preserve development history across releases.
- GitHub runs the API, AI, Web, Connectors, and Infrastructure workflows independently when their paths change in a PR to `dev` or `main`. To run a workflow manually, select it under **Actions**.

## Maintainer setup

- Protect `dev` and `main` with PR requirements. Review the checks that ran for the changed paths before merging. A path-filtered workflow can be skipped, so requiring it on every PR can leave unrelated PRs waiting. Disable force pushes and branch deletion, and keep merge commits enabled for promotions.
- Enable private vulnerability reporting and review the approval settings for workflows from first-time fork contributors.
- Publish a monitored private conduct-reporting contact through the maintainer profile.
- Label scoped issues with a concrete acceptance check. Starter tasks can cover sample data, setup documentation, import fixtures for supported formats, and reconciliation error messages.
- Reproduce bugs with safe sample data and get domain review for changes to accounting behavior.
