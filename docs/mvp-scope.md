# MVP Scope

## Included

- Structured site skill spec generated from recorded training events.
- DOM-first recording of clicks, inputs, changes, uploads, and visible validation messages.
- User intake for required fields and attachments.
- File upload pipeline with local storage abstraction.
- Draft generation with confidence and manual review markers.
- Playwright executor with auditable logs and screenshots.
- Database-polled queue for execution jobs.

## Explicit non-goals

- CAPTCHA solving or bypass.
- Automatic handling of legal-risk submission steps.
- Generic visual agent that learns arbitrary sites without a structured spec.
- Multi-tenant access control or billing.
- Full OCR pipeline for every image type in the MVP.

## MVP assumptions

- Single website and single matter type per trained skill.
- Operators can manually refine the generated spec after recording.
- Image attachments may require manual review if text extraction is unavailable.
- Draft generation favors transparency over aggressive autofill guesses.
