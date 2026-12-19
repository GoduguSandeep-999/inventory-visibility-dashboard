# SDLC Document Pack (PowerPoint)

One professional document per phase of the software development life cycle (SDLC) for the
**Inventory Visibility Dashboard**, ready for submission and review. All decks share one format:

- a cover with document ID, version, date and author;
- a **document control** slide (purpose, audience, source and related documents);
- the phase content (tables, diagrams, charts and screenshots taken from the real project);
- **entry and exit criteria** for the phase;
- a **review and approval** slide for sign-off.

An "SDLC phase tracker" in the top-right corner of every slide shows where the document sits in the life cycle.

| # | Phase | Document | File | Slides |
|---|---|---|---|---|
| 00 | All | SDLC Document Pack Overview (cover and index) | [00-SDLC-Document-Pack-Overview.pptx](00-SDLC-Document-Pack-Overview.pptx) | 5 |
| 01 | Planning | Project Charter and Project Plan | [01-Planning-Project-Charter.pptx](01-Planning-Project-Charter.pptx) | 11 |
| 02 | Requirements | Software Requirements Specification | [02-Requirements-SRS.pptx](02-Requirements-SRS.pptx) | 12 |
| 03 | Design | System and Solution Design | [03-Design-System-Design.pptx](03-Design-System-Design.pptx) | 15 |
| 04 | Development | Implementation Report | [04-Development-Implementation-Report.pptx](04-Development-Implementation-Report.pptx) | 13 |
| 05 | Testing | Test Summary and QA Report | [05-Testing-Test-Summary-Report.pptx](05-Testing-Test-Summary-Report.pptx) | 13 |
| 06 | Deployment | Deployment and Release Plan | [06-Deployment-Release-Plan.pptx](06-Deployment-Release-Plan.pptx) | 11 |
| 07 | Maintenance | Operations, Support and Handover | [07-Maintenance-Operations-Support.pptx](07-Maintenance-Operations-Support.pptx) | 11 |
| 08 | Closure | Project Closure Report | [08-Closure-Project-Closure-Report.pptx](08-Closure-Project-Closure-Report.pptx) | 14 |

## What each document covers

| Document | Main contents |
|---|---|
| 01 Planning | Business problem, objectives O1–O7 with targets, scope in / out, deliverables, 4-week timeline, stakeholders (RACI), assumptions and top risks |
| 02 Requirements | Personas and RBAC matrix, functional requirements with status (incl. the v1.4 additions), NFRs with measures, KPI dictionary (incl. days of inventory), stock status rules, user stories, a worked Given / When / Then example, traceability |
| 03 Design | Architecture diagram, technology stack, data model (ER, 8 tables incl. `AuditLog` and `Notification`), integrity rules, 32-endpoint API, security design (httpOnly cookie session), GenAI grounding design, UI layout and states (Home, menu groups Overview / Act / Admin), design decisions |
| 04 Development | Build summary, weekly increments as delivered, repository structure, coding standards, request flow, feature screenshots, configuration, version control |
| 05 Testing | Results at a glance (with chart of tests per file), strategy, functional, RBAC and edge-case tests, reconciliation (with chart), defect summary, UAT readiness |
| 06 Deployment | Honest deployment status, target architecture, environments, first-deployment steps, update procedure, go-live checklist, backup and rollback |
| 07 Maintenance | System at a glance, alert-sync job, monitoring, troubleshooting runbook, user support, limitations backlog, handover checklist |
| 08 Closure | Executive summary, objectives planned vs achieved, schedule / scope / quality, deliverables register, impact, risk closure, lessons learned, Phase 2 roadmap, open items |

## Sources

Every figure comes from the project's own documents and a live check on 17 Dec 2026 (v1.4.0 data: 18 locations, 180 products, 2,253 stock lines, ₹5.30 Cr stock value; SDLC pack v1.4, decks dated 17 Dec 2026):
`docs/deliverables/01`–`09` and `02a`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/AI_FEATURE.md`,
`docs/REVIEW_CHECKLIST.md`, the code, and `npm test` (316 tests: 222 server + 94 client, all passing).

**Before submitting:** fill in the reviewer names shown as `[Manager name]` and `[Name]` (the mentor, Harish, and the product owner, Meera, are already filled in)
on the document control and approval slides.

## Rebuilding the decks

The decks are generated from the scripts in [`_build/`](_build): `sdlc-kit.js` holds the shared theme,
layouts and slide types; `deck-NN-*.js` holds the content of each document. The five Required Docs decks
(saved in [`docs/Required Docs`](../Required%20Docs/README.md)) use the same kit through `rd-common.js`;
their content is in `rd-0N-*.js`.

```powershell
# in a folder that has pptxgenjs, sharp, react@18, react-dom@18 and react-icons installed:
$env:NODE_PATH = "<that folder>\node_modules"
$env:PPTX_SKILL = "<pptx skill folder>"      # provides scripts/apply_theme.js
node docs/ppt-docs/_build/build-all.js       # all decks
node docs/ppt-docs/_build/build-all.js 05    # one deck
node docs/ppt-docs/_build/build-required-docs.js     # the five Required Docs decks
node docs/ppt-docs/_build/build-required-docs.js 3   # one of them (3 = HLD)
```
