# Site Skill Spec

`SiteSkillSpec` is the structured contract produced by training and consumed by draft generation and execution.

## Sections

- `site`: Website identity, entry URL, hostname, and matter name.
- `steps`: Ordered steps with page URL patterns, action types, target locators, waits, and risk levels.
- `fields`: Target fields with labels, aliases, data type, required flag, locator candidates, validation rules, and source hints.
- `attachments`: Required attachments with allowed file types, size hints, and upload targets.
- `manualCheckpoints`: Nodes that always require a human decision.
- `knownErrors`: Captured validation or rejection messages from the site.

## Design rules

- DOM locator candidates are primary.
- Every field must map to a stable `fieldKey`.
- Every risky or uncertain step must become an explicit structured node.
- Training output is reviewable JSON, not hidden model memory.
