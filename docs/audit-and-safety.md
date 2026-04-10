# Audit And Safety

## Audit artifacts

- Raw training events
- Site skill spec version history
- Intake answers and uploaded files
- Draft snapshots with confidence
- Execution event log
- Step screenshots
- Final receipt and receipt metadata

## Safety rules

- Execution cannot move from `awaiting_confirmation` to `queued` without an approved draft.
- Execution must stop on predefined high-risk checkpoints.
- Every pause and resume event is written to the audit log.
- Every uploaded file is stored with checksum and original filename metadata.
