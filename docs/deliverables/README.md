# Intern Deliverables: Inventory Visibility Dashboard

The 9 company deliverables from the *Intern Project Documentation Toolkit*, written for this project
from its actual code, data and test results.

| # | Deliverable | File | Audience | Submit |
|---|---|---|---|---|
| 1 | Project Scope / Charter | [01-project-charter.md](01-project-charter.md) | Manager, stakeholders | Week 1 |
| 2 | SRS / BRD & KPI Dictionary | [02-srs-and-kpi-dictionary.md](02-srs-and-kpi-dictionary.md) | Product, Finance, Ops | Before coding |
| 2a | User Stories & Acceptance Criteria | [02a-user-stories.md](02a-user-stories.md) | Product, Ops, QA | Before coding |
| 3 | Architecture, Data Dictionary & API Spec | [03-data-dictionary-and-sync.md](03-data-dictionary-and-sync.md) + [ARCHITECTURE.md](../ARCHITECTURE.md) + [API.md](../API.md) + [openapi.json](../openapi.json) + [DECISIONS.md](../DECISIONS.md) | Engineering | Before core build |
| 4 | UI Wireframes & Dashboard Layout Spec | [04-ui-dashboard-spec.md](04-ui-dashboard-spec.md) | Ops, frontend | Before frontend build |
| 5 | Weekly Status & Risk Log | [05-weekly-status-and-risk-log.md](05-weekly-status-and-risk-log.md) | Manager, mentor | Weekly |
| 6 | QA Test Plan, Reconciliation & Bug Report | [06-qa-test-plan-and-reconciliation.md](06-qa-test-plan-and-reconciliation.md) + [TEST_REPORT.md](../TEST_REPORT.md) (RTM, NFR results) | QA, engineering lead | Before release |
| 7 | Technical Handover Guide & README | [07-handover-runbook.md](07-handover-runbook.md) + [README.md](../../README.md) + [CHANGELOG.md](../../CHANGELOG.md) (release notes) | Maintainers | Final week |
| 8 | End-User Manual / SOP | [08-user-manual.md](08-user-manual.md) | Warehouse, ops, finance | At UAT / launch |
| 9 | Final Report & Demo Deck | [09-final-report-and-deck.md](09-final-report-and-deck.md) | Leadership, mentor | Final presentation |

## SDLC document pack (PowerPoint)

The same material as one presentation-ready deck per SDLC phase, with document control, entry and exit criteria and an approval slide: [`docs/ppt-docs/`](../ppt-docs/README.md).

## Required Docs pack

A PRD, User Stories, a High-Level Design, a Low-Level Design and the Non-Functional Requirements in one folder, drawn from these deliverables and the code: [`docs/Required Docs/`](../Required%20Docs/README.md).

## Before you submit

- [ ] Replace the placeholders: `[Intern Name]`, `[Manager Name]`, `[Date]`, `[support contact]`, dashboard address.
- [ ] **Timeline:** these documents assume a 4-week internship (Charter §5, Weekly Status). Adjust if yours differs.
- [ ] **Verify KPI formulas with Finance/Operations** before presenting numbers (`02` §5 and §7).
- [ ] Before presenting, run `npm run seed` so the data is dated today. Since 17 Dec 2026 the figures are the same whatever day you reseed, so `06` §3.3 and `09` stay correct; re-run the reconciliation only if the seed or catalogue changes.
- [ ] No secrets or real personal data: documents use demo accounts and placeholders only.
- [ ] Copy the final versions into your company's tools (Confluence, Notion, Drive) as required.
