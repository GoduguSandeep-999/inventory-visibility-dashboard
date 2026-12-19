# Required Docs

The five core product and design documents for the Inventory Visibility Dashboard, kept in one folder.
Each is written for version 1.5.0 (18 Dec 2026) from the code, the tests and the existing deliverables, and
links back to them for the detail.

| # | Document | What it answers | Audience |
|---|---|---|---|
| 1 | [PRD](01-PRD.md): Product Requirements Document | Why the product exists, who it is for, what it must do, how success is measured, and what is still open | Product owner, sponsor, mentor |
| 2 | [User Stories](02-User-Stories.md) | What each role needs, with acceptance criteria, release and tests; the backlog of stories not built yet | Product, Operations, QA |
| 3 | [HLD](03-HLD.md): High-Level Design | How the system is built: components, flows, data, security and deployment | Engineering lead, mentor |
| 4 | [LLD](04-LLD.md): Low-Level Design | How each part works in the code: modules, tables, endpoints, algorithms, configuration and tests | Developers |
| 5 | [NFR](05-NFR.md): Non-Functional Requirements | How fast, secure, accessible and reliable the system must be, how each requirement is measured, and the results | Engineering, QA, IT |

Suggested reading order: PRD → User Stories → NFR → HLD → LLD.

Each document has a slide deck of the same name in this folder (`01-PRD.pptx` to `05-NFR.pptx`) that
summarises it for a review meeting: PRD 15 slides, User Stories 12, HLD 16, LLD 16, NFR 15. The Markdown
document holds the full detail and the links. The decks are built from
[`docs/ppt-docs/_build`](../ppt-docs/_build) with `build-required-docs.js` (see the
[deck pack README](../ppt-docs/README.md#rebuilding-the-decks)); rebuild them when a document changes.

## Where the content comes from

| Document | Draws on | Reference when they differ |
|---|---|---|
| PRD | [Charter](../deliverables/01-project-charter.md), [SRS and KPI Dictionary](../deliverables/02-srs-and-kpi-dictionary.md), [UI spec](../deliverables/04-ui-dashboard-spec.md), [risk log](../deliverables/05-weekly-status-and-risk-log.md), [final report](../deliverables/09-final-report-and-deck.md), [CHANGELOG](../../CHANGELOG.md) | The SRS for requirements |
| User Stories | [User stories deliverable](../deliverables/02a-user-stories.md), with the same IDs US-01 to US-31 | 02a |
| HLD | [ARCHITECTURE.md](../ARCHITECTURE.md), [DECISIONS.md](../DECISIONS.md), [DEPLOYMENT.md](../DEPLOYMENT.md), [AI_FEATURE.md](../AI_FEATURE.md) | The code |
| LLD | The code, the [Data Dictionary](../deliverables/03-data-dictionary-and-sync.md), [API.md](../API.md) and [openapi.json](../openapi.json) | The code |
| NFR | [SRS §4](../deliverables/02-srs-and-kpi-dictionary.md#4-non-functional-requirements) (NFR-01 to NFR-13), [TEST_REPORT](../TEST_REPORT.md), [DEPLOYMENT.md](../DEPLOYMENT.md) | SRS §4 for the agreed NFRs |

When the app changes, update the source document and the matching document here together.

## Status

All five are drafts for review by the mentor (Harish) and the product owner (Meera). Each ends with a
sign-off table. The NFR document also proposes NFR-14 to NFR-27, whose targets still need agreement.

The full set of intern deliverables is in [docs/deliverables](../deliverables/README.md).
