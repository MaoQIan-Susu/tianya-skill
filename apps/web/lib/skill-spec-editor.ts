type MinimalField = { fieldKey: string; label: string };
type MinimalFieldRule = { fieldKey: string; hints?: string[] };

export function listToLines(values: string[]) {
  return values.map((value) => value.trim()).filter(Boolean).join("\n");
}

export function linesToList(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function ensureFieldRules(fields: MinimalField[], existingRules: MinimalFieldRule[]) {
  const existing = new Map(existingRules.map((rule) => [rule.fieldKey, rule]));
  return fields.map((field) => {
    const current = existing.get(field.fieldKey);
    return {
      fieldKey: field.fieldKey,
      hints: current?.hints?.length ? current.hints : [field.label]
    };
  });
}
