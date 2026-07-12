# Playwright E2E Tests for Kanban DnD

## Goal

Add reproducible browser-level coverage for the Kanban demo's drag-and-drop
behaviour and run it locally and in GitHub Actions. The test suite must exercise
the same mouse-driven interactions that library consumers use, without changing
the public `reatom-dnd` API.

## Scope

The implementation covers the existing `/kanban` route only. It includes:

- Playwright Test configuration and package scripts in the workspace root.
- Stable `data-testid` hooks in Kanban demo components.
- End-to-end tests against the Vite example application in Chromium.
- A GitHub Actions workflow that runs unit and E2E tests for pushes and pull
  requests.
- README instructions for installing the browser and running E2E tests.

Grid and Snap-to-Grid examples, other browsers, and changes to the published
library API are out of scope.

## Architecture

`@playwright/test` is added as a root development dependency. A root
`playwright.config.ts` discovers tests in `tests/e2e` and starts the Vite
examples server before the suite. The configuration runs Chromium at a fixed
desktop viewport and reuses an existing local server, but always starts a fresh
one in CI.

Root scripts expose `pnpm test:e2e` for headless execution and
`pnpm test:e2e:ui` for authoring and debugging. The E2E tests use a single
Kanban page per scenario, so the in-memory Reatom state starts from the fixture
data on every test.

The Vite demo receives semantic, stable test IDs for the board, columns, column
headers, card containers, individual cards, and column drop zones. Tests may
only locate DnD elements through these identifiers, not through CSS classes or
implementation-dependent DOM structure.

## Interaction Strategy

The library is configured with `mouseSensor()`, so tests use a shared Playwright
mouse-drag helper rather than `Locator.dragTo()`. The helper moves to the source
element, presses the mouse button, performs several intermediate pointer moves
to the target, and releases it. This drives the actual browser event sequence
and gives the intersection strategy an opportunity to observe hover state.

## Scenarios and Assertions

1. Move **Design system components** from **To Do** to **In Progress**. Assert
   that the card is absent from the source, present in the destination, and
   column counters change from 2/2 to 1/3.
2. Move **Project setup** from **Done** to **To Do**. Assert that the source
   renders its empty-state text (`Drop cards here`) and the card appears in the
   destination with updated counters.
3. Reorder columns by moving **Done** before **To Do**. Assert the visible
   column-heading order is Done, To Do, In Progress.
4. Reorder columns by moving **To Do** after **Done**. Assert the visible
   heading order is In Progress, Done, To Do.

Assertions inspect only user-visible DOM. They do not read or mutate Reatom
atoms directly.

## Failure Diagnostics and CI

Playwright captures a trace on retry and screenshots and video on failure. CI
runs the E2E suite in Chromium with one retry and uploads `playwright-report`
and `test-results` as failure artifacts. The GitHub Actions workflow runs on
pushes and pull requests and executes dependency installation, unit tests,
Playwright browser installation, and E2E tests.

## Acceptance Criteria

- `pnpm test:e2e` launches or reuses the Vite examples server and passes all
  four Kanban DnD scenarios in Chromium.
- The tests use stable `data-testid` selectors and real mouse input.
- A failing CI E2E test exposes diagnostic artifacts.
- The repository README documents the local browser-install and E2E commands.
- Existing unit tests and the example build continue to pass.
