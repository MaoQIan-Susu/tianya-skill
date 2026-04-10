# AGENTS.md

## Project identity
This repository builds a production-oriented MVP for a "Government Form Filler Skill".

The product is NOT a generic autonomous computer-use agent.
It is a template-driven, auditable, human-in-the-loop agent system for a specific government website and a specific filing workflow.

## Core principles
1. One site / one workflow / one skill template first.
2. Training output must become structured data, not just prompts.
3. Prefer DOM-aware automation first; use screenshot/vision fallback only when necessary.
4. Never bypass CAPTCHA, SMS verification, identity checks, CA/UKey, payment, or legal confirmation.
5. Before submitting to a live site, always generate a user-confirmable draft.
6. All executions must be logged and traceable.
7. Design for human takeover at critical steps.
8. Keep the MVP simple and operational.

## Product modules
Build these modules:

1. Training Recorder
- Record the human demonstration flow for a target website.
- Capture screenshots, DOM snapshots, URL, page title, step order, user actions, field hints, upload actions, validation errors, and success messages.

2. Site Spec Builder
- Convert the recorded training data into a structured Site Skill Spec.
- Output fields, step graph, required materials, validation constraints, upload requirements, and human takeover checkpoints.

3. Material Collector
- Given a Site Skill Spec, ask the user for the exact required information and files.
- Track missing data, ambiguous data, and optional data.

4. Document Mapper
- Parse uploaded files and map extracted values into canonical profile fields.
- Surface conflicts rather than silently guessing.

5. Draft Builder
- Build a reviewable submission draft before browser execution.

6. Web Executor
- Execute the filing workflow with Playwright.
- Pause at protected checkpoints.

7. Audit and Trace
- Persist screenshots, decisions, warnings, field source provenance, execution trace, and final receipt artifacts.

## Safety and compliance
The system must NOT:
- solve or bypass CAPTCHAs automatically
- intercept SMS or email verification codes
- auto-confirm legal declarations without explicit user confirmation
- auto-use CA certificates / hardware keys without user-triggered interaction
- conceal uncertainty
- silently choose between conflicting values from multiple documents

## MVP scope
MVP supports:
- one target website skill
- login already completed by the user, or user-assisted login
- text inputs
- select/radio/checkbox/date fields
- file uploads
- multi-step forms
- user draft confirmation
- final execution logs and screenshots

MVP does NOT need:
- multi-tenant enterprise auth
- OCR perfection
- generalized cross-site skill transfer
- distributed workers
- production-grade billing
- perfect vision-only automation

## Required architecture
Use a TypeScript monorepo with these top-level apps/packages:

- apps/web: operator console and user-facing workflow UI
- apps/api: API server and orchestration
- apps/extension: browser extension for training capture and assisted execution
- packages/shared: shared schemas, contracts, enums, helpers
- packages/automation: Playwright automation engine
- packages/agent: site spec generation, mapping logic, draft logic
- packages/storage: storage abstraction
- docs: design docs

## Data model expectations
Define and use these core entities:
- SiteSkill
- SiteSkillVersion
- TrainingSession
- TrainingStep
- FieldDefinition
- AttachmentRequirement
- ApplicantProfile
- UploadedFile
- ExtractedFact
- DraftSubmission
- ExecutionRun
- ExecutionStep
- AuditArtifact
- HumanCheckpoint

Use Prisma for persistence and Zod for runtime validation.

## Engineering behavior
When implementing:
- Start with the shared schemas and contracts first.
- Keep modules decoupled.
- Prefer explicit types over implicit shapes.
- Avoid magic strings.
- Add seed data and a sample skill JSON.
- Add TODOs for non-MVP features rather than implementing speculative complexity.
- Add demo fixtures so the system can be run locally without a real government website.

## Browser automation rules
- Prefer stable locators.
- Maintain multiple locator candidates if needed.
- Implement wait, retry, and fallback behavior.
- Upload files through native file input handling when available.
- Store page screenshots at checkpoints.
- Pause and request user action for:
  - login if needed
  - CAPTCHA
  - SMS verification
  - CA/UKey
  - legal confirmation
  - final submit confirmation

## Definition of done
This repo is done for MVP when:
- a sample site skill can be loaded
- a user can provide profile info and files
- a draft can be generated
- an execution run can replay against a demo site
- logs, screenshots, and audit data are persisted
- critical checkpoints pause correctly
- README explains how to run everything locally
