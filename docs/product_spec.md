# Product Spec

## Product name
Government Form Filler Skill

## Problem
Government filing websites are repetitive, document-heavy, fragile, and often require users to manually:
- understand what materials are required
- enter the same information repeatedly
- select the correct document version
- navigate multi-step forms
- recover from validation errors

This process is time-consuming and error-prone.

## Product goal
Build a skill that can learn a specific website filing workflow once, then assist future users by:
- explaining required materials
- collecting structured data
- understanding uploaded documents
- generating a confirmation draft
- executing the filing steps with browser automation
- pausing at sensitive steps for user confirmation

## User journey

### A. Training phase
A trainer performs the workflow once while the system records:
- page screenshots
- DOM snapshots
- URLs
- titles
- step order
- actions
- inputs
- file uploads
- validation errors
- success messages

The system converts the recording into a Site Skill Spec.

### B. Filing phase
The user chooses a trained skill.
The system:
1. lists required materials
2. collects structured information
3. accepts uploaded files
4. extracts and maps facts
5. generates a draft
6. asks user to confirm
7. executes browser automation
8. pauses at protected checkpoints
9. captures final receipt and logs

## Functional requirements

### FR-1 Training recording
The system shall record a complete workflow demonstration.

### FR-2 Site skill generation
The system shall generate a structured site-specific template.

### FR-3 Material checklist generation
The system shall tell the user exactly what is needed for the chosen workflow.

### FR-4 File ingestion
The system shall ingest uploaded files and associate them with candidate field values.

### FR-5 Conflict handling
The system shall flag conflicting values and require human confirmation.

### FR-6 Draft generation
The system shall generate a reviewable draft before execution.

### FR-7 Browser execution
The system shall execute the trained workflow via browser automation.

### FR-8 Human checkpoints
The system shall pause for:
- login assistance
- CAPTCHA
- SMS verification
- CA/UKey
- legal acknowledgment
- final submit confirmation

### FR-9 Audit logging
The system shall store:
- execution steps
- screenshots
- field source provenance
- warnings
- receipts
- final status

## Non-functional requirements
- explicit types
- deterministic storage of workflow specs
- resumable execution state
- auditability
- modular architecture
- local demoability

## Out of scope for MVP
- broad cross-site generalization
- large-scale orchestration
- enterprise RBAC
- billing
- production hosting
- automated CAPTCHA handling
