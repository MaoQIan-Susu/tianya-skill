# Acceptance Criteria

## AC-1 Training
Given a trainer records a demo workflow,
when the session finishes,
then the system stores training steps with screenshot, URL, title, action type, and step order.

## AC-2 Skill generation
Given a completed training session,
when the site spec is generated,
then the system stores a versioned Site Skill Spec with:
- fields
- steps
- attachment requirements
- checkpoints

## AC-3 Material collection
Given a selected skill,
when the user opens the filing flow,
then the system displays a structured checklist of required data and files.

## AC-4 File mapping
Given uploaded files,
when extraction runs,
then the system generates candidate facts tied to source files.

## AC-5 Conflict handling
Given conflicting candidate values for the same field,
when the draft is generated,
then the system must mark the field as requiring confirmation.

## AC-6 Draft generation
Given enough required data,
when the draft is created,
then the system displays all final field values and upload choices before execution.

## AC-7 Protected checkpoints
Given an execution run reaches a protected step,
when the step requires human intervention,
then the run pauses and exposes the reason in the UI.

## AC-8 Execution trace
Given an execution run proceeds,
when actions are performed,
then each action is logged with result and screenshot where applicable.

## AC-9 Receipt capture
Given a successful demo submission,
when the workflow completes,
then the system stores final evidence artifacts.

## AC-10 Local demo
Given a new developer clones the repository,
when they follow README,
then they can run the demo flow locally.
